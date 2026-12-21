import { type ScanOptions, scanControls } from "./discovery.js";
import { deprecationIssues } from "./lifecycle.js";
import type { HelpRegistry } from "./registry.js";
import type { ScopeTracker } from "./scope.js";
import { createScopeTracker } from "./scope.js";
import type { DiagnoseResult, HelpEntry, HelpIssue } from "./types.js";

export interface DiagnoseOptions {
  doc?: Document;
  lookup: (id: string) => HelpEntry | undefined;
  registry?: HelpRegistry;
  tracker?: ScopeTracker;
  scan?: ScanOptions;
}

/** Runtime help health report for the current document (read-only, JSON-safe). */
export function diagnose(options: DiagnoseOptions): DiagnoseResult {
  const doc =
    options.doc ?? (typeof document !== "undefined" ? document : null);
  if (!doc?.body) {
    return emptyDiagnose();
  }

  const ownedTracker = options.tracker === undefined;
  const tracker = options.tracker ?? createScopeTracker();
  const scopeState = tracker.update(doc);
  const scan = scanControls(doc.body, options.scan);
  const instances = scan.instances;

  const idCounts = new Map<string, number>();
  for (const inst of instances) {
    idCounts.set(inst.id, (idCounts.get(inst.id) ?? 0) + 1);
  }

  const missing: { id: string; count: number }[] = [];
  const repeated: { id: string; count: number }[] = [];
  for (const [id, count] of idCounts) {
    if (options.lookup(id) === undefined) {
      missing.push({ id, count });
    }
    if (count > 1) {
      repeated.push({ id, count });
    }
  }
  missing.sort((a, b) => a.id.localeCompare(b.id));
  repeated.sort((a, b) => a.id.localeCompare(b.id));

  let topics = 0;
  const topicSeen = new Set<string>();
  let visible = 0;
  let offscreen = 0;
  let hidden = 0;
  for (const inst of instances) {
    if (!topicSeen.has(inst.id)) {
      topicSeen.add(inst.id);
      topics += 1;
    }
    if (inst.state === "visible") {
      visible += 1;
    } else if (inst.state === "offscreen") {
      offscreen += 1;
    } else {
      hidden += 1;
    }
  }

  const taggedIds = [...idCounts.keys()];
  const deprecatedInUse = options.registry
    ? deprecationIssues(options.registry, taggedIds)
    : [];

  const notRendered = notRenderedIds(options.registry, taggedIds);

  const issues: HelpIssue[] = [];
  for (const m of missing) {
    issues.push({
      severity: "error",
      code: "missing-entry",
      id: m.id,
      message: `Tagged control "${m.id}" has no help entry.`,
    });
  }
  issues.push(...deprecatedInUse);

  if (ownedTracker) {
    tracker.dispose();
  }

  return {
    scope: {
      kind: scopeState.active.kind,
      reason: scopeState.active.reason,
      label: scopeState.active.label,
    },
    counts: {
      topics,
      instances: instances.length,
      visible,
      offscreen,
      hidden,
    },
    missing,
    repeated,
    notRendered,
    deprecatedInUse,
    issues,
  };
}

function emptyDiagnose(): DiagnoseResult {
  return {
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
}

function notRenderedIds(
  registry: HelpRegistry | undefined,
  tagged: string[],
): string[] {
  if (!registry) {
    return [];
  }
  const taggedSet = new Set(tagged);
  const out: string[] = [];
  for (const entry of registry.entries()) {
    const level = entry.level ?? "control";
    if (level !== "control") {
      continue;
    }
    if (!taggedSet.has(entry.id)) {
      out.push(entry.id);
    }
  }
  return out.sort((a, b) => a.localeCompare(b));
}
