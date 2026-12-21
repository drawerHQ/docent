import type { HelpEntry, HelpEntryInput, HelpIssue } from "./types.js";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

const ENTRY_FIELDS = new Set([
  "id",
  "title",
  "summary",
  "description",
  "items",
  "article",
  "icon",
  "keywords",
  "related",
  "level",
  "parent",
  "owner",
  "since",
  "deprecated",
  "source",
]);

/** Frozen, validated help entries for one locale. */
export interface HelpRegistry {
  get(id: string): HelpEntry | undefined;
  has(id: string): boolean;
  ids(): string[];
  entries(): HelpEntry[];
  readonly locale: string;
  readonly issues: readonly HelpIssue[];
}

/** Thrown when help content has validation errors. `issues` lists every error. */
export class HelpValidationError extends Error {
  readonly issues: readonly HelpIssue[];

  constructor(issues: readonly HelpIssue[]) {
    super(formatValidationMessage(issues));
    this.name = "HelpValidationError";
    this.issues = Object.freeze([...issues]);
  }
}

/** Builds a frozen registry from a record keyed by help id. */
export function defineHelp(
  record: Record<string, HelpEntryInput>,
  options?: { readonly locale?: string; readonly idPattern?: RegExp },
): HelpRegistry {
  return compile(record, options);
}

/** Checks a help record and returns every issue without throwing. */
export function validateHelp(
  record: unknown,
  options?: { readonly locale?: string; readonly idPattern?: RegExp },
): HelpIssue[] {
  if (!isRecord(record)) {
    return [
      createIssue(
        "error",
        "invalid-shape",
        undefined,
        "Help content must be an object.",
      ),
    ];
  }

  const pattern = options?.idPattern ?? ID_PATTERN;
  const ids = new Set(Object.keys(record));
  const parentOf = new Map<string, string>();
  for (const id of Object.keys(record)) {
    const value = record[id];
    if (isRecord(value) && typeof value.parent === "string")
      parentOf.set(id, value.parent);
  }

  const issues: HelpIssue[] = [];
  for (const id of Object.keys(record)) {
    validateEntry(record, id, pattern, ids, parentOf, issues);
  }
  return issues;
}

/** Builds a registry from JSON.parse output or another unknown value. */
export function parseHelpJSON(
  value: unknown,
  options?: { readonly locale?: string; readonly idPattern?: RegExp },
): HelpRegistry {
  return compile(value, options);
}

function compile(
  value: unknown,
  options?: { readonly locale?: string; readonly idPattern?: RegExp },
): HelpRegistry {
  const issues = validateHelp(value, options);
  const errors = issues.filter((item) => item.severity === "error");
  if (errors.length > 0 || !isRecord(value))
    throw new HelpValidationError(errors);

  const built: HelpEntry[] = [];
  const byId = new Map<string, HelpEntry>();
  for (const id of Object.keys(value)) {
    const raw = value[id];
    if (!isRecord(raw)) continue;
    const entry = freezeEntry(buildEntry(id, raw));
    built.push(entry);
    byId.set(id, entry);
  }

  const registry: HelpRegistry = {
    locale: options?.locale ?? "en",
    issues: Object.freeze(issues.filter((item) => item.severity === "warning")),
    get(id: string): HelpEntry | undefined {
      return byId.get(id);
    },
    has(id: string): boolean {
      return byId.has(id);
    },
    ids(): string[] {
      return built.map((entry) => entry.id);
    },
    entries(): HelpEntry[] {
      return built.slice();
    },
  };
  return Object.freeze(registry);
}

function validateEntry(
  record: Record<string, unknown>,
  id: string,
  pattern: RegExp,
  ids: ReadonlySet<string>,
  parentOf: ReadonlyMap<string, string>,
  issues: HelpIssue[],
): void {
  const value = record[id];
  if (!isRecord(value)) {
    issues.push(
      createIssue(
        "error",
        "invalid-shape",
        id,
        `Entry "${id}" is not an object.`,
      ),
    );
    return;
  }

  issues.push(...shapeErrors(id, value));
  issues.push(...unknownFieldIssues(id, value));

  if (!matchesId(id, pattern)) {
    issues.push(
      createIssue(
        "error",
        "invalid-id",
        id,
        `Id "${id}" must be lowercase segments separated by dots.`,
      ),
    );
  }

  if (typeof value.id === "string" && value.id !== id) {
    issues.push(
      createIssue(
        "error",
        "id-mismatch",
        id,
        `Id "${value.id}" does not match the key "${id}".`,
      ),
    );
  }

  if (isMissingText(value, "title")) {
    issues.push(
      createIssue("error", "empty-text", id, `Title on "${id}" is empty.`),
    );
  }
  if (isMissingText(value, "summary")) {
    issues.push(
      createIssue("error", "empty-text", id, `Summary on "${id}" is empty.`),
    );
  }

  issues.push(...emptyItemIssues(id, value.items));
  issues.push(...relationIssues(record, id, value, ids, parentOf));
}

