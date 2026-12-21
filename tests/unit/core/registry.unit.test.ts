import { expect, test } from "vitest";
import {
  type DiagnoseOptions,
  type DiagnoseResult,
  defineHelp,
  type HelpEntryInput,
  type HelpScope,
  HelpValidationError,
  parseHelpJSON,
  validateHelp,
} from "../../../packages/core/src/index.ts";

const text = { title: "Title", summary: "Summary" };

const good: Record<string, HelpEntryInput> = {
  "app.home": { title: "Home", summary: "The main screen", level: "screen" },
  "projects.list": {
    title: "Projects",
    summary: "All projects",
    level: "section",
    parent: "app.home",
  },
  "projects.create": {
    title: "Create project",
    summary: "Add a project",
    description: "Creates a **new** project.",
    keywords: ["new", "add"],
    related: ["projects.list"],
    parent: "projects.list",
    items: [{ title: "Blank", summary: "Start empty" }],
    owner: "projects",
    since: "1.2.0",
    source: "Fig 4.1",
    icon: "folder-plus",
  },
  "projects.export": {
    title: "Export",
    summary: "Download files",
    deprecated: { replacedBy: "projects.create" },
  },
};

test("a valid record has no issues", () => {
  expect(validateHelp(good)).toEqual([]);
  expect(validateHelp({ help: text })).toEqual([]);
});

test("experimental types are reserved for later steps", () => {
  const scope: HelpScope = {
    key: 1,
    kind: "page",
    element: document.body,
    modal: false,
    reason: "page",
    topLayer: false,
    suppressed: false,
    openedSeq: 0,
    label: null,
  };
  const diagnoseStub: DiagnoseResult = {
    scope: { kind: "page", reason: "page", label: null },
    counts: {
      topics: 0,
      instances: 0,
      visible: 0,
      offscreen: 0,
      hidden: 0,
    },
    missing: [],
    repeated: [],
    notRendered: [],
    deprecatedInUse: [],
    issues: [],
  };
  const values: readonly [HelpScope, DiagnoseOptions, DiagnoseResult] = [
    scope,
    { lookup: () => undefined },
    diagnoseStub,
  ];
  expect(values).toHaveLength(3);
});

test.each([
  ["projects.create", true],
  ["global.search", true],
  ["map.layers.toggle", true],
  ["help", true],
  ["map.layers", true],
  ["Projects.Create", false],
  ["projects..x", false],
  ["projects.-x", false],
  ["projects.x-", false],
  ["a--b", false],
  ["-help", false],
  ["help.", false],
  [".help", false],
])("id %s is %s", (id, valid) => {
  const issues = validateHelp({ [id]: text });
  expect(issues.some((issue) => issue.code === "invalid-id")).toBe(!valid);
});

test("each issue code fires on a minimal bad input", () => {
  const cases: {
    code: string;
    severity: "error" | "warning";
    value: unknown;
  }[] = [
    { code: "invalid-shape", severity: "error", value: { help: "text" } },
    {
      code: "unknown-field",
      severity: "warning",
      value: { help: { ...text, note: "hidden" } },
    },
    {
      code: "invalid-id",
      severity: "error",
      value: { "Projects.Create": text },
    },
    {
      code: "id-mismatch",
      severity: "error",
      value: { "projects.create": { ...text, id: "projects.delete" } },
    },
    {
      code: "empty-text",
      severity: "error",
      value: { help: { title: " ", summary: "Home" } },
    },
    {
      code: "empty-item",
      severity: "error",
      value: {
        "projects.menu": { ...text, items: [{ title: "", summary: "Roads" }] },
      },
    },
    {
      code: "unknown-parent",
      severity: "error",
      value: { "projects.create": { ...text, parent: "missing.parent" } },
    },
    {
      code: "parent-cycle",
      severity: "error",
      value: {
        "loop.a": { ...text, parent: "loop.b" },
        "loop.b": { ...text, parent: "loop.a" },
      },
    },
    {
      code: "bad-parent-level",
      severity: "error",
      value: {
        "app.home": { ...text, level: "screen", parent: "projects.list" },
        "projects.list": text,
      },
    },
    {
      code: "unknown-related",
      severity: "warning",
      value: { help: { ...text, related: ["missing.id"] } },
    },
    {
      code: "unknown-replacement",
      severity: "error",
      value: {
        "projects.export": {
          ...text,
          deprecated: { replacedBy: "missing.export" },
        },
      },
    },
    {
      code: "replacement-deprecated",
      severity: "warning",
      value: {
        "projects.export": {
          ...text,
          deprecated: { replacedBy: "projects.create" },
        },
        "projects.create": { ...text, deprecated: true },
      },
    },
    {
      code: "self-reference",
      severity: "warning",
      value: { help: { ...text, related: ["help"] } },
    },
  ];

  for (const sample of cases) {
    const issues = validateHelp(sample.value);
    expect(
      issues.some(
        (issue) =>
          issue.code === sample.code && issue.severity === sample.severity,
      ),
    ).toBe(true);
    expect(validateHelp(good).some((issue) => issue.code === sample.code)).toBe(
      false,
    );
  }
});

