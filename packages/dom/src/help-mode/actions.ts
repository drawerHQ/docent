import {
  type ControlTopic,
  type HelpState,
  type IndexRow,
  scrollClearOf,
} from "@drawerhq/docent-core";

export function findTopic(
  rows: readonly IndexRow[],
  id: string | null,
): ControlTopic | undefined {
  if (!id) return undefined;
  for (const row of rows) {
    if (row.kind === "topic" && row.id === id) return row;
  }
  return undefined;
}

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

/** A pick folds the phone sheet to a bar. Wait for that, then scroll clear of it. */
function scrollToControl(element: Element): void {
  requestAnimationFrame(() => {
    scrollClearOf(
      element,
      document.querySelector("[data-docent-sheet]"),
      scrollBehavior(),
    );
  });
}

export function activateRow(
  row: ControlTopic,
  getState: () => HelpState,
  selectTopic: (row: ControlTopic) => void,
): void {
  selectTopic(row);
  const inst = row.instances[getState().highlightIndex] ?? row.primary;
  scrollToControl(inst.element);
}

export function scrollPanelRow(id: string): void {
  const rowEl = document.querySelector(
    `[data-docent-part="panel"] [data-docent-part="row"][data-docent-id="${CSS.escape(id)}"]`,
  );
  if (rowEl) scrollClearOf(rowEl, null, scrollBehavior());
}

/** Move focus into the app. Only the explicit go-to action calls this. */
export function focusControl(row: ControlTopic, index: number): void {
  const inst = row.instances[index] ?? row.primary;
  const el = inst.element;
  if (el instanceof HTMLElement) el.focus();
  scrollToControl(el);
}

export function activateBadge(
  row: ControlTopic,
  selectTopic: (row: ControlTopic) => void,
): void {
  selectTopic(row);
  scrollPanelRow(row.id);
}

/** Development builds name a tagged control that has no registry entry. */
export function showMissingHint(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}
