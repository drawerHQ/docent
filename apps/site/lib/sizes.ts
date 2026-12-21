import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface NamedSize {
  name: string;
  passed: boolean;
  size: number;
  sizeLimit: number;
}

const REQUIRED = ["react: always loaded", "react: help mode", "theme"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readRow(value: unknown): NamedSize | undefined {
  if (!isRecord(value)) return undefined;
  if (typeof value.name !== "string") return undefined;
  if (typeof value.size !== "number") return undefined;
  if (typeof value.sizeLimit !== "number") return undefined;
  if (typeof value.passed !== "boolean") return undefined;
  return {
    name: value.name,
    size: value.size,
    sizeLimit: value.sizeLimit,
    passed: value.passed,
  };
}

/** Brotli sizes from the size-limit JSON written before `next build`. */
export function bundleSizes(): NamedSize[] {
  const file = join(process.cwd(), "lib", "sizes.generated.json");
  const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error("size report is not an array");
  }
  const rows = parsed.flatMap((item) => {
    const row = readRow(item);
    return row ? [row] : [];
  });
  for (const name of REQUIRED) {
    if (!rows.some((row) => row.name === name)) {
      throw new Error(`size report is missing ${name}`);
    }
  }
  return rows;
}

export function formatKb(bytes: number): string {
  return `${(bytes / 1000).toFixed(1)} kB`;
}
