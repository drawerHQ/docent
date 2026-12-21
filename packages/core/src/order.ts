import type {
  ControlInstance,
  HelpEntry,
  IndexRow,
  ScanResult,
} from "./types.js";

/** @internal Not covered by semver. */
export interface OrderOptions {
  rowPx?: number;
  direction?: "ltr" | "rtl";
  globalPrefix?: string;
  lookup?: (id: string) => HelpEntry | undefined;
}

type TopicDraft = {
  id: string;
  instances: ControlInstance[];
  place: number;
  virtualized: boolean;
  global: boolean;
  state: "visible" | "offscreen";
  primary: ControlInstance;
};

function rowOrder(
  a: ControlInstance,
  b: ControlInstance,
  direction: "ltr" | "rtl",
): number {
  if (direction === "rtl") {
    const ar = a.rect.left + a.rect.width;
    const br = b.rect.left + b.rect.width;
    return br - ar;
  }
  return a.rect.left - b.rect.left;
}

function readingOrder(
  instances: ControlInstance[],
  rowPx: number,
  direction: "ltr" | "rtl",
): ControlInstance[] {
  const orderIndex = new Map<ControlInstance, number>();
  for (let i = 0; i < instances.length; i += 1) {
    const inst = instances[i];
    if (inst) {
      orderIndex.set(inst, i);
    }
  }
  const documentOrder = (a: ControlInstance, b: ControlInstance): number =>
    (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0);
  const visible = instances.filter((i) => i.state !== "hidden");
  const sorted = [...visible].sort((a, b) => a.rect.top - b.rect.top);
  const rows: ControlInstance[][] = [];
  for (const inst of sorted) {
    const row = rows.at(-1);
    if (!row) {
      rows.push([inst]);
      continue;
    }
    const anchor = row[0];
    if (!anchor) {
      rows.push([inst]);
      continue;
    }
    if (Math.abs(inst.rect.top - anchor.rect.top) <= rowPx) {
      row.push(inst);
    } else {
      rows.push([inst]);
    }
  }
  const out: ControlInstance[] = [];
  for (const row of rows) {
    row.sort((a, b) => {
      const delta = rowOrder(a, b, direction);
      if (delta !== 0) {
        return delta;
      }
      return documentOrder(a, b);
    });
    out.push(...row);
  }
  return out;
}

function pickPrimary(instances: ControlInstance[]): ControlInstance {
  const first =
    instances.find((item) => item.state === "visible") ?? instances[0];
  if (!first) throw new Error("no instances");
  return first;
}

function topicState(instances: ControlInstance[]): "visible" | "offscreen" {
  return instances.some((i) => i.state === "visible") ? "visible" : "offscreen";
}

function buildFlatTopics(
  ordered: ControlInstance[],
  _lookup: ((id: string) => HelpEntry | undefined) | undefined,
  globalPrefix: string,
): TopicDraft[] {
  const byId = new Map<string, ControlInstance[]>();
  const firstPlace = new Map<string, number>();
  let place = 0;
  for (const inst of ordered) {
    if (!byId.has(inst.id)) {
      firstPlace.set(inst.id, place);
      byId.set(inst.id, []);
    }
    byId.get(inst.id)?.push(inst);
    place += 1;
  }

  const page: TopicDraft[] = [];
  const global: TopicDraft[] = [];
  for (const [id, list] of byId) {
    const draft: TopicDraft = {
      id,
      instances: list,
      place: firstPlace.get(id) ?? 0,
      virtualized: list.some((i) => i.virtualized),
      global: id.startsWith(globalPrefix) || list.some((item) => item.global),
      state: topicState(list),
      primary: pickPrimary(list),
    };
    if (draft.global) {
      global.push(draft);
    } else {
      page.push(draft);
    }
  }
  page.sort((a, b) => a.place - b.place);
  global.sort((a, b) => a.place - b.place);
  return [...page, ...global];
}

type TreeNode = {
  id: string;
  draft?: TopicDraft;
  children: string[];
  parent?: string;
};

