import { plainText } from "./markdown.js";
import type { HelpArticle, HelpEntry } from "./types.js";

/**
 * One search hit, either an article or a help entry.
 * @experimental
 */
export type SearchResult =
  | { kind: "article"; article: HelpArticle; score: number }
  | { kind: "entry"; entry: HelpEntry; score: number };

type Specificity = readonly [number, number, number];

interface Placement {
  readonly rank: 0 | 1 | 2;
  readonly specificity: Specificity;
}

interface FieldWords {
  readonly weight: number;
  readonly words: readonly string[];
}

const LOWEST: Specificity = [-1, -1, -1];

/** True when `pathname` matches a route pattern, segment by segment. */
export function routeMatches(pattern: string, pathname: string): boolean {
  return matchSegments(segments(pattern), 0, segments(pathname), 0);
}

/**
 * Title, summary, and every block's text, with Markdown markers removed.
 * @internal Not covered by semver.
 */
export function articleText(article: HelpArticle): string {
  const parts = [article.title, article.summary];
  for (const block of article.body) {
    if (typeof block === "string") parts.push(block);
    else if ("heading" in block) parts.push(block.heading);
    else if ("list" in block) parts.push(...block.list);
    else parts.push(...block.steps);
  }
  return joinPlain(parts);
}

/**
 * Title, summary, keywords, description, and item text, with markers removed.
 * @internal Not covered by semver.
 */
export function entryText(entry: HelpEntry): string {
  const parts = [entry.title, entry.summary];
  if (entry.keywords) parts.push(...entry.keywords);
  if (entry.description) parts.push(entry.description);
  if (entry.items) {
    for (const item of entry.items) parts.push(item.title, item.summary);
  }
  return joinPlain(parts);
}

/**
 * Searches articles and entries. An empty query lists articles by route rank.
 * @experimental
 */
export function searchHelp(
  query: string,
  scope: {
    readonly articles: readonly HelpArticle[];
    readonly entries?: readonly HelpEntry[];
    readonly pathname: string;
    readonly onScreenIds?: readonly string[];
  },
): SearchResult[] {
  const terms = normalizeWords(query);
  if (terms.length === 0) {
    return scope.articles
      .map((article, index) => ({
        article,
        index,
        ...placement(article, scope.pathname),
      }))
      .sort((left, right) => comparePlaced(left, right))
      .map(({ article }) => ({ kind: "article", article, score: 0 }));
  }

  const onScreen = new Set(scope.onScreenIds ?? []);
  const results: RankedHit[] = [];
  for (let index = 0; index < scope.articles.length; index += 1) {
    const article = scope.articles[index];
    if (!article) continue;
    const score = scoreFields(terms, articleFields(article));
    if (score === undefined) continue;
    results.push({
      kind: "article",
      article,
      score,
      index,
      rank: placement(article, scope.pathname).rank,
    });
  }
  const entries = scope.entries ?? [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (!entry) continue;
    const score = scoreFields(terms, entryFields(entry));
    if (score === undefined) continue;
    results.push({
      kind: "entry",
      entry,
      score,
      index,
      rank: onScreen.has(entry.id) ? 0 : 2,
    });
  }

  results.sort((left, right) => compareHits(left, right));
  return results.map((hit) => {
    if (hit.kind === "article")
      return { kind: "article", article: hit.article, score: hit.score };
    return { kind: "entry", entry: hit.entry, score: hit.score };
  });
}

/** Articles at the best route rank when that rank is written for this page or area. */
export function articlesForRoute(
  articles: readonly HelpArticle[],
  pathname: string,
): HelpArticle[] {
  if (articles.length === 0) return [];
  const placed = articles.map((article, index) => ({
    article,
    index,
    ...placement(article, pathname),
  }));
  const bestRank = Math.min(...placed.map((item) => item.rank));
  if (bestRank > 1) return [];
  return placed
    .filter((item) => item.rank === bestRank)
    .sort((left, right) => comparePlaced(left, right))
    .map((item) => item.article);
}

/**
 * Groups articles by `group`, using the default label when `group` is missing.
 * @experimental
 */
