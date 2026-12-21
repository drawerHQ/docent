import type { HelpScope, ScopeState } from "./types.js";

const SERIAL = new WeakMap<Element, number>();
let nextKey = 1;

function scopeKey(el: Element): number {
  let k = SERIAL.get(el);
  if (k === undefined) {
    k = nextKey;
    nextKey += 1;
    SERIAL.set(el, k);
  }
  return k;
}

const IGNORE_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "TEMPLATE",
  "LINK",
  "META",
  "NOSCRIPT",
]);

function inDocentUi(el: Element): boolean {
  return Boolean(el.closest("[data-docent-ui]"));
}

function isRendered(el: Element): boolean {
  if (!el.isConnected || inDocentUi(el)) {
    return false;
  }
  if (!("checkVisibility" in el)) {
    return true;
  }
  return (el as HTMLElement).checkVisibility({ visibilityProperty: true });
}

/** Every candidate must be rendered. `aria-hidden` does not fail this check. */
function isScopeCandidateVisible(el: Element): boolean {
  if (!el.isConnected || inDocentUi(el)) {
    return false;
  }
  if (!("checkVisibility" in el)) {
    return true;
  }
  return (el as HTMLElement).checkVisibility();
}

function roleOf(el: Element): string | null {
  return el.getAttribute("role");
}

function isDialogRole(role: string | null): boolean {
  return role === "dialog" || role === "alertdialog";
}

function scopeKind(el: Element): "dialog" | "popover" {
  const override = el.getAttribute("data-help-scope-kind");
  if (override === "dialog" || override === "popover") {
    return override;
  }
  if (
    el instanceof HTMLDialogElement ||
    isDialogRole(roleOf(el)) ||
    el.matches?.('[role="dialog"], [role="alertdialog"]')
  ) {
    return "dialog";
  }
  return "popover";
}

