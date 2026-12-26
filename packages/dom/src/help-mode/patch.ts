export interface PatchText {
  key: string;
  text: string;
}

interface PatchProps {
  disabled?: boolean;
  tabIndex?: number | null;
  value?: string;
}

interface PatchStyle {
  key: string;
  apply: (el: HTMLElement) => void;
}

export interface PatchEl {
  key: string;
  tag: string;
  attrs?: Readonly<Record<string, string | null>>;
  props?: PatchProps;
  style?: PatchStyle;
  on?: Readonly<Record<string, EventListener>>;
  children?: readonly PatchChild[];
}

export type PatchChild = PatchText | PatchEl;

interface ElMeta {
  key: string;
  attrNames: string[];
  listeners: Map<string, EventListener>;
  styleKey: string;
}

const elMeta = new WeakMap<Element, ElMeta>();
const textKeys = new WeakMap<Text, string>();

function isText(child: PatchChild): child is PatchText {
  return "text" in child;
}

function nodeKey(node: ChildNode): string | undefined {
  if (node instanceof Element) return elMeta.get(node)?.key;
  if (node instanceof Text) return textKeys.get(node);
  return undefined;
}

function sameKind(node: ChildNode, child: PatchChild): boolean {
  if (isText(child)) return node instanceof Text;
  return node instanceof Element && node.tagName === child.tag.toUpperCase();
}

export function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    el.removeAttribute(name);
    return;
  }
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

function updateAttrs(el: Element, attrs: PatchEl["attrs"], meta: ElMeta): void {
  const next = attrs ?? {};
  const seen = new Set<string>();
  for (const [name, value] of Object.entries(next)) {
    seen.add(name);
    setAttr(el, name, value);
  }
  for (const name of meta.attrNames) {
    if (!seen.has(name)) el.removeAttribute(name);
  }
  meta.attrNames = [...seen];
}

function updateProps(el: Element, props: PatchProps | undefined): void {
  if (!props) return;
  if (el instanceof HTMLButtonElement && props.disabled !== undefined) {
    el.disabled = props.disabled;
  }
  if (props.tabIndex !== undefined && el instanceof HTMLElement) {
    if (props.tabIndex === null) el.removeAttribute("tabindex");
    else el.tabIndex = props.tabIndex;
  }
  if (
    props.value !== undefined &&
    el instanceof HTMLInputElement &&
    el.value !== props.value
  ) {
    el.value = props.value;
  }
}

function updateStyle(
  el: HTMLElement,
  style: PatchStyle | undefined,
  meta: ElMeta,
): void {
  if (!style) return;
  if (meta.styleKey === style.key) return;
  meta.styleKey = style.key;
  style.apply(el);
}

function updateListeners(el: Element, on: PatchEl["on"], meta: ElMeta): void {
  const next = on ?? {};
  for (const [type, fn] of meta.listeners) {
    if (next[type] !== fn) {
      el.removeEventListener(type, fn);
      meta.listeners.delete(type);
    }
  }
  for (const [type, fn] of Object.entries(next)) {
    const prev = meta.listeners.get(type);
    if (prev === fn) continue;
    if (prev) el.removeEventListener(type, prev);
    el.addEventListener(type, fn);
    meta.listeners.set(type, fn);
  }
}

function updateEl(el: HTMLElement, spec: PatchEl): void {
  const meta = elMeta.get(el);
  if (!meta) return;
  updateAttrs(el, spec.attrs, meta);
  updateProps(el, spec.props);
  updateStyle(el, spec.style, meta);
  updateListeners(el, spec.on, meta);
  patchChildren(el, spec.children ?? []);
}

function createChild(child: PatchChild): ChildNode {
  if (isText(child)) {
    const node = document.createTextNode(child.text);
    textKeys.set(node, child.key);
    return node;
  }
  const el = document.createElement(child.tag);
  elMeta.set(el, {
    key: child.key,
    attrNames: [],
    listeners: new Map(),
    styleKey: "",
  });
  updateEl(el, child);
  return el;
}

/** Reuses keyed children so focus inside a list survives a snapshot update. */
export function patchChildren(
  parent: Element,
  children: readonly (PatchChild | null | false)[],
): void {
  const list = children.filter((child): child is PatchChild => !!child);
  const pool = new Map<string, ChildNode>();
  for (const node of [...parent.childNodes]) {
    const key = nodeKey(node);
    if (key) pool.set(key, node);
  }
  const keep = new Set<string>();
  const next: ChildNode[] = [];
  for (const child of list) {
    keep.add(child.key);
    let node = pool.get(child.key);
    if (node && !sameKind(node, child)) {
      node.remove();
      pool.delete(child.key);
      node = undefined;
    }
    if (!node) {
      node = createChild(child);
      pool.set(child.key, node);
    } else if (isText(child)) {
      if (node instanceof Text && node.data !== child.text)
        node.data = child.text;
    } else if (node instanceof HTMLElement) {
      updateEl(node, child);
    }
    next.push(node);
  }
  for (const [key, node] of pool) {
    if (!keep.has(key)) node.remove();
  }
  // Moving a focused node blurs it. Leave a node that is already in place.
  let cursor = parent.firstChild;
  for (const node of next) {
    if (cursor === node) {
      cursor = node.nextSibling;
      continue;
    }
    parent.insertBefore(node, cursor);
  }
}

export function text(key: string, value: string): PatchText {
  return { key, text: value };
}

export function node(
  key: string,
  tag: string,
  attrs?: Record<string, string | null | undefined>,
  children?: ReadonlyArray<PatchChild | null | false>,
  extra?: Pick<PatchEl, "props" | "style" | "on">,
): PatchEl {
  const clean: Record<string, string | null> = {};
  if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      if (value !== undefined) clean[name] = value;
    }
  }
  const kids: PatchChild[] = [];
  if (children) {
    for (const child of children) {
      if (child) kids.push(child);
    }
  }
  return { key, tag, attrs: clean, children: kids, ...extra };
}
