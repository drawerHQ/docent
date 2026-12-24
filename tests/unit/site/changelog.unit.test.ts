// @vitest-environment node
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  generateChangelog,
  nestChangelog,
} from "../../../apps/site/scripts/generate-changelog.mjs";

const CORE = [
  "# @drawerhq/docent-core",
  "",
  "## 1.0.0",
  "",
  "### Major Changes",
  "",
  "- abc1234: First release.",
].join("\n");

test("a package changelog's title becomes its section and the rest moves down a level", () => {
  expect(nestChangelog(CORE)).toEqual({
    title: "@drawerhq/docent-core",
    body: [
      "### 1.0.0",
      "",
      "#### Major Changes",
      "",
      "- abc1234: First release.",
    ].join("\n"),
  });
});

test("headings inside fenced code blocks are left alone", () => {
  const text = [
    "# pkg",
    "",
    "## 1.0.0",
    "",
    "```sh",
    "# a shell comment",
    "```",
  ].join("\n");
  expect(nestChangelog(text).body).toBe(
    ["### 1.0.0", "", "```sh", "# a shell comment", "```"].join("\n"),
  );
});

test("package titles add no top-level heading to the changelog page", () => {
  const root = mkdtempSync(join(tmpdir(), "docent-changelog-"));
  try {
    mkdirSync(join(root, "packages/core"), { recursive: true });
    mkdirSync(join(root, "apps/site/content/docs"), { recursive: true });
    writeFileSync(join(root, "packages/core/CHANGELOG.md"), `${CORE}\n`);
    expect(generateChangelog(root)).toEqual({ released: 1, pending: 0 });
    const page = readFileSync(
      join(root, "apps/site/content/docs/changelog.mdx"),
      "utf8",
    );
    expect(page.match(/^# /gm)).toBeNull();
    expect(page).toContain(
      "## @drawerhq/docent-core\n\n### 1.0.0\n\n#### Major Changes",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
