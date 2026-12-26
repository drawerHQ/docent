import type {
  ControlInstance,
  InstanceState,
  Rect,
  ScanResult,
} from "./types.js";

export interface RegisteredControl {
  id: string;
  element: Element;
  getRect: () => Rect | null;
}

/** @experimental */
export interface ScanOptions {
  shadowDom?: boolean;
  /**
   * When `false`, reuse the document's cached open shadow hosts.
   * Omitted or `true` walks the tree and refreshes that cache.
   */
  structureChanged?: boolean;
}

function boundingRect(el: Element): DOMRect {
  return el.getBoundingClientRect();
}

function clientMetric(
  el: HTMLElement,
  prop: "clientLeft" | "clientTop" | "clientWidth" | "clientHeight",
): number {
  return el[prop];
}

/** One set per document, shared by every copy of this module. */
const REGISTRATIONS = Symbol.for("@drawerhq/docent/registrations");

function isRegistrationSet(value: unknown): value is Set<RegisteredControl> {
  return value instanceof Set;
}

function readRegistrations(doc: Document): Set<RegisteredControl> | undefined {
  const existing: unknown = Reflect.get(doc, REGISTRATIONS);
  if (isRegistrationSet(existing)) {
    return existing;
  }
  return undefined;
}

function registrations(doc: Document): Set<RegisteredControl> {
  const existing = readRegistrations(doc);
  if (existing) {
    return existing;
  }
  const created = new Set<RegisteredControl>();
  Reflect.set(doc, REGISTRATIONS, created);
  return created;
}

/** Registers a canvas or map control that is not represented by a tagged DOM node. */
export function registerControl(opts: RegisteredControl): () => void {
  const doc = opts.element.ownerDocument;
  if (!doc) {
    return () => {};
  }
  registrations(doc).add(opts);
  return () => {
    registrations(doc).delete(opts);
  };
}

function registeredIn(
  doc: Document,
  inside: (el: Element) => boolean,
): RegisteredControl[] {
  const set = readRegistrations(doc);
  if (!set) {
    return [];
  }
  const out: RegisteredControl[] = [];
  for (const reg of set) {
    if (reg.element.isConnected && inside(reg.element)) {
      out.push(reg);
    }
  }
  return out;
}

const DOC_EL = (): Element | null => {
  if (typeof document === "undefined") {
    return null;
  }
  return document.documentElement;
};

export function composedParent(el: Element): Element | null {
  const slot = el.assignedSlot;
  if (slot) {
    return slot;
  }
  const parent = el.parentElement ?? el.parentNode;
  if (parent instanceof Element) {
    return parent;
  }
  const root = el.getRootNode();
  if (root instanceof ShadowRoot) {
    return root.host;
  }
  return null;
}

function isIgnored(el: Element): boolean {
  let node: Element | null = el;
  while (node) {
    if (
      node.hasAttribute("data-docent-ui") ||
      node.hasAttribute("data-help-ignore")
    ) {
      return true;
    }
    node = composedParent(node);
  }
  return false;
}

function containsRoot(
  root: Element | ShadowRoot | Document,
  el: Element,
): boolean {
  const anchor = scanRootElement(root);
  if (!anchor) {
    return false;
  }
  if (root instanceof ShadowRoot) {
    return root.contains(el) || root.host === el || anchor.contains(el);
  }
  let node: Element | null = el;
  while (node) {
    if (node === anchor || anchor.contains(node)) {
      return true;
    }
    node = composedParent(node);
  }
  return false;
}

function scanRootElement(
  root: Element | ShadowRoot | Document,
): Element | null {
  if (root instanceof Document) {
    return root.body;
  }
  if (root instanceof ShadowRoot) {
    return root.host;
  }
  return root;
}

interface CachedShadowHost {
  host: Element;
  shadow: ShadowRoot;
  nested: CachedShadowHost[];
}

const shadowHostsByRoot = new WeakMap<Node, CachedShadowHost[]>();
let shadowHostWalks = 0;

