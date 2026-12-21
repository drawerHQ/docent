// Copy one example out of the monorepo and pin its dependencies.
// node scripts/examples-standalone.mjs <example> <target> [--version <version>]
// workspace:* becomes --version, or that package's own version.
// catalog: and catalog:<name> become the versions in pnpm-workspace.yaml.
import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SKIP = new Set([
  "node_modules",
  "dist",
  "out",
  ".next",
  "build",
  ".svelte-kit",
  ".turbo",
  ".vite",
]);

/**
 * @typedef {object} Catalogs
 * @property {Readonly<Record<string, string>>} defaultCatalog
 * @property {Readonly<Record<string, Readonly<Record<string, string>>>>} named
 */

/**
 * @param {string} source
 * @returns {Catalogs}
 */
export function parseCatalogs(source) {
  /** @type {Record<string, string>} */
  const defaultCatalog = {};
  /** @type {Record<string, Record<string, string>>} */
  const named = {};
  /** @type {"catalog" | "catalogs" | null} */
  let section = null;
  /** @type {string | null} */
  let catalogName = null;

  for (const line of source.split("\n")) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    const body = line.trim();
    if (indent === 0 && isHeader(body)) {
      const name = body.slice(0, -1).trim();
      section = name === "catalog" || name === "catalogs" ? name : null;
      catalogName = null;
      continue;
    }
    if (section === "catalog" && indent === 2) {
      const [key, value] = parseEntry(body);
      defaultCatalog[key] = value;
      continue;
    }
    if (section === "catalogs" && indent === 2 && isHeader(body)) {
      catalogName = body.slice(0, -1).trim();
      named[catalogName] = {};
      continue;
    }
    if (section === "catalogs" && indent === 4 && catalogName) {
      const [key, value] = parseEntry(body);
      const table = named[catalogName];
      if (table) table[key] = value;
    }
  }

  return { defaultCatalog, named };
}

/**
 * @param {string} body
 */
function isHeader(body) {
  if (!body.endsWith(":")) return false;
  const name = body.slice(0, -1).trim();
  return name !== "" && !name.includes(":");
}

/**
 * @param {string} body
 * @returns {[string, string]}
 */
function parseEntry(body) {
  let key = "";
  let raw = "";
  if (body.startsWith('"') || body.startsWith("'")) {
    const quote = body[0] ?? '"';
    const end = body.indexOf(quote, 1);
    if (end < 1) throw new Error(`Bad catalog key: ${body}`);
    key = body.slice(1, end);
    raw = body.slice(end + 1).trim();
    if (!raw.startsWith(":")) throw new Error(`Bad catalog entry: ${body}`);
    raw = raw.slice(1).trim();
  } else {
    const colon = body.indexOf(":");
    if (colon < 1) throw new Error(`Bad catalog entry: ${body}`);
    key = body.slice(0, colon).trim();
    raw = body.slice(colon + 1).trim();
  }
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    raw = raw.slice(1, -1);
  }
  if (key === "" || raw === "") throw new Error(`Empty catalog entry: ${body}`);
  return [key, raw];
}

/**
 * @typedef {object} RewriteContext
 * @property {ReadonlyMap<string, string>} versions package name to version
 * @property {Catalogs} catalogs
 * @property {string | undefined} version override for every workspace: spec
 */

/**
 * @param {Record<string, unknown>} manifest
 * @param {RewriteContext} context
 * @returns {Record<string, unknown>}
 */
export function rewriteManifest(manifest, context) {
  const next = structuredClone(manifest);
  for (const field of [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ]) {
    const deps = next[field];
    if (!isRecord(deps)) continue;
    for (const [name, spec] of Object.entries(deps)) {
      if (typeof spec !== "string") continue;
      if (spec.startsWith("workspace:")) {
        deps[name] = workspaceVersion(name, context);
        continue;
      }
      if (spec === "catalog:" || spec.startsWith("catalog:")) {
        deps[name] = catalogVersion(name, spec, context.catalogs);
      }
    }
  }
  return next;
}

/**
 * @param {string} name
 * @param {RewriteContext} context
 */
function workspaceVersion(name, context) {
  if (context.version !== undefined) return context.version;
  const version = context.versions.get(name);
  if (version === undefined) {
    throw new Error(`No version for workspace dependency ${name}`);
  }
  return version;
}

/**
 * @param {string} name
 * @param {string} spec
 * @param {Catalogs} catalogs
 */
