import type { HelpScope, ScopeState } from "./types.js";

/** @internal Not covered by semver. */
export interface Host {
  element: HTMLElement;
  scope: HelpScope;
  interactive: boolean;
  release(): void;
}

/** @internal Not covered by semver. */
export interface HostManager {
  hostFor(scope: HelpScope): Host | undefined;
  sync(state: ScopeState): void;
  dispose(): void;
}

function applyHostStyle(el: HTMLElement): void {
  el.style.position = "fixed";
  el.style.inset = "0";
  el.style.width = "100vw";
  el.style.height = "100vh";
  el.style.margin = "0";
  el.style.padding = "0";
  el.style.border = "0";
  el.style.background = "transparent";
  el.style.overflow = "visible";
  el.style.pointerEvents = "none";
  el.style.color = "inherit";
}

function supportsPopover(el: HTMLElement): boolean {
  return typeof el.showPopover === "function";
}

function topNativeScope(state: ScopeState | null): HelpScope | null {
  if (!state) {
    return null;
  }
  const pool = state.scopes.filter((s) => s.topLayer);
  if (pool.length === 0) {
    return null;
  }
  let best = pool[0];
  for (let i = 1; i < pool.length; i += 1) {
    const s = pool[i];
    if (
      s.openedSeq > best.openedSeq ||
      (s.openedSeq === best.openedSeq &&
        (best.element.compareDocumentPosition(s.element) &
          Node.DOCUMENT_POSITION_FOLLOWING) !==
          0)
    ) {
      best = s;
    }
  }
  return best;
}

function openNativeModal(doc: Document): HTMLDialogElement | null {
  for (const el of doc.querySelectorAll("dialog[open]")) {
    if (
      el instanceof HTMLDialogElement &&
      typeof el.matches === "function" &&
      el.matches(":modal")
    ) {
      return el;
    }
  }
  return null;
}

function focusInsideHost(host: HTMLElement, doc: Document): boolean {
  const active = doc.activeElement;
  return active instanceof Node && host.contains(active);
}

function hostInteractive(
  hostEl: HTMLElement,
  state: ScopeState | null,
  doc: Document,
): boolean {
  if (hostEl.closest("[inert]")) {
    return false;
  }
  const top = topNativeScope(state);
  const container = top?.element ?? openNativeModal(doc);
  if (!container) {
    return true;
  }
  return container.contains(hostEl);
}

function createHostElement(doc: Document, kind: "page" | "scope"): HTMLElement {
  const el = doc.createElement("div");
  el.setAttribute("data-docent-ui", "");
  el.setAttribute("data-docent-host", kind);
  if (kind === "page") {
    el.setAttribute("data-radix-aria-hidden-exclude", "");
    el.setAttribute("data-react-aria-top-layer", "");
  }
  applyHostStyle(el);
  if (supportsPopover(el)) {
    el.setAttribute("popover", "manual");
  }
  return el;
}

function showHost(el: HTMLElement): void {
  if (supportsPopover(el) && !el.matches(":popover-open")) {
    try {
      el.showPopover();
    } catch {
      // Popover may fail if not connected yet; sync will retry.
    }
  }
}

function hideHost(el: HTMLElement): void {
  if (supportsPopover(el) && el.matches(":popover-open")) {
    el.hidePopover();
  }
}

interface DocentGroupGate {
  held: boolean;
  frame: number | null;
  pending: Set<Element>;
  /** Focused containers removed from their parent, restored on blur or the next Tab frame. */
  bringBack: Map<Element, Element>;
  users: number;
  onKeyDown: (event: Event) => void;
  onFocusOut: (event: Event) => void;
}

const groupGates = new WeakMap<Document, DocentGroupGate>();

function docentContainerRank(el: Element): number {
  return el.getAttribute("data-docent-host") === "scope-index" ? 1 : 0;
}

function docentContainers(parent: Element): Element[] {
  const found: Element[] = [];
  for (const child of parent.children) {
    if (child.hasAttribute("data-docent-ui")) found.push(child);
  }
  return found;
}