/** Full shadow-host walks since the last reset. Test spy only. */
export function shadowHostWalkCount(): number {
  return shadowHostWalks;
}

/** Clears the test spy. Does not drop the host cache. */
export function resetShadowHostWalkCount(): void {
  shadowHostWalks = 0;
}

function harvestShadowHosts(node: Node): CachedShadowHost[] {
  const found: CachedShadowHost[] = [];
  const visit = (el: Element): void => {
    const shadow = el.shadowRoot;
    if (shadow) {
      found.push({
        host: el,
        shadow,
        nested: harvestShadowHosts(shadow),
      });
    }
    for (const child of el.children) {
      visit(child);
    }
  };
  if (node instanceof Document) {
    if (node.body) {
      visit(node.body);
    }
    return found;
  }
  if (node instanceof ShadowRoot) {
    for (const child of node.children) {
      visit(child);
    }
    return found;
  }
  if (node instanceof Element) {
    visit(node);
  }
  return found;
}

function walkShadowHosts(root: Node): CachedShadowHost[] {
  shadowHostWalks += 1;
  return harvestShadowHosts(root);
}

function pruneShadowHosts(
  nodes: CachedShadowHost[],
  scanRoot: Element | ShadowRoot | Document,
): CachedShadowHost[] {
  const kept: CachedShadowHost[] = [];
  for (const node of nodes) {
    if (!node.host.isConnected || !containsRoot(scanRoot, node.host)) {
      continue;
    }
    node.nested = pruneShadowHosts(node.nested, scanRoot);
    kept.push(node);
  }
  return kept;
}

function shadowHostsFor(
  scanRoot: Element | ShadowRoot | Document,
  shadowDom: boolean,
  structureChanged: boolean | undefined,
): CachedShadowHost[] {
  if (!shadowDom) {
    return [];
  }
  const cached = shadowHostsByRoot.get(scanRoot);
  if (structureChanged === false && cached) {
    const pruned = pruneShadowHosts(cached, scanRoot);
    shadowHostsByRoot.set(scanRoot, pruned);
    return pruned;
  }
  const found = walkShadowHosts(scanRoot);
  shadowHostsByRoot.set(scanRoot, found);
  return found;
}

interface TaggedCandidate {
  id: string;
  element: Element;
  getRect?: () => Rect | null;
  registered: boolean;
}

function taggedUnder(
  rootNode: ParentNode,
  self: Element | null,
  inside: (el: Element) => boolean,
): TaggedCandidate[] {
  const out: TaggedCandidate[] = [];
  const push = (el: Element): void => {
    if (!inside(el) || isIgnored(el)) {
      return;
    }
    const id = el.getAttribute("data-help")?.trim();
    if (!id) {
      return;
    }
    out.push({ id, element: el, registered: false });
  };
  if (self) {
    push(self);
  }
  for (const el of rootNode.querySelectorAll("[data-help]")) {
    push(el);
  }
  return out;
}

