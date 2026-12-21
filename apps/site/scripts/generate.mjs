import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { generateApi } from "./generate-api.mjs";
import { generateChangelog } from "./generate-changelog.mjs";
import { generateCli } from "./generate-cli.mjs";
import { generateMachine } from "./generate-machine.mjs";

const root = join(import.meta.dirname, "../../..");
generateApi(root);
generateCli(root);
generateChangelog(root);
const machine = await generateMachine(root);
const formatted = spawnSync(
  join(root, "node_modules/.bin/biome"),
  [
    "check",
    "--write",
    join(root, "apps/site/lib/docs-pages.generated.ts"),
    join(root, "apps/site/content/docs/api/meta.json"),
  ],
  { encoding: "utf8" },
);
if (formatted.status !== 0) {
  throw new Error(
    formatted.stdout ||
      formatted.stderr ||
      "biome failed on generated docs files",
  );
}
for (const page of machine.pages) {
  console.log(`words ${page.href} ${page.words}`);
}
console.log(`pages ${machine.pages.length}`);
