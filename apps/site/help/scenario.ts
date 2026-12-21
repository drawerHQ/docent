import {
  defineHelp,
  type HelpEntry,
  type HelpEntryInput,
  type HelpIssue,
  type HelpRegistry,
  validateHelp,
} from "@drawerhq/docent-core";
import siteRegistry from "./registry";

export const scenarios = [
  "dialogs",
  "toolbar",
  "table",
  "scrollers",
  "drawer",
] as const;

export type ScenarioName = (typeof scenarios)[number];

export function isScenario(value: string | null): value is ScenarioName {
  return scenarios.some((name) => name === value);
}

export type ScenarioResult =
  | { ok: true; registry: HelpRegistry }
  | { ok: false; issues: HelpIssue[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEntryInput(value: unknown): value is HelpEntryInput {
  return (
    isRecord(value) &&
    typeof value.title === "string" &&
    typeof value.summary === "string"
  );
}

function toInput(entry: HelpEntry): HelpEntryInput {
  const input: HelpEntryInput = {
    title: entry.title,
    summary: entry.summary,
  };
  if (entry.description !== undefined) input.description = entry.description;
  if (entry.items !== undefined)
    input.items = entry.items.map((item) => ({ ...item }));
  if (entry.article !== undefined) input.article = entry.article;
  if (entry.icon !== undefined) input.icon = entry.icon;
  if (entry.keywords !== undefined) input.keywords = [...entry.keywords];
  if (entry.related !== undefined) input.related = [...entry.related];
  if (entry.level !== undefined) input.level = entry.level;
  if (entry.parent !== undefined) input.parent = entry.parent;
  if (entry.owner !== undefined) input.owner = entry.owner;
  if (entry.since !== undefined) input.since = entry.since;
  if (entry.deprecated !== undefined) input.deprecated = entry.deprecated;
  if (entry.source !== undefined) input.source = entry.source;
  return input;
}

export function scenarioRecord(
  name: ScenarioName,
): Record<string, HelpEntryInput> {
  const prefix = `play.${name}`;
  const record: Record<string, HelpEntryInput> = {};
  for (const entry of siteRegistry.entries()) {
    if (entry.id === prefix || entry.id.startsWith(`${prefix}.`)) {
      record[entry.id] = toInput(entry);
    }
  }
  return record;
}

function baseRecord(name: ScenarioName): Record<string, HelpEntryInput> {
  const prefix = `play.${name}`;
  const record: Record<string, HelpEntryInput> = {};
  for (const entry of siteRegistry.entries()) {
    if (entry.id === prefix || entry.id.startsWith(`${prefix}.`)) continue;
    record[entry.id] = toInput(entry);
  }
  return record;
}

const invalidJson: HelpIssue = {
  severity: "error",
  code: "invalid-json",
  message: "Help JSON is not valid.",
};

/** Validate scenario JSON against the rest of the site registry. Errors do not throw. */
export function applyScenario(
  name: ScenarioName,
  source: string,
): ScenarioResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source) as unknown;
  } catch {
    return { ok: false, issues: [invalidJson] };
  }
  if (!isRecord(parsed)) {
    return { ok: false, issues: validateHelp(parsed) };
  }
  const merged: Record<string, unknown> = { ...baseRecord(name), ...parsed };
  const issues = validateHelp(merged);
  const errors = issues.filter((issue) => issue.severity === "error");
  if (errors.length > 0) return { ok: false, issues: errors };
  const typed: Record<string, HelpEntryInput> = {};
  for (const [id, value] of Object.entries(merged)) {
    if (!isEntryInput(value)) {
      return {
        ok: false,
        issues: [
          {
            severity: "error",
            code: "invalid-shape",
            id,
            message: `Entry "${id}" is not an object.`,
          },
        ],
      };
    }
    typed[id] = value;
  }
  return { ok: true, registry: defineHelp(typed) };
}
