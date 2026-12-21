import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const root = join(import.meta.dirname, "../../..");
const docs = join(root, "apps/site/content/docs");
const samples = join(root, "apps/samples");
const dest = join(samples, ".check");
const fence = /```(tsx|ts|vue|svelte)([^\n]*)\n([\s\S]*?)```/g;

const groups = { ts: [], vue: [], svelte: [] };
const optOuts = [];
const usedIds = new Set();
const seenPaths = new Map();
let apiFences = 0;

for (const file of mdxFiles(docs)) {
  const source = readFileSync(file, "utf8");
  const relative = file.slice(docs.length + 1);
  for (const match of source.matchAll(fence)) {
    const lang = match[1];
    const meta = match[2] ?? "";
    const body = match[3] ?? "";
    const parsed = parseMeta(meta, relative);
    if (parsed.nocheck !== null) {
      optOuts.push({ file: relative, reason: parsed.nocheck });
      continue;
    }
    if (relative.startsWith("api/") && lang === "ts") {
      assertApiFence(relative, body);
      apiFences += 1;
      continue;
    }
    const bucket = lang === "vue" ? "vue" : lang === "svelte" ? "svelte" : "ts";
    const id = parsed.id ?? `sample-${groups[bucket].length + 1}`;
    if (!/^[a-z0-9-]+$/.test(id)) {
      throw new Error(`${relative} has an unsafe sample id ${id}`);
    }
    const key = `${bucket}:${id}`;
    if (usedIds.has(key))
      throw new Error(`duplicate sample id ${id} in ${bucket}`);
    usedIds.add(key);
    const name = parsed.path ?? `${id}.${lang}`;
    if (parsed.path) validatePath(parsed.path, lang, relative);
    const sample = {
      name,
      body: asModule(body),
      context: parsed.context,
      file: relative,
    };
    remember(bucket, sample);
    for (const extra of parsed.also) {
      if (extra === bucket) continue;
      remember(extra, { ...sample, context: null });
    }
  }
}

if (apiFences === 0) throw new Error("no API signature fences were checked");

if (groups.vue.length === 0) throw new Error("no vue samples to type-check");
if (groups.svelte.length === 0)
  throw new Error("no svelte samples to type-check");
if (optOuts.length > 15) {
  printOptOuts();
  throw new Error(`${optOuts.length} sample opt-outs exceeds 15`);
}

rmSync(dest, { recursive: true, force: true });
writeGroup("ts", groups.ts, tsconfig("react-jsx", ["ts", "tsx", "d.ts"]));
writeGroup("vue", groups.vue, tsconfig("preserve", ["ts", "vue", "d.ts"]));
writeGroup(
  "svelte",
  groups.svelte,
  tsconfig("preserve", ["ts", "svelte", "d.ts"]),
);

run(
  join(samples, "node_modules/.bin/tsc"),
  ["--noEmit", "-p", "tsconfig.json"],
  join(dest, "ts"),
);
run(
  join(samples, "node_modules/.bin/vue-tsc"),
  ["--noEmit", "-p", "tsconfig.json"],
  join(dest, "vue"),
);
run(
  join(samples, "node_modules/.bin/svelte-check"),
  [
    "--tsconfig",
    "./tsconfig.json",
    "--threshold",
    "error",
    "--output",
    "human",
  ],
  join(dest, "svelte"),
);

printOptOuts();
console.log(
  `api signature fences checked against built declarations: ${apiFences}`,
);
console.log("samples type-check passed");

function printOptOuts() {
  console.log(`opt-outs (${optOuts.length}):`);
  for (const item of optOuts) {
    console.log(`- ${item.file}: ${item.reason}`);
  }
}

function asModule(body) {
  if (/\b(?:import|export)\b/.test(body)) return body;
  return `${body}\nexport {}\n`;
}

function assertApiFence(relative, body) {
  const text = body.trim();
  if (text.length === 0) throw new Error(`empty API fence in ${relative}`);
  const id = relative.slice("api/".length).replace(/\.mdx$/, "");
  if (id === "theme") {
    const css = readFileSync(join(root, "packages/theme/theme.css"), "utf8");
    if (!text.includes("@drawerhq/docent-theme/theme.css")) {
      throw new Error("theme fence does not name the stylesheet");
    }
    if (!css.includes("--docent-color-surface")) {
      throw new Error("theme.css is missing its variables");
    }
    return;
  }
  const haystack = declarations(join(root, "packages", id, "dist"));
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    if (!haystack.includes(trimmed)) {
      throw new Error(
        `${relative} fence line is not in the built declarations: ${trimmed}`,
      );
    }
  }
}

