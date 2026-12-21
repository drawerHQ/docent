import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../packages/react/src",
);

const mainFiles = [
  "index.ts",
  "button.tsx",
  "provider.tsx",
  "shells.tsx",
  "load.ts",
  "snapshot.ts",
  "context.ts",
  "types.ts",
  "visibility.ts",
  "help-link.tsx",
];

const guidesEntry =
  /from\s+["'][^"']*(?:guide-nav|article-body|guides)\.js["']/;

const staticFrom =
  /from\s+["'][^"']*(?:help-mode|discovery\.js|scope\.js|host\.js|guard\.js|observer\.js|positioning\.js)/;
const dynamicCore =
  /import\s*\(\s*["'][^"']*(?:discovery|scope\.js|host\.js|guard\.js|observer\.js|positioning)/;

describe("always-loaded entry", () => {
  it("does not statically import help mode or discovery-time core", () => {
    const load = readFileSync(join(src, "load.ts"), "utf8");
    expect(load).toContain('import("./help-mode.js")');
    for (const file of mainFiles) {
      const text = readFileSync(join(src, file), "utf8").replace(
        /import\s*\(\s*["']\.\/help-mode\.js["']\s*\)/g,
        "",
      );
      expect(text, file).not.toMatch(staticFrom);
      expect(text, file).not.toMatch(dynamicCore);
      expect(text, file).not.toMatch(guidesEntry);
    }
  });

  it("does not load the guides entry from help mode", () => {
    const files = [
      join(src, "help-mode.ts"),
      ...readdirSync(join(src, "help-mode")).map((name) =>
        join(src, "help-mode", name),
      ),
    ];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/from\s+["'][^"']*\/guides\.js["']/);
    }
  });
});
