import { defineConfig } from "tsdown";

export default defineConfig([
  {
    entry: ["src/index.ts"],
    format: ["esm"],
    dts: true,
    clean: true,
    minify: true,
    platform: "neutral",
  },
  {
    entry: { "docent-core": "src/index.ts" },
    format: ["iife"],
    globalName: "DocentCore",
    dts: false,
    clean: false,
    minify: true,
    platform: "neutral",
    footer: "globalThis.DocentCore = DocentCore;",
  },
]);
