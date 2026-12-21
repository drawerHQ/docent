import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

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
  plugins: [react(), spaPreviewFallback()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
});
