import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cli, repoRoot } from "./cli.ts";

const root = repoRoot;

test("docent --help", async () => {
  const result = await cli(["--help"], root);
  expect(result.code).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.stdout).toMatchSnapshot();
});

test("command help lists that command's options", async () => {
  const init = await cli(["init", "--help"], root);
  const check = await cli(["check", "--help"], root);
  const diagnose = await cli(["diagnose", "--help"], root);
  const coverage = await cli(["coverage", "--help"], root);
  const freshness = await cli(["freshness", "--help"], root);
  const draft = await cli(["draft", "--help"], root);
  expect(init.code).toBe(0);
  expect(init.stdout).toContain("--dry-run");
  expect(init.stdout).toContain("--force");
  expect(check.stdout).toContain("--strict");
  expect(diagnose.stdout).toContain("--allow-missing");
  expect(coverage.stdout).toContain("--strict");
  expect(freshness.stdout).toContain("--fail-on-review");
  expect(freshness.stdout).toContain("--base");
  expect(freshness.stdout).not.toContain("draft");
  expect(draft.code).toBe(0);
  expect(draft.stdout).toContain("--provider");
  expect(draft.stdout).toContain("--model");
  expect(draft.stdout).toContain("--base-url");
  expect(draft.stdout).toContain("--write");
  expect(draft.stdout).toContain("--limit");
  expect(draft.stdout).toContain("--area");
  expect(draft.stdout).toContain("--no-context");
  expect(draft.stdout).toContain("--yes");
});

test("docent --version prints the package version", async () => {
  const result = await cli(["--version"], root);
  expect(result.code).toBe(0);
  const manifest = JSON.parse(
    readFileSync(join(repoRoot, "packages/cli/package.json"), "utf8"),
  ) as { version: string };
  expect(result.stdout.trim()).toBe(manifest.version);
});

test("usage errors exit 2", async () => {
  const missing = await cli([], root);
  const unknown = await cli(["publish"], root);
  const format = await cli(["check", "--format", "xml"], root);
  const flag = await cli(["check", "--nope"], root);
  const extra = await cli(["init", "--strict"], root);
  expect(missing.code).toBe(2);
  expect(missing.stderr).toContain("Missing command");
  expect(unknown.code).toBe(2);
  expect(unknown.stderr).toContain("Unknown command");
  expect(format.code).toBe(2);
  expect(format.stderr).toContain("Unknown format");
  expect(flag.code).toBe(2);
  expect(extra.code).toBe(2);
  expect(extra.stderr).toContain("Unknown option --strict");
});