function declarations(dir) {
  const parts = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (name.endsWith(".d.ts")) parts.push(readFileSync(path, "utf8"));
  }
  if (parts.length === 0) throw new Error(`no declarations in ${dir}`);
  return parts.join("\n");
}

function parseMeta(meta, file) {
  if (/\bnocheck\b/.test(meta) && !/nocheck="[^"]+"/.test(meta)) {
    throw new Error(`${file} has nocheck without a reason`);
  }
  const nocheck = /nocheck="([^"]*)"/.exec(meta);
  if (nocheck && (nocheck[1] ?? "").trim().length === 0) {
    throw new Error(`${file} has an empty nocheck reason`);
  }
  const context = /context="([^"]*)"/.exec(meta);
  const id = /\bid="([^"]*)"/.exec(meta);
  const path = /\bpath="([^"]*)"/.exec(meta);
  const also = /\balso="([^"]*)"/.exec(meta);
  if (path && (path[1] ?? "").trim().length === 0) {
    throw new Error(`${file} has an empty path`);
  }
  if (also && (also[1] ?? "").trim().length === 0) {
    throw new Error(`${file} has an empty also`);
  }
  const copies = also
    ? (also[1] ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : [];
  for (const extra of copies) {
    if (extra !== "ts" && extra !== "vue" && extra !== "svelte") {
      throw new Error(`${file} also must be ts, vue, or svelte`);
    }
  }
  if (
    context?.[1]?.includes("..") ||
    context?.[1]?.includes("/") ||
    context?.[1]?.includes("\\")
  ) {
    throw new Error(`${file} context must stay inside content/docs/_contexts`);
  }
  return {
    nocheck: nocheck ? (nocheck[1] ?? "").trim() : null,
    context: context?.[1] ?? null,
    id: id?.[1] ?? null,
    path: path?.[1]?.trim() ?? null,
    also: copies,
  };
}

function remember(bucket, sample) {
  const key = `${bucket}:${sample.name}`;
  const previous = seenPaths.get(key);
  if (previous !== undefined) {
    if (previous !== sample.body) {
      throw new Error(
        `${sample.file} conflicts with an earlier sample at ${sample.name} in ${bucket}`,
      );
    }
    return;
  }
  seenPaths.set(key, sample.body);
  groups[bucket].push(sample);
}

function validatePath(samplePath, lang, file) {
  const parts = samplePath.split("/");
  if (
    samplePath.startsWith("/") ||
    parts.includes("..") ||
    parts.includes(".") ||
    samplePath.includes("\\")
  ) {
    throw new Error(`${file} path must stay inside the sample directory`);
  }
  const expected =
    lang === "tsx"
      ? ".tsx"
      : lang === "vue"
        ? ".vue"
        : lang === "svelte"
          ? ".svelte"
          : ".ts";
  if (!samplePath.endsWith(expected)) {
    throw new Error(`${file} path ${samplePath} must end with ${expected}`);
  }
}

function mdxFiles(dir) {
  const files = [];
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === "_contexts") continue;
      files.push(...mdxFiles(path));
    } else if (name.name.endsWith(".mdx")) {
      files.push(path);
    }
  }
  return files;
}

function writeGroup(name, items, config) {
  const dir = join(dest, name);
  mkdirSync(dir, { recursive: true });
  const contexts = new Set();
  for (const item of items) {
    const filePath = join(dir, item.name);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(
      filePath,
      item.body.endsWith("\n") ? item.body : `${item.body}\n`,
    );
    if (item.context) contexts.add(item.context);
  }
  for (const name of contexts) {
    const source = join(docs, "_contexts", name);
    let text;
    try {
      text = readFileSync(source, "utf8");
    } catch {
      throw new Error(`missing context ${name}`);
    }
    writeFileSync(join(dir, name), text);
  }
  writeFileSync(join(dir, "tsconfig.json"), config);
}

function tsconfig(jsx, extensions) {
  const include = extensions.map((ext) => `./**/*.${ext}`);
  return `${JSON.stringify(
    {
      compilerOptions: {
        strict: true,
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "bundler",
        jsx,
        lib: ["ES2022", "DOM"],
        noEmit: true,
        skipLibCheck: true,
        types: [],
        verbatimModuleSyntax: true,
      },
      include,
    },
    null,
    2,
  )}\n`;
}

function run(bin, args, cwd) {
  const result = spawnSync(bin, args, { cwd, encoding: "utf8" });
  if (result.status !== 0) {
    const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
    throw new Error(`${bin} failed in ${cwd}\n${output}`);
  }
}
