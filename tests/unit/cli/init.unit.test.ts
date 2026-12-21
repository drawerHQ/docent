import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cli, repoRoot } from "./cli.ts";

const frameworks = [
  {
    name: "next",
    deps: { next: "1.0.0" },
    lock: "pnpm-lock.yaml",
    command:
      "pnpm add @drawerhq/docent-core @drawerhq/docent-react @drawerhq/docent-theme",
    snippet: "content={registry}",
    label: "Next.js",
  },
  {
    name: "react",
    deps: { react: "1.0.0" },
    lock: "yarn.lock",
    command:
      "yarn add @drawerhq/docent-core @drawerhq/docent-react @drawerhq/docent-theme",
    snippet: "content={registry}",
    label: "React",
  },
  {
    name: "vue",
    deps: { vue: "1.0.0", svelte: "1.0.0" },
    lock: "bun.lock",
    command:
      "bun add @drawerhq/docent-core @drawerhq/docent-vue @drawerhq/docent-theme",
    snippet: "createDocent({ content: registry, articles })",
    label: "Vue",
  },
  {
    name: "vue-router",
    deps: { vue: "1.0.0", "vue-router": "4.0.0" },
    lock: undefined,
    command:
      "npm add @drawerhq/docent-core @drawerhq/docent-vue @drawerhq/docent-theme",
    snippet: "vueRouterAdapter(router)",
    label: "Vue",
  },
  {
    name: "sveltekit",
    deps: { "@sveltejs/kit": "1.0.0", svelte: "1.0.0" },
    lock: "package-lock.json",
    command:
      "npm add @drawerhq/docent-core @drawerhq/docent-svelte @drawerhq/docent-theme",
    snippet: "sveltekitAdapter({ page, goto })",
    label: "SvelteKit",
  },
  {
    name: "svelte",
    deps: { svelte: "1.0.0" },
    lock: "bun.lockb",
    command:
      "bun add @drawerhq/docent-core @drawerhq/docent-svelte @drawerhq/docent-theme",
    snippet: "setDocent({ content: registry, articles })",
    label: "Svelte",
  },
  {
    name: "vanilla",
    deps: {},
    lock: undefined,
    command:
      "npm add @drawerhq/docent-core @drawerhq/docent-dom @drawerhq/docent-theme",
    snippet: "defineElements(help)",
    label: "vanilla",
  },
] as const;

test.each(frameworks)("init scaffolds $name", async (framework) => {
  const root = await mkdtemp(join(tmpdir(), "docent-init-"));
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ dependencies: framework.deps }),
  );
  await writeFile(join(root, "tsconfig.json"), "{}\n");
  if (framework.lock) writeFileSync(join(root, framework.lock), "");
  const result = await cli(["init"], root);
  expect(result.code).toBe(0);
  expect(result.stdout).toContain(framework.label);
  expect(result.stdout).toContain(framework.command);
  expect(result.stdout).toContain(framework.snippet);
  expect(result.stdout).toContain(
    "An untagged app.help is a potentially stale definition warning.",
  );
  expect(result.stdout).not.toContain("provideHelp");
  expect(result.stdout).not.toContain("setHelpContext");
  expect(result.stdout).not.toContain("registry={registry}");
  expect(result.stdout).not.toContain("mount(");
  if (framework.name === "next" || framework.name === "react") {
    expect(result.stdout).toContain("<HelpProvider");
    expect(result.stdout).toContain('from "@drawerhq/docent-react"');
  }
  if (framework.name === "vue") {
    expect(result.stdout).not.toContain("vueRouterAdapter");
  }
  if (framework.name === "vue-router") {
    expect(result.stdout).toContain('from "@drawerhq/docent-vue/router"');
  }
  if (framework.name === "svelte") {
    expect(result.stdout).not.toContain("sveltekitAdapter");
    expect(result.stdout).toContain('from "@drawerhq/docent-svelte"');
  }
  if (framework.name === "sveltekit") {
    expect(result.stdout).toContain('from "@drawerhq/docent-svelte/kit"');
  }
  if (framework.name === "vanilla") {
    expect(result.stdout).toContain(
      "createHelp({ content: registry, articles })",
    );
    expect(result.stdout).toContain("<docent-button>");
    expect(result.stdout).toContain("<docent-panel>");
    expect(result.stdout).toContain("<docent-overlay>");
    expect(result.stdout).toContain('from "@drawerhq/docent-dom"');
  }
  await typecheckSnippet(root, framework.name, printedSnippet(result.stdout));
  const registry = readFileSync(join(root, "src/help/registry.ts"), "utf8");
  const articles = readFileSync(join(root, "src/help/articles.ts"), "utf8");
  expect(registry).toContain("defineHelp");
  expect(registry).toContain("app.home");
  expect(registry).toContain("app.help");
  expect(articles).toContain("import type { HelpArticle }");
  expect(articles).toContain("getting-started");
  const config = JSON.parse(
    readFileSync(join(root, "docent.config.json"), "utf8"),
  ) as { registry: string; coverage: unknown[] };
  expect(config.registry).toBe("src/help/registry.ts");
  expect(config.coverage).toEqual([]);
});

