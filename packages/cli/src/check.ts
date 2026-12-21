import { isAbsolute, relative } from "node:path";
import { deprecationIssues, type HelpIssue } from "@drawerhq/docent-core";
import { loadConfig } from "./config.js";
import {
  annotation,
  jsonText,
  locationPrefix,
  type OutputFormat,
  paint,
} from "./format.js";
import {
  type LoadedRegistry,
  loadArticles,
  loadRegistry,
  RegistryValidationError,
} from "./load.js";
import { lineOfId } from "./position.js";
import { isRecord } from "./record.js";
import { scanProject } from "./scan.js";
import type { ProjectScan } from "./scan-types.js";

interface Finding {
  readonly severity: "error" | "warning";
  readonly kind: string;
  readonly message: string;
  readonly file?: string;
  readonly line?: number;
  readonly column?: number;
  readonly id?: string;
}

interface CheckReport {
  readonly valid: number;
  readonly missing: number;
  readonly unused: number;
  readonly exclusions: number;
  readonly dynamic: number;
  readonly parseWarnings: number;
  readonly findings: readonly Finding[];
  readonly strict: boolean;
}

export async function runCheck(
  root: string,
  options: {
    readonly format: OutputFormat;
    readonly strict: boolean;
    readonly color: boolean;
  },
): Promise<{ exitCode: number; output: string }> {
  const config = loadConfig(root);
  let loaded: LoadedRegistry;
  try {
    loaded = await loadRegistry(root, config);
  } catch (error) {
    if (error instanceof RegistryValidationError) {
      const report = reportFromIssues(
        error.issues,
        config.registry,
        options.strict,
      );
      return {
        exitCode: exitCode(report),
        output: formatReport(report, options),
      };
    }
    throw error;
  }
  await loadArticles(root, config);
  const scan = await scanProject(root, config);
  const report = buildReport(root, loaded, scan, options.strict);
  return { exitCode: exitCode(report), output: formatReport(report, options) };
}

function reportFromIssues(
  issues: readonly HelpIssue[],
  file: string,
  strict: boolean,
): CheckReport {
  return {
    valid: 0,
    missing: 0,
    unused: 0,
    exclusions: 0,
    dynamic: 0,
    parseWarnings: 0,
    findings: issues.map((issue) => issueFinding(issue, file, undefined)),
    strict,
  };
}

function buildReport(
  root: string,
  loaded: LoadedRegistry,
  scan: ProjectScan,
  strict: boolean,
): CheckReport {
  const findings: Finding[] = [];
  const referenced = new Set<string>();
  let valid = 0;
  let missing = 0;
  for (const ref of scan.staticRefs) {
    if (Object.hasOwn(loaded.record, ref.id)) {
      valid += 1;
      referenced.add(ref.id);
      continue;
    }
    missing += 1;
    findings.push({
      severity: "error",
      kind: "missing",
      id: ref.id,
      message: `Missing help definition "${ref.id}"`,
      file: ref.file,
      line: ref.line,
      column: ref.column,
    });
  }

  const exempt = new Set<string>();
  for (const ignore of scan.ignores) {
    if (ignore.id) exempt.add(ignore.id);
  }
  let unused = 0;
  for (const [id, value] of Object.entries(loaded.record)) {
    if (levelOf(value) !== "control") continue;
    if (referenced.has(id) || exempt.has(id)) continue;
    unused += 1;
    const line = lineOfId(loaded.source, id);
    findings.push({
      severity: "warning",
      kind: "unused",
      id,
      message: `Potentially stale definition "${id}"`,
      file: projectPath(root, loaded.file),
      ...(line === undefined ? {} : { line }),
    });
  }

  for (const ref of scan.dynamicRefs) {
    findings.push({
      severity: "warning",
      kind: "dynamic",
      message: "Unresolved dynamic reference",
      file: ref.file,
      line: ref.line,
      column: ref.column,
    });
  }

  const registryFile = projectPath(root, loaded.file);
  for (const issue of deprecatedInUse(loaded, referenced)) {
    const line = issue.id ? lineOfId(loaded.source, issue.id) : undefined;
    findings.push(issueFinding(issue, registryFile, line));
  }

  for (const issue of loaded.issues) {
    const line = issue.id ? lineOfId(loaded.source, issue.id) : undefined;
    findings.push(issueFinding(issue, registryFile, line));
  }

  for (const warning of scan.warnings) {
    findings.push({
      severity: "warning",
      kind: "parse",
      message: warning.message,
      file: warning.file,
    });
  }

  return {
    valid,
    missing,
    unused,
    exclusions: scan.ignores.length,
    dynamic: scan.dynamicRefs.length,
    parseWarnings: scan.warnings.length,
    findings,
    strict,
  };
}

