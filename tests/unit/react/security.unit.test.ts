import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const dist = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../packages/react/dist",
);

function javascriptFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...javascriptFiles(path));
    else if (name.endsWith(".js")) found.push(path);
  }
  return found;
}

test("built React output does not inject HTML", () => {
  const built = javascriptFiles(dist);
  expect(built.length).toBeGreaterThan(0);
  for (const file of built) {
    const text = readFileSync(file, "utf8");
    expect(text, file).not.toContain("dangerouslySetInnerHTML");
    expect(text, file).not.toMatch(/\.innerHTML\s*=/);
  }
});