test("checks run in spec order and a screen cannot name a parent", () => {
  expect(
    validateHelp({ Bad: { ...text, id: "also.bad" } }).map(
      (issue) => issue.code,
    ),
  ).toEqual(["invalid-id", "id-mismatch"]);
  expect(
    validateHelp({
      "app.home": { ...text, level: "screen", parent: "missing.screen" },
    }).map((issue) => issue.code),
  ).toEqual(["unknown-parent", "bad-parent-level"]);
  expect(
    validateHelp({
      "projects.create": { ...text, parent: "projects.create" },
    }).map((issue) => issue.code),
  ).toEqual(["parent-cycle", "bad-parent-level", "self-reference"]);
  expect(
    validateHelp({
      "projects.list": { ...text, level: "section", parent: "app.area" },
      "app.area": { ...text, level: "section" },
    }).some((issue) => issue.code === "bad-parent-level"),
  ).toBe(true);
  expect(
    validateHelp({
      "projects.create": { ...text, parent: "projects.list" },
      "projects.list": text,
    }).some((issue) => issue.code === "bad-parent-level"),
  ).toBe(true);
});

test("defineHelp throws every error and keeps warnings off the error", () => {
  const record = {
    Bad: text,
    "projects.create": { ...text, id: "other.id" },
    "projects.menu": { title: " ", summary: "Menu", note: "hidden" },
    "map.layers.toggle": {
      ...text,
      parent: "missing.parent",
      items: [{ title: "", summary: "Roads" }],
    },
  } as Record<string, HelpEntryInput>;
  const errors = validateHelp(record).filter(
    (issue) => issue.severity === "error",
  );
  expect(errors.length).toBeGreaterThan(3);
  expect(
    validateHelp(record).some((issue) => issue.code === "unknown-field"),
  ).toBe(true);

  let thrown: unknown;
  try {
    defineHelp(record);
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(Error);
  expect(thrown).toBeInstanceOf(HelpValidationError);
  if (!(thrown instanceof HelpValidationError)) return;
  expect(thrown.issues).toEqual(errors);
  expect(thrown.issues.some((issue) => issue.code === "unknown-field")).toBe(
    false,
  );
  for (const issue of errors.slice(0, 3))
    expect(thrown.message).toContain(issue.code);
  expect(thrown.message).toContain(`+${String(errors.length - 3)} more`);
});

test("warnings stay on the registry and unknown fields are dropped", () => {
  const registry = defineHelp({
    help: { ...text, note: "hidden" },
  } as Record<string, HelpEntryInput>);
  expect(registry.issues.map((issue) => issue.code)).toEqual(["unknown-field"]);
  expect(registry.get("help")).toEqual({
    id: "help",
    title: "Title",
    summary: "Summary",
  });
  expect(Object.isFrozen(registry.issues)).toBe(true);
});

test("the key becomes id and JSON matches TypeScript", () => {
  const input = {
    help: { title: "Help", summary: "Home" },
    "projects.create": {
      id: "projects.create",
      title: "Create",
      summary: "Add a project",
    },
    "map.layers.toggle": { title: "Layers", summary: "Toggle layers" },
  };
  const fromTs = defineHelp(input, { locale: "pt-BR" });
  const fromJson = parseHelpJSON(JSON.parse(JSON.stringify(input)), {
    locale: "pt-BR",
  });
  expect(fromTs.ids()).toEqual([
    "help",
    "projects.create",
    "map.layers.toggle",
  ]);
  expect(fromJson.entries()).toEqual(fromTs.entries());
  expect(fromJson.locale).toBe("pt-BR");
  expect(fromJson.issues).toEqual(fromTs.issues);
  expect(fromTs.get("projects.create")?.id).toBe("projects.create");
  expect(input.help).not.toHaveProperty("id");
  expect(fromTs.has("help")).toBe(true);
  expect(fromTs.has("missing.id")).toBe(false);
  expect(fromTs.get("missing.id")).toBeUndefined();
});

test("registries are frozen and a custom id pattern can replace the default", () => {
  const registry = defineHelp({
    help: { ...text, items: [{ title: "CSV", summary: "Comma-separated" }] },
  });
  const entry = registry.get("help");
  expect(entry).toBeDefined();
  if (!entry) return;
  expect(Object.isFrozen(registry)).toBe(true);
  expect(Object.isFrozen(entry)).toBe(true);
  expect(Object.isFrozen(entry.items)).toBe(true);
  expect(() => {
    entry.title = "Changed";
  }).toThrow();

  const custom = defineHelp(
    { "Projects.Create": text },
    { idPattern: /^[A-Za-z.]+$/ },
  );
  expect(custom.get("Projects.Create")?.title).toBe("Title");
  expect(defineHelp({}).locale).toBe("en");
});

test("parseHelpJSON rejects a non-object top level", () => {
  for (const value of [null, [], "help", 1]) {
    const issues = validateHelp(value);
    expect(issues).toEqual([
      expect.objectContaining({ severity: "error", code: "invalid-shape" }),
    ]);
    expect(() => parseHelpJSON(value)).toThrow(HelpValidationError);
  }
});

test("icon is kept as a string and must be one", () => {
  const registry = defineHelp({ a: { ...text, icon: "star" } });
  expect(registry.get("a")?.icon).toBe("star");
  const issues = validateHelp({ a: { ...text, icon: 3 } } as never);
  expect(issues.map((issue) => issue.code)).toContain("invalid-shape");
  expect(issues.some((issue) => issue.code === "unknown-field")).toBe(false);
});
