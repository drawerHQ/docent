import {
  pinDocentGroup,
  placeScopeIndex,
  type Rect,
} from "@drawerhq/docent-core";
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

  // Every render: the dialog's layout may have moved a control into the
  // corner the index uses.
  useLayoutEffect(() => {
    if (!host) return;
    placeScopeIndex(host, scopeElement);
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