/** Registrations land at their element's position. Same element follows its tag. */
function insertRegistrations(
  tagged: TaggedCandidate[],
  regs: TaggedCandidate[],
): TaggedCandidate[] {
  if (regs.length === 0) return tagged;
  const sorted = regs.slice().sort((a, b) => {
    if (a.element === b.element) return 0;
    const pos = a.element.compareDocumentPosition(b.element);
    if ((pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) return -1;
    if ((pos & Node.DOCUMENT_POSITION_PRECEDING) !== 0) return 1;
    return 0;
  });
  const out = tagged.slice();
  for (const reg of sorted) {
    let index = out.length;
    for (let j = 0; j < out.length; j += 1) {
      const el = out[j]?.element;
      if (!el) continue;
      if (el === reg.element) {
        index = j + 1;
        continue;
      }
      const pos = reg.element.compareDocumentPosition(el);
      if ((pos & Node.DOCUMENT_POSITION_DISCONNECTED) !== 0) continue;
      if ((pos & Node.DOCUMENT_POSITION_FOLLOWING) !== 0) {
        index = Math.min(index, j);
        break;
      }
    }
    out.splice(index, 0, reg);
  }
  return out;
}

function emitVisited(
  el: Element,
  inside: (el: Element) => boolean,
  pending: Map<Element, TaggedCandidate[]>,
  out: TaggedCandidate[],
): void {
  if (!inside(el)) return;
  const id = el.getAttribute("data-help")?.trim();
  if (id) out.push({ id, element: el, registered: false });
  const extra = pending.get(el);
  if (!extra) return;
  out.push(...extra);
  pending.delete(el);
}

function walkComposed(
  nodes: Iterable<Element>,
  inside: (el: Element) => boolean,
  pending: Map<Element, TaggedCandidate[]>,
  out: TaggedCandidate[],
  seen: Set<Element>,
): void {
  for (const el of nodes) {
    if (seen.has(el)) continue;
    seen.add(el);
    if (isIgnored(el)) continue;
    emitVisited(el, inside, pending, out);
    const shadow = el.shadowRoot;
    if (shadow) {
      walkComposed(shadow.children, inside, pending, out, seen);
      continue;
    }
    if (el instanceof HTMLSlotElement) {
      if (el.assignedNodes().length > 0) {
        walkComposed(el.assignedElements(), inside, pending, out, seen);
      } else {
        walkComposed(el.children, inside, pending, out, seen);
      }
      continue;
    }
    walkComposed(el.children, inside, pending, out, seen);
  }
}

/**
 * Open shadow trees are walked in composed order: at each slot the
 * assigned elements are emitted in place. Unvisited registrations are
 * not appended — that would put every canvas pin last.
 */
function composedCandidates(
  scanRoot: Element | ShadowRoot | Document,
  inside: (el: Element) => boolean,
  regs: TaggedCandidate[],
): TaggedCandidate[] {
  const pending = new Map<Element, TaggedCandidate[]>();
  for (const reg of regs) {
    const list = pending.get(reg.element);
    if (list) list.push(reg);
    else pending.set(reg.element, [reg]);
  }
  const out: TaggedCandidate[] = [];
  const seen = new Set<Element>();
  if (scanRoot instanceof ShadowRoot) {
    walkComposed(scanRoot.children, inside, pending, out, seen);
    return out;
  }
  const start = scanRoot instanceof Document ? scanRoot.body : scanRoot;
  if (start) walkComposed([start], inside, pending, out, seen);
  return out;
}

function unionChildRects(el: Element): Rect | null {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const child of el.children) {
    if (!(child instanceof Element)) {
      continue;
    }
    const r = boundingRect(child);
    if (r.width === 0 && r.height === 0) {
      continue;
    }
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.right);
    bottom = Math.max(bottom, r.bottom);
  }
  if (right <= left || bottom <= top) {
    return null;
  }
  return { left, top, width: right - left, height: bottom - top };
}

