import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/help-mode.ts", "src/guides.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  platform: "neutral",
  external: ["react", "react-dom", "@drawerhq/docent-core"],
});
