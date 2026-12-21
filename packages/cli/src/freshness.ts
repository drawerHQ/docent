import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { staleEntries } from "@drawerhq/docent-core";
import { type DocentConfig, loadConfig } from "./config.js";
import { CliError } from "./errors.js";
import { annotation, jsonText, type OutputFormat, paint } from "./format.js";
import { type LoadedRegistry, loadRegistry } from "./load.js";
import { pathIncluded } from "./match.js";
import { errorMessage, isRecord } from "./record.js";
import { scanProject, scanSource } from "./scan.js";

interface ReviewLocation {
  readonly file: string;
  readonly line: number;
}

interface ReviewItem {
  readonly id: string;
  readonly title: string;
  readonly owner: string;
  readonly since: string;
  readonly files: readonly ReviewLocation[];
}

interface RemovedItem {
  readonly id: string;
  readonly file: string;
  readonly line: number;
}

interface StaleItem {
  readonly id: string;
  readonly title: string;
  readonly since: string;
}

interface FreshnessReport {
  readonly base: string;
  readonly reviews: readonly ReviewItem[];
  readonly removed: readonly RemovedItem[];
  readonly stale: readonly StaleItem[];
  readonly failOnReview: boolean;
}

export async function runFreshness(
  root: string,
  options: {
    readonly format: OutputFormat;
    readonly color: boolean;
    readonly base: string | undefined;
    readonly committedOnly: boolean;
    readonly appVersion: string | undefined;
    readonly failOnReview: boolean;
  },
): Promise<{ exitCode: number; output: string }> {
  const config = loadConfig(root);
  const loaded = await loadRegistry(root, config);
  const report = await buildFreshness(root, config, loaded, options);
  const needsReview = reviewCount(report) > 0;
  const exitCode = options.failOnReview && needsReview ? 1 : 0;
  return { exitCode, output: formatFreshness(report, options) };
}

async function buildFreshness(
  root: string,
  config: DocentConfig,
  loaded: LoadedRegistry,
  options: {
    readonly base: string | undefined;
    readonly committedOnly: boolean;
    readonly appVersion: string | undefined;
    readonly failOnReview: boolean;
  },
): Promise<FreshnessReport> {
  const base = await resolveBase(root, options.base);
  const changed = await changedFiles(root, base, options.committedOnly);
  const included = changed.filter((file) => pathIncluded(file, config));
  const removedLines = await removedReferences(
    root,
    base,
    options.committedOnly,
  );
  const current = await scanProject(root, config);
  const referenced = new Set(current.staticRefs.map((ref) => ref.id));
  const reviews = await reviewsFor(
    root,
    included,
    loaded,
    options.committedOnly,
  );
  const removed = removedItems(removedLines, referenced);
  const stale = staleItems(loaded, options.appVersion);
  return {
    base,
    reviews,
    removed,
    stale,
    failOnReview: options.failOnReview,
  };
}

async function reviewsFor(
  root: string,
  files: readonly string[],
  loaded: LoadedRegistry,
  committedOnly: boolean,
): Promise<ReviewItem[]> {
  const byId = new Map<string, Map<string, number>>();
  for (const file of files) {
    const source = await fileSource(root, file, committedOnly);
    if (source === undefined) continue;
    for (const ref of scanSource(file, source).staticRefs) {
      if (!Object.hasOwn(loaded.record, ref.id)) continue;
      const filesForId = byId.get(ref.id) ?? new Map<string, number>();
      const previous = filesForId.get(ref.file);
      if (previous === undefined || ref.line < previous) {
        filesForId.set(ref.file, ref.line);
      }
      byId.set(ref.id, filesForId);
    }
  }
  return [...byId.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([id, filesForId]) => {
      const meta = entryMeta(loaded.record[id]);
      const files = [...filesForId.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([file, line]) => ({ file, line }));
      return {
        id,
        title: meta.title,
        owner: meta.owner,
        since: meta.since,
        files,
      };
    });
}

