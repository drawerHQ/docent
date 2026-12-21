import { readFileSync } from "node:fs";
import { join } from "node:path";

const ids = {
  "tag.tsx": "tag",
  "describe.ts": "describe",
  "open.tsx": "open",
} as const;

export function readSnippet(name: keyof typeof ids): string {
  const id = ids[name];
  const source = readFileSync(
    join(process.cwd(), "content/docs/index.mdx"),
    "utf8",
  );
  const pattern = new RegExp(
    `\`\`\`(?:tsx|ts)[^\\n]*\\bid="${id}"[^\\n]*\\n([\\s\\S]*?)\`\`\``,
  );
  const body = pattern.exec(source)?.[1];
  if (!body)
    throw new Error(`docs sample ${id} is missing from the introduction`);
  return `${body.replace(/\s+$/, "")}\n`;
}