function shapeErrors(id: string, value: Record<string, unknown>): HelpIssue[] {
  const issues: HelpIssue[] = [];
  for (const field of [
    "id",
    "title",
    "summary",
    "description",
    "article",
    "icon",
    "parent",
    "owner",
    "since",
    "source",
  ]) {
    if (!Object.hasOwn(value, field)) continue;
    if (typeof value[field] !== "string") {
      issues.push(
        createIssue(
          "error",
          "invalid-shape",
          id,
          `Field "${field}" on "${id}" must be a string.`,
        ),
      );
    }
  }

  if (Object.hasOwn(value, "level") && !isLevel(value.level)) {
    issues.push(
      createIssue(
        "error",
        "invalid-shape",
        id,
        `Field "level" on "${id}" must be "screen", "section", or "control".`,
      ),
    );
  }

  pushArrayShape(issues, id, value, "keywords", "Keyword");
  pushArrayShape(issues, id, value, "related", "Related id");
  pushItemShape(issues, id, value.items);
  pushDeprecatedShape(
    issues,
    id,
    value.deprecated,
    Object.hasOwn(value, "deprecated"),
  );
  return issues;
}

function pushArrayShape(
  issues: HelpIssue[],
  id: string,
  value: Record<string, unknown>,
  field: "keywords" | "related",
  label: string,
): void {
  if (!Object.hasOwn(value, field)) return;
  const list = value[field];
  if (!Array.isArray(list)) {
    issues.push(
      createIssue(
        "error",
        "invalid-shape",
        id,
        `Field "${field}" on "${id}" must be an array.`,
      ),
    );
    return;
  }
  for (let index = 0; index < list.length; index += 1) {
    if (typeof list[index] !== "string") {
      issues.push(
        createIssue(
          "error",
          "invalid-shape",
          id,
          `${label} ${index + 1} on "${id}" must be a string.`,
        ),
      );
    }
  }
}

function pushItemShape(issues: HelpIssue[], id: string, items: unknown): void {
  if (items === undefined) return;
  if (!Array.isArray(items)) {
    issues.push(
      createIssue(
        "error",
        "invalid-shape",
        id,
        `Field "items" on "${id}" must be an array.`,
      ),
    );
    return;
  }
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!isRecord(item)) {
      issues.push(
        createIssue(
          "error",
          "invalid-shape",
          id,
          `Item ${index + 1} on "${id}" must be an object.`,
        ),
      );
      continue;
    }
    for (const field of ["title", "summary"]) {
      if (!Object.hasOwn(item, field) || typeof item[field] === "string")
        continue;
      issues.push(
        createIssue(
          "error",
          "invalid-shape",
          id,
          `Item ${index + 1} field "${field}" on "${id}" must be a string.`,
        ),
      );
    }
  }
}

function pushDeprecatedShape(
  issues: HelpIssue[],
  id: string,
  deprecated: unknown,
  present: boolean,
): void {
  if (!present) return;
  if (typeof deprecated === "boolean") return;
  if (!isRecord(deprecated)) {
    issues.push(
      createIssue(
        "error",
        "invalid-shape",
        id,
        `Field "deprecated" on "${id}" must be a boolean or an object.`,
      ),
    );
    return;
  }
  if (
    Object.hasOwn(deprecated, "replacedBy") &&
    typeof deprecated.replacedBy !== "string"
  ) {
    issues.push(
      createIssue(
        "error",
        "invalid-shape",
        id,
        `Field "replacedBy" on "${id}" must be a string.`,
      ),
    );
  }
}

function unknownFieldIssues(
  id: string,
  value: Record<string, unknown>,
): HelpIssue[] {
  const issues: HelpIssue[] = [];
  for (const field of Object.keys(value)) {
    if (ENTRY_FIELDS.has(field)) continue;
    issues.push(
      createIssue(
        "warning",
        "unknown-field",
        id,
        `Unknown field "${field}" on "${id}".`,
      ),
    );
  }

  if (Array.isArray(value.items)) {
    for (let index = 0; index < value.items.length; index += 1) {
      const item = value.items[index];
      if (!isRecord(item)) continue;
      for (const field of Object.keys(item)) {
        if (field === "title" || field === "summary") continue;
        issues.push(
          createIssue(
            "warning",
            "unknown-field",
            id,
            `Unknown field "${field}" on item ${index + 1} of "${id}".`,
          ),
        );
      }
    }
  }

  if (isRecord(value.deprecated)) {
    for (const field of Object.keys(value.deprecated)) {
      if (field === "replacedBy") continue;
      issues.push(
        createIssue(
          "warning",
          "unknown-field",
          id,
          `Unknown field "${field}" on "${id}" deprecated.`,
        ),
      );
    }
  }
  return issues;
}

