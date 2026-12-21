import { pinDocentGroup, type Rect } from "@drawerhq/docent-core";
import {
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { sameRect } from "./badges.js";

/**
 * Scope index container. It is a normal child of the modal, not a popover:
 * WebKit's sequential focus skips focusable elements inside an open
 * `popover="manual"`, so Tab from the dialog never reached a disclosure
 * that lived in the badge host. It shares the badge host's end-of-parent
 * slot: badge host, then this container. A later docent container is not
 * a reason to move.
 */
export function ScopeIndexHost({
  scopeElement,
  onBox,
  children,
}: {
  scopeElement: Element;
  onBox?: (box: Rect | null) => void;
  children: ReactNode;
}): ReactElement | null {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const onBoxRef = useRef(onBox);
  onBoxRef.current = onBox;
  const reported = useRef<Rect | null>(null);

  useLayoutEffect(() => {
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
    setHost(el);
    return () => {
      observer.disconnect();
      el.remove();
      setHost(null);
      reported.current = null;
      onBoxRef.current?.(null);
    };
  }, [scopeElement]);

  useLayoutEffect(() => {
    if (!host) return;
    const box = host.getBoundingClientRect();
    const next: Rect = {
      left: box.left,
      top: box.top,
      width: box.width,
      height: box.height,
    };
    if (sameRect(reported.current, next)) return;
    reported.current = next;
    onBoxRef.current?.(next);
  });

  if (!host) return null;
  return createPortal(children, host);
}

/**
 * Absolute at the inline-end bottom corner when the scope is positioned
 * (dialogs). Sticky, shrink-wrapped, when it is static, so a collapsed
 * disclosure adds only its own box to the scroll area.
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
