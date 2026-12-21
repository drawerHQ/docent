import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseSync } from "oxc-parser";

const PACKAGES = [
  { id: "core", dir: "packages/core" },
  { id: "react", dir: "packages/react" },
  { id: "dom", dir: "packages/dom" },
  { id: "vue", dir: "packages/vue" },
  { id: "svelte", dir: "packages/svelte" },
  { id: "theme", dir: "packages/theme" },
  { id: "ai", dir: "packages/ai" },
  { id: "cli", dir: "packages/cli" },
];

/**
 * Public exports of the documented packages, read from built `.d.ts` files.
 * Theme has no types; its public export is `theme.css`.
 */
export function listPublicApi(root) {
  assertSitePackages(root);
  return PACKAGES.map((pkg) => readPackage(root, pkg));
}

/** The site depends on these so the docs build resolves the same copies it documents. */
function assertSitePackages(root) {
  const parent = pathToFileURL(join(root, "apps/site/package.json")).href;
  const linked = [
    ["@drawerhq/docent-dom", "packages/dom"],
    ["@drawerhq/docent-ai", "packages/ai"],
  ];
  for (const [name, dir] of linked) {
    const actual = realpathSync(
      packageRoot(fileURLToPath(import.meta.resolve(name, parent)), name),
    );
    const expected = realpathSync(join(root, dir));
    if (actual !== expected) {
      throw new Error(`${name} resolves to ${actual}, expected ${expected}`);
    }
  }
}

function packageRoot(fromFile, name) {
  let dir = dirname(fromFile);
  while (true) {
    const manifestPath = join(dir, "package.json");
    if (existsSync(manifestPath)) {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (manifest.name === name) return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(`could not locate ${name} from the site install`);
    }
    dir = parent;
  }
}

function readPackage(root, pkg) {
  const dir = join(root, pkg.dir);
  const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const entries = typeEntries(dir, manifest.exports);
  const seen = new Map();
  const groups = [];
  for (const entry of entries) {
    if (entry.css) {
      groups.push({
        subpath: entry.subpath,
        css: true,
        exports: [
          {
            name: "theme.css",
            signature: `declare module "@drawerhq/docent-theme/theme.css";`,
            summary:
              "Default stylesheet. It sets the --docent-* variables and the part styles.",
            example: null,
            variables: cssVariables(readFileSync(entry.css, "utf8")),
          },
        ],
      });
      continue;
    }
    const exported = exportsOfFile(entry.dts);
    const fresh = [];
    for (const item of exported) {
      if (item.internal) continue;
      const prior = seen.get(item.name);
      if (prior) {
        if (prior.signature !== item.signature) {
          throw new Error(
            `${manifest.name} exports ${item.name} from ${prior.subpath} and ${entry.subpath} with different signatures`,
          );
        }
        prior.subpaths.push(entry.subpath);
        continue;
      }
      const record = { ...item, subpaths: [entry.subpath] };
      seen.set(item.name, record);
      fresh.push(record);
    }
    if (fresh.length > 0) {
      groups.push({
        subpath: entry.subpath,
        aliases: entry.aliases ?? [],
        css: false,
        exports: fresh,
      });
    }
  }
  if (seen.size === 0 && !groups.some((group) => group.css)) {
    throw new Error(`${manifest.name} has no public exports`);
  }
  return { id: pkg.id, name: manifest.name, groups };
}

