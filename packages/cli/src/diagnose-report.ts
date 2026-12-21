import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import type { DiagnoseResult } from "@drawerhq/docent-core";
import { CliError } from "./errors.js";
import { annotation, jsonText, type OutputFormat, paint } from "./format.js";
import { errorMessage, isRecord } from "./record.js";

interface RouteReport {
  readonly label: string;
  readonly file: string;
  readonly result: DiagnoseResult;
}

interface DiagnoseReport {
  readonly routes: readonly RouteReport[];
  readonly allowMissing: boolean;
}

export async function runDiagnose(
  root: string,
  files: readonly string[],
  options: {
    readonly format: OutputFormat;
    readonly color: boolean;
    readonly allowMissing: boolean;
  },
): Promise<{ exitCode: number; output: string }> {
  if (files.length === 0) {
    throw new CliError("diagnose needs at least one JSON file.");
  }
  const routes = files.flatMap((file) => readRoutes(root, file));
  const report: DiagnoseReport = {
    routes,
    allowMissing: options.allowMissing,
  };
  const failed = routes.some((route) => route.result.missing.length > 0);
  const exitCode = failed && !options.allowMissing ? 1 : 0;
  return { exitCode, output: formatDiagnose(report, options) };
}

function readRoutes(root: string, file: string): RouteReport[] {
  const full = isAbsolute(file) ? file : join(root, file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(full, "utf8")) as unknown;
  } catch (error) {
    throw new CliError(`Could not read ${file}: ${errorMessage(error)}`);
  }
  return parseDocument(parsed, file);
}

function parseDocument(value: unknown, file: string): RouteReport[] {
  if (Array.isArray(value)) {
    return value.map((item, index) =>
      parseOne(item, file, `${file}[${String(index)}]`),
    );
  }
  return [parseOne(value, file, file)];
}

function parseOne(value: unknown, file: string, fallback: string): RouteReport {
  if (isDiagnoseResult(value)) {
    return { label: fallback, file, result: value };
  }
  if (isRecord(value) && isDiagnoseResult(value.result)) {
    const pathname = textField(value.pathname);
    const route = textField(value.route);
    return {
      label: pathname ?? route ?? fallback,
      file,
      result: value.result,
    };
  }
  throw new CliError(
    `${file} is not a DiagnoseResult, { pathname, result }, or an array of those.`,
  );
}

export function isDiagnoseResult(value: unknown): value is DiagnoseResult {
  if (!isRecord(value) || !isRecord(value.scope) || !isRecord(value.counts)) {
    return false;
  }
  if (typeof value.scope.kind !== "string") return false;
  const counts = value.counts;
  for (const key of ["topics", "instances", "visible", "offscreen", "hidden"]) {
    if (typeof counts[key] !== "number") return false;
  }
  return (
    isIdCounts(value.missing) &&
    isIdCounts(value.repeated) &&
    isStringList(value.notRendered)
  );
}

function isIdCounts(value: unknown): value is { id: string; count: number }[] {
  if (!Array.isArray(value)) return false;
  return value.every(
    (item) =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.count === "number",
  );
}

function isStringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function textField(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function formatDiagnose(
  report: DiagnoseReport,
  options: { readonly format: OutputFormat; readonly color: boolean },
): string {
  if (options.format === "json") return jsonText(report);
  if (options.format === "github") return githubDiagnose(report);
  return textDiagnose(report, options.color);
}

function textDiagnose(report: DiagnoseReport, color: boolean): string {
  const lines: string[] = [];
  for (const route of report.routes) {
    const { result } = route;
    lines.push(route.label);
    lines.push(`  scope      ${result.scope.kind}`);
    lines.push(`  topics     ${String(result.counts.topics)}`);
    lines.push(`  instances  ${String(result.counts.instances)}`);
    lines.push(`  visible    ${String(result.counts.visible)}`);
    lines.push(`  offscreen  ${String(result.counts.offscreen)}`);
    lines.push(`  hidden     ${String(result.counts.hidden)}`);
    lines.push(`  missing    ${idList(result.missing)}`);
    lines.push(`  repeated   ${idList(result.repeated)}`);
    lines.push(
      `  not rendered  ${
        result.notRendered.length === 0
          ? "(none)"
          : result.notRendered.join(", ")
      }`,
    );
    lines.push("");
  }
  const failed = report.routes.filter(
    (route) => route.result.missing.length > 0,
  );
  if (failed.length === 0) {
    lines.push("Passed");
  } else if (report.allowMissing) {
    lines.push(
      `Missing help is allowed (${String(failed.length)} diagnose results)`,
    );
  } else {
    lines.push(
      paint(
        `Failed: ${String(failed.length)} diagnose results with missing help definitions`,
        "red",
        color,
      ),
    );
  }
  return lines.join("\n").trimEnd();
}

function idList(items: readonly { id: string; count: number }[]): string {
  if (items.length === 0) return "(none)";
  return items.map((item) => `${item.id} (${String(item.count)})`).join(", ");
}

function githubDiagnose(report: DiagnoseReport): string {
  const lines: string[] = [];
  for (const route of report.routes) {
    for (const missing of route.result.missing) {
      lines.push(
        annotation(
          "error",
          `Missing help "${missing.id}" on ${route.label} (${String(missing.count)})`,
          { file: route.file },
        ),
      );
    }
    for (const id of route.result.notRendered) {
      lines.push(
        annotation("warning", `Not rendered "${id}" on ${route.label}`, {
          file: route.file,
        }),
      );
    }
  }
  return lines.join("\n");
}

export function expectNoMissing(result: DiagnoseResult): void {
  if (!isDiagnoseResult(result)) {
    throw new Error("Expected a diagnose result.");
  }
  if (result.missing.length === 0) return;
  const detail = result.missing
    .map((item) => `${item.id} × ${String(item.count)}`)
    .join(", ");
  throw new Error(`Missing help definitions: ${detail}`);
}