function emptyItemIssues(id: string, items: unknown): HelpIssue[] {
  if (!Array.isArray(items)) return [];
  const issues: HelpIssue[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!isRecord(item)) continue;
    if (isMissingText(item, "title")) {
      issues.push(
        createIssue(
          "error",
          "empty-item",
          id,
          `Item ${index + 1} title on "${id}" is empty.`,
        ),
      );
    }
    if (isMissingText(item, "summary")) {
      issues.push(
        createIssue(
          "error",
          "empty-item",
          id,
          `Item ${index + 1} summary on "${id}" is empty.`,
        ),
      );
    }
  }
  return issues;
}

function relationIssues(
  record: Record<string, unknown>,
  id: string,
  value: Record<string, unknown>,
  ids: ReadonlySet<string>,
  parentOf: ReadonlyMap<string, string>,
): HelpIssue[] {
  const issues: HelpIssue[] = [];
  const parent = typeof value.parent === "string" ? value.parent : undefined;
  if (parent !== undefined && !ids.has(parent)) {
    issues.push(
      createIssue(
        "error",
        "unknown-parent",
        id,
        `Parent "${parent}" on "${id}" is not in this help record.`,
      ),
    );
  }
  if (parentCycles(id, parentOf)) {
    issues.push(
      createIssue(
        "error",
        "parent-cycle",
        id,
        `Parent chain of "${id}" loops.`,
      ),
    );
  }
  pushParentLevel(issues, record, id, value);

  let relatedSelf = false;
  if (Array.isArray(value.related)) {
    for (const related of value.related) {
      if (typeof related !== "string") continue;
      if (related === id) {
        relatedSelf = true;
        continue;
      }
      if (!ids.has(related)) {
        issues.push(
          createIssue(
            "warning",
            "unknown-related",
            id,
            `Related id "${related}" on "${id}" is not in this help record.`,
          ),
        );
      }
    }
  }

  pushReplacement(issues, record, id, value, ids);

  if (parent === id) {
    issues.push(
      createIssue(
        "warning",
        "self-reference",
        id,
        `"${id}" lists itself as its parent.`,
      ),
    );
  }
  if (relatedSelf) {
    issues.push(
      createIssue(
        "warning",
        "self-reference",
        id,
        `"${id}" lists itself in related.`,
      ),
    );
  }
  return issues;
}

function pushParentLevel(
  issues: HelpIssue[],
  record: Record<string, unknown>,
  id: string,
  value: Record<string, unknown>,
): void {
  const level = entryLevel(value);
  const parent = typeof value.parent === "string" ? value.parent : undefined;
  if (level === undefined || parent === undefined) return;
  if (level === "screen") {
    issues.push(
      createIssue(
        "error",
        "bad-parent-level",
        id,
        `Screen "${id}" cannot have a parent.`,
      ),
    );
    return;
  }

  const parentValue = record[parent];
  if (!isRecord(parentValue)) return;
  const parentLevel = entryLevel(parentValue);
  if (parentLevel === undefined) return;
  if (level === "control" && parentLevel === "control") {
    issues.push(
      createIssue(
        "error",
        "bad-parent-level",
        id,
        `Parent of control "${id}" must be a section or screen.`,
      ),
    );
  }
  if (level === "section" && parentLevel !== "screen") {
    issues.push(
      createIssue(
        "error",
        "bad-parent-level",
        id,
        `Parent of section "${id}" must be a screen.`,
      ),
    );
  }
}

function pushReplacement(
  issues: HelpIssue[],
  record: Record<string, unknown>,
  id: string,
  value: Record<string, unknown>,
  ids: ReadonlySet<string>,
): void {
  if (
    !isRecord(value.deprecated) ||
    typeof value.deprecated.replacedBy !== "string"
  )
    return;
  const replacedBy = value.deprecated.replacedBy;
  if (!ids.has(replacedBy)) {
    issues.push(
      createIssue(
        "error",
        "unknown-replacement",
        id,
        `Replacement "${replacedBy}" on "${id}" is not in this help record.`,
      ),
    );
    return;
  }
  const target = record[replacedBy];
  if (isRecord(target) && isDeprecated(target)) {
    issues.push(
      createIssue(
        "warning",
        "replacement-deprecated",
        id,
        `Replacement "${replacedBy}" for "${id}" is also deprecated.`,
      ),
    );
  }
}

