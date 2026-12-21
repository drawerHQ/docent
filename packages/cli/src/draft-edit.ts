import { extname } from "node:path";
import {
  type ExportDefaultDeclaration,
  type Expression,
  parseSync,
  type VariableDeclarator,
  Visitor,
} from "oxc-parser";
import { CliError } from "./errors.js";
import { errorMessage } from "./record.js";

export interface DraftedEntry {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
}

export interface AttributeEdit {
  readonly offset: number;
  readonly id: string;
}

const DRAFT_COMMENT = "drafted by docent draft, review before merging";

export function insertAttributes(
  source: string,
  edits: readonly AttributeEdit[],
): string {
  const ordered = [...edits].sort((left, right) => right.offset - left.offset);
  let text = source;
  for (const edit of ordered) {
    if (!isSafeAttributeId(edit.id)) {
      throw new CliError(
        `Cannot insert data-help=${JSON.stringify(edit.id)} because the id is not safe in an attribute.`,
      );
    }
    const attr = ` data-help="${edit.id}"`;
    text = `${text.slice(0, edit.offset)}${attr}${text.slice(edit.offset)}`;
  }
  return text;
}

export function appendRegistryEntries(
  file: string,
  source: string,
  entries: readonly DraftedEntry[],
): string {
  if (entries.length === 0) return source;
  if (extname(file).toLowerCase() === ".json")
    return appendJson(source, entries);
  return appendModule(file, source, entries);
}

function isSafeAttributeId(id: string): boolean {
  return /^[a-z0-9.-]+$/.test(id);
}

function appendJson(source: string, entries: readonly DraftedEntry[]): string {
  const span = rootObjectSpan(source);
  const indent = objectIndent(source, span.start, span.end);
  const block = formatEntries(entries, indent, "double", true, false);
  return insertBeforeClose(source, span.start, span.end, block);
}

