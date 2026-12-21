import type { HelpBlock } from "./types.js";

const ESCAPES = new Set(["*", "`", "[", "]", "(", ")", "\\"]);
// Two different origins. A link is internal only when it stays on both.
const BASE_A = "https://a/";
const BASE_B = "http://b/";

/**
 * One inline run of help text. Renderers must turn these into text nodes.
 * @internal Not covered by semver.
 */
export type Inline =
  | { type: "text"; value: string }
  | { type: "strong"; children: Inline[] }
  | { type: "code"; value: string }
  | { type: "link"; href: string; external: boolean; children: Inline[] };

/**
 * One block produced from the Markdown subset or an article body.
 * @internal Not covered by semver.
 */
export type Block =
  | { type: "paragraph"; children: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "heading"; children: Inline[] };

interface ParseMode {
  readonly end: "eof" | "strong" | "label";
  readonly allowLink: boolean;
}

interface ReadResult {
  readonly tokens: readonly Inline[];
  readonly pos: number;
  readonly closed: boolean;
}

/**
 * Parses inline bold, code, and links into tokens.
 * @internal Not covered by semver.
 */
export function parseInline(text: string): Inline[] {
  return [...readInline(text, 0, { end: "eof", allowLink: true }).tokens];
}

// Numeric references and the named ones that spell out a scheme (`&colon;`)
// or get stripped by URL parsing (`&Tab;`, `&NewLine;`).
function decodeCharRefs(value: string): string {
  return value.replace(
    /&(?:#(x?)([0-9a-f]+)|(colon|tab|newline));/gi,
    (match, hex: string, digits: string, name?: string) => {
      const named = name?.toLowerCase();
      if (named) return named === "colon" ? ":" : named === "tab" ? "\t" : "\n";
      const code = Number.parseInt(digits, hex ? 16 : 10);
      if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return match;
      return String.fromCodePoint(code);
    },
  );
}

function hrefKept(raw: string): { href: string; external: boolean } | null {
  for (const char of raw) {
    const code = char.codePointAt(0) ?? 0;
    // URL parsing strips tabs and newlines, so `java\tscript:` would become `javascript:`.
    if (code <= 0x1f || code === 0x7f || char === "\\" || /\s/u.test(char)) {
      return null;
    }
  }
  if (raw.startsWith("//")) return null;

  let parsed: URL;
  let other: URL;
  try {
    parsed = new URL(raw, BASE_A);
    other = new URL(raw, BASE_B);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (other.protocol !== "http:" && other.protocol !== "https:") return null;

  const internal =
    parsed.origin === new URL(BASE_A).origin &&
    other.origin === new URL(BASE_B).origin;
  return { href: raw, external: !internal };
}

/**
 * Allows http(s) and relative URLs. Rejects other schemes, control
 * characters, any raw backslash (URL parsing turns `\` into `/`), and a
 * destination whose HTML character references decode into one of those.
 * A link is internal only when it stays on the base origin for both an
 * https and an http base. Anything that can resolve to another host is
 * external.
 */
export function safeHref(
  raw: string,
): { href: string; external: boolean } | null {
  const decoded = decodeCharRefs(raw);
  if (decoded !== raw && !hrefKept(decoded)) return null;
  return hrefKept(raw);
}

/**
 * Parses paragraphs and lists. Single newlines inside a paragraph become a space.
 * @internal Not covered by semver.
 */
export function parseMarkdown(text: string): Block[] {
  const lines = text.split(/\r?\n/);
  const blocks: Block[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? "";
    if (isBlank(line)) {
      index += 1;
      continue;
    }
    const marker = listMarker(line);
    if (marker) {
      const ordered = marker.ordered;
      const items: Inline[][] = [];
      while (index < lines.length) {
        const current = lines[index] ?? "";
        if (isBlank(current)) break;
        const item = listMarker(current);
        if (!item || item.ordered !== ordered) break;
        items.push(parseInline(item.content));
        index += 1;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length) {
      const current = lines[index] ?? "";
      if (isBlank(current) || listMarker(current)) break;
      paragraph.push(current);
      index += 1;
    }
    blocks.push({
      type: "paragraph",
      children: parseInline(paragraph.join(" ")),
    });
  }
  return blocks;
}

/**
 * Turns an article body into blocks. Headings come only from `{ heading }`.
 * @internal Not covered by semver.
 */
export function blocksFromHelp(body: readonly HelpBlock[]): Block[] {
  const blocks: Block[] = [];
  for (const block of body) {
    if (typeof block === "string") {
      blocks.push(...parseMarkdown(block));
      continue;
    }
    if ("heading" in block) {
      blocks.push({ type: "heading", children: parseInline(block.heading) });
      continue;
    }
    if ("list" in block) {
      blocks.push({
        type: "list",
        ordered: false,
        items: block.list.map((item) => parseInline(item)),
      });
      continue;
    }
    blocks.push({
      type: "list",
      ordered: true,
      items: block.steps.map((item) => parseInline(item)),
    });
  }
  return blocks;
}

/**
 * Readable text with Markdown markers removed, for search and announcements.
 * @internal Not covered by semver.
 */
export function plainText(text: string): string {
  const parts: string[] = [];
  for (const block of parseMarkdown(text)) {
    if (block.type === "list") {
      for (const item of block.items) {
        const value = inlinePlain(item);
        if (value.length > 0) parts.push(value);
      }
      continue;
    }
    const value = inlinePlain(block.children);
    if (value.length > 0) parts.push(value);
  }
  return parts.join(" ");
}

function readInline(text: string, start: number, mode: ParseMode): ReadResult {
  const tokens: Inline[] = [];
  let buffer = "";
  let index = start;

  const flush = (): void => {
    if (buffer.length === 0) return;
    tokens.push({ type: "text", value: buffer });
    buffer = "";
  };

  while (index < text.length) {
    const current = text.charAt(index);
    const next = text.charAt(index + 1);

    if (current === "\\" && ESCAPES.has(next)) {
      buffer += next;
      index += 2;
      continue;
    }

    if (current === "`") {
      const close = text.indexOf("`", index + 1);
      if (close === -1 || close === index + 1) {
        buffer += "`";
        index += 1;
        continue;
      }
      flush();
      tokens.push({ type: "code", value: text.slice(index + 1, close) });
      index = close + 1;
      continue;
    }

    if (mode.end === "label" && current === "]") {
      flush();
      return { tokens: mergeText(tokens), pos: index, closed: true };
    }

    if (mode.end === "strong" && current === "*" && next === "*") {
      flush();
      return { tokens: mergeText(tokens), pos: index + 2, closed: true };
    }

    if (mode.end !== "strong" && current === "*" && next === "*") {
      const inner = readInline(text, index + 2, {
        end: "strong",
        allowLink: mode.allowLink,
      });
      if (inner.closed && inner.tokens.length > 0) {
        flush();
        tokens.push({ type: "strong", children: [...inner.tokens] });
        index = inner.pos;
        continue;
      }
      buffer += "**";
      index += 2;
      continue;
    }

    if (mode.allowLink && current === "[") {
      const consumed = consumeLink(text, index, tokens, flush);
      if (consumed !== undefined) {
        index = consumed;
        continue;
      }
      buffer += "[";
      index += 1;
      continue;
    }

    buffer += current;
    index += 1;
  }

  flush();
  return { tokens: mergeText(tokens), pos: index, closed: false };
}

function consumeLink(
  text: string,
  index: number,
  tokens: Inline[],
  flush: () => void,
): number | undefined {
  const label = readInline(text, index + 1, { end: "label", allowLink: false });
  const hrefStart = label.pos + 1;
  if (
    !label.closed ||
    label.tokens.length === 0 ||
    text.charAt(label.pos) !== "]" ||
    text.charAt(hrefStart) !== "("
  ) {
    return undefined;
  }
  const href = readHref(text, hrefStart + 1);
  if (!href) return undefined;
  const safe = safeHref(href.value);
  flush();
  if (safe) {
    tokens.push({
      type: "link",
      href: safe.href,
      external: safe.external,
      children: [...label.tokens],
    });
  } else {
    tokens.push(...label.tokens);
  }
  return href.pos;
}

function readHref(
  text: string,
  start: number,
): { value: string; pos: number } | undefined {
  let value = "";
  let index = start;
  let depth = 0;
  while (index < text.length) {
    const current = text.charAt(index);
    const next = text.charAt(index + 1);
    if (current === "\\" && ESCAPES.has(next)) {
      value += next;
      index += 2;
      continue;
    }
    if (current === "(") {
      depth += 1;
      value += current;
      index += 1;
      continue;
    }
    if (current === ")") {
      if (depth === 0) return { value, pos: index + 1 };
      depth -= 1;
      value += current;
      index += 1;
      continue;
    }
    value += current;
    index += 1;
  }
  return undefined;
}

function mergeText(tokens: readonly Inline[]): Inline[] {
  const merged: Inline[] = [];
  for (const token of tokens) {
    const previous = merged.at(-1);
    if (token.type === "text" && previous?.type === "text") {
      merged[merged.length - 1] = {
        type: "text",
        value: previous.value + token.value,
      };
      continue;
    }
    merged.push(token);
  }
  return merged;
}

function inlinePlain(nodes: readonly Inline[]): string {
  let text = "";
  for (const node of nodes) {
    if (node.type === "text" || node.type === "code") text += node.value;
    else text += inlinePlain(node.children);
  }
  return text;
}

function listMarker(
  line: string,
): { ordered: boolean; content: string } | undefined {
  const ordered = /^(\d+)\. /.exec(line);
  if (ordered?.[0])
    return { ordered: true, content: line.slice(ordered[0].length) };
  const bullet = /^[-*] /.exec(line);
  if (bullet?.[0])
    return { ordered: false, content: line.slice(bullet[0].length) };
  return undefined;
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}
