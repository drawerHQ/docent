import {
  clippingTargets,
  repositionScan,
  type ScanOptions,
  scanControls,
} from "./discovery.js";
import type { HostManager } from "./host.js";
import { type OrderOptions, orderControls } from "./order.js";
import type { ScopeTracker } from "./scope.js";
import type {
  ControlInstance,
  IndexRow,
  Rect,
  ScanResult,
  ScopeState,
  WatchSnapshot,
} from "./types.js";

const IMMEDIATE_ATTRS = new Set([
  "open",
  "hidden",
  "inert",
  "aria-hidden",
  "aria-modal",
  "aria-expanded",
  "role",
  "popover",
  "data-state",
  "data-help",
  "data-help-scope",
  "data-help-ignore",
  "data-help-global",
  "data-help-virtualized",
  "data-aria-hidden",
]);

const QUIET_ATTRS = new Set(["class", "style"]);

const MOTION_EVENTS = [
  "transitionend",
  "transitioncancel",
  "animationend",
  "animationcancel",
] as const;

const SETTLE_FRAME_CAP = 60;
const SETTLE_UNCHANGED_FRAMES = 2;

const ELEMENT_SERIAL = new WeakMap<Element, number>();
let nextElementSerial = 1;

function serialOf(el: Element): number {
  let serial = ELEMENT_SERIAL.get(el);
  if (serial === undefined) {
    serial = nextElementSerial;
    nextElementSerial += 1;
    ELEMENT_SERIAL.set(el, serial);
  }
  return serial;
}

function roundRect(r: Rect | null): string {
  if (!r) {
    return "null";
  }
  return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;
}

function primaryRectKey(rows: IndexRow[]): string {
  const parts: string[] = [];
  for (const row of rows) {
    if (row.kind !== "topic") {
      continue;
    }
    const rect = row.primary.rect;
    parts.push(
      `${serialOf(row.primary.element)}:${rect.top},${rect.left},${rect.width},${rect.height}`,
    );
  }
  return parts.join("|");
}

function inDocentUi(node: Node): boolean {
  if (!(node instanceof Element)) {
    return false;
  }
  return Boolean(node.closest("[data-docent-ui]"));
}

function hasHelpAttr(el: Element): boolean {
  return el.hasAttribute("data-help");
}

function isScopeCandidate(el: Element): boolean {
  if (el.hasAttribute("data-help-scope")) {
    return true;
  }
  if (el instanceof HTMLDialogElement && el.open) {
    return true;
  }
  const role = el.getAttribute("role");
  if (role === "dialog" || role === "alertdialog") {
    return true;
  }
  if (el.hasAttribute("popover")) {
    return typeof el.matches === "function" && el.matches(":popover-open");
  }
  if (el.getAttribute("aria-modal") === "true") {
    return true;
  }
  return false;
}

function nodeTouchesHelpOrScope(node: Node): boolean {
  if (!(node instanceof Element)) {
    return false;
  }
  if (hasHelpAttr(node) || isScopeCandidate(node)) {
    return true;
  }
  if (node.querySelector("[data-help]")) {
    return true;
  }
  if (
    node.querySelector(
      "[data-help-scope], dialog[open], [role=dialog], [role=alertdialog], [popover]:popover-open, [aria-modal=true]",
    )
  ) {
    return true;
  }
  return false;
}

function onlyDocentUiNodes(nodes: NodeList | Node[]): boolean {
  for (const n of nodes) {
    if (!(n instanceof Element) || !n.hasAttribute("data-docent-ui")) {
      return false;
    }
  }
  return true;
}

function mergeScans(roots: Element[], scan?: ScanOptions): ScanResult {
  const instances: ControlInstance[] = [];
  for (const root of roots) {
    instances.push(...scanControls(root, scan).instances);
  }
  return { instances };
}

/** @experimental */
export interface WatcherOptions {
  doc?: Document;
  tracker: ScopeTracker;
  hosts?: HostManager;
  scan?: ScanOptions;
  order?: OrderOptions;
  onChange: (snapshot: WatchSnapshot) => void;
  measure?: boolean;
}

/** @experimental */
export interface Watcher {
  start(): void;
  stop(): void;
  refresh(): void;
  current(): WatchSnapshot | null;
}

/**
 * Watches the DOM and emits index snapshots when the change key moves.
 * @experimental
 */