function removedItems(
  removed: readonly RemovedHit[],
  referenced: ReadonlySet<string>,
): RemovedItem[] {
  const seen = new Set<string>();
  const items: RemovedItem[] = [];
  for (const hit of removed) {
    if (referenced.has(hit.id) || seen.has(hit.id)) continue;
    seen.add(hit.id);
    items.push({ id: hit.id, file: hit.file, line: hit.line });
  }
  return items.sort((left, right) => left.id.localeCompare(right.id));
}

function staleItems(
  loaded: LoadedRegistry,
  appVersion: string | undefined,
): StaleItem[] {
  if (appVersion === undefined) return [];
  if (!loaded.registry) {
    throw new CliError(
      "Registry could not be parsed, so stale entries cannot be listed. Fix the registry or drop --app-version.",
    );
  }
  return staleEntries(loaded.registry, appVersion).map((entry) => ({
    id: entry.id,
    title: entry.title,
    since: entry.since ?? "",
  }));
}

async function fileSource(
  root: string,
  file: string,
  committedOnly: boolean,
): Promise<string | undefined> {
  if (committedOnly) {
    try {
      return await git(root, ["show", `HEAD:${file}`]);
    } catch (error) {
      if (error instanceof CliError) return undefined;
      throw error;
    }
  }
  const full = join(root, file);
  if (!existsSync(full)) return undefined;
  return readFileSync(full, "utf8");
}

function entryMeta(value: unknown): {
  title: string;
  owner: string;
  since: string;
} {
  if (!isRecord(value)) return { title: "", owner: "", since: "" };
  return {
    title: typeof value.title === "string" ? value.title : "",
    owner: typeof value.owner === "string" ? value.owner : "",
    since: typeof value.since === "string" ? value.since : "",
  };
}

async function resolveBase(
  root: string,
  requested: string | undefined,
): Promise<string> {
  if (requested !== undefined) {
    await git(root, [
      "rev-parse",
      "--verify",
      "--quiet",
      `${requested}^{commit}`,
    ]);
    return requested;
  }
  for (const candidate of ["origin/main", "main"]) {
    try {
      await git(root, [
        "rev-parse",
        "--verify",
        "--quiet",
        `${candidate}^{commit}`,
      ]);
      return candidate;
    } catch (error) {
      if (!(error instanceof CliError)) throw error;
    }
  }
  throw new CliError(
    "Could not find origin/main or main. Pass --base with a git ref.",
  );
}

async function changedFiles(
  root: string,
  base: string,
  committedOnly: boolean,
): Promise<string[]> {
  const lists = [await git(root, ["diff", "--name-only", `${base}...HEAD`])];
  if (!committedOnly) {
    lists.push(await git(root, ["diff", "--name-only"]));
    lists.push(await git(root, ["diff", "--name-only", "--cached"]));
  }
  const files = new Set<string>();
  for (const list of lists) {
    for (const line of list.split("\n")) {
      const file = line.trim().replaceAll("\\", "/");
      if (file !== "") files.add(file);
    }
  }
  return [...files].sort();
}

interface RemovedHit {
  readonly id: string;
  readonly file: string;
  readonly line: number;
}

async function removedReferences(
  root: string,
  base: string,
  committedOnly: boolean,
): Promise<RemovedHit[]> {
  const args = ["diff", "-U0", `${base}...HEAD`];
  const diffs = [await git(root, args)];
  if (!committedOnly) {
    diffs.push(await git(root, ["diff", "-U0"]));
    diffs.push(await git(root, ["diff", "-U0", "--cached"]));
  }
  return diffs.flatMap(parseRemovedIds);
}

function parseRemovedIds(diff: string): RemovedHit[] {
  const hits: RemovedHit[] = [];
  let from = "";
  let file = "";
  let oldLine = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      from = "";
      file = "";
      oldLine = 0;
      continue;
    }
    if (line.startsWith("--- ")) {
      from = diffPath(line.slice(4));
      oldLine = 0;
      continue;
    }
    if (line.startsWith("+++ ")) {
      const to = diffPath(line.slice(4));
      file = to === "/dev/null" ? from : to;
      continue;
    }
    const hunk = /^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/.exec(line);
    if (hunk?.[1]) {
      oldLine = Number(hunk[1]);
      continue;
    }
    if (line.startsWith("\\")) continue;
    if (line.startsWith("+")) continue;
    if (!line.startsWith("-")) {
      if (line.startsWith(" ") && oldLine > 0) oldLine += 1;
      continue;
    }
    if (file !== "" && file !== "/dev/null" && oldLine > 0) {
      for (const id of idsInLine(line.slice(1))) {
        hits.push({ id, file, line: oldLine });
      }
    }
    if (oldLine > 0) oldLine += 1;
  }
  return hits;
}

