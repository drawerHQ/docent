import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

const here = fileURLToPath(new URL(".", import.meta.url));
const react18Root = resolve(here, "../fixtures-react18");
const react18 = resolve(react18Root, "node_modules/react");
const reactDom18 = resolve(react18Root, "node_modules/react-dom");

function spaPreviewFallback(): Plugin {
  return {
    name: "spa-preview-fallback",
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? "";
        if (
          req.method === "GET" &&
          !url.startsWith("/assets/") &&
          !url.includes(".")
        ) {
          const query = url.includes("?") ? url.slice(url.indexOf("?")) : "";
          req.url = `/${query}`;
        }
        next();
      });
    },
  };
}

// Reuses apps/fixtures sources. `react` is the shim so Mantine's `use` resolves;
// every other react entry is React 18.3. Output stays out of apps/fixtures/dist.
export default defineConfig({
  root: here,
  appType: "spa",
  plugins: [react(), spaPreviewFallback()],
  resolve: {
    alias: [
      {
        find: "react-18-base",
        replacement: react18,
      },
      {
        find: /^react$/,
        replacement: resolve(react18Root, "react-shim.ts"),
      },
      { find: /^react\/(.*)$/, replacement: `${react18}/$1` },
      { find: /^react-dom$/, replacement: reactDom18 },
      { find: /^react-dom\/(.*)$/, replacement: `${reactDom18}/$1` },
    ],
  },
  build: {
    outDir: resolve(react18Root, "dist"),
    emptyOutDir: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4180,
    strictPort: true,
  },
});
