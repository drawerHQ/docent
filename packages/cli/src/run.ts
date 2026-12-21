import { parseArgs } from "node:util";
import { runCheck } from "./check.js";
import { runCoverage } from "./coverage.js";
import { runDiagnose } from "./diagnose-report.js";
import { runDraft } from "./draft.js";
import { CliError } from "./errors.js";
import { type OutputFormat, parseFormat } from "./format.js";
import { runFreshness } from "./freshness.js";
import { version } from "./index.js";
import { runInit } from "./init.js";
import { errorMessage } from "./record.js";

export interface RunIO {
  readonly cwd: string;
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly color: boolean;
  /** True when stdout is a terminal. Draft requires `--yes` otherwise. */
  readonly tty?: boolean;
  readonly env?: Readonly<Record<string, string | undefined>>;
}

const COMMANDS = [
  "init",
  "check",
  "diagnose",
  "coverage",
  "freshness",
  "draft",
] as const;
type Command = (typeof COMMANDS)[number];

const COMMAND_FLAGS: Record<Command, readonly string[]> = {
  init: ["force", "dry-run"],
  check: ["format", "strict"],
  diagnose: ["format", "allow-missing"],
  coverage: ["format", "strict"],
  freshness: [
    "format",
    "base",
    "committed-only",
    "app-version",
    "fail-on-review",
  ],
  draft: [
    "provider",
    "model",
    "base-url",
    "write",
    "limit",
    "area",
    "no-context",
    "yes",
  ],
};

export async function run(argv: readonly string[], io: RunIO): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: [...argv],
      strict: true,
      allowPositionals: true,
      options: {
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
        format: { type: "string" },
        strict: { type: "boolean" },
        "allow-missing": { type: "boolean" },
        force: { type: "boolean" },
        "dry-run": { type: "boolean" },
        base: { type: "string" },
        "committed-only": { type: "boolean" },
        "app-version": { type: "string" },
        "fail-on-review": { type: "boolean" },
        provider: { type: "string" },
        model: { type: "string" },
        "base-url": { type: "string" },
        write: { type: "boolean" },
        limit: { type: "string" },
        area: { type: "string" },
        "no-context": { type: "boolean" },
        yes: { type: "boolean" },
      },
    });
  } catch (error) {
    write(io.stderr, errorMessage(error));
    return 2;
  }

  const values = parsed.values;
  if (values.help === true) {
    const command = parsed.positionals[0];
    if (command === undefined) {
      write(io.stdout, generalHelp());
      return 0;
    }
    if (!isCommand(command)) {
      write(io.stderr, `Unknown command "${command}".\n${generalHelp()}`);
      return 2;
    }
    write(io.stdout, commandHelp(command));
    return 0;
  }
  if (values.version === true) {
    write(io.stdout, version);
    return 0;
  }

  const [command, ...rest] = parsed.positionals;
  if (command === undefined) {
    write(io.stderr, `Missing command.\n${generalHelp()}`);
    return 2;
  }
  if (!isCommand(command)) {
    write(io.stderr, `Unknown command "${command}".\n${generalHelp()}`);
    return 2;
  }
  const unexpected = unexpectedFlag(command, values as Record<string, unknown>);
  if (unexpected) {
    write(
      io.stderr,
      `Unknown option --${unexpected} for ${command}.\n${commandHelp(command)}`,
    );
    return 2;
  }
  if (command !== "diagnose" && command !== "draft" && rest.length > 0) {
    write(io.stderr, `${command} does not take positional arguments.`);
    return 2;
  }

  const formatText =
    typeof values.format === "string" ? values.format : undefined;
  if (values.format !== undefined && formatText === undefined) {
    write(
      io.stderr,
      `Unknown format "${String(values.format)}". Use text, json, or github.`,
    );
    return 2;
  }
  const format = parseFormat(formatText);
  if (formatText !== undefined && format === undefined) {
    write(
      io.stderr,
      `Unknown format "${formatText}". Use text, json, or github.`,
    );
    return 2;
  }
  const outputFormat: OutputFormat = format ?? "text";

  try {
    const result = await dispatch(
      command,
      rest,
      io,
      outputFormat,
      values as Record<string, unknown>,
    );
    write(io.stdout, result.output);
    return result.exitCode;
  } catch (error) {
    if (error instanceof CliError) {
      write(io.stderr, error.message);
      return error.exitCode;
    }
    write(io.stderr, errorMessage(error));
    return 2;
  }
}

