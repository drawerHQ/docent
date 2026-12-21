import { readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { glob } from "tinyglobby";
import type { DocentConfig } from "./config.js";
import { errorMessage } from "./record.js";
import { type ScriptLang, scanJs } from "./scan-js.js";
import { scanTemplate } from "./scan-template.js";
import {
  emptyAcc,
  freezeScan,
  mergeScan,
  type ProjectScan,
} from "./scan-types.js";

const JS_EXT = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);
const TEMPLATE_EXT = new Set([".vue", ".svelte", ".html", ".htm", ".astro"]);

export async function listProjectFiles(
  root: string,
  config: DocentConfig,
): Promise<string[]> {
  const found = await glob(config.include, {
    cwd: root,
    ignore: config.exclude,
    absolute: false,
    dot: false,
  });
  return found.map((file) => file.replaceAll("\\", "/")).sort();
}

export async function scanProject(
  root: string,
  config: DocentConfig,
): Promise<ProjectScan> {
  const files = await listProjectFiles(root, config);
  const acc = emptyAcc("", "", 0);
  for (const file of files) {
    mergeScan(acc, scanFile(root, file));
  }
  return freezeScan(acc);
}

export function scanFile(root: string, file: string): ProjectScan {
  try {
    return scanSource(file, readFileSync(join(root, file), "utf8"));
  } catch (error) {
    const acc = emptyAcc(file, "", 0);
    acc.warnings.push({ file, message: errorMessage(error) });
    return freezeScan(acc);
  }
}

export function scanSource(file: string, source: string): ProjectScan {
  const ext = extname(file).toLowerCase();
  if (JS_EXT.has(ext)) {
    return scanJs(file, source, source, 0, langOf(ext));
  }
  if (TEMPLATE_EXT.has(ext)) return scanTemplate(file, source);
  return freezeScan(emptyAcc(file, source, 0));
}

function langOf(ext: string): ScriptLang {
  if (ext === ".tsx") return "tsx";
  if (ext === ".jsx") return "jsx";
  if (ext === ".ts" || ext === ".mts" || ext === ".cts") return "ts";
  return "js";
}