function deprecatedInUse(
  loaded: LoadedRegistry,
  referenced: ReadonlySet<string>,
): HelpIssue[] {
  if (loaded.registry) {
    return deprecationIssues(loaded.registry, referenced);
  }
  const issues: HelpIssue[] = [];
  for (const id of referenced) {
    const entry = loaded.record[id];
    if (!isRecord(entry) || !entry.deprecated) continue;
    const replacedBy =
      isRecord(entry.deprecated) &&
      typeof entry.deprecated.replacedBy === "string"
        ? entry.deprecated.replacedBy
        : undefined;
    issues.push({
      severity: "warning",
      code: "deprecated-in-use",
      id,
      message: replacedBy
        ? `${id} is deprecated; use ${replacedBy} instead.`
        : `${id} is deprecated.`,
    });
  }
  return issues;
}

function levelOf(value: unknown): "screen" | "section" | "control" {
  if (!isRecord(value)) return "control";
  if (value.level === "screen" || value.level === "section") return value.level;
  return "control";
}

function issueFinding(
  issue: HelpIssue,
  file: string | undefined,
  line: number | undefined,
): Finding {
  return {
    severity: issue.severity,
    kind: issue.code === "deprecated-in-use" ? "deprecated" : "registry",
    message: issue.message,
    ...(issue.id === undefined ? {} : { id: issue.id }),
    ...(file === undefined ? {} : { file }),
    ...(line === undefined ? {} : { line }),
  };
}

function exitCode(report: CheckReport): number {
  const errors = report.findings.some(
    (finding) => finding.severity === "error",
  );
  const warnings = report.findings.some(
    (finding) => finding.severity === "warning",
  );
  if (errors) return 1;
  if (report.strict && warnings) return 1;
  return 0;
}

function formatReport(
  report: CheckReport,
  options: { readonly format: OutputFormat; readonly color: boolean },
): string {
  if (options.format === "json") return jsonText(report);
  if (options.format === "github") {
    return report.findings
      .map((finding) =>
        annotation(finding.severity, finding.message, {
          ...(finding.file === undefined ? {} : { file: finding.file }),
          ...(finding.line === undefined ? {} : { line: finding.line }),
          ...(finding.column === undefined ? {} : { column: finding.column }),
        }),
      )
      .join("\n");
  }
  return formatText(report, options.color);
}

function formatText(report: CheckReport, color: boolean): string {
  const rows: Array<[string, number]> = [
    ["Valid help references", report.valid],
    ["Missing help definitions", report.missing],
    ["Potentially stale definitions", report.unused],
    ["Intentional exclusions", report.exclusions],
    ["Unresolved dynamic references", report.dynamic],
  ];
  if (report.parseWarnings > 0) {
    rows.push(["Parse warnings", report.parseWarnings]);
  }
  const width = Math.max(...rows.map(([label]) => label.length));
  const lines = rows.map(
    ([label, count]) => `${label.padEnd(width)}  ${String(count).padStart(6)}`,
  );

  const errors = report.findings.filter(
    (finding) => finding.severity === "error",
  );
  const warnings = report.findings.filter(
    (finding) => finding.severity === "warning",
  );
  if (report.missing > 0) {
    lines.push(
      paint(
        `Failed: ${String(report.missing)} unresolved help definitions`,
        "red",
        color,
      ),
    );
  }
  const registryErrors = errors.filter(
    (finding) => finding.kind === "registry",
  );
  if (registryErrors.length > 0 && report.missing === 0) {
    lines.push(
      paint(
        `Failed: ${String(registryErrors.length)} registry validation errors`,
        "red",
        color,
      ),
    );
  } else if (registryErrors.length > 0) {
    lines.push(
      paint(
        `${String(registryErrors.length)} registry validation errors`,
        "red",
        color,
      ),
    );
  }
  if (errors.length === 0 && report.strict && warnings.length > 0) {
    lines.push(
      paint(
        `Failed: ${String(warnings.length)} warnings in strict mode`,
        "red",
        color,
      ),
    );
  } else if (errors.length === 0 && warnings.length > 0) {
    lines.push("Passed with warnings");
  } else if (errors.length === 0) {
    lines.push("Passed");
  }

  const groups = [
    ["missing", "Missing help definitions"],
    ["registry", "Registry"],
    ["unused", "Potentially stale definitions"],
    ["dynamic", "Unresolved dynamic references"],
    ["deprecated", "Deprecated in use"],
    ["parse", "Parse warnings"],
  ] as const;
  for (const [kind, title] of groups) {
    const items = report.findings.filter((finding) => finding.kind === kind);
    if (items.length === 0) continue;
    lines.push("", title);
    for (const finding of items) {
      const where =
        finding.file === undefined
          ? ""
          : `${locationPrefix(finding.file, finding.line ?? 1)}  `;
      lines.push(`  ${where}${finding.message}`);
    }
  }
  return lines.join("\n");
}

function projectPath(root: string, file: string): string {
  if (!isAbsolute(file)) return file.replaceAll("\\", "/");
  const rel = relative(root, file);
  if (rel.startsWith("..") || isAbsolute(rel)) return file;
  return rel.replaceAll("\\", "/");
}
