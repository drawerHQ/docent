import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function generateChangelog(root) {
  const released = [];
  const packagesDir = join(root, "packages");
  for (const name of readdirSync(packagesDir)) {
    const file = join(packagesDir, name, "CHANGELOG.md");
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8").trim();
    if (text.length === 0) continue;
    released.push({ name, text });
  }
  const pending = [];
  const changesetDir = join(root, ".changeset");
  if (existsSync(changesetDir)) {
    for (const name of readdirSync(changesetDir)) {
      if (!name.endsWith(".md") || name === "README.md") continue;
      const text = readFileSync(join(changesetDir, name), "utf8").trim();
      if (text.length === 0) continue;
      pending.push({ name, text });
    }
  }
  const file = join(root, "apps/site/content/docs/changelog.mdx");
  writeFileSync(file, render(released, pending));
  return { released: released.length, pending: pending.length };
}

function render(released, pending) {
  const lines = [
    "---",
    'title: "Changelog"',
    'description: "Package releases, or the pending release when nothing has been published."',
    "---",
    "",
    "This page lists published package changelogs. When nothing has been published, it lists the pending release.",
    "",
  ];
  if (released.length === 0 && pending.length === 0) {
    lines.push(
      "There are no releases yet, and `.changeset/` has no pending changeset.",
      "",
    );
  }
  for (const item of released) {
    lines.push(`## ${item.name}`, "", item.text, "");
  }
  if (pending.length > 0) {
    const heading = released.length === 0 ? "1.0.0 (pending)" : "Pending";
    lines.push(`## ${heading}`, "");
    for (const item of pending) {
      const parsed = parseChangeset(item.text);
      for (const bump of parsed.bumps) {
        lines.push(`- \`${bump.name}\`: ${bump.type}`);
      }
      if (parsed.bumps.length > 0) lines.push("");
      if (parsed.summary.length > 0) lines.push(parsed.summary, "");
    }
  }
  return `${lines.join("\n").trim()}\n`;
}

function parseChangeset(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (!match) return { bumps: [], summary: text.trim() };
  const bumps = [];
  for (const line of (match[1] ?? "").split("\n")) {
    const parsed = /^"([^"]+)":\s*([A-Za-z]+)\s*$/.exec(line.trim());
    if (!parsed?.[1] || !parsed[2]) continue;
    bumps.push({ name: parsed[1], type: parsed[2] });
  }
  return { bumps, summary: (match[2] ?? "").trim() };
}
