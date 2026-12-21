import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseSync } from "oxc-parser";

const COMMANDS = [
  "init",
  "check",
  "diagnose",
  "coverage",
  "freshness",
  "draft",
];

export function generateCli(root) {
  const bin = join(root, "packages/cli/dist/bin.js");
  const general = helpText(bin, []);
  const commands = COMMANDS.map((command) => ({
    command,
    text: helpText(bin, [command]),
  }));
  for (const command of commands) {
    if (!general.includes(command.command)) {
      throw new Error(`general help does not list ${command.command}`);
    }
  }
  const exits = exitCodes(root);
  const formatLine = githubAnnotation(root);
  const body = render(general, commands, exits, formatLine);
  const file = join(root, "apps/site/content/docs/cli.mdx");
  writeFileSync(file, body);
  return { file, exits };
}

function helpText(bin, args) {
  const result = spawnSync(process.execPath, [bin, ...args, "--help"], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(
      `docent ${args.join(" ")} --help exited ${result.status}: ${result.stderr}`,
    );
  }
  const text = result.stdout.replace(/\s+$/, "");
  if (text.length === 0)
    throw new Error(`empty help for ${args.join(" ") || "docent"}`);
  return text;
}

function exitCodes(root) {
  const errorsPath = join(root, "packages/cli/src/errors.ts");
  const source = readFileSync(errorsPath, "utf8");
  const parsed = parseSync(errorsPath, source, {
    sourceType: "module",
    lang: "ts",
  });
  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors.map((error) => error.message).join("\n"));
  }
  const declared = [];
  for (const statement of parsed.program.body) {
    const klass = statement.declaration;
    if (
      statement.type !== "ExportNamedDeclaration" ||
      klass?.type !== "ClassDeclaration"
    ) {
      continue;
    }
    for (const element of klass.body?.body ?? []) {
      if (element.key?.name !== "exitCode") continue;
      const value = element.value;
      if (value?.type !== "Literal" || typeof value.value !== "number") {
        throw new Error("CliError.exitCode is not a numeric literal");
      }
      declared.push({ code: value.value, name: klass.id?.name ?? "CliError" });
    }
  }
  if (declared.length === 0) {
    throw new Error("errors.ts does not declare an exitCode literal");
  }
  const found = new Map();
  const dir = join(root, "packages/cli/src");
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".ts")) continue;
    const text = readFileSync(join(dir, name), "utf8");
    for (const match of text.matchAll(/exitCode:\s*(\d+)/g)) {
      addCode(found, Number(match[1]), name);
    }
    for (const match of text.matchAll(
      /const exitCode = [^;\n]*\? (\d+) : (\d+)/g,
    )) {
      addCode(found, Number(match[1]), name);
      addCode(found, Number(match[2]), name);
    }
    if (name === "run.ts") {
      for (const match of text.matchAll(/return (\d+);/g)) {
        addCode(found, Number(match[1]), name);
      }
    }
    for (const block of text.matchAll(
      /function (?:exitCode|coverageExit)\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g,
    )) {
      const body = block[1] ?? "";
      for (const match of body.matchAll(/return (\d+);/g)) {
        addCode(found, Number(match[1]), name);
      }
      for (const match of body.matchAll(/\? (\d+) : (\d+)/g)) {
        addCode(found, Number(match[1]), name);
        addCode(found, Number(match[2]), name);
      }
    }
  }
  for (const item of declared) addCode(found, item.code, "errors.ts");
  if (!found.has(0) || !found.has(1) || !found.has(2)) {
    throw new Error(
      `exit-code scan missed 0, 1, or 2: ${[...found.keys()].join(", ")}`,
    );
  }
  return { declared, found };
}

function addCode(found, code, file) {
  const list = found.get(code) ?? [];
  if (!list.includes(file)) list.push(file);
  found.set(code, list);
}

function githubAnnotation(root) {
  const source = readFileSync(join(root, "packages/cli/src/format.ts"), "utf8");
  const matches = [...source.matchAll(/return `([^`]+)`/g)];
  const found = matches.find((match) => match[1]?.includes("severity"));
  return found?.[1] ?? null;
}

function render(general, commands, exits, formatLine) {
  const lines = [
    "---",
    'title: "CLI"',
    'description: "What each docent command does, which flags it takes, and which exit codes the process returns."',
    "---",
    "",
    "This page is the command reference. The command list and the flags are the CLI's own `--help` text, captured from the built binary.",
    "",
    "## docent",
    "",
    "```text",
    general,
    "```",
    "",
  ];
  for (const command of commands) {
    lines.push(`## ${command.command}`, "", "```text", command.text, "```", "");
  }
  lines.push(
    "## Exit codes",
    "",
    "The help text does not list exit codes. `packages/cli/src/errors.ts` declares the usage-error code, and the command modules return the others.",
    "",
  );
  for (const item of exits.declared) {
    lines.push(`- \`${item.name}\` exits ${item.code}.`);
  }
  lines.push("");
  const codes = [...exits.found.entries()].sort((a, b) => a[0] - b[0]);
  for (const [code, files] of codes) {
    lines.push(
      `- Exit ${code} is returned from ${files.map((file) => `\`${file}\``).join(", ")}.`,
    );
  }
  lines.push(
    "",
    "## Output format",
    "",
    "The help text names `text` (the default), `json`, and `github`. It does not show a sample of each.",
    "",
  );
  if (formatLine) {
    lines.push(
      `\`--format github\` prints workflow commands. The template in \`packages/cli/src/format.ts\` is \`${formatLine}\`.`,
      "",
    );
  }
  if (!general.includes("--format") || !general.includes("github")) {
    throw new Error("help text is missing --format github");
  }
  const freshness = commands.find((command) => command.command === "freshness");
  if (!freshness?.text.includes("--fail-on-review")) {
    throw new Error("freshness help is missing --fail-on-review");
  }
  lines.push(
    "## CI",
    "",
    "Run `check` on every pull request. Run `freshness` when you want a review flag to fail the job. Both accept `--format github`, which is what the help text names for workflow commands. Install `@drawerhq/docent-cli` as a dev dependency so `npx docent` runs it: without a local install, `npx docent` would fetch an unrelated package named `docent`.",
    "",
    "```yaml",
    "name: docent",
    "on: [pull_request]",
    "jobs:",
    "  docent:",
    "    runs-on: ubuntu-latest",
    "    steps:",
    "      - uses: actions/checkout@v4",
    "      - uses: actions/setup-node@v4",
    "        with:",
    "          node-version: 22",
    "      - run: npm ci",
    "      - run: npx docent check --format github",
    "      - run: npx docent freshness --format github --fail-on-review",
    "```",
    "",
  );
  return `${lines.join("\n").trim()}\n`;
}
