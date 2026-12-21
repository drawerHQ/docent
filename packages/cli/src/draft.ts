import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { compileIdPattern, loadConfig } from "./config.js";
import { unifiedDiff } from "./draft-diff.js";
import {
  type AttributeEdit,
  appendRegistryEntries,
  type DraftedEntry,
  insertAttributes,
} from "./draft-edit.js";
import {
  findInSource,
  isScriptFile,
  type RawCandidate,
  templateSkipReason,
} from "./draft-find.js";
import {
  areasOf,
  DRAFT_BATCH_SIZE,
  DRAFT_SYSTEM_PROMPT,
  type DraftPayload,
  draftUserMessage,
  prepareDraftCandidate,
} from "./draft-prompt.js";
import {
  DRAFT_TIMEOUT_MS,
  type DraftProviderName,
  DraftRequestError,
  defaultBaseUrl,
  draftApiKey,
  parseProvider,
  requestDraftText,
} from "./draft-provider.js";
import { CliError } from "./errors.js";
import { loadRegistry } from "./load.js";
import { pathIncluded } from "./match.js";
import { isRecord } from "./record.js";
import type { RunIO } from "./run.js";
import { listProjectFiles } from "./scan.js";

interface Skip {
  readonly file: string;
  readonly reason: string;
}

interface Accepted {
  readonly payload: DraftPayload;
  readonly entry: DraftedEntry;
  readonly rename: string | undefined;
}

