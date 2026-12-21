/** 1-based line and column for a UTF-16 offset. */
export function positionAt(
  source: string,
  offset: number,
): { line: number; column: number } {
  let line = 1;
  let column = 1;
  const end = Math.max(0, Math.min(offset, source.length));
  for (let index = 0; index < end; index += 1) {
    if (source.charCodeAt(index) === 10) {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

/** Line of the first quoted occurrence of `id`, if the file contains one. */
export function lineOfId(source: string, id: string): number | undefined {
  const needles = [`"${id}"`, `'${id}'`, `\`${id}\``];
  const lines = source.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (needles.some((needle) => line.includes(needle))) return index + 1;
  }
  return undefined;
}