function isSuppressedNode(el: Element): boolean {
  let node: Element | null = el;
  while (node) {
    if (node.hasAttribute("inert")) {
      return true;
    }
    if (node.getAttribute("aria-hidden") === "true") {
      return true;
    }
    if (node.hasAttribute("data-aria-hidden")) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

function bodyBranch(el: Element): Element {
  let node: Element = el;
  while (node.parentElement && node.parentElement !== document.body) {
    node = node.parentElement;
  }
  return node;
}

function siblingIgnored(el: Element): boolean {
  if (el.hasAttribute("data-docent-ui")) {
    return true;
  }
  if (IGNORE_TAGS.has(el.tagName)) {
    return true;
  }
  if (el.hasAttribute("aria-live")) {
    return true;
  }
  return !isRendered(el);
}

function suppressionModal(el: Element): boolean {
  const branch = bodyBranch(el);
  if (isSuppressedNode(branch)) {
    return false;
  }
  const body = branch.parentElement;
  if (!body) {
    return false;
  }
  const siblings: Element[] = [];
  for (const child of body.children) {
    if (child === branch || siblingIgnored(child)) {
      continue;
    }
    siblings.push(child);
  }
  if (siblings.length === 0) {
    return false;
  }
  for (const sib of siblings) {
    if (!isSuppressedNode(sib)) {
      return false;
    }
  }
  return true;
}

function hasAriaModal(el: Element): boolean {
  if (el.getAttribute("aria-modal") === "true") {
    return true;
  }
  const desc = el.querySelector('[role="dialog"], [role="alertdialog"]');
  return desc?.getAttribute("aria-modal") === "true";
}

function isNativeModalDialog(el: Element): boolean {
  return (
    el instanceof HTMLDialogElement &&
    el.open &&
    typeof el.matches === "function" &&
    el.matches(":modal")
  );
}

function explicitScope(el: Element): "modal" | "non-modal" | null {
  const v = el.getAttribute("data-help-scope");
  if (v === "modal" || v === "non-modal") {
    return v;
  }
  if (v !== null && v !== "") {
    console.warn(`[docent] Ignoring invalid data-help-scope="${v}" on`, el);
  }
  return null;
}

/** Recorded for diagnosis. Never an input to modality. */
function bodyDebug(doc: Document): ScopeState["debug"] {
  const body = doc.body;
  if (!body) {
    return { bodyPointerEventsNone: false, bodyDataInert: false };
  }
  const view = doc.defaultView;
  const pointerEvents = view ? view.getComputedStyle(body).pointerEvents : "";
  return {
    bodyPointerEventsNone: pointerEvents === "none",
    bodyDataInert: body.hasAttribute("data-inert"),
  };
}

function modalityOf(
  el: Element,
): Pick<HelpScope, "modal" | "reason" | "topLayer"> {
  const explicit = explicitScope(el);
  if (explicit === "modal") {
    return { modal: true, reason: "explicit", topLayer: false };
  }
  if (explicit === "non-modal") {
    return { modal: false, reason: "explicit", topLayer: false };
  }
  if (isNativeModalDialog(el)) {
    return { modal: true, reason: "native", topLayer: true };
  }
  if (hasAriaModal(el)) {
    return { modal: true, reason: "aria-modal", topLayer: false };
  }
  if (suppressionModal(el)) {
    return { modal: true, reason: "suppression", topLayer: false };
  }
  return { modal: false, reason: "non-modal", topLayer: false };
}

type ModalityReason = HelpScope["reason"];

function firstSightSuppressedDialog(
  el: Element,
  implicitPopupOpen: boolean,
): Pick<HelpScope, "modal" | "reason" | "topLayer"> | null {
  if (implicitPopupOpen && isDialogRole(roleOf(el)) && isSuppressedNode(el)) {
    return { modal: true, reason: "suppression", topLayer: false };
  }
  return null;
}

function resolveModality(
  el: Element,
  fresh: Pick<HelpScope, "modal" | "reason" | "topLayer">,
  sticky: { modal: true; reason: ModalityReason } | undefined,
  firstSight: boolean,
  implicitPopupOpen: boolean,
): Pick<HelpScope, "modal" | "reason" | "topLayer"> {
  const explicit = explicitScope(el);
  if (explicit === "modal") {
    return { modal: true, reason: "explicit", topLayer: fresh.topLayer };
  }
  if (explicit === "non-modal") {
    return { modal: false, reason: "explicit", topLayer: false };
  }
  if (sticky?.modal) {
    return {
      modal: true,
      reason: sticky.reason,
      topLayer: fresh.topLayer,
    };
  }
  if (firstSight) {
    const sight = firstSightSuppressedDialog(el, implicitPopupOpen);
    if (sight) {
      return sight;
    }
  }
  return fresh;
}

function scopeLabel(el: Element, doc: Document): string | null {
  const tagged = el.getAttribute("data-help-scope-label");
  if (tagged) {
    return tagged;
  }
  const aria = el.getAttribute("aria-label");
  if (aria) {
    return aria;
  }
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const parts: string[] = [];
    for (const id of labelledBy.split(/\s+/)) {
      const ref = doc.getElementById(id);
      if (ref?.textContent) {
        parts.push(ref.textContent.trim());
      }
    }
    if (parts.length > 0) {
      return parts.join(" ");
    }
  }
  return null;
}

function isCandidateElement(el: Element): boolean {
  if (explicitScope(el) !== null) {
    return true;
  }
  if (el instanceof HTMLDialogElement && el.open) {
    return true;
  }
  if (isDialogRole(roleOf(el))) {
    return true;
  }
  if (el.hasAttribute("popover")) {
    if (typeof el.matches === "function" && el.matches(":popover-open")) {
      return true;
    }
  }
  if (el.getAttribute("aria-modal") === "true") {
    return true;
  }
  return false;
}

function collectRawCandidates(doc: Document): Element[] {
  const found = new Set<Element>();
  const push = (el: Element) => {
    if (isScopeCandidateVisible(el) && isCandidateElement(el)) {
      found.add(el);
    }
  };
  for (const el of doc.querySelectorAll("[data-help-scope]")) {
    if (explicitScope(el) !== null) {
      push(el);
    }
  }
  for (const el of doc.querySelectorAll("dialog[open]")) {
    push(el);
  }
  for (const el of doc.querySelectorAll(
    '[role="dialog"], [role="alertdialog"]',
  )) {
    push(el);
  }
  for (const el of doc.querySelectorAll("[popover]")) {
    if (typeof el.matches === "function" && el.matches(":popover-open")) {
      push(el);
    }
  }
  for (const el of doc.querySelectorAll('[aria-modal="true"]')) {
    push(el);
  }
  return [...found];
}

function hasRoleOrDialog(el: Element): boolean {
  return el instanceof HTMLDialogElement || isDialogRole(roleOf(el));
}

function nestFilter(candidates: Element[]): Element[] {
  const list = [...candidates].sort((a, b) => {
    if (a === b) {
      return 0;
    }
    const pos = a.compareDocumentPosition(b);
    if (pos & Node.DOCUMENT_POSITION_PRECEDING) {
      return 1;
    }
    if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
      return -1;
    }
    return 0;
  });
  const drop = new Set<Element>();
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const outer = list[i];
      const inner = list[j];
      if (!outer.contains(inner)) {
        continue;
      }
      if (scopeKind(outer) !== scopeKind(inner)) {
        continue;
      }
      const outerOk = hasRoleOrDialog(outer);
      const innerOk = hasRoleOrDialog(inner);
      if (outerOk && !innerOk) {
        drop.add(inner);
      } else if (!outerOk && innerOk) {
        drop.add(outer);
      } else if (outerOk && innerOk) {
        drop.add(inner);
      }
    }
  }
  return list.filter((el) => !drop.has(el));
}