export function groupArticles(
  articles: readonly HelpArticle[],
  t: (
    key: string,
    params?: Readonly<Record<string, string | number>>,
  ) => string,
): { group: string; items: { article: HelpArticle; label: string }[] }[] {
  const groups: {
    group: string;
    items: { article: HelpArticle; label: string }[];
  }[] = [];
  const indexByName = new Map<string, number>();
  for (const article of articles) {
    const group =
      article.group === undefined ? t("group.default") : article.group;
    let index = indexByName.get(group);
    if (index === undefined) {
      index = groups.length;
      indexByName.set(group, index);
      groups.push({ group, items: [] });
    }
    const bucket = groups[index];
    if (!bucket) continue;
    const label = article.title === group ? t("group.overview") : article.title;
    bucket.items.push({ article, label });
  }
  return groups;
}

type RankedHit =
  | {
      kind: "article";
      article: HelpArticle;
      score: number;
      index: number;
      rank: number;
    }
  | {
      kind: "entry";
      entry: HelpEntry;
      score: number;
      index: number;
      rank: number;
    };

function comparePlaced(
  left: { index: number; rank: number; specificity: Specificity },
  right: { index: number; rank: number; specificity: Specificity },
): number {
  if (left.rank !== right.rank) return left.rank - right.rank;
  const specificity = compareSpecificity(left.specificity, right.specificity);
  if (specificity !== 0) return specificity;
  return left.index - right.index;
}

function compareHits(left: RankedHit, right: RankedHit): number {
  if (left.rank !== right.rank) return left.rank - right.rank;
  if (left.score !== right.score) return right.score - left.score;
  if (left.kind !== right.kind) return left.kind === "article" ? -1 : 1;
  return left.index - right.index;
}

function placement(article: HelpArticle, pathname: string): Placement {
  let best: Placement = { rank: 2, specificity: LOWEST };
  for (const route of article.routes ?? []) {
    if (routeMatches(route, pathname)) {
      best = prefer(best, { rank: 0, specificity: routeSpecificity(route) });
      continue;
    }
    if (areaMatch(route, pathname)) {
      best = prefer(best, { rank: 1, specificity: routeSpecificity(route) });
    }
  }
  return best;
}

function prefer(current: Placement, next: Placement): Placement {
  if (next.rank !== current.rank)
    return next.rank < current.rank ? next : current;
  return compareSpecificity(next.specificity, current.specificity) < 0
    ? next
    : current;
}

