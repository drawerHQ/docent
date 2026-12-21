import { join } from "node:path";
import { type RunIO, run } from "../../../packages/cli/src/run.ts";

export const repoRoot: string = process.cwd();

export function fixture(name: string): string {
  return join(repoRoot, "packages/cli/test/fixtures", name);
}

export async function cli(
  argv: readonly string[],
  cwd: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const io: RunIO = {
    cwd,
    color: false,
    stdout(text: string): void {
      stdout += text;
    },
    stderr(text: string): void {
      stderr += text;
    },
  };
  const code = await run([...argv], io);
  return { code, stdout, stderr };
}