const POPUP_ROLES = new Set(["menu", "listbox", "tree", "grid", "tooltip"]);

function firstRole(el: Element): string | null {
  const withRole = el.querySelector("[role]");
  return withRole ? withRole.getAttribute("role") : roleOf(el);
}

function implicitPopupLayers(doc: Document, candidates: Element[]): Element[] {
  const out: Element[] = [];
  const body = doc.body;
  if (!body) {
    return out;
  }
  for (const child of body.children) {
    if (siblingIgnored(child) || isSuppressedNode(child)) {
      continue;
    }
    let hasCandidate = false;
    for (const c of candidates) {
      if (child.contains(c) || child === c) {
        hasCandidate = true;
        break;
      }
    }
    if (hasCandidate) {
      continue;
    }
    const role = firstRole(child);
    if (role && POPUP_ROLES.has(role)) {
      out.push(child);
    }
  }
  return out;
}

function floatingMenus(doc: Document, candidates: Element[]): Element[] {
  const out: Element[] = [];
  for (const menu of doc.querySelectorAll('[role="menu"]')) {
    if (!isRendered(menu) || inDocentUi(menu)) {
      continue;
    }
    let inside = false;
    for (const c of candidates) {
      if (c.contains(menu)) {
        inside = true;
        break;
      }
    }
    if (!inside) {
      out.push(menu);
    }
  }
  return out;
}

function domLater(a: HelpScope, b: HelpScope): HelpScope {
  const pos = a.element.compareDocumentPosition(b.element);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) {
    return b;
  }
  return a;
}

function pageScope(doc: Document): HelpScope {
  const body = doc.body ?? doc.documentElement;
  return {
    key: scopeKey(body),
    kind: "page",
    element: body,
    modal: false,
    reason: "page",
    topLayer: false,
    suppressed: false,
    openedSeq: 0,
    label: null,
  };
}

function buildScope(
  el: Element,
  doc: Document,
  openedSeq: number,
  mod: Pick<HelpScope, "modal" | "reason" | "topLayer">,
): HelpScope {
  return {
    key: scopeKey(el),
    kind: scopeKind(el),
    element: el,
    modal: mod.modal,
    reason: mod.reason,
    topLayer: mod.topLayer,
    suppressed: isSuppressedNode(el),
    openedSeq,
    label: scopeLabel(el, doc),
  };
}

function pickActive(scopes: HelpScope[]): HelpScope {
  const page = scopes[0];
  let pool = scopes.filter((s) => s.kind !== "page" && !s.suppressed);
  const top = pool.filter((s) => s.topLayer);
  if (top.length > 0) {
    pool = top;
  } else {
    const modals = pool.filter((s) => s.modal);
    if (modals.length > 0) {
      pool = modals;
    } else {
      return page;
    }
  }
  let best = pool[0];
  for (let i = 1; i < pool.length; i += 1) {
    const s = pool[i];
    if (s.openedSeq > best.openedSeq) {
      best = s;
    } else if (s.openedSeq === best.openedSeq) {
      best = domLater(best, s);
    }
  }
  return best;
}

function computeRoots(active: HelpScope, scopes: HelpScope[]): Element[] {
  const roots: Element[] = [active.element];
  if (active.kind === "page") {
    for (const s of scopes) {
      if (s.kind === "page" || s.modal || s.suppressed) {
        continue;
      }
      if (!active.element.contains(s.element)) {
        roots.push(s.element);
      }
    }
    return roots;
  }
  for (const s of scopes) {
    if (s.kind === "page" || s.modal || s.suppressed) {
      continue;
    }
    if (s.openedSeq < active.openedSeq) {
      continue;
    }
    if (active.element.contains(s.element)) {
      continue;
    }
    roots.push(s.element);
  }
  return roots;
}

