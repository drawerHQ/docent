// Secrets in a draft request are replaced with "[redacted]" before they are sent.

export interface RedactedText {
  readonly text: string;
  readonly count: number;
}

export interface RedactedProps {
  readonly props: Readonly<Record<string, string | number | boolean>>;
  readonly count: number;
}

const SECRET =
  /^(?:sk-|pk_|ghp_|gho_|xox|AKIA|AIza|eyJ)|:\/\/[^\s/:@]+:[^\s/@]+@/;
const TOKEN = /^[A-Za-z0-9+/=_-]{20,}$/;
const SENSITIVE = /key|token|secret|password/i;
const MARK = '"[redacted]"';

export function redactLiterals(text: string): RedactedText {
  let count = 0;
  let out = "";
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === '"' || char === "'" || char === "`") {
      const literal = readLiteral(text, index);
      if (literal) {
        const replaced = replaceLiteral(literal.raw, sensitiveAt(text, index));
        out += replaced.text;
        count += replaced.count;
        index = literal.end;
        continue;
      }
    }
    out += char ?? "";
    index += 1;
  }
  return { text: out, count };
}

export function literalCarriesSecret(literal: string): boolean {
  return replaceLiteral(literal, false).count > 0;
}

export function redactProps(
  props: Readonly<Record<string, string | number | boolean>>,
): RedactedProps {
  const next: Record<string, string | number | boolean> = {};
  let count = 0;
  for (const [name, value] of Object.entries(props)) {
    if (
      SENSITIVE.test(name) ||
      (typeof value === "string" && looksSecret(value))
    ) {
      next[name] = "[redacted]";
      count += 1;
    } else {
      next[name] = value;
    }
  }
  return { props: next, count };
}

function replaceLiteral(literal: string, force: boolean): RedactedText {
  const body = literal.slice(1, -1);
  if (!force && literal.startsWith("`") && body.includes("${")) {
    return replaceChunks(body);
  }
  if (force || looksSecret(body)) return { text: MARK, count: 1 };
  return { text: literal, count: 0 };
}

function replaceChunks(body: string): RedactedText {
  let count = 0;
  let out = "";
  let index = 0;
  while (index < body.length) {
    const marker = body.indexOf("${", index);
    const chunkEnd = marker === -1 ? body.length : marker;
    const chunk = body.slice(index, chunkEnd);
    if (looksSecret(chunk)) {
      out += MARK;
      count += 1;
    } else {
      out += chunk;
    }
    if (marker === -1) break;
    const end = skipBraces(body, marker + 1);
    if (end === undefined) {
      out += body.slice(marker);
      break;
    }
    const inner = redactLiterals(body.slice(marker + 2, end - 1));
    out += `$\{${inner.text}}`;
    count += inner.count;
    index = end;
  }
  return { text: `\`${out}\``, count };
}

interface ReadLiteral {
  readonly raw: string;
  readonly end: number;
}

function readLiteral(text: string, start: number): ReadLiteral | undefined {
  const quote = text[start];
  const template = quote === "`";
  let index = start + 1;
  while (index < text.length) {
    const char = text[index];
    if (!template && char === "\n") return undefined;
    if (char === "\\") {
      index += 2;
      continue;
    }
    if (char === quote) {
      return { raw: text.slice(start, index + 1), end: index + 1 };
    }
    if (template && char === "$" && text[index + 1] === "{") {
      const end = skipBraces(text, index + 1);
      if (end !== undefined) {
        index = end;
        continue;
      }
    }
    index += 1;
  }
  return undefined;
}

function skipBraces(text: string, open: number): number | undefined {
  let depth = 1;
  let index = open + 1;
  while (index < text.length) {
    const char = text[index];
    if (char === '"' || char === "'" || char === "`") {
      const literal = readLiteral(text, index);
      if (literal) {
        index = literal.end;
        continue;
      }
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
    index += 1;
  }
  return undefined;
}

function sensitiveAt(text: string, index: number): boolean {
  const name =
    /(?<!(?:\bconst|\blet|\bvar)\s+)([A-Za-z_:][\w:-]*)\s*=\s*\{?\s*$/.exec(
      text.slice(Math.max(0, index - 80), index),
    );
  return name !== null && SENSITIVE.test(name[1] ?? "");
}

function looksSecret(value: string): boolean {
  const text = value.trim();
  if (text.length === 0) return false;
  if (SECRET.test(text) || (TOKEN.test(text) && shannon(text) >= 3.5)) {
    return true;
  }
  return false;
}

function shannon(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}
