import type { HelpContentProvider } from "./providers.js";
import type { HelpRegistry } from "./registry.js";
import type { HelpEntry, HelpIssue } from "./types.js";

const VERSION =
  /^(\d+(?:\.\d+)*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

interface ParsedVersion {
  readonly parts: readonly number[];
  readonly pre: readonly string[] | undefined;
}

/** Follows `replacedBy` and returns the entry whose text the UI should show. */
export function resolveEntry(
  provider: HelpContentProvider,
  id: string,
  locale?: string,
): {
  entry: HelpEntry | undefined;
  requestedId: string;
  replaced: boolean;
} {
  const seen = new Set<string>([id]);
  let entry = provider.get(id, locale);
  if (!entry) return { entry: undefined, requestedId: id, replaced: false };

  let replaced = false;
  for (let hop = 0; hop < 10; hop += 1) {
    const nextId = replacementId(entry);
    if (nextId === undefined || seen.has(nextId)) break;
    const next = provider.get(nextId, locale);
    if (!next) break;
    seen.add(nextId);
    entry = next;
    replaced = true;
  }
  return { entry, requestedId: id, replaced };
}

/** Warns for each tagged id whose entry is deprecated. */
export function deprecationIssues(
  registry: HelpRegistry,
  taggedIds: Iterable<string>,
): HelpIssue[] {
  const issues: HelpIssue[] = [];
  const seen = new Set<string>();
  for (const id of taggedIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const entry = registry.get(id);
    if (!entry?.deprecated) continue;
    const replacement = replacementId(entry);
    const message = replacement
      ? `${id} is deprecated; use ${replacement} instead.`
      : `${id} is deprecated.`;
    issues.push(
      Object.freeze({
        severity: "warning",
        code: "deprecated-in-use",
        id,
        message,
      }),
    );
  }
  return issues;
}

/**
 * Entries whose `since` is missing, unparseable, or older than `appVersion`.
 * @experimental
 */
export function staleEntries(
  registry: HelpRegistry,
  appVersion: string,
): HelpEntry[] {
  const app = parseVersion(appVersion);
  return registry.entries().filter((entry) => isStale(entry, app));
}

function isStale(entry: HelpEntry, app: ParsedVersion | undefined): boolean {
  if (entry.since === undefined || app === undefined) return true;
  const since = parseVersion(entry.since);
  if (since === undefined) return true;
  return compareVersions(since, app) < 0;
}

function replacementId(entry: HelpEntry): string | undefined {
  if (
    typeof entry.deprecated === "object" &&
    typeof entry.deprecated.replacedBy === "string"
  ) {
    return entry.deprecated.replacedBy;
  }
  return undefined;
}

function parseVersion(input: string): ParsedVersion | undefined {
  const match = VERSION.exec(input);
  const core = match?.[1];
  if (!core) return undefined;
  return {
    parts: core.split(".").map((part) => Number(part)),
    pre: match[2]?.split("."),
  };
}

function compareVersions(left: ParsedVersion, right: ParsedVersion): number {
  const length = Math.max(left.parts.length, right.parts.length);
  for (let index = 0; index < length; index += 1) {
    const leftPart = left.parts[index] ?? 0;
    const rightPart = right.parts[index] ?? 0;
    if (leftPart !== rightPart) return leftPart < rightPart ? -1 : 1;
  }

  const leftPre = left.pre;
  const rightPre = right.pre;
  if (leftPre === undefined && rightPre === undefined) return 0;
  if (leftPre !== undefined && rightPre === undefined) return -1;
  if (leftPre === undefined || rightPre === undefined) return 1;

  const preLength = Math.max(leftPre.length, rightPre.length);
  for (let index = 0; index < preLength; index += 1) {
    const leftId = leftPre[index];
    const rightId = rightPre[index];
    if (leftId === undefined) return -1;
    if (rightId === undefined) return 1;
    const compared = compareIdentifier(leftId, rightId);
    if (compared !== 0) return compared;
  }
  return 0;
}

function compareIdentifier(left: string, right: string): number {
  const leftNumber = /^\d+$/.test(left);
  const rightNumber = /^\d+$/.test(right);
  if (leftNumber && rightNumber) {
    const delta = Number(left) - Number(right);
    if (delta === 0) return 0;
    return delta < 0 ? -1 : 1;
  }
  if (leftNumber !== rightNumber) return leftNumber ? -1 : 1;
  if (left === right) return 0;
  return left < right ? -1 : 1;
}