/** @internal Not covered by semver. */
export interface ScopeTracker {
  update(doc: Document): ScopeState;
  dispose(): void;
}

function isToggleOpen(el: EventTarget | null): boolean {
  if (!(el instanceof Element)) {
    return false;
  }
  if (el instanceof HTMLDialogElement) {
    return el.open;
  }
  if (el.hasAttribute("popover")) {
    return typeof el.matches === "function" && el.matches(":popover-open");
  }
  return false;
}

/** @internal Not covered by semver. */
export function createScopeTracker(): ScopeTracker {
  let openSeqCounter = 0;
  const openedSeqOf = new WeakMap<Element, number>();
  const stickyModal = new WeakMap<
    Element,
    { modal: true; reason: ModalityReason }
  >();
  let priorOpen = new Set<Element>();
  let toggleInstalled: Document | null = null;

  const onToggle = (event: Event) => {
    const el = event.target;
    if (!(el instanceof Element)) {
      return;
    }
    if (isToggleOpen(el)) {
      if (!openedSeqOf.has(el)) {
        openSeqCounter += 1;
        openedSeqOf.set(el, openSeqCounter);
      }
    } else {
      openedSeqOf.delete(el);
      stickyModal.delete(el);
    }
  };

  const ensureToggle = (doc: Document) => {
    if (toggleInstalled === doc) {
      return;
    }
    if (toggleInstalled) {
      toggleInstalled.removeEventListener("toggle", onToggle, true);
    }
    toggleInstalled = doc;
    doc.addEventListener("toggle", onToggle, true);
  };

  const update = (doc: Document): ScopeState => {
    ensureToggle(doc);
    openSeqCounter += 1;
    const batch = openSeqCounter;
    const raw = collectRawCandidates(doc);
    const candidates = nestFilter(raw);
    const implicitSet = new Set<Element>([
      ...implicitPopupLayers(doc, candidates),
      ...floatingMenus(doc, candidates),
    ]);
    const implicitEls = [...implicitSet];
    const implicitPopupOpen = implicitEls.length > 0;
    const relaxDialogSuppression = implicitPopupOpen;

    const scopes: HelpScope[] = [pageScope(doc)];

    for (const el of candidates) {
      const firstSight = !openedSeqOf.has(el);
      if (firstSight) {
        openedSeqOf.set(el, batch);
      }
      const remembered = stickyModal.get(el);
      if (remembered?.reason === "native" && !isNativeModalDialog(el)) {
        stickyModal.delete(el);
      }
      const fresh = modalityOf(el);
      const mod = resolveModality(
        el,
        fresh,
        stickyModal.get(el),
        firstSight,
        implicitPopupOpen,
      );
      if (mod.modal) {
        stickyModal.set(el, { modal: true, reason: mod.reason });
      }
      const scope = buildScope(el, doc, openedSeqOf.get(el) ?? batch, mod);
      if (relaxDialogSuppression && scope.kind === "dialog") {
        scope.suppressed = false;
      }
      scopes.push(scope);
    }

    for (const el of implicitEls) {
      if (!openedSeqOf.has(el)) {
        openedSeqOf.set(el, batch);
      }
      scopes.push({
        key: scopeKey(el),
        kind: "popover",
        element: el,
        modal: false,
        reason: "non-modal",
        topLayer: false,
        suppressed: false,
        openedSeq: openedSeqOf.get(el) ?? batch,
        label: scopeLabel(el, doc),
      });
    }

    const seenOpen = new Set<Element>([...candidates, ...implicitEls]);
    for (const el of priorOpen) {
      if (!seenOpen.has(el)) {
        openedSeqOf.delete(el);
        stickyModal.delete(el);
      }
    }
    priorOpen = seenOpen;

    const active = pickActive(scopes);
    const roots = computeRoots(active, scopes);
    return { scopes, active, roots, debug: bodyDebug(doc) };
  };

  const dispose = () => {
    if (toggleInstalled) {
      toggleInstalled.removeEventListener("toggle", onToggle, true);
      toggleInstalled = null;
    }
  };

  return { update, dispose };
}