export async function runDraft(
  io: RunIO,
  positionals: readonly string[],
  values: Record<string, unknown>,
): Promise<{ exitCode: number; output: string }> {
  const provider = readProvider(values.provider);
  const model = readModel(values.model);
  const baseUrl = readBaseUrl(values["base-url"], provider);
  const limit = readLimit(values.limit);
  const area = readArea(values.area);
  const write = values.write === true;
  const yes = values.yes === true;
  const includeContext = values["no-context"] !== true;
  const env = io.env ?? process.env;

  const config = loadConfig(io.cwd);
  const loaded = await loadRegistry(io.cwd, config);
  const { files, skipped } = await resolveFiles(io.cwd, config, positionals);
  const found = collectCandidates(io.cwd, files);
  const areaFiltered = found.candidates.filter((candidate) =>
    area === undefined ? true : matchesArea(candidate.file, area),
  );
  const limited = [...areaFiltered]
    .sort((left, right) => {
      if (left.file !== right.file) return left.file < right.file ? -1 : 1;
      return left.offset - right.offset;
    })
    .slice(0, limit);
  const templates = skipped.filter((skip) =>
    skip.reason.startsWith("Vue, Svelte"),
  );

  emitLines(
    io.stdout,
    skipped.map((skip) => `Skipped ${skip.file}: ${skip.reason}`),
  );
  emitLines(
    io.stdout,
    found.warnings.map(
      (warning) => `Warning: ${warning.file}: ${warning.message}`,
    ),
  );

  if (limited.length === 0) {
    return {
      exitCode: 0,
      output: summaryLine(0, 0, templates.length, 0),
    };
  }

  let redacted = 0;
  const payloads = limited.map((candidate, index) => {
    const prepared = prepareDraftCandidate(
      candidate,
      String(index + 1),
      includeContext,
    );
    redacted += prepared.redacted;
    return prepared.payload;
  });
  const fileCount = new Set(payloads.map((payload) => payload.file)).size;
  emit(
    io.stdout,
    previewLine(fileCount, payloads.length, provider, model, baseUrl, redacted),
  );
  if (io.tty !== true && !yes) {
    throw new CliError(
      "Refusing to send the draft request because stdout is not a terminal. Pass --yes to continue.",
    );
  }

  const ids = Object.keys(loaded.record);
  const areas = areasOf(ids);
  const requiredArea =
    area !== undefined && !area.includes("/") && !area.includes("\\")
      ? area
      : undefined;
  const replies: string[] = [];
  for (const batch of batches(payloads, DRAFT_BATCH_SIZE)) {
    const user = draftUserMessage({
      idPattern: config.idPattern,
      ids,
      areas,
      area: requiredArea,
      candidates: batch,
    });
    try {
      replies.push(
        await requestDraftText({
          provider,
          model,
          baseUrl,
          system: DRAFT_SYSTEM_PROMPT,
          user,
          apiKey: draftApiKey(provider, env),
          timeoutMs: DRAFT_TIMEOUT_MS,
        }),
      );
    } catch (error) {
      if (error instanceof DraftRequestError) {
        emit(io.stderr, error.message);
        return { exitCode: 1, output: "" };
      }
      throw error;
    }
  }

  const pattern = compileIdPattern(config.idPattern);
  const known = new Map(payloads.map((payload) => [payload.ref, payload]));
  const notes: string[] = [];
  const accepted: Accepted[] = [];
  let invalid = 0;
  const taken = new Set(ids);
  let replyIndex = 0;
  for (const batch of batches(payloads, DRAFT_BATCH_SIZE)) {
    const reply = replies[replyIndex];
    replyIndex += 1;
    const items = reply === undefined ? undefined : parseReply(reply);
    if (items === undefined) {
      emit(io.stderr, "Invalid model reply: expected a JSON array.");
      return { exitCode: 1, output: "" };
    }
    const batchRefs = new Set(batch.map((payload) => payload.ref));
    const used = new Set<string>();
    for (const item of items) {
      const result = acceptItem(item, pattern, known, batchRefs, used, taken);
      if (!result.ok) {
        invalid += 1;
        notes.push(`Invalid ref ${result.ref}: ${result.reason}.`);
        continue;
      }
      if (result.rename) {
        notes.push(
          `Renamed "${result.requestedId}" to "${result.entry.id}" because the id already exists.`,
        );
      }
      const payload = known.get(result.entry.ref);
      if (!payload) continue;
      accepted.push({
        payload,
        entry: {
          id: result.entry.id,
          title: result.entry.title,
          summary: result.entry.summary,
        },
        rename: result.rename,
      });
      taken.add(result.entry.id);
    }
  }

  const byFile = new Map<string, AttributeEdit[]>();
  for (const item of accepted) {
    const edits = byFile.get(item.payload.file) ?? [];
    edits.push({
      offset: offsetOf(limited, item.payload.ref),
      id: item.entry.id,
    });
    byFile.set(item.payload.file, edits);
  }

  const registryRel = projectRelative(io.cwd, loaded.file);
  const originals = new Map<string, string>();
  const read = (file: string): string => {
    const cached = originals.get(file);
    if (cached !== undefined) return cached;
    const text = readFileSync(join(io.cwd, file), "utf8");
    originals.set(file, text);
    return text;
  };
  const next = new Map<string, string>();
  for (const [file, edits] of byFile) {
    next.set(file, insertAttributes(read(file), edits));
  }
  if (accepted.length > 0) {
    const current = next.get(registryRel) ?? read(registryRel);
    next.set(
      registryRel,
      appendRegistryEntries(
        registryRel,
        current,
        accepted.map((item) => item.entry),
      ),
    );
  }

  const diffs: string[] = [];
  const changed: string[] = [];
  for (const [file, updated] of [...next.entries()].sort((left, right) =>
    left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0,
  )) {
    const before = read(file);
    if (before === updated) continue;
    changed.push(file);
    const diff = unifiedDiff(file, before, updated);
    if (diff.length > 0) diffs.push(diff);
    if (write) writeFileSync(join(io.cwd, file), updated);
  }

  const lines = [
    ...notes,
    ...(notes.length > 0 && diffs.length > 0 ? [""] : []),
    ...diffs,
    summaryLine(
      accepted.length,
      invalid,
      templates.length,
      write ? changed.length : 0,
    ),
  ];
  return {
    exitCode: 0,
    output: lines.filter((line) => line.length > 0).join("\n"),
  };
}