function orderedDocentContainers(parent: Element): Element[] {
  return docentContainers(parent)
    .slice()
    .sort((a, b) => docentContainerRank(a) - docentContainerRank(b));
}

function docentGroupInPlace(parent: Element): boolean {
  const ordered = orderedDocentContainers(parent);
  if (ordered.length === 0) return true;
  const { children } = parent;
  const start = children.length - ordered.length;
  for (let i = 0; i < ordered.length; i += 1) {
    if (children.item(start + i) !== ordered[i]) return false;
  }
  return true;
}

function containerHoldsFocus(el: Element, doc: Document): boolean {
  const active = doc.activeElement;
  return active instanceof Node && el.contains(active);
}

function placeDocentGroup(parent: Element): void {
  const ordered = orderedDocentContainers(parent);
  if (ordered.length === 0 || docentGroupInPlace(parent)) return;
  const doc = parent.ownerDocument;
  for (const el of ordered) {
    if (containerHoldsFocus(el, doc)) return;
  }
  for (const el of ordered) {
    if (parent.lastElementChild !== el) parent.append(el);
  }
}

let restoring = false;

function pullBack(
  gate: DocentGroupGate,
  doc: Document,
  allowFocused: boolean,
): void {
  if (restoring) return;
  restoring = true;
  try {
    for (const [el, parent] of [...gate.bringBack]) {
      if (!parent.isConnected || !el.isConnected) {
        gate.bringBack.delete(el);
        continue;
      }
      if (!allowFocused && containerHoldsFocus(el, doc)) continue;
      if (el.parentElement !== parent) parent.append(el);
      gate.bringBack.delete(el);
      gate.pending.add(parent);
    }
  } finally {
    restoring = false;
  }
}

function flushDocentGroup(
  gate: DocentGroupGate,
  doc: Document,
  allowFocusedRestore: boolean,
): void {
  pullBack(gate, doc, allowFocusedRestore);
  const parents = [...gate.pending];
  gate.pending.clear();
  for (const parent of parents) {
    if (parent.isConnected) placeDocentGroup(parent);
  }
}

function releaseDocentGroupHold(doc: Document, gate: DocentGroupGate): void {
  if (gate.frame !== null) return;
  const view = doc.defaultView;
  if (!view) {
    gate.held = false;
    flushDocentGroup(gate, doc, true);
    return;
  }
  gate.frame = view.requestAnimationFrame(() => {
    gate.frame = null;
    gate.held = false;
    flushDocentGroup(gate, doc, true);
  });
}

function groupGate(doc: Document): DocentGroupGate {
  const existing = groupGates.get(doc);
  if (existing) return existing;
  const gate: DocentGroupGate = {
    held: false,
    frame: null,
    pending: new Set(),
    bringBack: new Map(),
    users: 0,
    onKeyDown: (event: Event) => {
      if (!(event instanceof KeyboardEvent) || event.key !== "Tab") return;
      gate.held = true;
      releaseDocentGroupHold(doc, gate);
    },
    onFocusOut: () => {
      pullBack(gate, doc, false);
      if (gate.held) return;
      const parents = [...gate.pending];
      gate.pending.clear();
      for (const parent of parents) {
        if (parent.isConnected) placeDocentGroup(parent);
      }
    },
  };
  groupGates.set(doc, gate);
  doc.addEventListener("keydown", gate.onKeyDown, true);
  doc.addEventListener("focusout", gate.onFocusOut, true);
  return gate;
}

function retainDocentGroupGate(doc: Document): void {
  groupGate(doc).users += 1;
}

function releaseDocentGroupGate(doc: Document): void {
  const gate = groupGates.get(doc);
  if (!gate || gate.users === 0) return;
  gate.users -= 1;
  if (gate.users > 0) return;
  doc.removeEventListener("keydown", gate.onKeyDown, true);
  doc.removeEventListener("focusout", gate.onFocusOut, true);
  if (gate.frame !== null) doc.defaultView?.cancelAnimationFrame(gate.frame);
  gate.pending.clear();
  gate.bringBack.clear();
  groupGates.delete(doc);
}