function catalogVersion(name, spec, catalogs) {
  const catalogName = spec.slice("catalog:".length);
  const table =
    catalogName === "" ? catalogs.defaultCatalog : catalogs.named[catalogName];
  const version = table?.[name];
  if (version === undefined) {
    throw new Error(`No catalog version for ${name} (${spec})`);
  }
  return version;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @returns {string}
 */
function repoRootPath() {
  const here = new URL(import.meta.url);
  if (here.protocol !== "file:") {
    throw new Error("Load examples-standalone from a file URL");
  }
  return fileURLToPath(new URL("..", here));
}

/**
 * @param {string} packagesDir
 * @returns {Promise<Map<string, string>>}
 */
async function readPackageVersions(packagesDir) {
  /** @type {Map<string, string>} */
  const versions = new Map();
  const names = await readdir(packagesDir);
  for (const name of names) {
    const file = path.join(packagesDir, name, "package.json");
    let parsed;
    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch {
      continue;
    }
    if (
      isRecord(parsed) &&
      typeof parsed.name === "string" &&
      typeof parsed.version === "string"
    ) {
      versions.set(parsed.name, parsed.version);
    }
  }
  return versions;
}

/**
 * @param {string} from
 * @param {string} to
 * @param {RewriteContext} context
 */
export async function copyExample(from, to, context) {
  await cp(from, to, {
    recursive: true,
    filter(source) {
      return !SKIP.has(path.basename(source));
    },
  });
  const pkgPath = path.join(to, "package.json");
  const parsed = JSON.parse(await readFile(pkgPath, "utf8"));
  if (!isRecord(parsed)) throw new Error(`${pkgPath} is not a JSON object`);
  const rewritten = rewriteManifest(parsed, context);
  await detachScripts(from, to, rewritten);
  await writeFile(pkgPath, `${JSON.stringify(rewritten, null, 2)}\n`);
  await inlineTsconfig(from, to);
}

/**
 * A tsconfig that extends a file outside the example gets that file's
 * compilerOptions inlined, so the copy builds without the monorepo.
 * @param {string} from
 * @param {string} to
 */
async function inlineTsconfig(from, to) {
  const target = path.join(to, "tsconfig.json");
  let config;
  try {
    config = JSON.parse(await readFile(target, "utf8"));
  } catch {
    return;
  }
  if (!isRecord(config) || typeof config.extends !== "string") return;
  const base = path.resolve(from, config.extends);
  if (!path.relative(from, base).startsWith("..")) return;
  const parent = JSON.parse(await readFile(base, "utf8"));
  const inherited =
    isRecord(parent) && isRecord(parent.compilerOptions)
      ? parent.compilerOptions
      : {};
  const own = isRecord(config.compilerOptions) ? config.compilerOptions : {};
  const { extends: _dropped, ...rest } = config;
  const next = { ...rest, compilerOptions: { ...inherited, ...own } };
  await writeFile(target, `${JSON.stringify(next, null, 2)}\n`);
}

/**
 * Scripts that call the repo's scripts/serve-static.mjs get their own copy.
 * @param {string} from
 * @param {string} to
 * @param {Record<string, unknown>} manifest
 */
async function detachScripts(from, to, manifest) {
  const scripts = manifest.scripts;
  if (!isRecord(scripts)) return;
  const shared = "../../scripts/serve-static.mjs";
  let used = false;
  for (const [name, command] of Object.entries(scripts)) {
    if (typeof command === "string" && command.includes(shared)) {
      scripts[name] = command.replaceAll(shared, "scripts/serve-static.mjs");
      used = true;
    }
  }
  if (!used) return;
  await mkdir(path.join(to, "scripts"), { recursive: true });
  await cp(
    path.resolve(from, shared),
    path.join(to, "scripts", "serve-static.mjs"),
  );
}

/**
 * @param {string[]} argv
 */
async function run(argv) {
  const versionFlag = argv.indexOf("--version");
  const version = versionFlag === -1 ? undefined : argv[versionFlag + 1];
  if (
    versionFlag !== -1 &&
    (version === undefined || version.startsWith("-"))
  ) {
    throw new Error("Pass a version after --version");
  }
  const positionals = argv.filter((arg, index) => {
    if (arg === "--version") return false;
    if (versionFlag !== -1 && index === versionFlag + 1) return false;
    return !arg.startsWith("-");
  });
  const [exampleArg, targetArg] = positionals;
  if (!exampleArg || !targetArg) {
    throw new Error(
      "usage: examples-standalone.mjs <example> <target> [--version <version>]",
    );
  }
  const from = path.resolve(
    exampleArg.includes("/") ? exampleArg : path.join("examples", exampleArg),
  );
  const to = path.resolve(targetArg);
  const root = repoRootPath();
  const catalogs = parseCatalogs(
    await readFile(path.join(root, "pnpm-workspace.yaml"), "utf8"),
  );
  const versions = await readPackageVersions(path.join(root, "packages"));
  await copyExample(from, to, { versions, catalogs, version });
  return to;
}

async function main() {
  const entry = process.argv[1];
  if (!entry) return;
  const invoked = import.meta.url === pathToFileURL(path.resolve(entry)).href;
  if (!invoked) return;
  try {
    const target = await run(process.argv.slice(2));
    process.stdout.write(`Wrote ${target}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  }
}

await main();