function diffPath(raw: string): string {
  const path = raw.trim().replaceAll("\\", "/");
  if (path === "/dev/null") return path;
  if (path.startsWith("b/") || path.startsWith("a/")) return path.slice(2);
  return path;
}

function idsInLine(line: string): string[] {
  const ids: string[] = [];
  const patterns = [
    /data-help\s*=\s*"([^"]+)"/g,
    /data-help\s*=\s*'([^']+)'/g,
    /data-help\s*=\s*\{[`"']([^`"']+)[`"']\}/g,
    /setAttribute\(\s*["']data-help["']\s*,\s*["']([^"']+)["']/g,
    /dataset\.help\s*=\s*["']([^"']+)["']/g,
    /dataset\[\s*["']help["']\s*\]\s*=\s*["']([^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of line.matchAll(pattern)) {
      const id = match[1];
      if (id) ids.push(id);
    }
  }
  return ids;
}

function git(root: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      [...args],
      { cwd: root, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          const detail = stderr.trim() || errorMessage(error);
          reject(new CliError(`git ${args.join(" ")} failed: ${detail}`));
          return;
        }
        resolve(String(stdout));
      },
    );
  });
}

function reviewCount(report: FreshnessReport): number {
  return report.reviews.length + report.removed.length + report.stale.length;
}

function formatFreshness(
  report: FreshnessReport,
  options: { readonly format: OutputFormat; readonly color: boolean },
): string {
  if (options.format === "json") return jsonText(report);
  if (options.format === "github") return githubFreshness(report);
  return textFreshness(report, options.color);
}

function textFreshness(report: FreshnessReport, color: boolean): string {
  const lines: string[] = [`Base ${report.base}`];
  if (report.reviews.length === 0) {
    lines.push("Review this help text  0");
  } else {
    lines.push(`Review this help text  ${String(report.reviews.length)}`);
    for (const review of report.reviews) {
      lines.push(
        `  ${review.id}  ${review.title}  ${review.owner}  ${review.since}  ${review.files.map((item) => item.file).join(", ")}`,
      );
    }
  }
  lines.push(`Possibly unused  ${String(report.removed.length)}`);
  for (const item of report.removed) {
    lines.push(`  ${item.id}  ${item.file}`);
  }
  if (report.stale.length > 0) {
    lines.push(`Stale entries  ${String(report.stale.length)}`);
    for (const item of report.stale) {
      lines.push(`  ${item.id}  ${item.title}  ${item.since}`);
    }
  }
  const count = reviewCount(report);
  if (count === 0) {
    lines.push("Passed");
  } else if (report.failOnReview) {
    lines.push(
      paint(`Failed: ${String(count)} items need review`, "red", color),
    );
  } else {
    lines.push(`${String(count)} items need review`);
  }
  return lines.join("\n");
}

function githubFreshness(report: FreshnessReport): string {
  const lines: string[] = [];
  for (const review of report.reviews) {
    for (const location of review.files) {
      lines.push(
        annotation(
          "warning",
          `Review this help text: ${review.id} (${review.title})`,
          location,
        ),
      );
    }
  }
  for (const item of report.removed) {
    lines.push(
      annotation("warning", `Possibly unused help id "${item.id}"`, {
        file: item.file,
        line: item.line,
      }),
    );
  }
  for (const item of report.stale) {
    lines.push(
      annotation(
        "warning",
        `Stale help entry "${item.id}" since ${item.since}`,
        { line: 1 },
      ),
    );
  }
  return lines.join("\n");
}