function compareSpecificity(left: Specificity, right: Specificity): number {
  for (let index = 0; index < left.length; index += 1) {
    const difference = (right[index] ?? 0) - (left[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

function routeSpecificity(pattern: string): Specificity {
  const parts = segments(pattern);
  let stars = 0;
  let nonTrailing = 0;
  for (let index = 0; index < parts.length; index += 1) {
    if (parts[index] !== "*") continue;
    stars += 1;
    if (index !== parts.length - 1) nonTrailing = 1;
  }
  return [parts.length - stars, -stars, nonTrailing];
}

function areaMatch(pattern: string, pathname: string): boolean {
  const prefix = staticPrefix(pattern);
  if (prefix.length <= 1) return false;
  return normalizePathname(pathname).startsWith(`${prefix}/`);
}

function staticPrefix(pattern: string): string {
  const parts = segments(pattern);
  const star = parts.indexOf("*");
  const prefix = star === -1 ? parts : parts.slice(0, star);
  if (prefix.length === 0) return "/";
  return `/${prefix.join("/")}`;
}

function matchSegments(
  expected: readonly string[],
  expectedIndex: number,
  actual: readonly string[],
  actualIndex: number,
): boolean {
  if (expectedIndex === expected.length) return actualIndex === actual.length;
  const part = expected[expectedIndex];
  if (part !== "*") {
    if (actual[actualIndex] !== part) return false;
    return matchSegments(expected, expectedIndex + 1, actual, actualIndex + 1);
  }
  if (expectedIndex === expected.length - 1) {
    if (actualIndex >= actual.length) return false;
    for (let cursor = actualIndex; cursor < actual.length; cursor += 1) {
      if ((actual[cursor] ?? "").length === 0) return false;
    }
    return true;
  }
  const one = actual[actualIndex];
  if (one === undefined || one.length === 0) return false;
  return matchSegments(expected, expectedIndex + 1, actual, actualIndex + 1);
}

function segments(path: string): string[] {
  const stripped = stripOneTrailingSlash(stripQueryHash(path));
  if (stripped === "" || stripped === "/") return [];
  const body = stripped.startsWith("/") ? stripped.slice(1) : stripped;
  return body.split("/");
}

function normalizePathname(pathname: string): string {
  const stripped = stripOneTrailingSlash(stripQueryHash(pathname));
  if (stripped === "" || stripped === "/") return "/";
  return stripped.startsWith("/") ? stripped : `/${stripped}`;
}

function stripQueryHash(pathname: string): string {
  const query = pathname.indexOf("?");
  const hash = pathname.indexOf("#");
  let end = pathname.length;
  if (query !== -1) end = Math.min(end, query);
  if (hash !== -1) end = Math.min(end, hash);
  return pathname.slice(0, end);
}

function stripOneTrailingSlash(path: string): string {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

function articleFields(article: HelpArticle): FieldWords[] {
  const fields: FieldWords[] = [
    { weight: 8, words: normalizeWords(article.title) },
    { weight: 4, words: normalizeWords(article.summary) },
  ];
  for (const block of article.body) {
    if (typeof block === "string") {
      fields.push({ weight: 1, words: normalizeWords(block) });
      continue;
    }
    if ("heading" in block) {
      fields.push({ weight: 3, words: normalizeWords(block.heading) });
      continue;
    }
    if ("list" in block) {
      for (const item of block.list)
        fields.push({ weight: 1, words: normalizeWords(item) });
      continue;
    }
    for (const item of block.steps)
      fields.push({ weight: 1, words: normalizeWords(item) });
  }
  return fields;
}

function entryFields(entry: HelpEntry): FieldWords[] {
  const fields: FieldWords[] = [
    { weight: 8, words: normalizeWords(entry.title) },
    { weight: 4, words: normalizeWords(entry.summary) },
  ];
  for (const keyword of entry.keywords ?? []) {
    fields.push({ weight: 6, words: normalizeWords(keyword) });
  }
  if (entry.description)
    fields.push({ weight: 1, words: normalizeWords(entry.description) });
  for (const item of entry.items ?? []) {
    fields.push({ weight: 1, words: normalizeWords(item.title) });
    fields.push({ weight: 1, words: normalizeWords(item.summary) });
  }
  return fields;
}

function scoreFields(
  terms: readonly string[],
  fields: readonly FieldWords[],
): number | undefined {
  let total = 0;
  for (const term of terms) {
    let best = 0;
    for (const field of fields) {
      for (const word of field.words) {
        const score = field.weight * matchQuality(term, word);
        if (score > best) best = score;
      }
    }
    if (best === 0) return undefined;
    total += best;
  }
  return total;
}

function matchQuality(term: string, word: string): number {
  if (word.startsWith(term)) return 1;
  if (word.includes(term)) return 0.5;
  if (term.length >= 5 && isOneEdit(term, word)) return 0.25;
  return 0;
}

function isOneEdit(left: string, right: string): boolean {
  const difference = left.length - right.length;
  if (difference < -1 || difference > 1 || left === right) return false;
  if (left.length === right.length) {
    let mismatches = 0;
    for (let index = 0; index < left.length; index += 1) {
      if (left.charAt(index) !== right.charAt(index)) mismatches += 1;
      if (mismatches > 2) return false;
    }
    if (mismatches === 1) return true;
    if (mismatches === 2) return isTransposition(left, right);
    return false;
  }

  const shorter = left.length < right.length ? left : right;
  const longer = left.length < right.length ? right : left;
  let shortIndex = 0;
  let longIndex = 0;
  let skipped = false;
  while (shortIndex < shorter.length) {
    if (shorter.charAt(shortIndex) === longer.charAt(longIndex)) {
      shortIndex += 1;
      longIndex += 1;
      continue;
    }
    if (skipped) return false;
    skipped = true;
    longIndex += 1;
  }
  return true;
}

function isTransposition(left: string, right: string): boolean {
  for (let index = 0; index < left.length - 1; index += 1) {
    if (left.charAt(index) === right.charAt(index)) continue;
    return (
      left.charAt(index) === right.charAt(index + 1) &&
      left.charAt(index + 1) === right.charAt(index) &&
      left.slice(index + 2) === right.slice(index + 2)
    );
  }
  return false;
}

function normalizeWords(text: string): string[] {
  const plain = plainText(text)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
  return plain.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);
}

function joinPlain(parts: readonly string[]): string {
  return parts
    .map((part) => plainText(part))
    .filter((part) => part.length > 0)
    .join(" ");
}