function hierarchyRows(
  topics: TopicDraft[],
  lookup: (id: string) => HelpEntry | undefined,
): IndexRow[] {
  const topicIds = new Set(topics.map((t) => t.id));
  const needed = new Set<string>();

  for (const t of topics) {
    needed.add(t.id);
    let parent = lookup(t.id)?.parent;
    while (parent && lookup(parent)) {
      needed.add(parent);
      parent = lookup(parent)?.parent;
    }
  }

  const nodes = new Map<string, TreeNode>();
  for (const id of needed) {
    nodes.set(id, {
      id,
      draft: topics.find((t) => t.id === id),
      children: [],
    });
  }

  for (const t of topics) {
    let parent = lookup(t.id)?.parent;
    while (parent && !lookup(parent)) {
      parent = undefined;
    }
    if (!parent) {
      continue;
    }
    const child = nodes.get(t.id);
    const parentNode = nodes.get(parent);
    if (!child || !parentNode) {
      continue;
    }
    child.parent = parent;
    if (!parentNode.children.includes(t.id)) {
      parentNode.children.push(t.id);
    }
  }

  const roots: string[] = [];
  for (const id of needed) {
    const node = nodes.get(id);
    if (!node?.parent || !needed.has(node.parent)) {
      roots.push(id);
    }
  }

  const placeOf = (id: string): number => {
    const node = nodes.get(id);
    if (!node) {
      return Number.POSITIVE_INFINITY;
    }
    let p = node.draft?.place ?? Number.POSITIVE_INFINITY;
    for (const childId of node.children) {
      p = Math.min(p, placeOf(childId));
    }
    return p;
  };

  const sortIds = (ids: string[]): string[] =>
    [...ids].sort((a, b) => placeOf(a) - placeOf(b));

  for (const node of nodes.values()) {
    node.children = sortIds(node.children);
  }

  const globalRoots = sortIds(
    roots.filter((id) => nodes.get(id)?.draft?.global),
  );

  const rows: IndexRow[] = [];
  let n = 0;

  const emit = (id: string, depth: number, parentId: string | null): void => {
    const node = nodes.get(id);
    if (!node) {
      return;
    }
    const entry = lookup(id);
    const onScreen = topicIds.has(id);
    if (onScreen && node.draft) {
      n += 1;
      rows.push({
        kind: "topic",
        id,
        n,
        entry,
        missing: !entry,
        instances: node.draft.instances,
        primary: node.draft.primary,
        count: node.draft.instances.length,
        virtualized: node.draft.virtualized,
        global: node.draft.global,
        state: node.draft.state,
        depth,
        parentId,
      });
    } else if (entry) {
      rows.push({
        kind: "group",
        id,
        n: null,
        entry,
        depth,
        parentId,
      });
    }
    for (const childId of node.children) {
      emit(childId, depth + 1, id);
    }
  };

  const orderedRoots = [
    ...sortIds(roots.filter((id) => !nodes.get(id)?.draft?.global)),
    ...globalRoots,
  ];
  const walked = new Set<string>();
  for (const id of orderedRoots) {
    if (walked.has(id)) {
      continue;
    }
    walked.add(id);
    emit(id, 0, null);
  }

  return rows;
}

function flatRows(
  topics: TopicDraft[],
  lookup: ((id: string) => HelpEntry | undefined) | undefined,
): IndexRow[] {
  let n = 0;
  return topics.map((t) => {
    n += 1;
    const entry = lookup?.(t.id);
    return {
      kind: "topic" as const,
      id: t.id,
      n,
      entry,
      missing: !entry,
      instances: t.instances,
      primary: t.primary,
      count: t.instances.length,
      virtualized: t.virtualized,
      global: t.global,
      state: t.state,
      depth: 0,
      parentId: null,
    };
  });
}

/**
 * Builds index rows from a scan, grouped and ordered for display.
 * @internal Not covered by semver.
 */
export function orderControls(
  scan: ScanResult,
  options?: OrderOptions,
): IndexRow[] {
  const rowPx = options?.rowPx ?? 8;
  const direction = options?.direction ?? "ltr";
  const globalPrefix = options?.globalPrefix ?? "global.";
  const lookup = options?.lookup;

  const ordered = readingOrder(scan.instances, rowPx, direction);
  const topics = buildFlatTopics(ordered, lookup, globalPrefix);

  const useHierarchy =
    lookup !== undefined &&
    topics.some((t) => lookup(t.id)?.parent !== undefined);

  if (useHierarchy && lookup) {
    return hierarchyRows(topics, lookup);
  }
  return flatRows(topics, lookup);
}
