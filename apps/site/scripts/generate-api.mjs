import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listPublicApi } from "./lib/public-api.mjs";

const DESCRIPTIONS = {
  core: "Every public export of the engine, with the signature from the built types.",
  react:
    "Every public export of the React adapter, including the guides entry.",
  dom: "Every public export of the custom-element adapter.",
  vue: "Every public export of the Vue adapter, including the router entry.",
  svelte:
    "Every public export of the Svelte adapter, including the SvelteKit entry.",
  theme: "The theme stylesheet export and the CSS variables it sets.",
  ai: "Every public export of the screen-context helper.",
  cli: "Playwright helpers for diagnosing a page.",
};

export function generateApi(root) {
  const api = listPublicApi(root);
  const dir = join(root, "apps/site/content/docs/api");
  mkdirSync(dir, { recursive: true });
  const pages = [];
  for (const pkg of api) {
    const file = join(dir, `${pkg.id}.mdx`);
    writeFileSync(file, renderPackage(pkg));
    pages.push(pkg.id);
  }
  writeFileSync(
    join(dir, "meta.json"),
    `${JSON.stringify({ title: "API reference", pages }, null, 2)}\n`,
  );
  return api;
}

function renderPackage(pkg) {
  const lines = [
    "---",
    `title: "${pkg.name}"`,
    `description: "${DESCRIPTIONS[pkg.id] ?? `Public exports of ${pkg.name}.`}"`,
    "---",
    "",
    `This page lists every public export of \`${pkg.name}\`, taken from the built declaration files.`,
    "",
  ];
  for (const group of pkg.groups) {
    const from = importPath(pkg.name, group.subpath);
    const aliases = (group.aliases ?? []).map((subpath) =>
      importPath(pkg.name, subpath),
    );
    const fromLine =
      aliases.length === 0
        ? `Import these from \`${from}\`.`
        : `Import these from \`${from}\`. ${aliases.map((item) => `\`${item}\``).join(" and ")} publishes the same types.`;
    lines.push(fromLine, "");
    for (const item of group.exports) {
      lines.push(`## ${item.name}`, "");
      if (item.subpaths && item.subpaths.length > 1) {
        const paths = item.subpaths.map(
          (subpath) => `\`${importPath(pkg.name, subpath)}\``,
        );
        lines.push(`Also exported from ${paths.slice(1).join(", ")}.`, "");
      }
      lines.push(fence(item.signature), "");
      if (item.experimental) {
        lines.push("`@experimental`", "");
      }
      if (item.summary) {
        lines.push(mdxText(item.summary), "");
      }
      if (item.example) {
        lines.push(
          "Example from the declaration comment:",
          "",
          fence(item.example),
          "",
        );
      }
      if (item.variables) {
        lines.push("Variables set in this file:", "");
        for (const name of item.variables) {
          lines.push(`- \`${name}\``);
        }
        lines.push("");
      }
    }
  }
  return `${lines.join("\n").trim()}\n`;
}

function importPath(name, subpath) {
  if (subpath === ".") return name;
  return `${name}/${subpath.slice(2)}`;
}

function fence(code) {
  const body = code.replace(/\s+$/, "");
  let marker = "```";
  while (body.includes(marker)) marker += "`";
  return `${marker}ts\n${body}\n${marker}`;
}

function mdxText(value) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("{", "\\{")
    .replaceAll("}", "\\}")
    .replaceAll("<", "\\<")
    .replaceAll(">", "\\>");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = join(import.meta.dirname, "../../..");
  generateApi(root);
}