function appendModule(
  file: string,
  source: string,
  entries: readonly DraftedEntry[],
): string {
  const span = findRegistryObject(file, source);
  const indent = objectIndent(source, span.start, span.end - 1);
  const body = source.slice(span.start, span.end);
  const quoted = /["']title["']\s*:/.test(body);
  const style = quoteStyle(body);
  const block = formatEntries(entries, indent, style, quoted, true);
  return insertBeforeClose(source, span.start, span.end - 1, block);
}

function formatEntries(
  entries: readonly DraftedEntry[],
  indent: string,
  style: "single" | "double",
  quotedKeys: boolean,
  ts: boolean,
): string {
  const nl = "\n";
  const inner = `${indent}${indentUnit(indent)}`;
  const titleKey = propName("title", quotedKeys, style);
  const summaryKey = propName("summary", quotedKeys, style);
  const rows = entries.map((entry) => {
    const key = quote(entry.id, style);
    const title = quote(entry.title, style);
    const summary = quote(entry.summary, style);
    const closing = ts ? `${indent}},` : `${indent}}`;
    const summaryLine = ts
      ? `${inner}${summaryKey}: ${summary},`
      : `${inner}${summaryKey}: ${summary}`;
    return [
      `${indent}${key}: {`,
      `${inner}${titleKey}: ${title},`,
      summaryLine,
      closing,
    ].join(nl);
  });
  const body = rows.join(`,${nl}`);
  if (!ts) return body;
  return `${indent}// ${DRAFT_COMMENT}${nl}${body}`;
}

function insertBeforeClose(
  source: string,
  open: number,
  close: number,
  block: string,
): string {
  const nl = source.includes("\r\n") ? "\r\n" : "\n";
  const normalized = source.includes("\r\n")
    ? block.replaceAll("\n", "\r\n")
    : block;
  let last = close - 1;
  while (last > open && isSpace(source[last] ?? "")) last -= 1;
  if (last <= open) {
    return `${source.slice(0, open + 1)}${nl}${normalized}${nl}${source.slice(close)}`;
  }
  const comma = source[last] === "," ? "" : ",";
  return `${source.slice(0, last + 1)}${comma}${nl}${normalized}${source.slice(last + 1)}`;
}

function objectIndent(source: string, open: number, close: number): string {
  const inner = source.slice(open + 1, close);
  const match = /\n([ \t]+)\S/.exec(inner);
  if (match?.[1]) return match[1];
  return "  ";
}

function indentUnit(indent: string): string {
  if (indent.startsWith("\t")) return "\t";
  const width = indent.length > 0 ? indent.length : 2;
  return " ".repeat(width);
}

function propName(
  name: string,
  quoted: boolean,
  style: "single" | "double",
): string {
  if (!quoted) return name;
  return quote(name, style);
}

function quote(value: string, style: "single" | "double"): string {
  if (style === "single" && !/['\\\n\r]/.test(value)) return `'${value}'`;
  return JSON.stringify(value);
}

function quoteStyle(body: string): "single" | "double" {
  const single = body.indexOf("'");
  const double = body.indexOf('"');
  if (single === -1) return "double";
  if (double === -1) return "single";
  return double < single ? "double" : "single";
}

interface Span {
  readonly start: number;
  readonly end: number;
}

function findRegistryObject(file: string, source: string): Span {
  const lang = extname(file).toLowerCase() === ".tsx" ? "tsx" : "ts";
  let program: ReturnType<typeof parseSync>["program"];
  try {
    const parsed = parseSync(file, source, { lang, sourceType: "module" });
    const errors = parsed.errors.filter((error) => error.severity === "Error");
    if (errors.length > 0) {
      throw new CliError(
        `Could not parse registry ${file}: ${errors.map((error) => error.message).join("; ")}`,
      );
    }
    program = parsed.program;
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(
      `Could not parse registry ${file}: ${errorMessage(error)}`,
    );
  }

  const bindings = new Map<string, Span>();
  let defaultSpan: Span | undefined;
  let defaultName: string | undefined;
  const exported = new Set<string>();

  const visitor = new Visitor({
    VariableDeclarator(node: VariableDeclarator) {
      if (node.id.type !== "Identifier" || !node.init) return;
      const span = expressionObject(node.init);
      if (span) bindings.set(node.id.name, span);
    },
    ExportDefaultDeclaration(node: ExportDefaultDeclaration) {
      const declaration = node.declaration;
      if (declaration.type === "Identifier") {
        defaultName = declaration.name;
        return;
      }
      if (isExpression(declaration)) {
        const span = expressionObject(declaration);
        if (span) defaultSpan = span;
      }
    },
    ExportNamedDeclaration(node) {
      const declaration = node.declaration;
      if (declaration?.type === "VariableDeclaration") {
        for (const declarator of declaration.declarations) {
          if (declarator.id.type === "Identifier")
            exported.add(declarator.id.name);
        }
      }
      for (const specifier of node.specifiers) {
        if (specifier.local.type === "Identifier")
          exported.add(specifier.local.name);
      }
    },
  });
  visitor.visit(program);

  const chosen =
    defaultSpan ??
    (defaultName ? bindings.get(defaultName) : undefined) ??
    (exported.has("help") ? bindings.get("help") : undefined) ??
    (exported.has("registry") ? bindings.get("registry") : undefined);
  if (!chosen) {
    throw new CliError(
      `Could not find a registry object in ${file}. Use a JSON registry or an exported object.`,
    );
  }
  return chosen;
}

function expressionObject(value: Expression): Span | undefined {
  if (value.type === "ObjectExpression") {
    return { start: value.start, end: value.end };
  }
  if (value.type !== "CallExpression") return undefined;
  const callee = value.callee;
  const name =
    callee.type === "Identifier"
      ? callee.name
      : callee.type === "MemberExpression" &&
          !callee.computed &&
          callee.property.type === "Identifier"
        ? callee.property.name
        : undefined;
  if (name !== "defineHelp") return undefined;
  const argument = value.arguments[0];
  if (argument?.type !== "ObjectExpression") return undefined;
  return { start: argument.start, end: argument.end };
}

function isExpression(value: { type: string }): value is Expression {
  return (
    value.type !== "FunctionDeclaration" && value.type !== "ClassDeclaration"
  );
}

function rootObjectSpan(source: string): Span {
  let index = 0;
  while (index < source.length && isSpace(source[index] ?? "")) index += 1;
  if (source[index] !== "{") {
    throw new CliError("Registry JSON must be an object.");
  }
  const open = index;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return { start: open, end: index };
    }
  }
  throw new CliError("Registry JSON is missing a closing brace.");
}

function isSpace(char: string): boolean {
  return char === " " || char === "\t" || char === "\n" || char === "\r";
}
