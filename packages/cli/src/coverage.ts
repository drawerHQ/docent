import { glob } from "tinyglobby";
import type { DocentConfig } from "./config.js";
import { loadConfig } from "./config.js";
import {
  annotation,
  jsonText,
  locationPrefix,
  type OutputFormat,
  paint,
} from "./format.js";
import { scanFile } from "./scan.js";
import type { JsxSite } from "./scan-types.js";

interface CoverageFinding {
  readonly severity: "warning" | "error";
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly component: string;
  readonly message: string;
}

interface CoverageRuleReport {
  readonly files: string;
  readonly component: string;
  readonly props: Readonly<Record<string, string>>;
  readonly covered: number;
  readonly total: number;
  readonly uncovered: readonly CoverageFinding[];
}

interface CoverageReport {
  readonly rules: readonly CoverageRuleReport[];
  readonly strict: boolean;
  readonly hint: string | undefined;
}

const RULE_EXAMPLE = `{
  "files": "src/projects/**",
  "component": "Button",
  "props": { "variant": "primary" }
}`;

export async function runCoverage(
  root: string,
  options: {
    readonly format: OutputFormat;
    readonly strict: boolean;
    readonly color: boolean;
  },
): Promise<{ exitCode: number; output: string }> {
  const config = loadConfig(root);
  const report = await buildCoverage(root, config, options.strict);
  return {
    exitCode: coverageExit(report),
    output: formatCoverage(report, options),
  };
}

async function buildCoverage(
  root: string,
  config: DocentConfig,
  strict: boolean,
): Promise<CoverageReport> {
  if (config.coverage.length === 0) {
    return {
      rules: [],
      strict,
      hint: [
        "No coverage rules configured.",
        "Add one to docent.config.json:",
        RULE_EXAMPLE,
      ].join("\n"),
    };
  }
  const rules: CoverageRuleReport[] = [];
  for (const rule of config.coverage) {
    const files = await glob(rule.files, {
      cwd: root,
      ignore: [...config.exclude, "**/node_modules/**"],
      absolute: false,
      dot: false,
    });
    const uncovered: CoverageFinding[] = [];
    let covered = 0;
    let total = 0;
    for (const file of files.map((item) => item.replaceAll("\\", "/")).sort()) {
      for (const element of scanFile(root, file).elements) {
        if (!elementMatches(element, rule.component, rule.props)) continue;
        total += 1;
        if (element.help || element.ignore) {
          covered += 1;
          continue;
        }
        uncovered.push({
          severity: strict ? "error" : "warning",
          file,
          line: element.line,
          column: element.column,
          component: rule.component,
          message: uncoveredMessage(rule.component, rule.props),
        });
      }
    }
    rules.push({
      files: rule.files,
      component: rule.component,
      props: rule.props,
      covered,
      total,
      uncovered,
    });
  }
  return { rules, strict, hint: undefined };
}

function elementMatches(
  element: JsxSite,
  component: string,
  props: Readonly<Record<string, string>>,
): boolean {
  if (element.name !== component) return false;
  return Object.entries(props).every(
    ([key, value]) => element.props[key] === value,
  );
}

function uncoveredMessage(
  component: string,
  props: Readonly<Record<string, string>>,
): string {
  const rendered = Object.entries(props)
    .map(([key, value]) => `${key}="${value}"`)
    .join(" ");
  const propsText = rendered === "" ? "" : ` ${rendered}`;
  return `Uncovered <${component}${propsText}> is missing data-help or data-help-ignore`;
}

function coverageExit(report: CoverageReport): number {
  if (!report.strict) return 0;
  const uncovered = report.rules.some((rule) => rule.uncovered.length > 0);
  return uncovered ? 1 : 0;
}

function formatCoverage(
  report: CoverageReport,
  options: { readonly format: OutputFormat; readonly color: boolean },
): string {
  if (report.hint !== undefined && report.rules.length === 0) {
    if (options.format === "json") return jsonText(report);
    return report.hint;
  }
  if (options.format === "json") return jsonText(report);
  if (options.format === "github") {
    return report.rules
      .flatMap((rule) => rule.uncovered)
      .map((finding) =>
        annotation(finding.severity, finding.message, {
          file: finding.file,
          line: finding.line,
          column: finding.column,
        }),
      )
      .join("\n");
  }
  return formatCoverageText(report, options.color);
}

function formatCoverageText(report: CoverageReport, color: boolean): string {
  const lines: string[] = [];
  let uncovered = 0;
  for (const rule of report.rules) {
    const props = Object.entries(rule.props)
      .map(([key, value]) => `${key}: ${value}`)
      .join(", ");
    const label = `${rule.component} {${props}}  ${rule.files}`;
    lines.push(`${label}  ${String(rule.covered)}/${String(rule.total)}`);
    for (const finding of rule.uncovered) {
      uncovered += 1;
      lines.push(
        `  ${locationPrefix(finding.file, finding.line)}  ${finding.message}`,
      );
    }
  }
  if (uncovered === 0) {
    lines.push("Passed");
  } else if (report.strict) {
    lines.push(
      paint(`Failed: ${String(uncovered)} uncovered elements`, "red", color),
    );
  } else {
    lines.push("Passed with warnings");
  }
  return lines.join("\n");
}
