import {
  addDescribedBy,
  type IndexRow,
  removeDescribedBy,
} from "@drawerhq/docent-core";

function matchControl(
  rows: readonly IndexRow[],
  target: Element,
): { element: Element; summary: string } | null {
  for (const row of rows) {
    if (row.kind !== "topic" || !row.entry?.summary) continue;
    for (const inst of row.instances) {
      if (inst.element === target || inst.element.contains(target)) {
        return { element: inst.element, summary: row.entry.summary };
      }
    }
  }
  return null;
}

/**
 * While help is open, a focused tagged control gains one description token.
 * Removal drops only that token.
 */
export function mountDescriptions(
  id: string,
  readRows: () => readonly IndexRow[],
  readHost: () => HTMLElement | null,
): { dispose: () => void; sync: () => void } {
  const node = document.createElement("div");
  node.id = id;
  node.setAttribute("data-docent-part", "described");
  // `hidden` keeps it out of the page (and out of landmark checks); a node
  // that aria-describedby references directly still gives its text.
  node.hidden = true;
  let described: Element | null = null;
  let placed: HTMLElement | null = null;

  const clear = (el: Element | null) => {
    if (!el) return;
    removeDescribedBy(el, id);
    if (described === el) described = null;
  };
  const place = () => {
    const host = readHost();
    if (!host) {
      node.remove();
      placed = null;
      return;
    }
    if (placed !== host) {
      host.append(node);
      placed = host;
    }
  };
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const match = matchControl(readRows(), target);
    if (!match) return;
    node.textContent = match.summary;
    place();
    addDescribedBy(match.element, id);
    described = match.element;
  };
  const onFocusOut = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const match = matchControl(readRows(), target);
    if (match) {
      clear(match.element);
      return;
    }
    const current = described;
    if (current && (current === target || current.contains(target))) {
      clear(current);
    }
  };
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("focusout", onFocusOut);
  place();
  return {
    sync: place,
    dispose() {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      clear(described);
      node.remove();
    },
  };
}
