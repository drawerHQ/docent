import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { CliError } from "./errors.js";
import { errorMessage, isRecord } from "./record.js";

type Framework = "next" | "react" | "vue" | "sveltekit" | "svelte" | "vanilla";
type PackageManager = "pnpm" | "yarn" | "bun" | "npm";

export async function runInit(
  root: string,
  options: { readonly force: boolean; readonly dryRun: boolean },
): Promise<{ exitCode: number; output: string }> {
  const pkg = readPackage(root);
  const framework = detectFramework(pkg);
  const typescript = hasTsconfig(root);
  const manager = detectManager(root);
  const extension = typescript ? "ts" : "js";
  const files = plannedFiles(extension);
  const { nextSteps, snippet } = await import("./init-snippet.js");
  let skipped = false;
  const lines: string[] = [
    `Detected ${frameworkLabel(framework)}${typescript ? " with TypeScript" : ""}.`,
    `Install:`,
    installCommand(manager, framework),
    "",
    "Add this where the app renders:",
    snippet(framework, dependencies(pkg)),
    "",
  ];
  for (const file of files) {
    const full = join(root, file.path);
    const exists = existsSync(full);
    if (exists && !options.force) {
      skipped = true;
      lines.push(`skip ${file.path} (already exists)`);
      continue;
    }
    const verb = exists ? "update" : "create";
    if (options.dryRun) {
      lines.push(`would ${verb} ${file.path}`);
      continue;
    }
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, file.contents);
    lines.push(`${verb} ${file.path}`);
  }
  if (skipped) {
    lines.push(
      "",
      "Existing files were left unchanged. Pass --force to overwrite them.",
    );
  }
  lines.push("", nextSteps());
  return { exitCode: 0, output: lines.join("\n") };
}

interface PlannedFile {
  readonly path: string;
  readonly contents: string;
}

function plannedFiles(extension: "ts" | "js"): PlannedFile[] {
  return [
    { path: "docent.config.json", contents: configContents(extension) },
    {
      path: `src/help/registry.${extension}`,
      contents: extension === "ts" ? registryTs() : registryJs(),
    },
    {
      path: `src/help/articles.${extension}`,
      contents: extension === "ts" ? articlesTs() : articlesJs(),
    },
  ];
}

function configContents(extension: "ts" | "js"): string {
  const config = {
    registry: `src/help/registry.${extension}`,
    articles: `src/help/articles.${extension}`,
    include: ["src/**/*.{ts,tsx,js,jsx,mjs,vue,svelte,html,astro}"],
    exclude: ["**/*.test.*", "**/node_modules/**"],
    idPattern: String.raw`^[a-z0-9-]+(\.[a-z0-9-]+)*$`,
    coverage: [],
  };
  return `${JSON.stringify(config, null, 2)}\n`;
}

function registryTs(): string {
  return `import { defineHelp } from "@drawerhq/docent-core";

export default defineHelp({
  "app.home": {
    title: "Home",
    summary: "The home screen.",
    level: "screen",
  },
  "app.help": {
    title: "Help",
    summary: "Open help for this screen.",
    level: "control",
    parent: "app.home",
  },
});
`;
}

function registryJs(): string {
  return `export default {
  "app.home": {
    title: "Home",
    summary: "The home screen.",
    level: "screen",
  },
  "app.help": {
    title: "Help",
    summary: "Open help for this screen.",
    level: "control",
    parent: "app.home",
  },
};
`;
}

function articlesTs(): string {
  return `import type { HelpArticle } from "@drawerhq/docent-core";

const articles: HelpArticle[] = [
  {
    id: "getting-started",
    title: "Getting started",
    summary: "How to add help to a screen.",
    body: ["Tag a control with data-help and add an entry to the registry."],
  },
];

export default articles;
`;
}

function articlesJs(): string {
  return `export default [
  {
    id: "getting-started",
    title: "Getting started",
    summary: "How to add help to a screen.",
    body: ["Tag a control with data-help and add an entry to the registry."],
  },
];
`;
}

function detectFramework(pkg: Record<string, unknown> | undefined): Framework {
  const deps = dependencies(pkg);
  if ("next" in deps) return "next";
  if ("react" in deps) return "react";
  if ("vue" in deps) return "vue";
  if ("@sveltejs/kit" in deps) return "sveltekit";
  if ("svelte" in deps) return "svelte";
  return "vanilla";
}

function dependencies(
  pkg: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!pkg || !isRecord(pkg.dependencies)) return {};
  return pkg.dependencies;
}

function hasTsconfig(root: string): boolean {
  let names: string[];
  try {
    names = readdirSync(root);
  } catch (error) {
    throw new CliError(`Could not read ${root}: ${errorMessage(error)}`);
  }
  return names.some((name) => /^tsconfig.*\.json$/.test(name));
}

function detectManager(root: string): PackageManager {
  if (existsSync(join(root, "pnpm-lock.yaml"))) return "pnpm";
  if (existsSync(join(root, "yarn.lock"))) return "yarn";
  if (
    existsSync(join(root, "bun.lock")) ||
    existsSync(join(root, "bun.lockb"))
  ) {
    return "bun";
  }
  return "npm";
}

function installCommand(manager: PackageManager, framework: Framework): string {
  return `${manager} add ${packagesFor(framework).join(" ")}`;
}

function packagesFor(framework: Framework): readonly string[] {
  // The registry init writes imports defineHelp from core, so install it
  // directly: strict package managers don't expose transitive dependencies.
  const adapter =
    framework === "next" || framework === "react"
      ? "react"
      : framework === "vue"
        ? "vue"
        : framework === "svelte" || framework === "sveltekit"
          ? "svelte"
          : "dom";
  return [
    "@drawerhq/docent-core",
    `@drawerhq/docent-${adapter}`,
    "@drawerhq/docent-theme",
  ];
}

function frameworkLabel(framework: Framework): string {
  if (framework === "next") return "Next.js";
  if (framework === "react") return "React";
  if (framework === "vue") return "Vue";
  if (framework === "sveltekit") return "SvelteKit";
  if (framework === "svelte") return "Svelte";
  return "vanilla";
}

function readPackage(root: string): Record<string, unknown> | undefined {
  const file = join(root, "package.json");
  if (!existsSync(file)) return undefined;
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (!isRecord(parsed)) {
      throw new CliError("package.json must be a JSON object.");
    }
    return parsed;
  } catch (error) {
    if (error instanceof CliError) throw error;
    throw new CliError(`Could not read ${file}: ${errorMessage(error)}`);
  }
}
