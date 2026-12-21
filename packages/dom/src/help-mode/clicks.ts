import type { ControlTopic, HelpState, IndexRow } from "@drawerhq/docent-core";
import type { HelpRuntime } from "../types.js";
import { activateRow, findTopic, focusControl } from "./actions.js";

export interface DocentClickContext {
  rows: readonly IndexRow[];
  getState: () => HelpState;
  selectTopic: (row: ControlTopic) => void;
  runtime: HelpRuntime;
  close?: () => void;
  toggleBadges?: () => void;
  onDisclose?: () => void;
  onMove?: () => void;
  onSheetHandle?: () => void;
  onReveal?: () => void;
}

/** Clicks inside `[data-docent-ui]` are handled on the root, the same way React does. */
export function handleDocentClick(
  event: Event,
  root: Element,
  ctx: DocentClickContext,
): void {
  const target = event.target;
  if (!(target instanceof Element) || !root.contains(target)) return;

  const anchor = target.closest("a[data-docent-navigate='internal']");
  if (anchor instanceof HTMLAnchorElement) {
    if (isModifiedClick(event)) return;
    const href = anchor.getAttribute("href");
    if (!href || !ctx.runtime.navigate) return;
    event.preventDefault();
    ctx.runtime.navigate(href);
    return;
  }

  const source = target.closest("[data-docent-action]");
  const action = source?.getAttribute("data-docent-action");
  if (action === "close") {
    ctx.close?.();
    return;
  }
  if (action === "badges") {
    ctx.toggleBadges?.();
    return;
  }
  if (action === "disclose") {
    ctx.onDisclose?.();
    return;
  }
  if (action === "move") {
    ctx.onMove?.();
    return;
  }
  if (action === "sheet-handle") {
    ctx.onSheetHandle?.();
    return;
  }
  if (action === "go-to") {
    const row = findTopic(
      ctx.rows,
      source?.getAttribute("data-docent-target") ?? null,
    );
    if (!row) return;
    const state = ctx.getState();
    const index = state.highlightId === row.id ? state.highlightIndex : 0;
    focusControl(row, index);
    ctx.onReveal?.();
    return;
  }
  if (action === "global-fold" || action === "toggle-items") return;
  if (action === "tab") {
    const tab = source?.getAttribute("data-docent-tab");
    if (tab === "page" || tab === "guides") ctx.runtime.store.setTab(tab);
    return;
  }
  if (action === "guides-back") {
    ctx.runtime.store.openArticle(null);
    return;
  }
  if (action === "open-article") {
    const id = source?.getAttribute("data-docent-article");
    if (!id) return;
    ctx.runtime.store.setTab("guides");
    ctx.runtime.store.openArticle(id);
    return;
  }
  if (action === "read-guide") {
    const id = source?.getAttribute("data-docent-article");
    if (!id) return;
    const known = ctx.runtime.articles().some((article) => article.id === id);
    if (!known) return;
    ctx.runtime.store.setTab("guides");
    ctx.runtime.store.openArticle(id);
    return;
  }
  if (action === "select-entry") {
    const row = findTopic(
      ctx.rows,
      source?.getAttribute("data-docent-id") ?? null,
    );
    if (row) ctx.selectTopic(row);
    return;
  }

  const rowEl = target.closest("[data-docent-part='row']");
  if (!(rowEl instanceof HTMLButtonElement) || rowEl.disabled) return;
  const row = findTopic(ctx.rows, rowEl.getAttribute("data-docent-id"));
  if (!row) return;
  activateRow(row, ctx.getState, ctx.selectTopic);
  ctx.onReveal?.();
}

function isModifiedClick(event: Event): boolean {
  if (!(event instanceof MouseEvent)) return false;
  return (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.button !== 0
  );
}
