import { afterEach, beforeEach, expect, test } from "vitest";
import { defineHelp, diagnose } from "../../../packages/core/src/index.ts";
import { clearFixture, mount } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  clearFixture();
  document.body.innerHTML = "";
});

const lookup = (id: string) =>
  defineHelp({
    "has.entry": { title: "t", summary: "s" },
    "parent.screen": {
      title: "Screen",
      summary: "s",
      level: "screen",
    },
    "child.control": {
      title: "Child",
      summary: "s",
      parent: "parent.screen",
    },
    "deprecated.old": {
      title: "Old",
      summary: "s",
      deprecated: true,
    },
    "route.screen": {
      title: "Route screen",
      summary: "s",
      level: "screen",
    },
  }).get(id);

const registry = defineHelp({
  "has.entry": { title: "t", summary: "s" },
  "missing.in.registry": { title: "m", summary: "s" },
  "parent.screen": {
    title: "Screen",
    summary: "s",
    level: "screen",
  },
  "child.control": {
    title: "Child",
    summary: "s",
    parent: "parent.screen",
  },
  "deprecated.old": {
    title: "Old",
    summary: "s",
    deprecated: true,
  },
  "route.screen": {
    title: "Route screen",
    summary: "s",
    level: "screen",
  },
});

test("missing repeated counts and JSON round-trip", () => {
  mount(`
    <button type="button" data-help="tagged.no.entry">a</button>
    <button type="button" data-help="has.entry">b</button>
    <button type="button" data-help="has.entry">c</button>
    <button type="button" data-help="deprecated.old">d</button>
  `);
  const result = diagnose({
    lookup,
    registry,
  });
  expect(result.missing).toEqual([{ id: "tagged.no.entry", count: 1 }]);
  expect(result.repeated).toEqual([{ id: "has.entry", count: 2 }]);
  expect(result.counts.instances).toBe(4);
  expect(result.deprecatedInUse.length).toBe(1);
  expect(result.issues.some((i) => i.code === "missing-entry")).toBe(true);
  expect(JSON.parse(JSON.stringify(result))).toEqual(result);
});

test("issues list missing-entry errors and deprecated-in-use warnings", () => {
  mount(`
    <button type="button" data-help="tagged.no.entry">a</button>
    <button type="button" data-help="deprecated.old">d</button>
  `);
  const result = diagnose({
    lookup,
    registry,
  });
  expect(result.issues.map((issue) => issue.code)).toEqual([
    "missing-entry",
    "deprecated-in-use",
  ]);
  expect(result.issues[0]?.severity).toBe("error");
  expect(result.issues[1]?.severity).toBe("warning");
  expect(result.deprecatedInUse).toEqual(
    result.issues.filter((issue) => issue.code === "deprecated-in-use"),
  );
});

test("notRendered excludes parents and route screens", () => {
  const result = diagnose({
    lookup,
    registry,
  });
  expect(result.notRendered).toContain("missing.in.registry");
  expect(result.notRendered).not.toContain("parent.screen");
  expect(result.notRendered).not.toContain("route.screen");
  expect(result.notRendered).toContain("child.control");
});

test("notRendered lists untagged controls and skips sections", () => {
  const sectionRegistry = defineHelp({
    "section.alone": {
      title: "Section",
      summary: "s",
      level: "section",
    },
    "control.untagged": { title: "Control", summary: "s" },
    "control.tagged": { title: "Tagged", summary: "s" },
  });
  mount(`<button type="button" data-help="control.tagged">t</button>`);
  const result = diagnose({
    lookup: (id) => sectionRegistry.get(id),
    registry: sectionRegistry,
  });
  expect(result.notRendered).toEqual(["control.untagged"]);
});