test("init writes JavaScript when there is no tsconfig", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-init-js-"));
  await writeFile(join(root, "package.json"), "{}\n");
  const result = await cli(["init"], root);
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("vanilla");
  const registry = readFileSync(join(root, "src/help/registry.js"), "utf8");
  const articles = readFileSync(join(root, "src/help/articles.js"), "utf8");
  expect(registry).not.toContain("import type");
  expect(registry).toContain("export default");
  expect(articles).not.toContain("import type");
  expect(existsSync(join(root, "src/help/registry.ts"))).toBe(false);
});

test("--dry-run prints without writing", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-init-dry-"));
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ dependencies: { react: "1.0.0" } }),
  );
  const result = await cli(["init", "--dry-run"], root);
  expect(result.code).toBe(0);
  expect(result.stdout).toContain("would create docent.config.json");
  expect(result.stdout).toContain("HelpProvider");
  expect(existsSync(join(root, "docent.config.json"))).toBe(false);
  expect(existsSync(join(root, "src/help/registry.ts"))).toBe(false);
});

test("init does not overwrite unless --force", async () => {
  const root = await mkdtemp(join(tmpdir(), "docent-init-force-"));
  await writeFile(join(root, "package.json"), "{}\n");
  await writeFile(join(root, "tsconfig.json"), "{}\n");
  await cli(["init"], root);
  writeFileSync(
    join(root, "src/help/registry.ts"),
    "export const custom = true;\n",
  );
  const skipped = await cli(["init"], root);
  expect(skipped.stdout).toContain("skip src/help/registry.ts");
  expect(readFileSync(join(root, "src/help/registry.ts"), "utf8")).toContain(
    "custom",
  );
  const forced = await cli(["init", "--force"], root);
  expect(forced.stdout).toContain("update src/help/registry.ts");
  expect(readFileSync(join(root, "src/help/registry.ts"), "utf8")).toContain(
    "defineHelp",
  );
  expect(
    readFileSync(join(root, "src/help/registry.ts"), "utf8"),
  ).not.toContain("custom");
});

function printedSnippet(stdout: string): string {
  const marker = "Add this where the app renders:\n";
  const start = stdout.indexOf(marker);
  if (start < 0) throw new Error("init did not print a snippet");
  const rest = stdout.slice(start + marker.length);
  const end = rest.search(/\n(?:create|would create|update|skip) /);
  if (end < 0) throw new Error("init snippet was not followed by a file line");
  return rest.slice(0, end).replace(/\n$/, "");
}

function snippetPath(name: string): string {
  if (name === "next" || name === "react") return "src/docent.tsx";
  if (name === "svelte" || name === "sveltekit") return "src/docent.svelte";
  return "src/docent.ts";
}

function checkableSource(name: string, snippet: string): string {
  const body =
    name === "vanilla"
      ? snippet
          .split("\n")
          .filter((line) => !line.startsWith("<docent-"))
          .join("\n")
          .trimEnd()
      : snippet.trimEnd();
  return `${body}\n`;
}