export function createWatcher(options: WatcherOptions): Watcher {
  const doc =
    options.doc ?? (typeof document !== "undefined" ? document : null);
  if (!doc) {
    return {
      start: () => {},
      stop: () => {},
      refresh: () => {},
      current: () => null,
    };
  }

  let running = false;
  let session = 0;
  let snapshot: WatchSnapshot | null = null;
  let changeKey = "";
  let version = 0;
  let scopeState: ScopeState | null = null;
  let lastScan: ScanResult = { instances: [] };
  let raf = 0;
  let pendingRescan = false;
  let quietTimer: ReturnType<typeof setTimeout> | null = null;
  let quietMaxTimer: ReturnType<typeof setTimeout> | null = null;
  let quietBurstStart = 0;
  let structureChanged = true;
  let settleActive = false;
  let settleFrames = 0;
  let settleUnchanged = 0;
  let settleRectKey = "";

  const resizeObserved = new Set<Element>();
  const intersectionObserved = new Set<Element>();

  const mutationObserver = new MutationObserver((records) => {
    if (!running) {
      return;
    }
    let immediate = false;
    let quiet = false;
    for (const rec of records) {
      if (inDocentUi(rec.target)) {
        continue;
      }
      if (rec.type === "childList") {
        const added = rec.addedNodes;
        const removed = rec.removedNodes;
        if (onlyDocentUiNodes(added) && onlyDocentUiNodes(removed)) {
          continue;
        }
        structureChanged = true;
        let relevant = false;
        for (const n of added) {
          if (nodeTouchesHelpOrScope(n)) {
            relevant = true;
            break;
          }
        }
        if (!relevant) {
          for (const n of removed) {
            if (nodeTouchesHelpOrScope(n)) {
              relevant = true;
              break;
            }
          }
        }
        if (relevant) {
          immediate = true;
        } else {
          quiet = true;
        }
      } else if (rec.type === "attributes") {
        const name = rec.attributeName;
        if (!name) {
          quiet = true;
        } else if (IMMEDIATE_ATTRS.has(name)) {
          immediate = true;
        } else if (QUIET_ATTRS.has(name)) {
          quiet = true;
        }
      }
    }
    if (immediate) {
      scheduleFrame(true);
    } else if (quiet) {
      scheduleQuietRescan();
    }
  });

  const resizeObserver = new ResizeObserver(() => {
    if (running) {
      scheduleFrame(false);
    }
  });

  const intersectionObserver = new IntersectionObserver(
    () => {
      if (running) {
        scheduleFrame(false);
      }
    },
    { root: null, threshold: [0, 0.01, 0.25, 0.5, 0.75, 1] },
  );

  const clearQuietTimers = () => {
    if (quietTimer !== null) {
      clearTimeout(quietTimer);
      quietTimer = null;
    }
    if (quietMaxTimer !== null) {
      clearTimeout(quietMaxTimer);
      quietMaxTimer = null;
    }
    quietBurstStart = 0;
  };

  const scheduleQuietRescan = () => {
    const now = Date.now();
    if (quietBurstStart === 0) {
      quietBurstStart = now;
      const maxWait = 1000;
      quietMaxTimer = setTimeout(() => {
        quietMaxTimer = null;
        clearQuietTimers();
        if (running) {
          scheduleFrame(true);
        }
      }, maxWait);
    }
    if (quietTimer !== null) {
      clearTimeout(quietTimer);
    }
    quietTimer = setTimeout(() => {
      quietTimer = null;
      clearQuietTimers();
      if (running) {
        scheduleFrame(true);
      }
    }, 250);
  };

  const scheduleFrame = (rescan: boolean) => {
    if (!running) {
      return;
    }
    if (rescan) {
      pendingRescan = true;
    }
    if (raf !== 0) {
      return;
    }
    raf = requestAnimationFrame(() => {
      raf = 0;
      flush();
    });
  };

  const armSettle = (rows: IndexRow[]) => {
    settleActive = true;
    settleFrames = 0;
    settleUnchanged = 0;
    settleRectKey = primaryRectKey(rows);
    scheduleFrame(false);
  };

  const restartSettle = () => {
    settleActive = true;
    settleFrames = 0;
    settleUnchanged = 0;
    scheduleFrame(false);
  };

  const trackSettle = (rows: IndexRow[]) => {
    if (!running || !settleActive) {
      return;
    }
    const key = primaryRectKey(rows);
    settleFrames += 1;
    if (key === settleRectKey) {
      settleUnchanged += 1;
    } else {
      settleUnchanged = 0;
      settleRectKey = key;
    }
    if (
      settleUnchanged >= SETTLE_UNCHANGED_FRAMES ||
      settleFrames >= SETTLE_FRAME_CAP
    ) {
      settleActive = false;
      return;
    }
    scheduleFrame(false);
  };

  const onMotion = (ev: Event) => {
    if (!running) {
      return;
    }
    const target = ev.target;
    if (target instanceof Node && inDocentUi(target)) {
      return;
    }
    restartSettle();
  };

  const syncObservers = (
    instances: ControlInstance[],
    primaryElements: Element[],
  ) => {
    const primaries = new Set<Element>(primaryElements);
    const clipEls = clippingTargets(instances);
    const targets = new Set<Element>([doc.documentElement, ...clipEls]);
    for (const inst of instances) {
      if (inst.registered) {
        targets.add(inst.element);
      }
    }
    for (const el of primaryElements) {
      targets.add(el);
    }

    for (const el of resizeObserved) {
      if (!targets.has(el)) {
        resizeObserver.unobserve(el);
        resizeObserved.delete(el);
      }
    }
    for (const el of targets) {
      if (!resizeObserved.has(el)) {
        resizeObserver.observe(el);
        resizeObserved.add(el);
      }
    }

    for (const el of intersectionObserved) {
      if (!primaries.has(el)) {
        intersectionObserver.unobserve(el);
        intersectionObserved.delete(el);
      }
    }
    for (const el of primaries) {
      if (!intersectionObserved.has(el)) {
        intersectionObserver.observe(el);
        intersectionObserved.add(el);
      }
    }
  };

  const computeKey = (state: ScopeState, rows: IndexRow[]): string => {
    const parts: string[] = [String(state.active.key), state.active.reason];
    for (const row of rows) {
      if (row.kind === "group") {
        parts.push(`g:${row.id}`);
        continue;
      }
      parts.push(`t:${row.kind}:${row.id}:${row.n}:${row.count}:${row.state}`);
      for (const inst of row.instances) {
        parts.push(String(serialOf(inst.element)));
      }
      parts.push(roundRect(row.primary.clip));
    }
    return parts.join("|");
  };

  const emitIfChanged = (state: ScopeState, rows: IndexRow[]) => {
    const key = computeKey(state, rows);
    if (key === changeKey) {
      return;
    }
    changeKey = key;
    version += 1;
    const next: WatchSnapshot = {
      scope: state,
      rows: [...rows],
      version,
    };
    snapshot = next;
    options.onChange(next);
  };

  const measureSpan = (name: string, fn: () => void) => {
    if (!options.measure) {
      fn();
      return;
    }
    const start = `${name}-start`;
    const end = `${name}-end`;
    performance.mark(start);
    fn();
    performance.mark(end);
    performance.measure(name, start, end);
  };

  const runReposition = () => {
    const state = scopeState;
    if (!state) {
      return;
    }
    measureSpan("docent:position", () => {
      const moved = repositionScan(lastScan);
      lastScan = moved;
      const rows = orderControls(moved, options.order);
      const primaries = rows
        .filter(
          (r): r is Extract<IndexRow, { kind: "topic" }> => r.kind === "topic",
        )
        .map((r) => r.primary.element);
      syncObservers(moved.instances, primaries);
      emitIfChanged(state, rows);
      trackSettle(rows);
    });
  };

  const runRescan = () => {
    measureSpan("docent:scan", () => {
      const changed = structureChanged;
      structureChanged = false;
      scopeState = options.tracker.update(doc);
      options.hosts?.sync(scopeState);
      lastScan = mergeScans(scopeState.roots, {
        ...options.scan,
        structureChanged: changed,
      });
      const rows = orderControls(lastScan, options.order);
      const primaries = rows
        .filter(
          (r): r is Extract<IndexRow, { kind: "topic" }> => r.kind === "topic",
        )
        .map((r) => r.primary.element);
      syncObservers(lastScan.instances, primaries);
      emitIfChanged(scopeState, rows);
      if (running) {
        armSettle(rows);
      }
    });
  };

  const flush = () => {
    const rescan = pendingRescan;
    pendingRescan = false;
    if (rescan) {
      runRescan();
    } else {
      runReposition();
    }
  };

  const onScroll = () => scheduleFrame(false);
  const onResize = () => scheduleFrame(false);
  const onToggle = () => scheduleFrame(true);
  const onQuietEvent = () => scheduleQuietRescan();

  const start = () => {
    if (running) {
      return;
    }
    running = true;
    const token = session;
    structureChanged = true;
    mutationObserver.observe(doc.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    resizeObserver.observe(doc.documentElement);
    resizeObserved.add(doc.documentElement);
    doc.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    doc.addEventListener("toggle", onToggle, true);
    for (const type of MOTION_EVENTS) {
      doc.addEventListener(type, onMotion, { capture: true, passive: true });
    }
    window.addEventListener("resize", onResize);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", onResize);
    vv?.addEventListener("scroll", onScroll);
    doc.fonts?.ready
      .then(() => {
        if (token !== session || !running) {
          return;
        }
        onQuietEvent();
      })
      .catch(() => {});
    doc.addEventListener("load", onQuietEvent, true);
    runRescan();
  };

  const stop = () => {
    session += 1;
    running = false;
    settleActive = false;
    mutationObserver.disconnect();
    resizeObserver.disconnect();
    intersectionObserver.disconnect();
    resizeObserved.clear();
    intersectionObserved.clear();
    if (raf !== 0) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    clearQuietTimers();
    pendingRescan = false;
    doc.removeEventListener("scroll", onScroll, true);
    window.removeEventListener("scroll", onScroll, true);
    doc.removeEventListener("toggle", onToggle, true);
    for (const type of MOTION_EVENTS) {
      doc.removeEventListener(type, onMotion, true);
    }
    window.removeEventListener("resize", onResize);
    const vv = window.visualViewport;
    vv?.removeEventListener("resize", onResize);
    vv?.removeEventListener("scroll", onScroll);
    doc.removeEventListener("load", onQuietEvent, true);
  };

  return {
    start,
    stop,
    refresh() {
      pendingRescan = true;
      if (raf === 0) {
        raf = requestAnimationFrame(() => {
          raf = 0;
          flush();
        });
      }
    },
    current() {
      return snapshot;
    },
  };
}
