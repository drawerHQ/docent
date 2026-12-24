// One GitHub release per version for the eight @drawerhq/docent-* packages,
// which always share a version ("fixed" in .changeset/config.json). Changesets
// still tags each package; its own release per package is turned off in
// release.yml, so people watching the repository get one email, not eight.
//
//   node scripts/github-release.mjs            print the title and notes
//   node scripts/github-release.mjs --create   create the release on GitHub
//
// --create needs `gh` signed in (GH_TOKEN in CI). It tags --target, or the
// current commit, as v<version>, and does nothing if that release exists.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const LEVELS = ["Major Changes", "Minor Changes", "Patch Changes"];

/** The entries under one version of a Changesets changelog, by level. */
export function changelogEntries(text, version) {
  const entries = [];
  let inVersion = false;
  let level;
  let current;
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) {
      inVersion = line.slice(3).trim() === version;
      level = undefined;
      current = undefined;
    } else if (!inVersion) {
    } else if (line.startsWith("### ")) {
      level = line.slice(4).trim();
      current = undefined;
    } else if (line.startsWith("- ") && level !== undefined) {
      current = { level, lines: [line.slice(2)] };
      entries.push(current);
    } else if (current !== undefined) {
      current.lines.push(line);
    }
  }
  return entries
    .map(({ level: at, lines }) => ({
      level: at,
      text: lines
        .join("\n")
        .trim()
        .replace(/^[0-9a-f]{7,40}: /, ""),
    }))
    .filter(({ text: body }) => !body.startsWith("Updated dependencies"));
}

/** One set of notes: each change once, naming its packages unless it is in all. */
export function releaseNotes(packages, version) {
  const changes = new Map();
  for (const { name, changelog } of packages) {
    for (const { level, text } of changelogEntries(changelog, version)) {
      const key = `${level}\n${text}`;
      const change = changes.get(key) ?? { level, text, names: [] };
      if (!change.names.includes(name)) change.names.push(name);
      changes.set(key, change);
    }
  }
  const lines = [];
  for (const level of LEVELS) {
    const list = [...changes.values()].filter((c) => c.level === level);
    if (list.length === 0) continue;
    lines.push(`## ${level.replace("Changes", "changes")}`, "");
    for (const { text, names } of list) {
      const where =
        names.length === packages.length
          ? ""
          : `**${names.map((n) => n.replace("@drawerhq/docent-", "")).join(", ")}:** `;
      lines.push(`- ${where}${text}`);
    }
    lines.push("");
  }
  lines.push("## Packages", "", `All at ${version}, on npm:`, "");
  for (const { name } of packages) {
    lines.push(
      `- [\`${name}\`](https://www.npmjs.com/package/${name}/v/${version})`,
    );
  }
  lines.push(
    "",
    "Docs: [docent.drawer.sh/docs](https://docent.drawer.sh/docs)",
  );
  return `${lines.join("\n")}\n`;
}

export function readPackages(root) {
  const dir = join(root, "packages");
  const packages = readdirSync(dir)
    .filter((name) => existsSync(join(dir, name, "package.json")))
    .map((name) => {
      const manifest = JSON.parse(
        readFileSync(join(dir, name, "package.json"), "utf8"),
      );
      const file = join(dir, name, "CHANGELOG.md");
      return {
        name: manifest.name,
        version: manifest.version,
        private: manifest.private === true,
        changelog: existsSync(file) ? readFileSync(file, "utf8") : "",
      };
    })
    .filter((pkg) => !pkg.private);
  const versions = [...new Set(packages.map((pkg) => pkg.version))];
  if (versions.length !== 1) {
    throw new Error(
      `Expected one version across the packages, found: ${versions.join(", ")}`,
    );
  }
  return { packages, version: versions[0] };
}

function main(args) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const { packages, version } = readPackages(root);
  const tag = `v${version}`;
  const title = `docent ${version}`;
  const notes = releaseNotes(packages, version);
  if (!args.includes("--create")) {
    console.log(`${title} (${tag})\n\n${notes}`);
    return;
  }
  const found = spawnSync("gh", ["release", "view", tag], { cwd: root });
  if (found.error) throw found.error;
  if (found.status === 0) {
    console.log(`The release ${tag} exists already.`);
    return;
  }
  const at = args.indexOf("--target");
  const target =
    at === -1
      ? execFileSync("git", ["rev-parse", "HEAD"], {
          cwd: root,
          encoding: "utf8",
        }).trim()
      : args[at + 1];
  const create = ["release", "create", tag, "--target", target];
  create.push("--title", title, "--notes-file", "-");
  if (version.includes("-")) create.push("--prerelease");
  execFileSync("gh", create, {
    cwd: root,
    input: notes,
    stdio: ["pipe", "inherit", "inherit"],
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main(process.argv.slice(2));
}
