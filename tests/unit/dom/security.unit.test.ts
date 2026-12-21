import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const dist = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../packages/dom/dist",
);

const forbidden = [
  "innerHTML",
  "insertAdjacentHTML",
  "outerHTML",
  "cssText",
  'setAttribute("style"',
  "setAttribute('style'",
];

function javascriptFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...javascriptFiles(path));
    else if (name.endsWith(".js")) found.push(path);
  }
  return found;
}

test("built DOM output does not inject HTML or style attributes", () => {
  const built = javascriptFiles(dist);
  expect(built.length).toBeGreaterThan(0);
  for (const file of built) {
    const text = readFileSync(file, "utf8");
    for (const token of forbidden) {
      expect(text, file).not.toContain(token);
    }
  }
});
