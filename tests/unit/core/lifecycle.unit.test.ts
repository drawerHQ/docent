import { expect, test } from "vitest";
import {
  createLocalProvider,
  defineHelp,
  deprecationIssues,
  type HelpEntry,
  resolveEntry,
  staleEntries,
} from "../../../packages/core/src/index.ts";

const text = { title: "Title", summary: "Summary" };

test("resolveEntry follows replacedBy chains, loops, and a missing target", () => {
  const record: Record<
    string,
    {
      title: string;
      summary: string;
      deprecated?: { replacedBy: string } | boolean;
    }
  > = {};
  for (let step = 0; step <= 11; step += 1) {
    record[`rel.${step}`] = {
      title: `Step ${step}`,
      summary: "Chain",
      ...(step < 11 ? { deprecated: { replacedBy: `rel.${step + 1}` } } : {}),
    };
  }
  record["loop.a"] = { ...text, deprecated: { replacedBy: "loop.b" } };
  record["loop.b"] = { ...text, deprecated: { replacedBy: "loop.a" } };
  record["loop.self"] = { ...text, deprecated: { replacedBy: "loop.self" } };
  record["loop.out"] = { ...text, deprecated: { replacedBy: "cycle.b" } };
  record["cycle.b"] = { ...text, deprecated: { replacedBy: "cycle.c" } };
  record["cycle.c"] = { ...text, deprecated: { replacedBy: "cycle.b" } };
  record["kept.export"] = { ...text, deprecated: true };
  record["live.create"] = text;

  const provider = createLocalProvider([defineHelp(record)]);
  const chain = resolveEntry(provider, "rel.0");
  expect(chain.entry?.id).toBe("rel.10");
  expect(chain.replaced).toBe(true);
  expect(chain.requestedId).toBe("rel.0");

  const mutual = resolveEntry(provider, "loop.a");
  expect(mutual.entry?.id).toBe("loop.b");
  expect(mutual.replaced).toBe(true);

  const self = resolveEntry(provider, "loop.self");
  expect(self.entry?.id).toBe("loop.self");
  expect(self.replaced).toBe(false);

  const entered = resolveEntry(provider, "loop.out");
  expect(entered.entry?.id).toBe("cycle.c");
  expect(entered.replaced).toBe(true);

  const flagged = resolveEntry(provider, "kept.export");
  expect(flagged.entry?.id).toBe("kept.export");
  expect(flagged.replaced).toBe(false);

  const current = resolveEntry(provider, "live.create");
  expect(current.replaced).toBe(false);
  expect(current.entry?.id).toBe("live.create");

  const missing = resolveEntry(provider, "missing.id");
  expect(missing).toEqual({
    entry: undefined,
    requestedId: "missing.id",
    replaced: false,
  });

  const loose: Record<string, HelpEntry> = {
    "old.export": {
      id: "old.export",
      ...text,
      deprecated: { replacedBy: "missing.export" },
    },
    "chain.a": {
      id: "chain.a",
      ...text,
      deprecated: { replacedBy: "chain.b" },
    },
    "chain.b": {
      id: "chain.b",
      ...text,
      deprecated: { replacedBy: "missing.export" },
    },
  };
  const source = {
    get(id: string): HelpEntry | undefined {
      return loose[id];
    },
  };
  expect(resolveEntry(source, "old.export").replaced).toBe(false);
  const partial = resolveEntry(source, "chain.a");
  expect(partial.entry?.id).toBe("chain.b");
  expect(partial.replaced).toBe(true);
});

test("deprecated-in-use names the replacement and ignores duplicates", () => {
  const registry = defineHelp({
    "projects.export": {
      ...text,
      deprecated: { replacedBy: "projects.create" },
    },
    "projects.menu": { ...text, deprecated: true },
    "projects.create": text,
  });
  const issues = deprecationIssues(registry, [
    "projects.export",
    "projects.create",
    "missing.id",
    "projects.menu",
    "projects.export",
  ]);
  expect(issues.map((issue) => issue.code)).toEqual([
    "deprecated-in-use",
    "deprecated-in-use",
  ]);
  expect(issues.every((issue) => issue.severity === "warning")).toBe(true);
  expect(issues[0]?.message).toContain("projects.create");
  expect(issues[0]?.id).toBe("projects.export");
  expect(issues[1]?.id).toBe("projects.menu");
  expect(issues[1]?.message).not.toContain("instead");
});

test("staleEntries compares dot-separated versions", () => {
  const cases: { since?: string; app: string; stale: boolean }[] = [
    { app: "1.10.0", stale: true },
    { since: "1.9.3", app: "1.10.0", stale: true },
    { since: "1.10.0", app: "1.9.3", stale: false },
    { since: "1.10.0", app: "1.10.0", stale: false },
    { since: "1.2.0-beta.1", app: "1.2.0", stale: true },
    { since: "1.2.0", app: "1.2.0-beta.1", stale: false },
    { since: "1.2.0-beta.1", app: "1.2.0-beta.2", stale: true },
    { since: "1.2.0-beta.2", app: "1.2.0-beta.1", stale: false },
    { since: "1.0.0-beta", app: "1.0.0-beta.1", stale: true },
    { since: "yesterday", app: "1.0.0", stale: true },
    { since: "1.2", app: "1.2.0", stale: false },
    { since: "1.2.1", app: "1.2", stale: false },
    { since: "v1.2.0", app: "1.2.0", stale: true },
    { since: "2.0.0", app: "latest", stale: true },
  ];

  for (const sample of cases) {
    const registry = defineHelp({
      "projects.export": {
        ...text,
        ...(sample.since ? { since: sample.since } : {}),
      },
    });
    const ids = staleEntries(registry, sample.app).map((entry) => entry.id);
    expect(ids).toEqual(sample.stale ? ["projects.export"] : []);
  }

  const ordered = defineHelp({
    "rel.newer": { ...text, since: "2.0.0" },
    "rel.older": { ...text, since: "1.0.0" },
    "rel.missing": text,
  });
  expect(staleEntries(ordered, "1.5.0").map((entry) => entry.id)).toEqual([
    "rel.older",
    "rel.missing",
  ]);
});
