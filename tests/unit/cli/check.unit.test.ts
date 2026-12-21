import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cli, fixture } from "./cli.ts";

interface CheckReport {
  valid: number;
  missing: number;
  unused: number;
  exclusions: number;
  dynamic: number;
  parseWarnings: number;
  findings: {
    severity: string;
    kind: string;
    message: string;
    file?: string;
    id?: string;
  }[];
}

test("check reports every reference kind against the registry", async () => {
  const result = await cli(["check", "--format", "json"], fixture("scan-app"));
  expect(result.code).toBe(1);
  expect(result.stderr).toBe("");
  const report = JSON.parse(result.stdout) as CheckReport;
  expect(report.missing).toBe(2);
  expect(report.unused).toBe(1);
  expect(report.parseWarnings).toBe(1);
  expect(report.dynamic).toBeGreaterThan(0);
  expect(report.exclusions).toBeGreaterThan(0);
  expect(report.valid).toBeGreaterThan(report.missing);

  const unused = report.findings
    .filter((finding) => finding.kind === "unused")
    .map((finding) => finding.id);
  expect(unused).toEqual(["projects.unused"]);
  expect(report.findings.some((finding) => finding.id === "app.home")).toBe(
    false,
  );
  expect(report.findings.some((finding) => finding.id === "app.section")).toBe(
    false,
  );
  expect(
    report.findings.some((finding) => finding.id === "projects.ignored"),
  ).toBe(false);
  expect(JSON.stringify(report)).not.toContain("should.not.scan");
  expect(JSON.stringify(report)).not.toContain("not-real");

  const missing = report.findings.filter(
    (finding) => finding.kind === "missing",
  );
  expect(missing).toHaveLength(2);
  expect(missing.every((finding) => finding.id === "missing.control")).toBe(
    true,
  );
  expect(missing.some((finding) => finding.file?.endsWith("Widget.tsx"))).toBe(
    true,
  );
  expect(missing.some((finding) => finding.file?.endsWith("page.html"))).toBe(
    true,
  );

  expect(
    report.findings.some(
      (finding) =>
        finding.kind === "deprecated" && finding.id === "projects.export",
    ),
  ).toBe(true);
  expect(
    report.findings.some(
      (finding) =>
        finding.kind === "registry" && finding.message.includes('"note"'),
    ),
  ).toBe(true);
  expect(
    report.findings.some(
      (finding) =>
        finding.kind === "dynamic" && finding.file?.includes("Widget"),
    ),
  ).toBe(true);
  expect(
    report.findings.some(
      (finding) =>
        finding.kind === "parse" &&
        finding.file === "src/broken/syntax-error.ts",
    ),
  ).toBe(true);

  const text = await cli(["check"], fixture("scan-app"));
  for (const label of [
    "Valid help references",
    "Missing help definitions",
    "Potentially stale definitions",
    "Intentional exclusions",
    "Unresolved dynamic references",
    "Parse warnings",
    "Failed: 2 unresolved help definitions",
  ]) {
    expect(text.stdout).toContain(label);
  }
  expect(text.stdout).toContain("src/react/Widget.tsx:");
  expect(text.stdout).not.toContain("\u001b[");

  const github = await cli(
    ["check", "--format", "github"],
    fixture("scan-app"),
  );
  expect(github.stdout).toContain("::error file=src/react/Widget.tsx,line=");
  expect(github.stdout).toContain("::warning ");
});

test("--strict fails on warnings when nothing is missing", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-strict-"));
  await writeFile(
    join(root, "docent.config.json"),
    JSON.stringify({
      registry: "help.json",
      include: ["src/**/*.tsx"],
    }),
  );
  await writeFile(
    join(root, "help.json"),
    JSON.stringify({
      "app.used": { title: "Used", summary: "Used." },
      "app.unused": { title: "Unused", summary: "Unused." },
    }),
  );
  await mkdir(join(root, "src"));
  await writeFile(
    join(root, "src/A.tsx"),
    `export const view = <button type="button" data-help="app.used">A</button>;\n`,
  );
  const loose = await cli(["check"], root);
  const strict = await cli(["check", "--strict"], root);
  expect(loose.code).toBe(0);
  expect(loose.stdout).toContain("Passed with warnings");
  expect(strict.code).toBe(1);
  expect(strict.stdout).toContain("Failed:");
  expect(strict.stdout).toContain("strict mode");
});

test("a clean JSON registry passes", async () => {
  const result = await cli(["check"], fixture("json-registry"));
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("Passed");
  expect(result.stdout).not.toContain("Passed with warnings");
  expect(result.stdout).toContain("Valid help references");
});

test("package.json docent key is the config", async () => {
  const result = await cli(["check"], fixture("package-key"));
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("Passed");
});

test("a HelpRegistry export is loaded and its issues are kept", async () => {
  const result = await cli(["check"], fixture("registry-object"));
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("Custom registry warning");
  expect(result.stdout).toContain('Unknown field "note"');
  expect(result.stdout).toContain("Passed with warnings");
});

test("an alias import asks for plain TypeScript", async () => {
  const result = await cli(["check"], fixture("alias-registry"));
  expect(result.code).toBe(2);
  expect(result.stderr).toContain("plain TypeScript");
  expect(result.stderr).not.toContain("Title on");
  expect(result.stdout).toBe("");
});

test("registry validation errors are check failures", async () => {
  const result = await cli(["check"], fixture("invalid-registry"));
  expect(result.code).toBe(1);
  expect(result.stdout).toContain("empty");
  expect(result.stdout).not.toContain("plain TypeScript");
  expect(result.stderr).toBe("");
});

test("missing config points at docent init", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-noconfig-"));
  const result = await cli(["check"], root);
  expect(result.code).toBe(2);
  expect(result.stderr).toContain("docent init");
});

test("explicit config must name a registry", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-emptycfg-"));
  await writeFile(join(root, "docent.config.json"), "{}\n");
  const result = await cli(["check"], root);
  expect(result.code).toBe(2);
  expect(result.stderr).toContain("registry");
});
