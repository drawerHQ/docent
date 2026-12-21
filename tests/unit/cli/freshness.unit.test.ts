import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cli } from "./cli.ts";

function git(cwd: string, args: readonly string[]): void {
  execFileSync("git", [...args], { cwd, stdio: "pipe" });
}

function entry(title: string, since: string): Record<string, string> {
  return { title, summary: title, owner: "team", since };
}

async function repo(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "docent-fresh-"));
  git(root, ["init", "-b", "main"]);
  git(root, ["config", "user.email", "test@example.com"]);
  git(root, ["config", "user.name", "Test"]);
  git(root, ["config", "commit.gpgsign", "false"]);
  writeFileSync(
    join(root, "docent.config.json"),
    `${JSON.stringify(
      {
        registry: "help.json",
        include: ["src/**/*.tsx"],
        exclude: ["**/*.test.*", "**/node_modules/**"],
      },
      null,
      2,
    )}\n`,
  );
  mkdirSync(join(root, "src"));
  writeFileSync(
    join(root, "help.json"),
    `${JSON.stringify(
      {
        "kept.one": entry("Kept", "2.0.0"),
        "added.id": entry("Added", "2.0.0"),
        "gone.id": entry("Gone", "2.0.0"),
        "unstaged.id": entry("Unstaged", "2.0.0"),
        "retired.id": entry("Retired", "2.0.0"),
        "untracked.id": entry("Untracked", "2.0.0"),
        "old.since": entry("Old", "0.1.0"),
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    join(root, "src/Widget.tsx"),
    `export const view = (
  <div>
    <button type="button" data-help="kept.one">Kept</button>
    <button type="button" data-help="gone.id">Gone</button>
  </div>
);\n`,
  );
  writeFileSync(
    join(root, "src/retired.tsx"),
    `export const retired = <button type="button" data-help="retired.id">Retired</button>;\n`,
  );
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "base"]);
  git(root, ["checkout", "-b", "feature"]);
  writeFileSync(
    join(root, "src/Widget.tsx"),
    `export const view = (
  <div>
    <button type="button" data-help="kept.one">Kept</button>
    <button type="button" data-help="added.id">Added</button>
  </div>
);\n`,
  );
  git(root, ["rm", "src/retired.tsx"]);
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "change help"]);
  writeFileSync(
    join(root, "src/Widget.tsx"),
    `export const view = (
  <div>
    <button type="button" data-help="kept.one">Kept</button>
    <button type="button" data-help="added.id">Added</button>
    <button type="button" data-help="unstaged.id">Unstaged</button>
  </div>
);\n`,
  );
  writeFileSync(
    join(root, "src/Untracked.tsx"),
    `export const extra = <button type="button" data-help="untracked.id">Extra</button>;\n`,
  );
  return root;
}

test("freshness flags changed help, removed ids, and skips untracked files", async () => {
  const root = await repo();
  const result = await cli(["freshness"], root);
  expect(result.code).toBe(0);
  expect(result.stderr).toBe("");
  expect(result.stdout).toContain("Base main");
  expect(result.stdout).toContain("Review this help text  3");
  expect(result.stdout).toContain("kept.one");
  expect(result.stdout).toContain("added.id");
  expect(result.stdout).toContain("unstaged.id");
  expect(result.stdout).toContain("Kept");
  expect(result.stdout).toContain("team");
  expect(result.stdout).toContain("Possibly unused  2");
  expect(result.stdout).toContain("gone.id");
  expect(result.stdout).toContain("retired.id");
  expect(result.stdout).not.toContain("untracked.id");
  expect(result.stdout).toContain("5 items need review");
  expect(result.stdout).not.toContain("Failed:");

  const committed = await cli(["freshness", "--committed-only"], root);
  expect(committed.code).toBe(0);
  expect(committed.stdout).toContain("Review this help text  2");
  expect(committed.stdout).not.toContain("unstaged.id");
  expect(committed.stdout).toContain("gone.id");

  const failing = await cli(["freshness", "--fail-on-review"], root);
  expect(failing.code).toBe(1);
  expect(failing.stdout).toContain("Failed: 5 items need review");

  const versioned = await cli(
    ["freshness", "--app-version", "2.0.0", "--committed-only"],
    root,
  );
  expect(versioned.stdout).toContain("Stale entries  1");
  expect(versioned.stdout).toContain("old.since");

  const github = await cli(["freshness", "--format", "github"], root);
  expect(github.stdout).toContain("::warning file=src/Widget.tsx,line=");
  expect(github.stdout).toContain("Review this help text: kept.one");
  expect(github.stdout).toContain(
    '::warning file=src/Widget.tsx,line=4::Possibly unused help id "gone.id"',
  );
  expect(github.stdout).toContain(
    '::warning file=src/retired.tsx,line=1::Possibly unused help id "retired.id"',
  );
});

test("an explicit missing base is a usage error", async () => {
  const root = await repo();
  const result = await cli(["freshness", "--base", "does-not-exist"], root);
  expect(result.code).toBe(2);
  expect(result.stderr).toContain("git ");
});
