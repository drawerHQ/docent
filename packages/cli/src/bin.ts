#!/usr/bin/env node
import { run } from "./run.js";

const code = await run(process.argv.slice(2), {
  cwd: process.cwd(),
  stdout(text: string): void {
    process.stdout.write(text);
  },
  stderr(text: string): void {
    process.stderr.write(text);
  },
  color: process.stdout.isTTY === true && process.env.NO_COLOR === undefined,
  tty: process.stdout.isTTY === true,
});

if (code !== 0) {
  process.exit(code);
}
