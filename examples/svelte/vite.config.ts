import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig(async () => ({
  plugins: [
    ...(await sveltekit({
      adapter: adapter({
        pages: "out",
        assets: "out",
      }),
      preprocess: vitePreprocess(),
    })),
  ],
  server: { host: "127.0.0.1" },
}));