function linkCompilerModules(root: string): void {
  const modules = join(root, "node_modules");
  mkdirSync(join(modules, "@types"), { recursive: true });
  const links = [
    ["@types/node", join(repoRoot, "node_modules/@types/node")],
    ["vue", join(repoRoot, "node_modules/vue")],
    ["vue-router", join(repoRoot, "node_modules/vue-router")],
    ["svelte", join(repoRoot, "node_modules/svelte")],
  ] as const;
  for (const [name, target] of links) {
    symlinkSync(target, join(modules, name));
  }
}

function compilerPaths(root: string, name: string): Record<string, string[]> {
  const paths: Record<string, string[]> = {
    "@drawerhq/docent-react": [join(repoRoot, "packages/react/src/index.ts")],
    "@drawerhq/docent-vue/router": [
      join(repoRoot, "packages/vue/src/router.ts"),
    ],
    "@drawerhq/docent-vue": [join(repoRoot, "packages/vue/src/index.ts")],
    "@drawerhq/docent-svelte/kit": [
      join(repoRoot, "packages/svelte/src/kit.ts"),
    ],
    "@drawerhq/docent-svelte": [join(repoRoot, "packages/svelte/src/index.ts")],
    "@drawerhq/docent-dom": [join(repoRoot, "packages/dom/src/index.ts")],
    "@drawerhq/docent-core": [join(repoRoot, "packages/core/src/index.ts")],
    react: [
      join(repoRoot, "packages/react/node_modules/@types/react/index.d.ts"),
    ],
    "react/jsx-runtime": [
      join(
        repoRoot,
        "packages/react/node_modules/@types/react/jsx-runtime.d.ts",
      ),
    ],
    "react-dom": [
      join(repoRoot, "packages/react/node_modules/@types/react-dom/index.d.ts"),
    ],
  };
  if (name === "sveltekit") {
    paths["$app/state"] = [join(root, "src/app-state.ts")];
    paths["$app/navigation"] = [join(root, "src/app-navigation.ts")];
  }
  return paths;
}

async function typecheckSnippet(
  root: string,
  name: string,
  snippet: string,
): Promise<void> {
  const file = snippetPath(name);
  writeFileSync(join(root, file), checkableSource(name, snippet));
  if (name === "vue" || name === "vue-router") {
    writeFileSync(
      join(root, "src/vue-app.d.ts"),
      'import type { App } from "vue";\nimport type { Router } from "vue-router";\ndeclare global {\n  const app: App;\n  const router: Router;\n}\nexport {};\n',
    );
  }
  if (name === "sveltekit") {
    writeFileSync(
      join(root, "src/app-state.ts"),
      'export const page: { readonly url: { readonly pathname: string } } = {\n  url: { pathname: "/" },\n};\n',
    );
    writeFileSync(
      join(root, "src/app-navigation.ts"),
      "export function goto(href: string): Promise<void> {\n  void href;\n  return Promise.resolve();\n}\n",
    );
  }
  linkCompilerModules(root);
  const svelte = name === "svelte" || name === "sveltekit";
  const compilerOptions: Record<string, unknown> = {
    target: "ES2022",
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    module: "ESNext",
    moduleResolution: "bundler",
    verbatimModuleSyntax: true,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    isolatedDeclarations: false,
    types: svelte ? ["node", "svelte"] : ["node"],
    paths: compilerPaths(root, name),
  };
  if (name === "next" || name === "react") compilerOptions.jsx = "react-jsx";
  writeFileSync(
    join(root, "tsconfig.json"),
    `${JSON.stringify({ compilerOptions, include: ["src"] }, null, 2)}\n`,
  );
  const bin = svelte
    ? join(repoRoot, "packages/svelte/node_modules/.bin/svelte-check")
    : join(repoRoot, "node_modules/typescript/bin/tsc");
  const args = svelte
    ? ["--tsconfig", "tsconfig.json", "--threshold", "error"]
    : ["--noEmit", "-p", "tsconfig.json", "--pretty", "false"];
  try {
    execFileSync(bin, args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    throw new Error(compilerOutput(error).trim() || "snippet typecheck failed");
  }
}

function compilerOutput(error: unknown): string {
  if (typeof error !== "object" || error === null) return "";
  return `${field(error, "stdout")}\n${field(error, "stderr")}`;
}

function field(error: object, key: string): string {
  if (!(key in error)) return "";
  const value: unknown = Reflect.get(error, key);
  return typeof value === "string" ? value : "";
}
