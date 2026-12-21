import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { expectNoMissing } from "../../../packages/cli/src/playwright.ts";
import { cli } from "./cli.ts";

function result(
  missing: { id: string; count: number }[],
): Record<string, unknown> {
  return {
    scope: { kind: "page", reason: "page", label: null },
    counts: {
      topics: 2,
      instances: 3,
      visible: 2,
      offscreen: 1,
      hidden: 0,
    },
    missing,
    repeated: [{ id: "twice", count: 2 }],
    notRendered: ["hidden.one"],
    deprecatedInUse: [],
    issues: [],
  };
}

test("diagnose formats saved JSON and fails when help is missing", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-diagnose-"));
  await writeFile(
    join(root, "page.json"),
    JSON.stringify({
      pathname: "/dom-matrix",
      result: result([{ id: "missing.one", count: 1 }]),
    }),
  );
  const failed = await cli(["diagnose", "page.json"], root);
  expect(failed.code).toBe(1);
  expect(failed.stdout).toContain("/dom-matrix");
  expect(failed.stdout).toContain("scope      page");
  expect(failed.stdout).toContain("missing.one (1)");
  expect(failed.stdout).toContain("twice (2)");
  expect(failed.stdout).toContain("hidden.one");
  expect(failed.stdout).toContain(
    "Failed: 1 diagnose results with missing help definitions",
  );

  const allowed = await cli(["diagnose", "--allow-missing", "page.json"], root);
  expect(allowed.code).toBe(0);
  expect(allowed.stdout).toContain("Missing help is allowed");

  const github = await cli(
    ["diagnose", "--format", "github", "page.json"],
    root,
  );
  expect(github.stdout).toContain("::error file=page.json::");
  expect(github.stdout).toContain('Missing help "missing.one"');
  expect(github.stdout).toContain("::warning file=page.json::");
  expect(github.stdout).toContain('Not rendered "hidden.one"');
  expect(github.stdout).not.toContain("twice");
});

test("diagnose accepts a bare result and an array", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-diagnose-array-"));
  await writeFile(join(root, "bare.json"), JSON.stringify(result([])));
  const bare = await cli(["diagnose", "bare.json"], root);
  expect(bare.code).toBe(0);
  expect(bare.stdout).toContain("Passed");
  await writeFile(
    join(root, "routes.json"),
    JSON.stringify([
      { route: "/billing", result: result([]) },
      result([{ id: "missing.two", count: 2 }]),
    ]),
  );
  const routes = await cli(["diagnose", "routes.json"], root);
  expect(routes.code).toBe(1);
  expect(routes.stdout).toContain("/billing");
  expect(routes.stdout).toContain("missing.two");
});

test("bad diagnose JSON is a usage error", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-diagnose-bad-"));
  await writeFile(join(root, "bad.json"), "{");
  const broken = await cli(["diagnose", "bad.json"], root);
  expect(broken.code).toBe(2);
  expect(broken.stderr).toContain("bad.json");
  const empty = await cli(["diagnose"], root);
  expect(empty.code).toBe(2);
  expect(empty.stderr).toContain("at least one");
});

test("expectNoMissing describes the missing ids", () => {
  expect(() =>
    expectNoMissing(
      result([]) as unknown as Parameters<typeof expectNoMissing>[0],
    ),
  ).not.toThrow();
  expect(() =>
    expectNoMissing(
      result([{ id: "missing.one", count: 2 }]) as unknown as Parameters<
        typeof expectNoMissing
      >[0],
    ),
  ).toThrow("Missing help definitions: missing.one × 2");
});
