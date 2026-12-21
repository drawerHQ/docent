import { pinDocentGroup, type Rect } from "@drawerhq/docent-core";
import { sameRect } from "./badges.js";

export interface ScopeIndexSlot {
  element: HTMLElement;
  dispose: () => void;
  measure: () => Rect | null;
}

/**
 * Scope index container. A normal child of the modal, ordered with the
 * badge host by `pinDocentGroup`. WebKit skips focus inside an open
 * `popover="manual"`, so the disclosure cannot live in the badge host.
 */
export function ensureScopeIndex(scopeElement: Element): ScopeIndexSlot {
  const el = scopeElement.ownerDocument.createElement("div");
  el.setAttribute("data-docent-ui", "");
  el.setAttribute("data-docent-host", "scope-index");
  placeScopeIndex(el, scopeElement);
  pinDocentGroup(scopeElement, el);
  const pin = (): void => {
    pinDocentGroup(scopeElement, el);
  };
  const observer = new MutationObserver(pin);
  observer.observe(scopeElement, { childList: true });
  let reported: Rect | null = null;
  return {
    element: el,
    dispose() {
      observer.disconnect();
      el.remove();
      reported = null;
    },
    measure() {
      const box = el.getBoundingClientRect();
      const next: Rect = {
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
      };
      if (sameRect(reported, next)) return reported;
      reported = next;
      return next;
    },
  };
}

/**
 * Absolute at the inline-end bottom corner when the scope is positioned.
 * Sticky, shrink-wrapped, when it is static.
 */
function placeScopeIndex(el: HTMLElement, scope: Element): void {
  const position = getComputedStyle(scope).position;
  el.style.pointerEvents = "auto";
  el.style.zIndex = "1";
  el.style.margin = "0";
  el.style.padding = "0";
  el.style.border = "0";
  el.style.background = "transparent";
  el.style.inlineSize = "fit-content";
  el.style.maxInlineSize = "100%";
  el.style.insetInlineEnd = "0px";
  el.style.insetBlockEnd = "0px";
  if (position === "static") {
    el.style.position = "sticky";
    el.style.marginInlineStart = "auto";
    return;
  }
  el.style.position = "absolute";
  el.style.insetInlineStart = "auto";
}
