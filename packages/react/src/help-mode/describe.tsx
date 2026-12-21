import {
  addDescribedBy,
  type IndexRow,
  removeDescribedBy,
} from "@drawerhq/docent-core";
import { type ReactElement, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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
 * Removal drops only that token. An app rewrite while focused is left alone
 * until the next focusin, which adds the token again.
 */
export function Descriptions({
  id,
  rows,
  host,
}: {
  id: string;
  rows: readonly IndexRow[];
  host: HTMLElement | null;
}): ReactElement | null {
  const [text, setText] = useState("");
  const node = useRef<HTMLDivElement | null>(null);
  const described = useRef<Element | null>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  useEffect(() => {
    const clear = (el: Element | null) => {
      if (!el) return;
      removeDescribedBy(el, id);
      if (described.current === el) described.current = null;
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const match = matchControl(rowsRef.current, target);
      if (!match) return;
      if (node.current) node.current.textContent = match.summary;
      setText(match.summary);
      addDescribedBy(match.element, id);
      described.current = match.element;
    };
    const onFocusOut = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const match = matchControl(rowsRef.current, target);
      if (match) {
        clear(match.element);
        return;
      }
      const current = described.current;
      if (current && (current === target || current.contains(target))) {
        clear(current);
      }
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      clear(described.current);
    };
  }, [id]);

  if (!host) return null;
  return createPortal(
    <div
      id={id}
      data-docent-part="described"
      // `hidden` keeps it out of the page (and out of landmark checks); a node
      // that aria-describedby references directly still gives its text.
      hidden
      ref={(el) => {
        node.current = el;
      }}
    >
      {text}
    </div>,
    host,
  );
}