/**
 * Keep `[data-docent-ui]` children of `parent` together at the end:
 * badge host, then the scope-index container. A container is already
 * at the end when every element after it is also `[data-docent-ui]`.
 * A non-docent sibling, or the wrong order, moves the whole group once.
 * A container that contains the active element is not moved. A move
 * requested while a Tab keydown is being handled waits for the next frame.
 * `restore`, when it is not already in `parent`, is appended here — unless
 * it holds focus, in which case it waits for blur or the next Tab frame.
 * @internal Not covered by semver.
 */
export function pinDocentGroup(parent: Element, restore?: Element): void {
  const doc = parent.ownerDocument;
  const gate = groupGate(doc);
  if (restore && restore.parentElement !== parent) {
    if (restore.isConnected && containerHoldsFocus(restore, doc)) {
      gate.bringBack.set(restore, parent);
      if (gate.held) releaseDocentGroupHold(doc, gate);
      return;
    }
    gate.bringBack.delete(restore);
    parent.append(restore);
  }
  if (docentGroupInPlace(parent)) return;
  if (gate.held) {
    gate.pending.add(parent);
    releaseDocentGroupHold(doc, gate);
    return;
  }
  placeDocentGroup(parent);
}

/** @internal Not covered by semver. */
export function createHostManager(doc: Document): HostManager {
  const hosts = new Map<number, Host>();
  let pageHost: Host | undefined;
  let lastState: ScopeState | null = null;
  retainDocentGroupGate(doc);

  const attachHost = (host: Host, parent: Element): void => {
    const el = host.element;
    if (el.parentElement !== parent && !focusInsideHost(el, doc)) {
      parent.append(el);
    }
    if (el.parentElement === parent) pinDocentGroup(parent);
    showHost(el);
    host.interactive = hostInteractive(el, lastState, doc);
  };

  const ensurePageHost = (): Host => {
    if (!pageHost) {
      const el = createHostElement(doc, "page");
      const scopePlaceholder: HelpScope = {
        key: -1,
        kind: "page",
        element: doc.body,
        modal: false,
        reason: "page",
        topLayer: false,
        suppressed: false,
        openedSeq: 0,
        label: null,
      };
      pageHost = {
        element: el,
        scope: scopePlaceholder,
        interactive: true,
        release() {
          hideHost(el);
          el.remove();
        },
      };
    }
    return pageHost;
  };

  const ensureScopeHost = (scope: HelpScope): Host => {
    let host = hosts.get(scope.key);
    if (!host) {
      const el = createHostElement(doc, "scope");
      host = {
        element: el,
        scope,
        interactive: true,
        release() {
          hideHost(el);
          el.remove();
          hosts.delete(scope.key);
        },
      };
      hosts.set(scope.key, host);
    } else {
      host.scope = scope;
    }
    return host;
  };

  const sync = (state: ScopeState): void => {
    lastState = state;
    const page = ensurePageHost();
    page.scope = state.scopes[0];
    page.interactive = hostInteractive(page.element, lastState, doc);
    attachHost(page, doc.body);

    const wantModal = new Set<number>();
    if (state.active.modal && state.active.kind !== "page") {
      wantModal.add(state.active.key);
      const h = ensureScopeHost(state.active);
      attachHost(h, state.active.element);
    }

    for (const key of [...hosts.keys()]) {
      if (!wantModal.has(key)) {
        hosts.get(key)?.release();
      } else {
        const host = hosts.get(key);
        if (host && !host.element.isConnected) {
          attachHost(host, host.scope.element);
        }
      }
    }

    for (const key of wantModal) {
      const host = hosts.get(key);
      if (host?.element.isConnected) {
        host.interactive = hostInteractive(host.element, lastState, doc);
      }
    }
  };

  const hostFor = (scope: HelpScope): Host | undefined => {
    if (scope.kind === "page") {
      return pageHost;
    }
    if (scope.modal) {
      return hosts.get(scope.key);
    }
    return pageHost;
  };

  const dispose = (): void => {
    for (const h of hosts.values()) {
      h.release();
    }
    hosts.clear();
    pageHost?.release();
    pageHost = undefined;
    releaseDocentGroupGate(doc);
  };

  return { hostFor, sync, dispose };
}
