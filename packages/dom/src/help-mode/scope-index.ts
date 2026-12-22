import {
  pinDocentGroup,
  placeScopeIndex,
  type Rect,
} from "@drawerhq/docent-core";
import { sameRect } from "./badges.js";

export interface ScopeIndexSlot {
  element: HTMLElement;
  dispose: () => void;
  /** Picks the corner again, or the row. Call before `measure`. */
  place: () => void;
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
    place() {
      placeScopeIndex(el, scopeElement);
    },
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
