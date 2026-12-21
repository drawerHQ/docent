import { readFileSync, writeFileSync } from "node:fs";

// Node's type resolver cannot follow a `.svelte` specifier. Point the
// declaration at `.svelte.js`, which resolves to the sibling `.svelte.d.ts`.
const file = new URL("../dist/index.d.ts", import.meta.url);
let source = readFileSync(file, "utf8").replaceAll('.svelte"', '.svelte.js"');
const linkExport = "export { default as DocentLink }";
if (!source.includes(`@experimental */\n${linkExport}`)) {
  source = source.replace(linkExport, `/** @experimental */\n${linkExport}`);
}
writeFileSync(file, source);
