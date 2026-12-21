export type OutputFormat = "text" | "json" | "github";

export function parseFormat(
  value: string | undefined,
): OutputFormat | undefined {
  if (value === undefined || value === "text") return "text";
  if (value === "json" || value === "github") return value;
  return undefined;
}

export function paint(
  text: string,
  tone: "red" | "yellow" | "green",
  enabled: boolean,
): string {
  if (!enabled) return text;
  const code = tone === "red" ? "31" : tone === "yellow" ? "33" : "32";
  return `\u001b[${code}m${text}\u001b[0m`;
}

export function annotation(
  severity: "error" | "warning",
  message: string,
  location?: {
    readonly file?: string;
    readonly line?: number;
    readonly column?: number;
  },
): string {
  const parts: string[] = [];
  if (location?.file) parts.push(`file=${location.file}`);
  if (location?.line !== undefined) parts.push(`line=${String(location.line)}`);
  if (location?.column !== undefined) {
    parts.push(`col=${String(location.column)}`);
  }
  const where = parts.length > 0 ? ` ${parts.join(",")}` : "";
  const text = message.replaceAll("\n", " ").replaceAll("\r", " ");
  return `::${severity}${where}::${text}`;
}

export function jsonText(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

export function locationPrefix(file: string, line: number): string {
  return `${file}:${String(line)}`;
}
