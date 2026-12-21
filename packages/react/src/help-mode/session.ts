import {
  createHostManager,
  createScopeTracker,
  createWatcher,
  type Host,
  type HostManager,
  type IndexRow,
  installGuard,
  type WatchSnapshot,
} from "@drawerhq/docent-core";
import type { HelpView, SessionHandle, SessionInput } from "../types.js";
import { clearHover } from "./hover.js";

let holders = 0;
let stopCurrent: (() => void) | null = null;
let currentEpoch = "";

function visibleRows(snap: WatchSnapshot, input: SessionInput): IndexRow[] {
  const ctx = { pathname: input.pathname, scope: snap.scope.active };
  const next: IndexRow[] = [];
  for (const row of snap.rows) {
    if (row.kind === "group") {
      if (!input.isVisible || input.isVisible(row.entry, ctx)) next.push(row);
      continue;
    }
    const entry = input.getEntry(row.id);
    if (!entry) {
      next.push(row);
      continue;
    }
    if (input.isVisible && !input.isVisible(entry, ctx)) continue;
    if (row.entry === entry && !row.missing) {
      next.push(row);
      continue;
    }
    next.push({ ...row, entry, missing: false });
  }
  return next;
}

function collectHosts(manager: HostManager, snap: WatchSnapshot): Host[] {
  const found: Host[] = [];
  const seen = new Set<HTMLElement>();
  const consider = (
    scope: WatchSnapshot["scope"]["scopes"][number] | undefined,
  ) => {
    if (!scope) return;
    const host = manager.hostFor(scope);
    if (!host || seen.has(host.element)) return;
    seen.add(host.element);
    found.push(host);
  };
  consider(snap.scope.scopes.find((scope) => scope.kind === "page"));
  const active = snap.scope.active;
  if (active.modal && active.kind !== "page") consider(active);
  return found;
}

function present(
  snap: WatchSnapshot,
  manager: HostManager,
  input: SessionInput,
): HelpView {
  return {
    snapshot: { ...snap, rows: visibleRows(snap, input) },
    hosts: collectHosts(manager, snap),
  };
}

function boot(session: SessionHandle): () => void {
  const doc = session.current.doc ?? document;
  let alive = true;
  const scopeNow = {
    current: null as HelpView["snapshot"]["scope"]["active"] | null,
  };
  const tracker = createScopeTracker();
  const hosts = createHostManager(doc);
  const guard = installGuard(doc);
  const lookup = (id: string) => {
    const input = session.current;
    const entry = input.getEntry(id);
    if (!entry) return undefined;
    if (
      input.isVisible &&
      !input.isVisible(entry, {
        pathname: input.pathname,
        scope: scopeNow.current,
      })
    ) {
      return undefined;
    }
    return entry;
  };
  const watcher = createWatcher({
    doc,
    tracker,
    hosts,
    order: {
      rowPx: session.current.orderOptions?.rowPx,
      globalPrefix: session.current.orderOptions?.globalPrefix,
      direction: session.current.direction,
      lookup,
    },
    onChange(snap) {
      if (!alive) return;
      scopeNow.current = snap.scope.active;
      session.current.publish(present(snap, hosts, session.current));
    },
  });
  session.current.setRefresh(() => {
    if (alive) watcher.refresh();
  });
  watcher.start();
  return () => {
    if (!alive) return;
    alive = false;
    clearHover();
    session.current.setRefresh(null);
    watcher.stop();
    hosts.dispose();
    tracker.dispose();
    guard.uninstall();
    session.current.publish(null);
  };
}

/** Starts the watcher while at least one shell is mounted. `epoch` restarts it. */
export function retainSession(
  session: SessionHandle,
  epoch: string,
): () => void {
  if (stopCurrent === null || currentEpoch !== epoch) {
    stopCurrent?.();
    stopCurrent = boot(session);
    currentEpoch = epoch;
  }
  holders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;
    stopCurrent?.();
    stopCurrent = null;
    currentEpoch = "";
    holders = 0;
  };
}
