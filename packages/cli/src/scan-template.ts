import { extname } from "node:path";
import { positionAt } from "./position.js";
import { type ScriptLang, scanJs } from "./scan-js.js";
import {
  emptyAcc,
  freezeScan,
  type IgnoreSite,
  mergeScan,
  type ProjectScan,
  type ScanAcc,
  type SourceLocation,
} from "./scan-types.js";

interface Region {
  readonly start: number;
  readonly end: number;
}

interface ScriptBlock {
  readonly attrs: string;
  readonly contentStart: number;
  readonly contentEnd: number;
}

/** Scans Vue, Svelte, HTML, and Astro templates, plus their script blocks. */
export function scanTemplate(file: string, source: string): ProjectScan {
  const acc = emptyAcc(file, source, 0);
  const masked: Region[] = [];
  if (extname(file).toLowerCase() === ".astro") {
    const front = astroFrontmatter(source);
    if (front) {
      masked.push(front);
      mergeScan(
        acc,
        scanJs(
          file,
          source.slice(front.start, front.end),
          source,
          front.start,
          "ts",
        ),
      );
    }
  }
  for (const block of findBlocks(source, "script")) {
    masked.push({ start: block.contentStart, end: block.contentEnd });
    if (!scriptIsJavaScript(block.attrs)) continue;
    const code = source.slice(block.contentStart, block.contentEnd);
    if (code.trim() === "") continue;
    mergeScan(
      acc,
      scanJs(file, code, source, block.contentStart, scriptLang(block.attrs)),
    );
  }
  for (const block of findBlocks(source, "style")) {
    masked.push({ start: block.contentStart, end: block.contentEnd });
  }
  scanTags(blank(source, masked), source, acc);
  return freezeScan(acc);
}

function astroFrontmatter(source: string): Region | undefined {
  if (!source.startsWith("---")) return undefined;
  const end = source.indexOf("\n---", 3);
  if (end < 0) return undefined;
  return { start: 4, end };
}

function findBlocks(source: string, tag: "script" | "style"): ScriptBlock[] {
  const blocks: ScriptBlock[] = [];
  const lower = source.toLowerCase();
  const open = `<${tag}`;
  let index = 0;
  while (index < source.length) {
    const start = lower.indexOf(open, index);
    if (start < 0) break;
    const boundary = lower[start + open.length] ?? "";
    if (
      boundary !== "" &&
      boundary !== ">" &&
      boundary !== "/" &&
      !/\s/.test(boundary)
    ) {
      index = start + open.length;
      continue;
    }
    const openEnd = tagClose(source, start);
    if (openEnd === undefined) break;
    const close = lower.indexOf(`</${tag}`, openEnd);
    if (close < 0) break;
    blocks.push({
      attrs: source.slice(start + open.length, openEnd - 1),
      contentStart: openEnd,
      contentEnd: close,
    });
    index = close + tag.length + 2;
  }
  return blocks;
}

function scriptIsJavaScript(attrs: string): boolean {
  const type = quotedAttr(attrs, "type");
  if (type === undefined) return true;
  return (
    type === "module" ||
    type === "text/javascript" ||
    type === "application/javascript"
  );
}

function scriptLang(attrs: string): ScriptLang {
  const lang = quotedAttr(attrs, "lang")?.toLowerCase();
  if (lang === "ts" || lang === "tsx" || lang === "js" || lang === "jsx") {
    return lang;
  }
  if (lang === "typescript") return "ts";
  return "js";
}

function quotedAttr(attrs: string, name: string): string | undefined {
  const match = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    "i",
  ).exec(attrs);
  return match?.[1] ?? match?.[2];
}

function scanTags(masked: string, original: string, acc: ScanAcc): void {
  let index = 0;
  while (index < masked.length) {
    const start = masked.indexOf("<", index);
    if (start < 0) break;
    if (masked.startsWith("<!--", start)) {
      const end = masked.indexOf("-->", start + 4);
      index = end < 0 ? masked.length : end + 3;
      continue;
    }
    const next = masked[start + 1] ?? "";
    if (next === "/" || next === "!" || next === "?" || next === "<") {
      const end = masked.indexOf(">", start + 2);
      index = end < 0 ? masked.length : end + 1;
      continue;
    }
    const end = tagClose(masked, start);
    if (end === undefined) break;
    readAttributes(masked.slice(start, end), start, original, acc);
    index = end;
  }
}

