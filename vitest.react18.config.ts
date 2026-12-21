import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { firefoxLaunchEnv } from "./tests/firefox-home.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const react18Root = resolve(root, "apps/fixtures-react18/node_modules");
const reactPkg = resolve(react18Root, "react");
const reactDomPkg = resolve(react18Root, "react-dom");
const coreEntry = resolve(root, "packages/core/src/index.ts");
const domEntry = resolve(root, "packages/dom/src/index.ts");

// Same React browser tests as vitest.config.ts, resolved to react/react-dom 18.3.1.
export default defineConfig({
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  resolve: {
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
    name: "react18",
    testTimeout: 20_000,
    expect: { poll: { timeout: 5_000 } },
    include: [
      "tests/browser/react/**/*.browser.test.ts",
      "tests/browser/react/**/*.browser.test.tsx",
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
});
