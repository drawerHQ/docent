import { readFileSync } from "node:fs";
import { extname, isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type HelpArticle,
  type HelpIssue,
  type HelpRegistry,
  parseHelpJSON,
  validateHelp,
} from "@drawerhq/docent-core";
import { compileIdPattern, type DocentConfig } from "./config.js";
import { CliError } from "./errors.js";
import { errorMessage, isRecord } from "./record.js";

export interface LoadedRegistry {
  readonly file: string;
  readonly source: string;
  readonly record: Record<string, unknown>;
  readonly registry: HelpRegistry | undefined;
  readonly issues: readonly HelpIssue[];
}

const MODULE_EXT = new Set([".ts", ".js", ".mjs"]);

export async function loadRegistry(
  root: string,
  config: DocentConfig,
): Promise<LoadedRegistry> {
  const file = resolvePath(root, config.registry);
  const source = readSource(file);
  const pattern = compileIdPattern(config.idPattern);
  const value = await readContent(file, source, "registry");
  return materialize(file, source, value, pattern);
}

export async function loadArticles(
  root: string,
  config: DocentConfig,
): Promise<readonly HelpArticle[] | undefined> {
  if (config.articles === undefined) return undefined;
  const file = resolvePath(root, config.articles);
  const source = readSource(file);
  const value = await readContent(file, source, "articles");
  const articles = asArticles(value);
  if (!articles) {
    throw new CliError(
      `Articles file ${file} must export an array, or a record, of articles.`,
    );
  }
  return articles;
}

function resolvePath(root: string, file: string): string {
  return isAbsolute(file) ? file : join(root, file);
}

function materialize(
  file: string,
  source: string,
  value: unknown,
  pattern: RegExp,
): LoadedRegistry {
  if (isHelpRegistry(value)) {
    const record = recordFromRegistry(value);
    const issues = mergeIssues(
      validateHelp(record, { idPattern: pattern }),
      issueList(value.issues),
    );
    const registry = tryRegistry(record, pattern) ?? value;
    return { file, source, record, registry, issues };
  }
  if (!isRecord(value)) {
    throw new CliError(
      `Registry ${file} must export a help record or a HelpRegistry.`,
    );
  }
  const issues = validateHelp(value, { idPattern: pattern });
  return {
    file,
    source,
    record: value,
    registry: tryRegistry(value, pattern),
    issues,
  };
}

async function readContent(
  file: string,
  source: string,
  kind: "registry" | "articles",
): Promise<unknown> {
  const ext = extname(file).toLowerCase();
  if (ext === ".json") {
    try {
      return JSON.parse(source) as unknown;
    } catch (error) {
      throw new CliError(`Invalid JSON in ${file}: ${errorMessage(error)}`);
    }
  }
  if (!MODULE_EXT.has(ext)) {
    throw new CliError(
      `Unsupported ${kind} file ${file}. Use .json, .ts, .js, or .mjs.`,
    );
  }
  try {
    const imported: unknown = await import(pathToFileURL(file).href);
    return pickExport(imported, kind);
  } catch (error) {
    const issues = validationIssues(error);
    if (issues) {
      throw new RegistryValidationError(issues);
    }
    const hint =
      kind === "registry"
        ? "Use a JSON registry or plain TypeScript without path aliases or JSX."
        : "Use a JSON articles file or plain TypeScript without path aliases or JSX.";
    throw new CliError(
      `Could not import ${file}. ${hint}\n${errorMessage(error)}`,
    );
  }
}

/** The registry module threw while it was being validated. */
export class RegistryValidationError extends Error {
  readonly issues: readonly HelpIssue[];

  constructor(issues: readonly HelpIssue[]) {
    super(issues.map((issue) => issue.message).join("\n"));
    this.name = "RegistryValidationError";
    this.issues = issues;
  }
}

function pickExport(mod: unknown, kind: "registry" | "articles"): unknown {
  if (!isRecord(mod)) return undefined;
  const names =
    kind === "articles"
      ? ["default", "articles", "help"]
      : ["default", "help", "registry"];
  for (const name of names) {
    if (mod[name] !== undefined) return mod[name];
  }
  return undefined;
}

function asArticles(value: unknown): HelpArticle[] | undefined {
  if (Array.isArray(value)) {
    if (!value.every(isArticle)) return undefined;
    return value;
  }
  if (!isRecord(value) || isHelpRegistry(value)) return undefined;
  const articles = Object.values(value);
  if (articles.length === 0 || !articles.every(isArticle)) return undefined;
  return articles;
}

function isArticle(value: unknown): value is HelpArticle {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.summary === "string" &&
    Array.isArray(value.body)
  );
}

function isHelpRegistry(value: unknown): value is HelpRegistry {
  if (!isRecord(value)) return false;
  return (
    typeof value.get === "function" &&
    typeof value.has === "function" &&
    typeof value.ids === "function" &&
    typeof value.entries === "function"
  );
}

function recordFromRegistry(registry: HelpRegistry): Record<string, unknown> {
  const record: Record<string, unknown> = {};
  for (const entry of registry.entries()) {
    record[entry.id] = entry;
  }
  return record;
}

function tryRegistry(
  record: Record<string, unknown>,
  pattern: RegExp,
): HelpRegistry | undefined {
  try {
    return parseHelpJSON(record, { idPattern: pattern });
  } catch {
    return undefined;
  }
}

function mergeIssues(
  primary: readonly HelpIssue[],
  extra: readonly HelpIssue[],
): HelpIssue[] {
  const merged = [...primary];
  const seen = new Set(primary.map(issueKey));
  for (const issue of extra) {
    const key = issueKey(issue);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(issue);
  }
  return merged;
}

function issueList(value: unknown): readonly HelpIssue[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isHelpIssue);
}

function issueKey(issue: HelpIssue): string {
  return `${issue.severity}:${issue.code}:${issue.id ?? ""}:${issue.message}`;
}

function validationIssues(error: unknown): HelpIssue[] | undefined {
  if (!(error instanceof Error) || error.name !== "HelpValidationError") {
    return undefined;
  }
  if (!("issues" in error) || !Array.isArray(error.issues)) return undefined;
  const issues: HelpIssue[] = [];
  for (const issue of error.issues) {
    if (isHelpIssue(issue)) issues.push(issue);
  }
  return issues;
}

function isHelpIssue(value: unknown): value is HelpIssue {
  if (!isRecord(value)) return false;
  return (
    (value.severity === "error" || value.severity === "warning") &&
    typeof value.code === "string" &&
    typeof value.message === "string" &&
    (value.id === undefined || typeof value.id === "string")
  );
}

function readSource(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    throw new CliError(`Could not read ${file}: ${errorMessage(error)}`);
  }
}