function measureBox(el: Element, display: string): Rect | null {
  if (display === "contents") {
    return unionChildRects(el);
  }
  const r = boundingRect(el);
  if (r.width === 0 || r.height === 0) {
    return null;
  }
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function hasVirtualized(el: Element): boolean {
  let node: Element | null = el;
  while (node) {
    if (node.hasAttribute("data-help-virtualized")) {
      return true;
    }
    node = composedParent(node);
  }
  return false;
}

function hasGlobalAncestor(el: Element): boolean {
  let node: Element | null = el;
  while (node) {
    if (node.hasAttribute("data-help-global")) {
      return true;
    }
    node = composedParent(node);
  }
  return false;
}

const STYLE_PROPS = [
  "display",
  "contain",
  "willChange",
  "transform",
  "translate",
  "rotate",
  "scale",
  "perspective",
  "filter",
  "backdropFilter",
  "containerType",
  "position",
  "overflowX",
  "overflowY",
  "clipPath",
  "clip",
  "overflowClipMargin",
] as const;

type StyleProp = (typeof STYLE_PROPS)[number];

/** Memoises computed-style reads for one element during a scan. */
class ComputedView {
  private readonly raw: CSSStyleDeclaration;
  private readonly values = new Map<StyleProp, string>();

  constructor(raw: CSSStyleDeclaration) {
    this.raw = raw;
  }

  private prop(name: StyleProp): string {
    const hit = this.values.get(name);
    if (hit !== undefined) {
      return hit;
    }
    const value = this.raw[name];
    this.values.set(name, value);
    return value;
  }

  get display(): string {
    return this.prop("display");
  }
  get contain(): string {
    return this.prop("contain");
  }
  get willChange(): string {
    return this.prop("willChange");
  }
  get transform(): string {
    return this.prop("transform");
  }
  get translate(): string {
    return this.prop("translate");
  }
  get rotate(): string {
    return this.prop("rotate");
  }
  get scale(): string {
    return this.prop("scale");
  }
  get perspective(): string {
    return this.prop("perspective");
  }
  get filter(): string {
    return this.prop("filter");
  }
  get backdropFilter(): string {
    return this.prop("backdropFilter");
  }
  get containerType(): string {
    return this.prop("containerType");
  }
  get position(): string {
    return this.prop("position");
  }
  get overflowX(): string {
    return this.prop("overflowX");
  }
  get overflowY(): string {
    return this.prop("overflowY");
  }
  get clipPath(): string {
    return this.prop("clipPath");
  }
  get clip(): string {
    return this.prop("clip");
  }
  get overflowClipMargin(): string {
    return this.prop("overflowClipMargin");
  }
}

type StyleCache = Map<Element, ComputedView>;

function styleOf(cache: StyleCache, el: Element): ComputedView {
  let view = cache.get(el);
  if (!view) {
    const raw = getComputedStyle(el);
    view = new ComputedView(raw);
    cache.set(el, view);
  }
  return view;
}

function containFlags(s: ComputedView, layout: boolean): boolean {
  const c = s.contain;
  if (c.includes("paint") || c.includes("strict") || c.includes("content")) {
    return true;
  }
  return layout && c.includes("layout");
}

function willChangeCb(s: ComputedView): boolean {
  const w = s.willChange;
  return (
    w.includes("transform") || w.includes("perspective") || w.includes("filter")
  );
}

function nonPositionCbTriggers(s: ComputedView): boolean {
  if (s.transform !== "none") {
    return true;
  }
  if (s.translate !== "none") {
    return true;
  }
  if (s.rotate !== "none") {
    return true;
  }
  if (s.scale !== "none") {
    return true;
  }
  return (
    s.perspective !== "none" ||
    s.filter !== "none" ||
    s.backdropFilter !== "none" ||
    containFlags(s, true) ||
    (s.containerType !== "" && s.containerType !== "normal") ||
    willChangeCb(s)
  );
}

function createsAbsoluteCb(s: ComputedView): boolean {
  if (s.position !== "static") {
    return true;
  }
  return nonPositionCbTriggers(s);
}

function createsFixedCb(s: ComputedView): boolean {
  return nonPositionCbTriggers(s);
}

interface AxisClip {
  box: Rect;
  clipX: boolean;
  clipY: boolean;
  scrollX: boolean;
  scrollY: boolean;
}

/** Clipping ancestor metadata captured during scan (not public API). */
interface StoredClipper {
  element: Element;
  clipX: boolean;
  clipY: boolean;
  scrollX: boolean;
  scrollY: boolean;
  boxKind: "padding" | "border" | "legacy";
  growMargin: number;
  legacyOffsets?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

interface InstanceScanMeta {
  clippers: StoredClipper[];
  display: string;
  getRect?: () => Rect | null;
  registered: boolean;
}

const scanMetaByElement = new WeakMap<Element, InstanceScanMeta>();

type BoxCache = Map<Element, Map<string, Rect>>;

function boxForStored(stored: StoredClipper): Rect {
  if (stored.boxKind === "padding") {
    return paddingBox(stored.element, stored.growMargin);
  }
  if (stored.boxKind === "legacy" && stored.legacyOffsets) {
    const rect = boundingRect(stored.element);
    const o = stored.legacyOffsets;
    return {
      left: rect.left + o.left,
      top: rect.top + o.top,
      width: o.right - o.left,
      height: o.bottom - o.top,
    };
  }
  const rect = boundingRect(stored.element);
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

function boxCacheKey(stored: StoredClipper): string {
  if (stored.boxKind === "legacy" && stored.legacyOffsets) {
    const o = stored.legacyOffsets;
    return `legacy:${o.top},${o.right},${o.bottom},${o.left}`;
  }
  return `${stored.boxKind}:${stored.growMargin}`;
}

function axisClipFromStored(stored: StoredClipper, boxes: BoxCache): AxisClip {
  let perElement = boxes.get(stored.element);
  if (!perElement) {
    perElement = new Map();
    boxes.set(stored.element, perElement);
  }
  const key = boxCacheKey(stored);
  let box = perElement.get(key);
  if (!box) {
    box = boxForStored(stored);
    perElement.set(key, box);
  }
  return {
    box,
    clipX: stored.clipX,
    clipY: stored.clipY,
    scrollX: stored.scrollX,
    scrollY: stored.scrollY,
  };
}

function storedClipFor(el: Element, s: ComputedView): StoredClipper | null {
  const ox = s.overflowX;
  const oy = s.overflowY;
  const clipX = ox !== "visible";
  const clipY = oy !== "visible";
  const scrollX = ox === "auto" || ox === "scroll";
  const scrollY = oy === "auto" || oy === "scroll";
  const cp = s.clipPath;

  if (containFlags(s, false)) {
    const grow = ox === "clip" ? parseClipMargin(s) : 0;
    return {
      element: el,
      clipX: true,
      clipY: true,
      scrollX,
      scrollY,
      boxKind: "padding",
      growMargin: grow,
    };
  }
  if (cp && cp !== "none") {
    return {
      element: el,
      clipX: true,
      clipY: true,
      scrollX,
      scrollY,
      boxKind: "border",
      growMargin: 0,
    };
  }
  const legacyRect =
    s.position === "absolute" || s.position === "fixed"
      ? parseLegacyClip(s, el)
      : null;
  if (legacyRect) {
    const m = /rect\(([^)]+)\)/i.exec(s.clip);
    const nums = m?.[1]?.split(/[,\s]+/).map((p) => Number.parseFloat(p));
    if (nums?.length === 4 && !nums.some((n) => !Number.isFinite(n))) {
      return {
        element: el,
        clipX: true,
        clipY: true,
        scrollX,
        scrollY,
        boxKind: "legacy",
        growMargin: 0,
        legacyOffsets: {
          top: nums[0] ?? 0,
          right: nums[1] ?? 0,
          bottom: nums[2] ?? 0,
          left: nums[3] ?? 0,
        },
      };
    }
    return {
      element: el,
      clipX: true,
      clipY: true,
      scrollX,
      scrollY,
      boxKind: "border",
      growMargin: 0,
    };
  }
  if (!clipX && !clipY) {
    return null;
  }
  const grow = ox === "clip" || oy === "clip" ? parseClipMargin(s) : 0;
  return {
    element: el,
    clipX,
    clipY,
    scrollX,
    scrollY,
    boxKind: "padding",
    growMargin: grow,
  };
}

function paddingBox(el: Element, growClipMargin: number): Rect {
  const rect = boundingRect(el);
  const html = el as HTMLElement;
  const left = rect.left + clientMetric(html, "clientLeft");
  const top = rect.top + clientMetric(html, "clientTop");
  const width = clientMetric(html, "clientWidth");
  const height = clientMetric(html, "clientHeight");
  if (growClipMargin <= 0) {
    return { left, top, width, height };
  }
  return {
    left: left - growClipMargin,
    top: top - growClipMargin,
    width: width + 2 * growClipMargin,
    height: height + 2 * growClipMargin,
  };
}

function parseClipMargin(s: ComputedView): number {
  const raw = s.overflowClipMargin;
  if (!raw || raw === "none") {
    return 0;
  }
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : 0;
}

function parseLegacyClip(s: ComputedView, el: Element): Rect | null {
  const m = /rect\(([^)]+)\)/i.exec(s.clip);
  if (!m) {
    return null;
  }
  const nums = m[1]?.split(/[,\s]+/).map((p) => Number.parseFloat(p));
  if (nums?.length !== 4 || nums.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const rect = boundingRect(el);
  const top = nums[0] ?? 0;
  const right = nums[1] ?? 0;
  const bottom = nums[2] ?? 0;
  const left = nums[3] ?? 0;
  return {
    left: rect.left + left,
    top: rect.top + top,
    width: right - left,
    height: bottom - top,
  };
}

function collectStoredClippers(
  element: Element,
  cache: StyleCache,
  includeSelf: boolean,
): StoredClipper[] {
  const clippers: StoredClipper[] = [];
  if (includeSelf) {
    clippers.push({
      element,
      clipX: true,
      clipY: true,
      scrollX: false,
      scrollY: false,
      boxKind: "padding",
      growMargin: 0,
    });
  }

  const childPos = styleOf(cache, element).position;
  let node: Element | null = composedParent(element);

  if (childPos === "absolute" || childPos === "fixed") {
    const createsChildCb =
      childPos === "fixed" ? createsFixedCb : createsAbsoluteCb;
    while (node && node !== DOC_EL()) {
      if (createsChildCb(styleOf(cache, node))) {
        break;
      }
      node = composedParent(node);
    }
    if (childPos === "fixed" && (!node || node === DOC_EL())) {
      return clippers;
    }
    if (!node || node === DOC_EL()) {
      return clippers;
    }
  }

  while (node && node !== DOC_EL()) {
    const s = styleOf(cache, node);
    const clip = storedClipFor(node, s);
    if (clip) {
      clippers.push(clip);
    }

    const nodePos = s.position;
    node = composedParent(node);
    if (nodePos === "absolute" || nodePos === "fixed") {
      const createsNodeCb =
        nodePos === "fixed" ? createsFixedCb : createsAbsoluteCb;
      while (node && node !== DOC_EL()) {
        if (createsNodeCb(styleOf(cache, node))) {
          break;
        }
        node = composedParent(node);
      }
      if (nodePos === "fixed" && (!node || node === DOC_EL())) {
        break;
      }
    }
  }

  return clippers;
}

function clippersFromStored(
  stored: StoredClipper[],
  boxes: BoxCache,
): AxisClip[] {
  return stored.map((item) => axisClipFromStored(item, boxes));
}

function outsideAxis(rect: Rect, box: Rect, axis: "x" | "y"): boolean {
  if (axis === "x") {
    return (
      rect.left + rect.width <= box.left || rect.left >= box.left + box.width
    );
  }
  return rect.top + rect.height <= box.top || rect.top >= box.top + box.height;
}

function collapsed(box: AxisClip): boolean {
  if (box.clipX && box.box.width <= 0) {
    return true;
  }
  if (box.clipY && box.box.height <= 0) {
    return true;
  }
  return false;
}

function intersect(a: Rect, b: Rect): Rect | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.left + a.width, b.left + b.width);
  const bottom = Math.min(a.top + a.height, b.top + b.height);
  if (right <= left || bottom <= top) {
    return null;
  }
  return { left, top, width: right - left, height: bottom - top };
}

