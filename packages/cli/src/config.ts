import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CliError } from "./errors.js";
import { errorMessage, isRecord } from "./record.js";

interface CoverageRule {
  readonly files: string;
  readonly component: string;
  readonly props: Readonly<Record<string, string>>;
}

export interface DocentConfig {
  readonly registry: string;
  readonly articles: string | undefined;
  readonly include: readonly string[];
  readonly exclude: readonly string[];
  readonly idPattern: string;
  readonly coverage: readonly CoverageRule[];
}

const DEFAULT_REGISTRY = "src/help/registry.ts";
const DEFAULT_ARTICLES = "src/help/articles.ts";
export const DEFAULT_INCLUDE: readonly string[] = [
  "src/**/*.{ts,tsx,js,jsx,mjs,vue,svelte,html,astro}",
];
export const DEFAULT_EXCLUDE: readonly string[] = [
  "**/*.test.*",
  "**/node_modules/**",
];
export const DEFAULT_ID_PATTERN: string = String.raw`^[a-z0-9-]+(\.[a-z0-9-]+)*$`;

export function loadConfig(root: string): DocentConfig {
  const configPath = join(root, "docent.config.json");
  const packagePath = join(root, "package.json");
  if (existsSync(configPath)) {
    return parseConfig(readJsonFile(configPath), root, true);
  }
  if (existsSync(packagePath)) {
    const pkg = readJsonFile(packagePath);
    if (isRecord(pkg) && "docent" in pkg) {
      return parseConfig(pkg.docent, root, true);
    }
  }
  if (!existsSync(join(root, DEFAULT_REGISTRY))) {
    throw new CliError(
      `No docent config found, and ${DEFAULT_REGISTRY} does not exist. Run \`docent init\`.`,
    );
  }
  return {
    registry: DEFAULT_REGISTRY,
    articles: existsSync(join(root, DEFAULT_ARTICLES))
      ? DEFAULT_ARTICLES
      : undefined,
    include: DEFAULT_INCLUDE,
    exclude: DEFAULT_EXCLUDE,
    idPattern: DEFAULT_ID_PATTERN,
    coverage: [],
  };
}

export function compileIdPattern(source: string): RegExp {
  try {
    return new RegExp(source);
  } catch (error) {
    throw new CliError(
      `Invalid idPattern ${JSON.stringify(source)}: ${errorMessage(error)}`,
    );
  }
}

function parseConfig(
  value: unknown,
  root: string,
  explicit: boolean,
): DocentConfig {
  if (!isRecord(value)) {
    throw new CliError("docent config must be a JSON object.");
  }
  const registry = readOptionalString(value.registry, "registry");
  if (!registry) {
    throw new CliError(
      'docent config is missing "registry". Run `docent init`.',
    );
  }
  const articles = readArticles(value.articles, root, explicit);
  return {
    registry,
    articles,
    include: readStringList(value.include, "include", DEFAULT_INCLUDE),
    exclude: readStringList(value.exclude, "exclude", DEFAULT_EXCLUDE),
    idPattern:
      readOptionalString(value.idPattern, "idPattern") ?? DEFAULT_ID_PATTERN,
    coverage: readCoverage(value.coverage),
  };
}

function readArticles(
  value: unknown,
  root: string,
  explicit: boolean,
): string | undefined {
  if (value === undefined) {
    if (!explicit) return undefined;
    return existsSync(join(root, DEFAULT_ARTICLES))
      ? DEFAULT_ARTICLES
      : undefined;
  }
  const articles = readOptionalString(value, "articles");
  if (!articles) {
    throw new CliError('docent config "articles" must be a string.');
  }
  return articles;
}

function readCoverage(value: unknown): readonly CoverageRule[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new CliError("coverage must be an array.");
  }
  return value.map((item, index) => readRule(item, index));
}

function readRule(value: unknown, index: number): CoverageRule {
  if (!isRecord(value)) {
    throw new CliError(`coverage[${String(index)}] must be an object.`);
  }
  const files = readOptionalString(value.files, "files");
  const component = readOptionalString(value.component, "component");
  if (!files || !component) {
    throw new CliError(
      `coverage[${String(index)}] needs string "files" and "component".`,
    );
  }
  return { files, component, props: readProps(value.props, index) };
}

function readProps(
  value: unknown,
  index: number,
): Readonly<Record<string, string>> {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    throw new CliError(
      `coverage[${String(index)}] props must be an object of strings.`,
    );
  }
  const props: Record<string, string> = {};
  for (const [key, prop] of Object.entries(value)) {
    if (typeof prop !== "string") {
      throw new CliError(
        `coverage[${String(index)}] prop "${key}" must be a string.`,
      );
    }
    props[key] = prop;
  }
  return props;
}

function readStringList(
  value: unknown,
  label: string,
  fallback: readonly string[],
): readonly string[] {
  if (value === undefined) return fallback;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new CliError(`${label} must be an array of strings.`);
  }
  return value;
}

function readOptionalString(value: unknown, label: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim() === "") {
    throw new CliError(`${label} must be a non-empty string.`);
  }
  return value;
}

function readJsonFile(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as unknown;
  } catch (error) {
    throw new CliError(`Could not read ${file}: ${errorMessage(error)}`);
  }
}
