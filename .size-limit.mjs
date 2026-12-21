import { readFileSync } from "node:fs";
import { compile, compileModule } from "svelte/compiler";
import entries from "./.size-limit.json" with { type: "json" };

const alwaysLoaded = new Set([
  "react: always loaded",
  "dom: always loaded",
  "vue: always loaded",
  "svelte: always loaded",
]);

function externalHelpMode() {
  return {
    name: "external-help-mode",
    setup(build) {
      build.onResolve({ filter: /help-mode/ }, (args) => ({
        path: args.path,
        external: true,
      }));
    },
  };
}

// .svelte and .svelte.js files are source. Measure the compiled output.
function compileSvelte() {
  return {
    name: "compile-svelte",
    setup(build) {
      build.onLoad({ filter: /\.svelte$/ }, (args) => {
        const source = readFileSync(args.path, "utf8");
        const result = compile(source, {
          filename: args.path,
          generate: "client",
          css: "external",
          dev: false,
          discloseVersion: false,
        });
        return { contents: result.js.code, loader: "js" };
      });
      build.onLoad({ filter: /\.svelte\.[jt]s$/ }, (args) => {
        const source = readFileSync(args.path, "utf8");
        const result = compileModule(source, {
          filename: args.path,
          generate: "client",
          dev: false,
        });
        return { contents: result.js.code, loader: "js" };
      });
    },
  };
}

function externalPackage(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    name: `external-${name}`,
    setup(build) {
      build.onResolve({ filter: new RegExp(`^${escaped}($|/)`) }, (args) => ({
        path: args.path,
        external: true,
      }));
    },
  };
}

export default entries.map((entry) => {
  if (entry.path?.endsWith("cli/dist/bin.js")) {
    return {
      path: entry.path,
      limit: entry.limit,
      disablePlugins: ["@size-limit/esbuild"],
    };
  }
  if (!entry.import) {
    return entry;
  }
  const nodeBundle = entry.path?.endsWith("cli/dist/index.js") === true;
  const svelteEntry = entry.name?.startsWith("svelte:") === true;
  return {
    ...entry,
    modifyEsbuildConfig(config) {
      const next = {
        ...config,
        format: "esm",
        ...(nodeBundle ? { platform: "node" } : {}),
      };
      const plugins = [...(config.plugins ?? [])];
      if (svelteEntry) {
        plugins.push(compileSvelte());
        plugins.push(externalPackage("svelte"));
      }
      if (
        entry.name === "vue: adapter only" ||
        entry.name === "svelte: adapter only"
      ) {
        plugins.push(externalPackage("@drawerhq/docent-dom"));
        plugins.push(externalPackage("@drawerhq/docent-core"));
      }
      if (alwaysLoaded.has(entry.name)) {
        // Help mode is docent-dom's own entry. Keep it out of the always-loaded tier.
        plugins.push(externalHelpMode());
      }
      if (plugins.length > (config.plugins ?? []).length) {
        next.plugins = plugins;
      }
      return next;
    },
  };
});
