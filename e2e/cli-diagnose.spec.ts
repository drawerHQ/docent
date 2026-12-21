import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import {
  docentDiagnose,
  expectNoMissing,
} from "../packages/cli/src/playwright.ts";
import { run } from "../packages/cli/src/run.ts";

const IDS = [
  "c1",
  "c2",
  "c3",
  "c4",
  "c5",
  "c6a",
  "c6b",
  "c6c",
  "c6d",
  "c6e",
  "c7",
  "c8",
  "c9",
  "c10",
  "c11",
  "c12",
  "c13",
  "c14",
  "c15",
  "c16",
  "c17",
  "c18",
  "c19",
  "c20.slot",
  "c20.shadow",
  "c21",
  "c22a",
  "c22b",
  "c23",
  "c24",
  "c25",
] as const;

test("docentDiagnose reports the DOM matrix and diagnose prints it", async ({
  page,
}) => {
  await page.goto("/dom-matrix");
  await page.locator('[data-help="c20.shadow"]').waitFor();
  await page.waitForFunction(() => window.__docentFixture !== undefined);
  const scanCount = await page.evaluate(() => {
    const fixture = window.__docentFixture;
    if (!fixture) {
      throw new Error("DOM matrix did not expose a scan count.");
    }
    return fixture.scanCount();
  });
  const registry: Record<string, { title: string; summary: string }> = {};
  for (const id of IDS) {
    registry[id] = { title: id, summary: id };
  }
  const result = await docentDiagnose(page, {
    registry,
    articles: [
      {
        id: "guide",
        title: "Guide",
        summary: "A guide.",
        body: ["Read this."],
      },
    ],
    pathname: "/dom-matrix",
  });
  expect(result.scope.kind).toBe("page");
  expect(result.counts.instances).toBe(scanCount);
  expect(result.notRendered).not.toContain("c21");
  expect(result.missing).toEqual([]);
  expectNoMissing(result);

  const file = join(tmpdir(), `docent-dom-matrix-${Date.now()}.json`);
  writeFileSync(file, JSON.stringify({ pathname: "/dom-matrix", result }));
  let stdout = "";
  const code = await run(["diagnose", file], {
    cwd: process.cwd(),
    color: false,
    stdout(text: string): void {
      stdout += text;
    },
    stderr(): void {
      /* usage errors would fail the assertion below */
    },
  });
  expect(code).toBe(0);
  expect(stdout).toContain("/dom-matrix");
  expect(stdout).toContain("Passed");
});