function parentCycles(
  id: string,
  parentOf: ReadonlyMap<string, string>,
): boolean {
  const seen = new Set<string>();
  let current = parentOf.get(id);
  while (current !== undefined) {
    if (current === id) return true;
    if (seen.has(current)) return false;
    seen.add(current);
    current = parentOf.get(current);
  }
  return false;
}

function entryLevel(
  value: Record<string, unknown>,
): "screen" | "section" | "control" | undefined {
  if (!Object.hasOwn(value, "level")) return "control";
  return isLevel(value.level) ? value.level : undefined;
}

function isLevel(value: unknown): value is "screen" | "section" | "control" {
  return value === "screen" || value === "section" || value === "control";
}

function isDeprecated(value: Record<string, unknown>): boolean {
  return value.deprecated === true || isRecord(value.deprecated);
}

function isMissingText(value: Record<string, unknown>, field: string): boolean {
  if (!Object.hasOwn(value, field)) return true;
  const text = value[field];
  return typeof text === "string" && text.trim() === "";
}

function matchesId(id: string, pattern: RegExp): boolean {
  const flags = pattern.flags.replaceAll("g", "").replaceAll("y", "");
  return new RegExp(pattern.source, flags).test(id);
}

function buildEntry(id: string, raw: Record<string, unknown>): HelpEntry {
  const title = readString(raw.title);
  const summary = readString(raw.summary);
  if (title === undefined || summary === undefined) {
    throw new Error(`Validated help entry "${id}" is missing text.`);
  }

  const entry: HelpEntry = { id, title, summary };
  copyOptionalString(entry, raw, "description");
  copyOptionalString(entry, raw, "article");
  copyOptionalString(entry, raw, "icon");
  copyOptionalString(entry, raw, "parent");
  copyOptionalString(entry, raw, "owner");
  copyOptionalString(entry, raw, "since");
  copyOptionalString(entry, raw, "source");

  if (isLevel(raw.level)) entry.level = raw.level;
  const keywords = readStringList(raw.keywords);
  if (Object.hasOwn(raw, "keywords") && keywords) entry.keywords = keywords;
  const related = readStringList(raw.related);
  if (Object.hasOwn(raw, "related") && related) entry.related = related;
  const items = readItems(raw.items);
  if (Object.hasOwn(raw, "items") && items) entry.items = items;
  if (Object.hasOwn(raw, "deprecated")) {
    const deprecated = readDeprecated(raw.deprecated);
    if (deprecated !== undefined) entry.deprecated = deprecated;
  }
  return entry;
}

function copyOptionalString(
  entry: HelpEntry,
  raw: Record<string, unknown>,
  field:
    | "description"
    | "article"
    | "icon"
    | "parent"
    | "owner"
    | "since"
    | "source",
): void {
  if (!Object.hasOwn(raw, field)) return;
  const text = readString(raw[field]);
  if (text !== undefined) entry[field] = text;
}

function readItems(
  value: unknown,
): { title: string; summary: string }[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: { title: string; summary: string }[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const title = readString(item.title);
    const summary = readString(item.summary);
    if (title === undefined || summary === undefined) continue;
    items.push({ title, summary });
  }
  return items;
}

function readDeprecated(value: unknown): HelpEntry["deprecated"] | undefined {
  if (typeof value === "boolean") return value;
  if (!isRecord(value)) return undefined;
  if (typeof value.replacedBy === "string")
    return { replacedBy: value.replacedBy };
  return {};
}

function readStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === "string");
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function freezeEntry(entry: HelpEntry): HelpEntry {
  if (entry.keywords) Object.freeze(entry.keywords);
  if (entry.related) Object.freeze(entry.related);
  if (entry.items) {
    for (const item of entry.items) Object.freeze(item);
    Object.freeze(entry.items);
  }
  if (typeof entry.deprecated === "object") Object.freeze(entry.deprecated);
  return Object.freeze(entry);
}

function createIssue(
  severity: HelpIssue["severity"],
  code: string,
  id: string | undefined,
  message: string,
): HelpIssue {
  const issue: HelpIssue = { severity, code, message };
  if (id !== undefined) issue.id = id;
  return Object.freeze(issue);
}

function formatValidationMessage(issues: readonly HelpIssue[]): string {
  const shown = issues.slice(0, 3).map((item) => {
    return item.id === undefined ? item.code : `${item.code} (${item.id})`;
  });
  const extra =
    issues.length > 3 ? ` (+${String(issues.length - 3)} more)` : "";
  return `Invalid help content: ${shown.join("; ")}${extra}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
