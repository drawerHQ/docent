import vue from "@vitejs/plugin-vue";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

const port = Number(process.env.DOCENT_FIXTURES_VUE_PORT ?? 4273);

/**
 * Client-side routes have no files. Preview must serve index.html for them,
 * the same way the dev server does.
 */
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

export default defineConfig({
  appType: "spa",
  plugins: [vue(), spaPreviewFallback()],
  server: { host: "127.0.0.1", port, strictPort: true },
  preview: { host: "127.0.0.1", port, strictPort: true },
});