async function dispatch(
  command: Command,
  positionals: readonly string[],
  io: RunIO,
  format: OutputFormat,
  values: Record<string, unknown>,
): Promise<{ exitCode: number; output: string }> {
  if (command === "init") {
    return runInit(io.cwd, {
      force: values.force === true,
      dryRun: values["dry-run"] === true,
    });
  }
  if (command === "check") {
    return runCheck(io.cwd, {
      format,
      strict: values.strict === true,
      color: io.color,
    });
  }
  if (command === "diagnose") {
    return runDiagnose(io.cwd, positionals, {
      format,
      color: io.color,
      allowMissing: values["allow-missing"] === true,
    });
  }
  if (command === "coverage") {
    return runCoverage(io.cwd, {
      format,
      strict: values.strict === true,
      color: io.color,
    });
  }
  if (command === "draft") {
    return runDraft(io, positionals, values);
  }
  return runFreshness(io.cwd, {
    format,
    color: io.color,
    base: typeof values.base === "string" ? values.base : undefined,
    committedOnly: values["committed-only"] === true,
    appVersion:
      typeof values["app-version"] === "string"
        ? values["app-version"]
        : undefined,
    failOnReview: values["fail-on-review"] === true,
  });
}

function unexpectedFlag(
  command: Command,
  values: Record<string, unknown>,
): string | undefined {
  const allowed = new Set<string>([
    ...COMMAND_FLAGS[command],
    "help",
    "version",
  ]);
  for (const [flag, value] of Object.entries(values)) {
    if (value === undefined || value === false) continue;
    if (!allowed.has(flag)) return flag;
  }
  return undefined;
}

function isCommand(value: string): value is Command {
  return (COMMANDS as readonly string[]).includes(value);
}

function write(target: (text: string) => void, text: string): void {
  if (text.length === 0) return;
  target(text.endsWith("\n") ? text : `${text}\n`);
}

function generalHelp(): string {
  return `docent — validate help tags, coverage, and freshness

Usage: docent <command> [options]

Commands:
  init        Create a config, example registry, and articles
  check       Compare data-help tags with the registry
  diagnose    Format DiagnoseResult JSON from browser tests
  coverage    Report opted-in components that lack help tags
  freshness   Flag help text that changed code still references
  draft       Draft help text for untagged controls

Options:
  -h, --help           Show help
  -v, --version        Print the version
  --format <format>    text (default), json, or github`;
}

function commandHelp(command: Command): string {
  if (command === "init") {
    return `docent init — create docent config and example help content

Usage: docent init [options]

Options:
  --force      Overwrite existing files
  --dry-run    Print the files and snippets without writing
  -h, --help   Show help`;
  }
  if (command === "check") {
    return `docent check — compare data-help tags with the registry

Usage: docent check [options]

Options:
  --format <format>    text (default), json, or github
  --strict             Fail when warnings are reported
  -h, --help           Show help`;
  }
  if (command === "diagnose") {
    return `docent diagnose — format saved diagnose JSON

Usage: docent diagnose <files...> [options]

Options:
  --format <format>    text (default), json, or github
  --allow-missing      Exit 0 even when results list missing ids
  -h, --help           Show help`;
  }
  if (command === "coverage") {
    return `docent coverage — check opted-in components are tagged

Usage: docent coverage [options]

Options:
  --format <format>    text (default), json, or github
  --strict             Fail when a component is uncovered
  -h, --help           Show help`;
  }
  if (command === "draft") {
    return `docent draft — draft help text for untagged controls

Usage: docent draft [files...] [options]

Options:
  --provider <name>   openai-compatible or anthropic (required)
  --model <name>      Model name (required, no default)
  --base-url <url>    Provider base URL
  --write             Apply the diff to the project
  --limit <n>         Maximum candidates (default 50)
  --area <prefix>     Limit files to a path prefix or area
  --no-context        Send element facts only, without surrounding lines
  --yes               Send the request when stdout is not a terminal
  -h, --help          Show help`;
  }
  return `docent freshness — flag help text to review after code changes

Usage: docent freshness [options]

Options:
  --format <format>       text (default), json, or github
  --base <ref>            Git ref to compare (default origin/main, then main)
  --committed-only        Ignore unstaged and staged changes
  --app-version <version> Include entries older than this version
  --fail-on-review        Exit 1 when anything needs review
  -h, --help              Show help`;
}