function readAttributes(
  body: string,
  base: number,
  original: string,
  acc: ScanAcc,
): void {
  let quote: '"' | "'" | "`" | null = null;
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index] ?? "";
    if (quote) {
      if (char === "\\") {
        index += 1;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (!body.startsWith("data-help", index)) continue;
    const ignore = body.startsWith("data-help-ignore", index);
    const nameLength = ignore ? "data-help-ignore".length : "data-help".length;
    const next = body[index + nameLength] ?? "";
    if (/[A-Za-z0-9_-]/.test(next)) continue;
    const prev = body[index - 1] ?? "";
    if (prev !== "" && !/\s/.test(prev) && prev !== ":") continue;
    const bound = prev === ":";
    const parsed = readValue(body, index + nameLength);
    const at = locate(original, base + index, acc.file);
    if (ignore) {
      acc.ignores.push(ignoreSite(at, parsed));
    } else {
      const id = helpId(bound, parsed);
      if (id === undefined) acc.dynamicRefs.push(at);
      else acc.staticRefs.push({ id, ...at });
    }
    index = Math.max(index, (parsed?.end ?? index + nameLength) - 1);
  }
}

interface ParsedValue {
  readonly kind: "quoted" | "braces" | "unquoted";
  readonly raw: string;
  readonly end: number;
}

function helpId(
  bound: boolean,
  parsed: ParsedValue | undefined,
): string | undefined {
  if (!parsed) return undefined;
  if (parsed.kind === "quoted" && !bound) return parsed.raw;
  if (parsed.kind === "unquoted" && !bound) return parsed.raw;
  return boundLiteral(parsed.raw);
}

function ignoreSite(
  at: SourceLocation,
  parsed: ParsedValue | undefined,
): IgnoreSite {
  if (!parsed) return at;
  const id =
    parsed.kind === "braces" || parsed.kind === "quoted"
      ? (boundLiteral(parsed.raw) ??
        (parsed.kind === "quoted" ? parsed.raw : undefined))
      : parsed.raw;
  if (id === undefined || id === "") return at;
  return { ...at, id };
}

function boundLiteral(raw: string): string | undefined {
  const expr = raw.trim();
  if (expr.length < 2) return undefined;
  const quote = expr[0];
  if (
    (quote === '"' || quote === "'" || quote === "`") &&
    expr.endsWith(quote) &&
    !expr.slice(1, -1).includes(quote) &&
    (quote !== "`" || !expr.includes("${"))
  ) {
    return expr.slice(1, -1);
  }
  return undefined;
}

function readValue(body: string, from: number): ParsedValue | undefined {
  let index = from;
  while (/\s/.test(body[index] ?? "")) index += 1;
  if (body[index] !== "=") return undefined;
  index += 1;
  while (/\s/.test(body[index] ?? "")) index += 1;
  const char = body[index] ?? "";
  if (char === '"' || char === "'") {
    const read = readQuoted(body, index);
    if (!read) return undefined;
    return { kind: "quoted", raw: read.value, end: read.end };
  }
  if (char === "{") {
    const read = readBraces(body, index);
    if (!read) return undefined;
    return { kind: "braces", raw: read.value, end: read.end };
  }
  const start = index;
  while (index < body.length && !/[\s>/]/.test(body[index] ?? "")) index += 1;
  if (index === start) return undefined;
  return { kind: "unquoted", raw: body.slice(start, index), end: index };
}

function readQuoted(
  source: string,
  start: number,
): { value: string; end: number } | undefined {
  const quote = source[start];
  if (quote !== '"' && quote !== "'") return undefined;
  let value = "";
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index] ?? "";
    if (char === "\\") {
      value += source[index + 1] ?? "";
      index += 1;
      continue;
    }
    if (char === quote) return { value, end: index + 1 };
    value += char;
  }
  return undefined;
}

function readBraces(
  source: string,
  start: number,
): { value: string; end: number } | undefined {
  if (source[start] !== "{") return undefined;
  let depth = 0;
  let quote: string | null = null;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index] ?? "";
    if (quote) {
      if (char === "\\") {
        index += 1;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return { value: source.slice(start + 1, index), end: index + 1 };
      }
    }
  }
  return undefined;
}

function tagClose(source: string, start: number): number | undefined {
  let quote: string | null = null;
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source[index] ?? "";
    if (quote) {
      if (char === "\\") {
        index += 1;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (char === ">") return index + 1;
  }
  return undefined;
}

function blank(source: string, regions: readonly Region[]): string {
  if (regions.length === 0) return source;
  const chars = source.split("");
  for (const region of regions) {
    for (let index = region.start; index < region.end; index += 1) {
      const char = chars[index];
      if (char !== "\n" && char !== "\r") chars[index] = " ";
    }
  }
  return chars.join("");
}

function locate(source: string, offset: number, file: string): SourceLocation {
  const pos = positionAt(source, offset);
  return { file, line: pos.line, column: pos.column };
}