function offsetOf(candidates: readonly RawCandidate[], ref: string): number {
  const index = Number(ref) - 1;
  return candidates[index]?.offset ?? 0;
}

function acceptItem(
  item: unknown,
  pattern: RegExp,
  known: ReadonlyMap<string, DraftPayload>,
  batchRefs: ReadonlySet<string>,
  used: Set<string>,
  taken: ReadonlySet<string>,
):
  | {
      ok: true;
      requestedId: string;
      rename: string | undefined;
      entry: { ref: string; id: string; title: string; summary: string };
    }
  | { ok: false; ref: string; reason: string } {
  if (!isRecord(item)) return { ok: false, ref: "?", reason: "not an object" };
  const ref = typeof item.ref === "string" ? item.ref : "";
  if (
    typeof item.ref !== "string" ||
    typeof item.id !== "string" ||
    typeof item.title !== "string" ||
    typeof item.summary !== "string"
  ) {
    return {
      ok: false,
      ref: ref.length > 0 ? ref : "?",
      reason: "missing ref, id, title, or summary",
    };
  }
  if (!batchRefs.has(item.ref) || !known.has(item.ref)) {
    return { ok: false, ref: item.ref, reason: "unknown ref" };
  }
  if (used.has(item.ref)) {
    return { ok: false, ref: item.ref, reason: "duplicate ref" };
  }
  used.add(item.ref);
  if (!pattern.test(item.id)) {
    return {
      ok: false,
      ref: item.ref,
      reason: `id ${JSON.stringify(item.id)} does not match the id pattern`,
    };
  }
  const title = item.title.trim();
  const summary = item.summary.trim();
  if (title.length === 0) {
    return { ok: false, ref: item.ref, reason: "title is empty" };
  }
  if (summary.length === 0) {
    return { ok: false, ref: item.ref, reason: "summary is empty" };
  }
  if (summary.length > 160) {
    return {
      ok: false,
      ref: item.ref,
      reason: "summary is longer than 160 characters",
    };
  }
  const id = uniqueId(item.id, taken);
  if (!pattern.test(id)) {
    return {
      ok: false,
      ref: item.ref,
      reason: `id ${JSON.stringify(id)} does not match the id pattern`,
    };
  }
  return {
    ok: true,
    requestedId: item.id,
    rename: id === item.id ? undefined : id,
    entry: { ref: item.ref, id, title, summary },
  };
}

function uniqueId(id: string, taken: ReadonlySet<string>): string {
  if (!taken.has(id)) return id;
  let suffix = 2;
  while (taken.has(`${id}-${String(suffix)}`)) suffix += 1;
  return `${id}-${String(suffix)}`;
}

