interface Op {
  readonly kind: "eq" | "del" | "ins";
  readonly text: string;
}

interface Row {
  readonly kind: "eq" | "del" | "ins";
  readonly text: string;
  readonly oldLine: number;
  readonly newLine: number;
}

const CONTEXT = 3;
const MAX_CELLS = 1_500_000;

/** Unified diff of two texts. Paths are project-relative and use `/`. */
export function unifiedDiff(
  file: string,
  before: string,
  after: string,
): string {
  if (before === after) return "";
  const ops = lineDiff(splitLines(before), splitLines(after));
  const body = formatHunks(ops);
  if (body.length === 0) return "";
  return `--- a/${file}\n+++ b/${file}\n${body}`;
}

function splitLines(source: string): string[] {
  if (source.length === 0) return [];
  const ended = source.endsWith("\n");
  const body = ended ? source.slice(0, -1) : source;
  return body.split("\n");
}

function lineDiff(before: readonly string[], after: readonly string[]): Op[] {
  const width = before.length;
  const height = after.length;
  if (width * height > MAX_CELLS) {
    return [
      ...before.map((text) => ({ kind: "del" as const, text })),
      ...after.map((text) => ({ kind: "ins" as const, text })),
    ];
  }
  const rows: Uint32Array[] = [];
  for (let index = 0; index <= width; index += 1) {
    rows.push(new Uint32Array(height + 1));
  }
  for (let i = width - 1; i >= 0; i -= 1) {
    const row = rows[i];
    const next = rows[i + 1];
    if (!row || !next) continue;
    for (let j = height - 1; j >= 0; j -= 1) {
      row[j] =
        before[i] === after[j]
          ? (next[j + 1] ?? 0) + 1
          : Math.max(next[j] ?? 0, row[j + 1] ?? 0);
    }
  }
  const ops: Op[] = [];
  let i = 0;
  let j = 0;
  while (i < width && j < height) {
    if (before[i] === after[j]) {
      ops.push({ kind: "eq", text: before[i] ?? "" });
      i += 1;
      j += 1;
      continue;
    }
    const down = rows[i + 1]?.[j] ?? 0;
    const right = rows[i]?.[j + 1] ?? 0;
    if (down >= right) {
      ops.push({ kind: "del", text: before[i] ?? "" });
      i += 1;
    } else {
      ops.push({ kind: "ins", text: after[j] ?? "" });
      j += 1;
    }
  }
  while (i < width) {
    ops.push({ kind: "del", text: before[i] ?? "" });
    i += 1;
  }
  while (j < height) {
    ops.push({ kind: "ins", text: after[j] ?? "" });
    j += 1;
  }
  return ops;
}

function formatHunks(ops: readonly Op[]): string {
  const rows: Row[] = [];
  let oldLine = 1;
  let newLine = 1;
  for (const op of ops) {
    if (op.kind === "eq") {
      rows.push({ kind: "eq", text: op.text, oldLine, newLine });
      oldLine += 1;
      newLine += 1;
    } else if (op.kind === "del") {
      rows.push({ kind: "del", text: op.text, oldLine, newLine: 0 });
      oldLine += 1;
    } else {
      rows.push({ kind: "ins", text: op.text, oldLine: 0, newLine });
      newLine += 1;
    }
  }
  const changed: number[] = [];
  for (let index = 0; index < rows.length; index += 1) {
    if (rows[index]?.kind !== "eq") changed.push(index);
  }
  if (changed.length === 0) return "";
  const groups: Array<{ start: number; end: number }> = [];
  let start = changed[0] ?? 0;
  let end = start;
  for (const index of changed) {
    if (index - end > CONTEXT * 2) {
      groups.push({ start, end });
      start = index;
    }
    end = index;
  }
  groups.push({ start, end });
  const lines: string[] = [];
  for (const group of groups) {
    const from = Math.max(0, group.start - CONTEXT);
    const to = Math.min(rows.length, group.end + CONTEXT + 1);
    const slice = rows.slice(from, to);
    const oldCount = slice.filter((row) => row.kind !== "ins").length;
    const newCount = slice.filter((row) => row.kind !== "del").length;
    const oldStart = slice.find((row) => row.kind !== "ins")?.oldLine ?? 0;
    const newStart = slice.find((row) => row.kind !== "del")?.newLine ?? 1;
    lines.push(
      `@@ -${String(oldStart)},${String(oldCount)} +${String(newStart)},${String(newCount)} @@`,
    );
    for (const row of slice) {
      const prefix = row.kind === "eq" ? " " : row.kind === "del" ? "-" : "+";
      lines.push(`${prefix}${row.text}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
