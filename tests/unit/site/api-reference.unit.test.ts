import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

test("every public export has an API reference heading", () => {
  const output = execFileSync(
    process.execPath,
    ["apps/site/scripts/check-api-entries.mjs"],
    { encoding: "utf8" },
  );
  expect(output).toContain("core 53");
  expect(output).toContain("react 21");
  expect(output).toContain("dom 7");
  expect(output).toContain("vue 8");
  expect(output).toContain("svelte 9");
  expect(output).toContain("theme 1");
  expect(output).toContain("ai 7");
  expect(output).toContain("cli 4");
  expect(output).toContain("theme variables 18");
});
