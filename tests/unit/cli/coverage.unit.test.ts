import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cli, fixture } from "./cli.ts";

const scanApp = fixture("scan-app");

test("coverage reports covered/total and uncovered elements", async () => {
  const result = await cli(["coverage"], scanApp);
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("3/5");
  expect(result.stdout).toContain("Passed with warnings");
  expect(result.stdout).toContain("src/projects/Toolbar.tsx:");
  expect(result.stdout).toContain("Uncovered <Button");
  const strict = await cli(["coverage", "--strict"], scanApp);
  expect(strict.code).toBe(1);
  expect(strict.stdout).toContain("Failed: 2 uncovered elements");
});

test("no coverage rules explains how to add one", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-norules-"));
  await writeFile(
    join(root, "docent.config.json"),
    JSON.stringify({ registry: "help.json", include: ["src/**/*.ts"] }),
  );
  await writeFile(join(root, "help.json"), "{}\n");
  const result = await cli(["coverage"], root);
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("No coverage rules configured.");
  expect(result.stdout).toContain('"component": "Button"');
});