function typeEntries(dir, exportsField) {
  if (!exportsField || typeof exportsField !== "object") {
    throw new Error(`Missing exports in ${dir}`);
  }
  const entries = [];
  const byDts = new Map();
  for (const [subpath, value] of Object.entries(exportsField)) {
    if (subpath === "./package.json") continue;
    if (typeof value === "string" && value.endsWith(".css")) {
      entries.push({ subpath, css: join(dir, value), aliases: [] });
      continue;
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    if (typeof value.types !== "string") continue;
    const dts = join(dir, value.types);
    const existing = byDts.get(dts);
    if (existing) {
      existing.aliases.push(subpath);
      continue;
    }
    const entry = { subpath, dts, aliases: [] };
    byDts.set(dts, entry);
    entries.push(entry);
  }
  return entries;
}

export function cssVariables(css) {
  const names = [];
  const seen = new Set();
  for (const match of css.matchAll(/--docent-[a-z0-9-]+/g)) {
    const name = match[0];
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  if (names.length === 0)
    throw new Error("theme.css has no --docent-* variables");
  return names;
}

const fileCache = new Map();

function loadFile(file) {
  const cached = fileCache.get(file);
  if (cached) return cached;
  const source = readFileSync(file, "utf8");
  const parsed = parseSync(file, source, { sourceType: "module", lang: "ts" });
  if (parsed.errors.length > 0) {
    const message = parsed.errors.map((error) => error.message).join("\n");
    throw new Error(`oxc-parser failed on ${file}:\n${message}`);
  }
  const loaded = {
    file,
    source,
    program: parsed.program,
    comments: parsed.comments,
  };
  fileCache.set(file, loaded);
  return loaded;
}

function exportsOfFile(file) {
  const loaded = loadFile(file);
  const declared = declarationsIn(loaded);
  const imports = importsIn(loaded);
  const out = [];
  for (const statement of loaded.program.body) {
    if (statement.type === "ExportNamedDeclaration") {
      if (statement.declaration) {
        for (const name of declarationNames(statement.declaration)) {
          out.push(
            applyExportDocs(
              loaded,
              statement.start,
              symbolFrom(loaded, name, statement.start, statement.end),
            ),
          );
        }
        continue;
      }
      for (const specifier of statement.specifiers ?? []) {
        const name = specifier.exported.name;
        const local = specifier.local.name;
        const symbol = statement.source
          ? {
              name,
              ...resolveSpecifier(file, statement.source.value, local),
            }
          : { name, ...lookupLocal(file, local, declared, imports) };
        out.push(applyExportDocs(loaded, statement.start, symbol));
      }
      continue;
    }
    if (statement.type === "ExportDefaultDeclaration") {
      out.push(
        applyExportDocs(loaded, statement.start, {
          name: "default",
          ...defaultSymbol(loaded, statement, declared),
        }),
      );
    }
  }
  if (out.length === 0) {
    throw new Error(`No exports in ${file}`);
  }
  return out;
}

function lookupLocal(file, name, declared, imports) {
  const local = declared.get(name);
  if (local) return local;
  const imported = imports.get(name);
  if (!imported) {
    throw new Error(
      `${file} exports ${name}, which is not declared or imported`,
    );
  }
  return resolveSpecifier(file, imported.source, imported.imported);
}

function resolveSpecifier(fromFile, source, imported) {
  if (!source.startsWith(".")) {
    throw new Error(
      `${fromFile} re-exports ${imported} from a non-relative module ${source}`,
    );
  }
  const base = resolve(dirname(fromFile), source);
  const dts = declarationPath(base);
  const loaded = loadFile(dts);
  if (imported === "default") return defaultExport(loaded);
  const declared = declarationsIn(loaded);
  const imports = importsIn(loaded);
  const direct = declared.get(imported);
  if (direct) return direct;
  for (const statement of loaded.program.body) {
    if (statement.type !== "ExportNamedDeclaration") continue;
    for (const specifier of statement.specifiers ?? []) {
      if (specifier.exported.name !== imported) continue;
      const local = specifier.local.name;
      if (statement.source) {
        return resolveSpecifier(dts, statement.source.value, local);
      }
      return lookupLocal(dts, local, declared, imports);
    }
  }
  throw new Error(`${dts} does not export ${imported}`);
}

function defaultExport(loaded) {
  for (const statement of loaded.program.body) {
    if (statement.type === "ExportDefaultDeclaration") {
      return defaultSymbol(loaded, statement, declarationsIn(loaded));
    }
  }
  throw new Error(`${loaded.file} has no default export`);
}

function defaultSymbol(loaded, statement, declared) {
  const declaration = statement.declaration;
  if (declaration?.type === "Identifier") {
    const found = declared.get(declaration.name);
    if (!found) {
      throw new Error(
        `${loaded.file} default-exports ${declaration.name}, which is not declared`,
      );
    }
    return found;
  }
  return symbolFrom(loaded, "default", statement.start, statement.end);
}

function declarationPath(base) {
  if (base.endsWith(".svelte.js"))
    return base.replace(/\.svelte\.js$/, ".svelte.d.ts");
  if (base.endsWith(".js")) return base.replace(/\.js$/, ".d.ts");
  return `${base}.d.ts`;
}

function declarationsIn(loaded) {
  const map = new Map();
  const remember = (name, symbol, kind) => {
    const prior = map.get(name);
    if (prior?.kind === "value" && kind === "type") return;
    map.set(name, { ...symbol, kind });
  };
  for (const statement of loaded.program.body) {
    if (statement.type === "ExportNamedDeclaration" && statement.declaration) {
      const kind =
        statement.declaration.type === "VariableDeclaration" ? "value" : "type";
      for (const name of declarationNames(statement.declaration)) {
        remember(
          name,
          symbolFrom(loaded, name, statement.start, statement.end),
          kind,
        );
      }
      continue;
    }
    if (statement.type === "ExportDefaultDeclaration") continue;
    const kind = statement.type === "VariableDeclaration" ? "value" : "type";
    for (const name of declarationNames(statement)) {
      remember(
        name,
        symbolFrom(loaded, name, statement.start, statement.end),
        kind,
      );
    }
  }
  const props = map.get("$$ComponentProps");
  if (props) {
    const propsSignature = props.signature;
    for (const symbol of map.values()) {
      if (symbol.kind !== "value") continue;
      if (!symbol.signature.includes("$$ComponentProps")) continue;
      symbol.signature = `${propsSignature}\n${symbol.signature}`;
    }
  }
  return map;
}

function declarationNames(node) {
  if (!node) return [];
  if (node.type === "VariableDeclaration") {
    return node.declarations.flatMap((declarator) => {
      if (declarator.id?.type === "Identifier") return [declarator.id.name];
      return [];
    });
  }
  if (node.id?.type === "Identifier" && typeof node.id.name === "string") {
    return [node.id.name];
  }
  return [];
}

function importsIn(loaded) {
  const map = new Map();
  for (const statement of loaded.program.body) {
    if (statement.type !== "ImportDeclaration") continue;
    const source = statement.source?.value;
    if (typeof source !== "string" || !source.startsWith(".")) continue;
    for (const specifier of statement.specifiers ?? []) {
      if (specifier.type === "ImportSpecifier") {
        map.set(specifier.local.name, {
          source,
          imported: specifier.imported.name,
        });
      } else if (specifier.type === "ImportDefaultSpecifier") {
        map.set(specifier.local.name, { source, imported: "default" });
      }
    }
  }
  return map;
}

function applyExportDocs(loaded, start, symbol) {
  const docs = jsdocBefore(loaded, start);
  return {
    ...symbol,
    internal: Boolean(symbol.internal || docs.internal),
    experimental: Boolean(symbol.experimental || docs.experimental),
  };
}

function symbolFrom(loaded, name, start, end) {
  const signature = loaded.source.slice(start, end).trim();
  const docs = jsdocBefore(loaded, start);
  return {
    name,
    signature,
    summary: docs.summary,
    example: docs.example,
    internal: docs.internal,
    experimental: docs.experimental,
  };
}

function jsdocBefore(loaded, start) {
  let chosen = null;
  for (const comment of loaded.comments) {
    if (comment.type !== "Block") continue;
    if (!comment.value.startsWith("*")) continue;
    if (comment.end > start) continue;
    const gap = loaded.source.slice(comment.end, start);
    if (!/^\s*$/.test(gap)) continue;
    if (!chosen || comment.end > chosen.end) chosen = comment;
  }
  if (!chosen)
    return { summary: "", example: null, internal: false, experimental: false };
  const text = chosen.value
    .replace(/^\*+/, "")
    .split("\n")
    .map((line) => line.replace(/^\s*\*\s?/, "").replace(/\s+$/, ""))
    .join("\n")
    .trim();
  const exampleAt = text.search(/^@example\b/m);
  const body = exampleAt === -1 ? text : text.slice(0, exampleAt).trim();
  const summary = body.split(/^@\w+/m)[0]?.trim() ?? "";
  const example =
    exampleAt === -1
      ? null
      : (text
          .slice(exampleAt)
          .replace(/^@example\s*/, "")
          .split(/^@\w+/m)[0]
          ?.trim() ?? null);
  return {
    summary,
    example: example && example.length > 0 ? example : null,
    internal: /^@internal\b/m.test(text),
    experimental: /^@experimental\b/m.test(text),
  };
}
