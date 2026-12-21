import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cssVariables, listPublicApi } from "./lib/public-api.mjs";

const MINIMUM = {
  core: 53,
  react: 21,
  dom: 7,
  vue: 8,
  svelte: 9,
  theme: 1,
  ai: 7,
  cli: 4,
};

const root = join(import.meta.dirname, "../../..");
const api = listPublicApi(root);
const lines = [];
for (const pkg of api) {
  const names = pkg.groups.flatMap((group) =>
    group.exports.map((item) => item.name),
  );
  if (names.length === 0) {
    throw new Error(`${pkg.id} produced no public exports`);
  }
  const minimum = MINIMUM[pkg.id];
  if (minimum === undefined) throw new Error(`no minimum for ${pkg.id}`);
  if (names.length < minimum) {
    throw new Error(
      `${pkg.id} has ${names.length} exports, expected at least ${minimum}`,
    );
  }
  const page = readFileSync(
    join(root, "apps/site/content/docs/api", `${pkg.id}.mdx`),
    "utf8",
  );
  const headings = new Set(page.split("\n"));
  const missing = names.filter((name) => !headings.has(`## ${name}`));
  if (missing.length > 0) {
    throw new Error(
      `${pkg.id} is missing reference headings: ${missing.join(", ")}`,
    );
  }
  lines.push(`${pkg.id} ${names.length}`);
}

const css = readFileSync(join(root, "packages/theme/theme.css"), "utf8");
const variables = cssVariables(css);
const themePage = readFileSync(
  join(root, "apps/site/content/docs/api/theme.mdx"),
  "utf8",
);
const theming = readFileSync(
  join(root, "apps/site/content/docs/ui/theming.mdx"),
  "utf8",
);
const missingVars = variables.filter(
  (name) => !themePage.includes(name) || !theming.includes(name),
);
if (missingVars.length > 0) {
  throw new Error(
    `theme variables missing from the docs: ${missingVars.join(", ")}`,
  );
}
lines.push(`theme variables ${variables.length}`);
console.log(lines.join("\n"));
