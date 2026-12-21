import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultMessages } from "@drawerhq/docent-core";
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

test("built React output does not hard-code catalogue English", () => {
  const built = javascriptFiles(dist);
  expect(built.length).toBeGreaterThan(0);
  const literals = Object.values(defaultMessages).filter(
    (value) => !value.includes("{"),
  );
  expect(literals.length).toBeGreaterThan(0);
  const hits: string[] = [];
  for (const file of built) {
    const text = readFileSync(file, "utf8");
    for (const literal of literals) {
      const quoted =
        text.includes(`"${literal}"`) ||
        text.includes(`'${literal}'`) ||
        text.includes(`\`${literal}\``);
      if (quoted) hits.push(`${file}: ${literal}`);
    }
  }
  expect(hits).toEqual([]);
});
