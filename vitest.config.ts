import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig, type Plugin } from "vitest/config";
import { firefoxLaunchEnv } from "./tests/firefox-home.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const reactPkg = resolve(root, "packages/react/node_modules/react");
const reactDomPkg = resolve(root, "packages/react/node_modules/react-dom");
const coreEntry = resolve(root, "packages/core/src/index.ts");
const domEntry = resolve(root, "packages/dom/src/index.ts");

/** Package source imports `./help.svelte.js`; the file on disk is `.svelte.ts`. */
function svelteModuleSource(): Plugin {
  return {
    name: "svelte-module-source",
    async resolveId(id, importer) {
      if (!importer || !id.endsWith(".svelte.js")) return null;
      const found = await this.resolve(id, importer, { skipSelf: true });
      if (found) return found;
      return this.resolve(id.replace(/\.js$/, ".ts"), importer, {
        skipSelf: true,
      });
    },
  };
}

export default defineConfig({
  plugins: [svelte(), svelteModuleSource()],
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  resolve: {
    dedupe: ["vue", "svelte"],
    alias: [
      { find: "@drawerhq/docent-core", replacement: coreEntry },
      { find: "@drawerhq/docent-dom", replacement: domEntry },
      { find: /^react$/, replacement: reactPkg },
      { find: /^react\/(.*)$/, replacement: `${reactPkg}/$1` },
      {
        find: "react-dom/server",
        replacement: resolve(reactDomPkg, "server.node.js"),
      },
      {
        find: "react-dom/client",
        replacement: resolve(reactDomPkg, "client.js"),
      },
      { find: /^react-dom$/, replacement: reactDomPkg },
      { find: /^react-dom\/(.*)$/, replacement: `${reactDomPkg}/$1` },
    ],
  },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "jsdom",
          // CLI tests spawn git and node; leave room for a loaded CI machine.
          testTimeout: 20_000,
          expect: { poll: { timeout: 5_000 } },
          include: ["tests/**/*.unit.test.ts", "tests/**/*.unit.test.tsx"],
        },
      },
      {
        test: {
          name: "browser",
          // The first open loads help mode with a dynamic import, which can
          // take over a second on a loaded machine.
          testTimeout: 20_000,
          expect: { poll: { timeout: 5_000 } },
          include: [
            "tests/**/*.browser.test.ts",
            "tests/**/*.browser.test.tsx",
          ],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              { browser: "chromium" },
              {
                browser: "firefox",
                provider: playwright({
                  launchOptions: { env: firefoxLaunchEnv() },
                }),
              },
              { browser: "webkit" },
            ],
          },
        },
      },
    ],
  },
});
