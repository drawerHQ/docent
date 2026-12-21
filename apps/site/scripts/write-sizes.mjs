import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(siteRoot, "../..");
const bin = join(repoRoot, "node_modules", ".bin", "size-limit");
const stdout = execFileSync(
  bin,
  ["--json", "--config", join(repoRoot, ".size-limit.mjs")],
  { cwd: repoRoot, encoding: "utf8" },
);
const start = stdout.indexOf("[");
const end = stdout.lastIndexOf("]");
if (start === -1 || end === -1) {
  throw new Error("size-limit did not print a JSON array");
}
const parsed = JSON.parse(stdout.slice(start, end + 1));
if (!Array.isArray(parsed)) {
  throw new Error("size-limit JSON is not an array");
}
writeFileSync(
  join(siteRoot, "lib", "sizes.generated.json"),
  `${JSON.stringify(parsed, null, 2)}\n`,
);