function parseReply(text: string): unknown[] | undefined {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(trimmed);
  const source = fenced?.[1] ?? trimmed;
  try {
    const value: unknown = JSON.parse(source);
    return Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function collectCandidates(
  root: string,
  files: readonly string[],
): {
  candidates: RawCandidate[];
  warnings: { file: string; message: string }[];
} {
  const candidates: RawCandidate[] = [];
  const warnings: { file: string; message: string }[] = [];
  for (const file of files) {
    let source: string;
    try {
      source = readFileSync(join(root, file), "utf8");
    } catch (error) {
      warnings.push({
        file,
        message: error instanceof Error ? error.message : String(error),
      });
      continue;
    }
    const found = findInSource(file, source);
    if (found.warning) warnings.push({ file, message: found.warning });
    candidates.push(...found.candidates);
  }
  return { candidates, warnings };
}

async function resolveFiles(
  root: string,
  config: ReturnType<typeof loadConfig>,
  positionals: readonly string[],
): Promise<{ files: string[]; skipped: Skip[] }> {
  const skipped: Skip[] = [];
  const paths =
    positionals.length === 0
      ? await listProjectFiles(root, config)
      : positionals.map((file) => existingFile(root, file));
  const files: string[] = [];
  for (const file of paths) {
    const template = templateSkipReason(file);
    if (template) {
      skipped.push({ file, reason: template });
      continue;
    }
    if (!pathIncluded(file, config)) {
      skipped.push({ file, reason: "outside include." });
      continue;
    }
    if (!isScriptFile(file)) {
      skipped.push({ file, reason: "not a JavaScript or TypeScript file." });
      continue;
    }
    files.push(file);
  }
  return { files, skipped };
}

function existingFile(root: string, file: string): string {
  const rel = projectRelative(root, isAbsolute(file) ? file : join(root, file));
  const abs = join(root, rel);
  if (!existsSync(abs)) throw new CliError(`File not found: ${rel}`);
  if (statSync(abs).isDirectory()) {
    throw new CliError(`${rel} is a directory. Pass files to docent draft.`);
  }
  return rel;
}

function projectRelative(root: string, file: string): string {
  if (!isAbsolute(file)) return file.replaceAll("\\", "/");
  const rel = relative(root, file);
  if (rel.startsWith("..") || isAbsolute(rel))
    return file.replaceAll("\\", "/");
  return rel.replaceAll("\\", "/");
}

function matchesArea(file: string, area: string): boolean {
  const norm = area
    .replaceAll("\\", "/")
    .replace(/^\.\//, "")
    .replace(/\/$/, "");
  if (norm.length === 0) return true;
  if (file === norm || file.startsWith(`${norm}/`)) return true;
  return file.split("/").includes(norm);
}

function readProvider(value: unknown): DraftProviderName {
  if (typeof value !== "string" || value.length === 0) {
    throw new CliError(
      "Missing --provider. Use openai-compatible or anthropic.",
    );
  }
  const provider = parseProvider(value);
  if (!provider) {
    throw new CliError(
      `Unknown provider "${value}". Use openai-compatible or anthropic.`,
    );
  }
  return provider;
}

function readModel(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new CliError("Missing --model. docent draft has no default model.");
  }
  return value;
}

function readBaseUrl(value: unknown, provider: DraftProviderName): string {
  if (typeof value !== "string" || value.length === 0)
    return defaultBaseUrl(provider);
  return value;
}

function readLimit(value: unknown): number {
  if (value === undefined) return 50;
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
    throw new CliError("--limit must be a non-negative integer.");
  }
  return Number(value);
}

function readArea(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const area = value.trim();
  return area.length === 0 ? undefined : area;
}

function batches<T>(items: readonly T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

function previewLine(
  files: number,
  candidates: number,
  provider: string,
  model: string,
  baseUrl: string,
  redacted: number,
): string {
  return `docent draft: ${noun(files, "file", "files")}, ${noun(candidates, "candidate", "candidates")}, provider ${provider}, model ${model}, base URL ${baseUrl}, ${noun(redacted, "literal", "literals")} redacted`;
}

function summaryLine(
  drafted: number,
  invalid: number,
  templates: number,
  wrote: number,
): string {
  if (drafted === 0 && invalid === 0) {
    const base = "No untagged controls to draft.";
    return templates === 0 ? base : `${base} ${templateClause(templates)}`;
  }
  const parts = [`Drafted ${noun(drafted, "entry", "entries")}.`];
  if (invalid > 0) {
    parts.push(`Skipped ${noun(invalid, "invalid item", "invalid items")}.`);
  }
  if (templates > 0) parts.push(templateClause(templates));
  if (wrote > 0) parts.push(`Wrote ${noun(wrote, "file", "files")}.`);
  return parts.join(" ");
}

function templateClause(count: number): string {
  return `Skipped ${noun(count, "template file", "template files")}.`;
}

function noun(count: number, one: string, many: string): string {
  return `${String(count)} ${count === 1 ? one : many}`;
}

function emit(target: (text: string) => void, text: string): void {
  if (text.length === 0) return;
  target(text.endsWith("\n") ? text : `${text}\n`);
}

function emitLines(
  target: (text: string) => void,
  lines: readonly string[],
): void {
  if (lines.length === 0) return;
  emit(target, lines.join("\n"));
}