function intersectAxis(rect: Rect, c: AxisClip): Rect | null {
  let { left, top, width, height } = rect;
  const b = c.box;
  if (c.clipX) {
    const right = left + width;
    left = Math.max(left, b.left);
    const newRight = Math.min(right, b.left + b.width);
    width = newRight - left;
    if (width <= 0) {
      return null;
    }
  }
  if (c.clipY) {
    const bottom = top + height;
    top = Math.max(top, b.top);
    const newBottom = Math.min(bottom, b.top + b.height);
    height = newBottom - top;
    if (height <= 0) {
      return null;
    }
  }
  return { left, top, width, height };
}

function viewportRect(): Rect {
  if (typeof window === "undefined") {
    return { top: 0, left: 0, width: 0, height: 0 };
  }
  return {
    top: 0,
    left: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

function isVisibilityShown(el: Element): boolean {
  const tagged = el as Element & {
    checkVisibility(opts: { visibilityProperty?: boolean }): boolean;
  };
  return tagged.checkVisibility({ visibilityProperty: true });
}

/** A `display: contents` element has no box, so its children decide. */
function isShown(element: Element, display: string): boolean {
  if (display !== "contents") {
    return isVisibilityShown(element);
  }
  for (const child of element.children) {
    if (isVisibilityShown(child)) {
      return true;
    }
  }
  return false;
}

function classifyElement(
  element: Element,
  rectOverride: Rect | null | undefined,
  display: string,
  stored: StoredClipper[],
  boxes: BoxCache,
): { state: InstanceState; clip: Rect | null; rect: Rect } {
  if (!isShown(element, display)) {
    return {
      state: "hidden",
      clip: null,
      rect: { top: 0, left: 0, width: 0, height: 0 },
    };
  }
  let rect: Rect | null;
  if (rectOverride !== undefined) {
    rect = rectOverride;
  } else {
    rect = measureBox(element, display);
  }
  if (!rect || rect.width === 0 || rect.height === 0) {
    return {
      state: "hidden",
      clip: null,
      rect: rect ?? { top: 0, left: 0, width: 0, height: 0 },
    };
  }

  const { state, clip } = classifyRectStored(rect, stored, boxes);
  return { state, clip, rect };
}

function measureRectForReposition(
  element: Element,
  meta: InstanceScanMeta,
  rectOverride: Rect | null | undefined,
): Rect | null {
  if (rectOverride !== undefined) {
    return rectOverride;
  }
  return measureBox(element, meta.display);
}

function classifyRectStored(
  rect: Rect,
  stored: StoredClipper[],
  boxes: BoxCache,
): { state: InstanceState; clip: Rect | null } {
  const clippers = clippersFromStored(stored, boxes);

  for (const c of clippers) {
    if (collapsed(c)) {
      return { state: "hidden", clip: null };
    }
  }

  // Clippers are stored parent-first. The innermost excluding ancestor decides.
  for (const c of clippers) {
    if (c.clipX && outsideAxis(rect, c.box, "x")) {
      return {
        state: c.scrollX ? "offscreen" : "hidden",
        clip: null,
      };
    }
    if (c.clipY && outsideAxis(rect, c.box, "y")) {
      return {
        state: c.scrollY ? "offscreen" : "hidden",
        clip: null,
      };
    }
  }

  let clip: Rect = { ...rect };
  for (const c of clippers) {
    const next = intersectAxis(clip, c);
    if (!next) {
      return { state: "offscreen", clip: null };
    }
    clip = next;
  }

  const vp = viewportRect();
  const inView = intersect(clip, vp);
  if (!inView) {
    return { state: "offscreen", clip: null };
  }
  return { state: "visible", clip: inView };
}

/**
 * Re-reads geometry and visibility for a prior scan, with its stored clip
 * metadata. A `visibility: hidden` element keeps its box, so geometry alone
 * would list it again.
 */
export function repositionScan(scan: ScanResult): ScanResult {
  const instances: ControlInstance[] = [];
  const boxes: BoxCache = new Map();
  for (const inst of scan.instances) {
    if (!inst.element.isConnected) {
      continue;
    }
    const meta = scanMetaByElement.get(inst.element);
    if (!meta) {
      continue;
    }
    const rectOverride = meta.getRect ? meta.getRect() : undefined;
    const rect = isShown(inst.element, meta.display)
      ? measureRectForReposition(inst.element, meta, rectOverride)
      : null;
    if (!rect || rect.width === 0 || rect.height === 0) {
      instances.push({
        ...inst,
        rect: rect ?? { top: 0, left: 0, width: 0, height: 0 },
        clip: null,
        state: "hidden",
      });
      continue;
    }
    const { state, clip } = classifyRectStored(rect, meta.clippers, boxes);
    instances.push({ ...inst, rect, clip, state });
  }
  return { instances };
}

/** Unique clipping ancestor elements from the last scan of these instances. */
export function clippingTargets(instances: ControlInstance[]): Element[] {
  const seen = new Set<Element>();
  const out: Element[] = [];
  for (const inst of instances) {
    const meta = scanMetaByElement.get(inst.element);
    if (!meta) {
      continue;
    }
    for (const c of meta.clippers) {
      if (!seen.has(c.element)) {
        seen.add(c.element);
        out.push(c.element);
      }
    }
  }
  return out;
}

/**
 * Scans tagged and registered controls once under `root`.
 * @experimental
 */
export function scanControls(
  root?: Element | ShadowRoot | Document | null,
  options?: ScanOptions,
): ScanResult {
  const shadowDom = options?.shadowDom !== false;
  const scanRoot =
    root ?? (typeof document !== "undefined" ? document.body : null);
  if (!scanRoot) {
    return { instances: [] };
  }

  const cache: StyleCache = new Map();

  const inside = (el: Element): boolean => containsRoot(scanRoot, el);

  const anchor = scanRootElement(scanRoot);
  const doc =
    anchor?.ownerDocument ?? (scanRoot instanceof Document ? scanRoot : null);

  const hosts = shadowHostsFor(scanRoot, shadowDom, options?.structureChanged);
  const regs: TaggedCandidate[] = doc
    ? registeredIn(doc, inside)
        .filter((reg) => !isIgnored(reg.element))
        .map((reg) => ({
          id: reg.id,
          element: reg.element,
          getRect: reg.getRect,
          registered: true,
        }))
    : [];

  // No open shadow: querySelectorAll keeps the 1000-control scan on the fast path.
  const composed =
    shadowDom && (hosts.length > 0 || scanRoot instanceof ShadowRoot);
  let candidates: TaggedCandidate[];
  if (composed) {
    candidates = composedCandidates(scanRoot, inside, regs);
  } else {
    const lightRoot: ParentNode | null =
      scanRoot instanceof Document ? scanRoot.body : scanRoot;
    const lightSelf =
      scanRoot instanceof Element
        ? scanRoot
        : scanRoot instanceof Document
          ? scanRoot.body
          : null;
    const light = lightRoot ? taggedUnder(lightRoot, lightSelf, inside) : [];
    candidates = insertRegistrations(light, regs);
  }

  const instances: ControlInstance[] = [];
  const boxes: BoxCache = new Map();

  for (const c of candidates) {
    const rectOverride = c.getRect ? c.getRect() : undefined;
    const display = styleOf(cache, c.element).display;
    const storedClippers = collectStoredClippers(
      c.element,
      cache,
      c.registered,
    );
    scanMetaByElement.set(c.element, {
      clippers: storedClippers,
      display,
      getRect: c.getRect,
      registered: c.registered,
    });
    const { state, clip, rect } = classifyElement(
      c.element,
      rectOverride,
      display,
      storedClippers,
      boxes,
    );
    instances.push({
      id: c.id,
      element: c.element,
      rect,
      clip,
      state,
      virtualized: hasVirtualized(c.element),
      global: hasGlobalAncestor(c.element),
      registered: c.registered,
    });
  }

  return { instances };
}
