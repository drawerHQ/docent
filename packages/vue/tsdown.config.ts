import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/router.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  platform: "neutral",
  external: [
    "vue",
    "vue-router",
    "@drawerhq/docent-dom",
    "@drawerhq/docent-core",
  ],
});
