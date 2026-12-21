import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/help-mode.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  platform: "neutral",
  external: ["@drawerhq/docent-core"],
});
