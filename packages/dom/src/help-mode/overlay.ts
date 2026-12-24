import {
  type Host,
  type IndexRow,
  type Rect,
  toHostSpace,
} from "@drawerhq/docent-core";
import type { HelpRuntime } from "../types.js";
import { activateBadge, findTopic } from "./actions.js";
import { placeBadgesClearOf, sameRect, watchPanels } from "./badges.js";
import { bindCatalogue } from "./catalogue.js";
import { handleDocentClick } from "./clicks.js";
import { mountDescriptions } from "./describe.js";
import { currentHover, setHover, subscribeHover } from "./hover.js";
import { node, patchChildren, text } from "./patch.js";
import { moveListCursor, topicListSpec } from "./rows.js";
import { ensureScopeIndex, type ScopeIndexSlot } from "./scope-index.js";

function highlightedClip(
  rows: readonly IndexRow[],
  highlightId: string | null,
  highlightIndex: number,
  hoverId: string | null,
): Rect | null {
  const id = hoverId ?? highlightId;
  if (!id) return null;
  const row = findTopic(rows, id);
  if (!row) return null;
  const selected = !hoverId || hoverId === highlightId;
  const inst = selected
    ? (row.instances[highlightIndex] ?? row.primary)
    : row.primary;
  return inst.clip;
}

function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    el.removeAttribute(name);
    return;
  }
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** One read per session. The stylesheet default is 24px. */
function readBadgeSize(doc: Document): number {
  const probe = doc.createElement("div");
  probe.style.width = "var(--docent-badge-size, 24px)";
  doc.documentElement.append(probe);
  const raw = doc.defaultView?.getComputedStyle(probe).width ?? "";
  probe.remove();
  const size = Number.parseFloat(raw);
  return Number.isFinite(size) && size > 0 ? size : 24;
}

export function mountOverlay(
  host: HTMLElement,
  runtime: HelpRuntime,
): () => void {
  bindCatalogue(runtime.focus);
  const badgeSize = readBadgeSize(host.ownerDocument);
  let alive = true;
  let painting = false;
  let again = false;
  let obstacle: Rect | null = null;
  const rowsRef = { current: [] as readonly IndexRow[] };
  const interactive = new Map<HTMLElement, boolean>();
  const layers = new Map<HTMLElement, HTMLDivElement>();
  const badgeClicks = new Map<HTMLElement, EventListener>();
  const scope = {
    open: false,
    openItems: new Set<string>(),
    cursor: null as string | null,
    slot: null as ScopeIndexSlot | null,
    scopeElement: null as Element | null,
  };
  const pageHost = () =>
    runtime.getView()?.hosts.find((item) => item.scope.kind === "page")
      ?.element ?? null;
  const descriptions = runtime.describe
    ? mountDescriptions(
        `${runtime.panelId}-described`,
        () => rowsRef.current,
        pageHost,
      )
    : null;

  const panels = watchPanels(host.ownerDocument, () => render());
  const render = () => {
    if (!alive) return;
    if (painting) {
      again = true;
      return;
    }
    painting = true;
    try {
      let passes = 0;
      do {
        again = false;
        paint();
        passes += 1;
      } while (again && passes < 6);
    } finally {
      painting = false;
    }
  };

  const onBadgeClick = (event: Event) => {
    const hostEl = event.currentTarget;
    if (!(hostEl instanceof HTMLElement) || !interactive.get(hostEl)) return;
    const target = event.target;
    if (!(target instanceof Element) || !hostEl.contains(target)) return;
    const badge = target.closest("[data-docent-part='badge']");
    if (!(badge instanceof HTMLElement)) return;
    const row = findTopic(
      rowsRef.current,
      badge.getAttribute("data-docent-id"),
    );
    if (row) activateBadge(row, runtime.selectTopic);
  };
  const onScopeClick: EventListener = (event) => {
    const root = scope.slot?.element;
    if (!root) return;
    handleDocentClick(event, root, {
      rows: rowsRef.current,
      getState: () => runtime.store.getState(),
      selectTopic: runtime.selectTopic,
      runtime,
      onDisclose: () => {
        scope.open = !scope.open;
        render();
      },
    });
  };
  const onScopeTopicsClick: EventListener = (event) => {
    const target = event.target;
    const root = event.currentTarget;
    if (!(target instanceof Element) || !(root instanceof Element)) return;
    if (!root.contains(target)) return;
    const action = target
      .closest("[data-docent-action]")
      ?.getAttribute("data-docent-action");
    if (action === "global-fold") {
      runtime.setGlobalExpanded(!runtime.globalExpanded);
      return;
    }
    if (action !== "toggle-items") return;
    const id = target
      .closest("[data-docent-id]")
      ?.getAttribute("data-docent-id");
    if (!id) return;
    if (scope.openItems.has(id)) scope.openItems.delete(id);
    else scope.openItems.add(id);
    render();
  };
  const onScopeKey: EventListener = (event) => {
    if (!(event instanceof KeyboardEvent)) return;
    if (!(event.currentTarget instanceof HTMLElement)) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const go = target.closest("[data-docent-action='go-to']");
    const rowEl = target.closest("[data-docent-part='row']");
    const id =
      go?.getAttribute("data-docent-target") ??
      rowEl?.getAttribute("data-docent-id");
    if (!id) return;
    const ordered = [
      ...event.currentTarget.querySelectorAll("[data-docent-part='row']"),
    ].flatMap((el) => {
      const value = el.getAttribute("data-docent-id");
      return value ? [value] : [];
    });
    moveListCursor(event, event.currentTarget, ordered, id, false, (next) => {
      scope.cursor = next;
      render();
    });
  };
  const onOver: EventListener = (event) => {
    const row = rowOf(event.target);
    if (row) setHover(runtime.session, row.getAttribute("data-docent-id"));
  };
  const onOut: EventListener = (event) => {
    const row = rowOf(event.target);
    if (!row) return;
    const related = event instanceof PointerEvent ? event.relatedTarget : null;
    if (related instanceof Node && row.contains(related)) return;
    setHover(runtime.session, null);
  };
  const onFocus: EventListener = (event) => {
    const row = rowOf(event.target);
    if (row) setHover(runtime.session, row.getAttribute("data-docent-id"));
  };
  const onBlur: EventListener = (event) => {
    const row = rowOf(event.target);
    if (!row) return;
    const related = event instanceof FocusEvent ? event.relatedTarget : null;
    if (related instanceof Node && row.contains(related)) return;
    setHover(runtime.session, null);
  };

  function paint() {
    const view = runtime.getView();
    const state = runtime.store.getState();
    const rows = view?.snapshot.rows ?? [];
    rowsRef.current = rows;
    const hoverId = currentHover(runtime.session);
    const clip = view
      ? highlightedClip(rows, state.highlightId, state.highlightIndex, hoverId)
      : null;
    const hosts = view?.hosts ?? [];
    const seen = new Set<HTMLElement>();
    let modalElement: Element | null = null;
    for (const item of hosts) {
      seen.add(item.element);
      interactive.set(item.element, item.interactive);
      const layer = layerFor(item.element);
      setAttr(layer, "dir", runtime.direction);
      setAttr(layer, "class", host.className || null);
      const modalHost =
        item.interactive &&
        item.scope.modal &&
        item.scope.kind !== "page" &&
        item.scope.key === view?.snapshot.scope.active.key;
      if (modalHost) modalElement = item.scope.element;
      const placements =
        state.showBadges && view
          ? placeBadgesClearOf(
              rows,
              {
                host: item.element,
                direction: runtime.direction,
                size: badgeSize,
              },
              modalHost ? obstacle : null,
              item.scope.kind === "page",
            )
          : [];
      patchChildren(layer, [
        clip ? outlineSpec(clip, item) : null,
        ...placements.map((placement) => {
          const row = findTopic(rows, placement.id);
          const n = row?.n ?? placement.n;
          return node(
            `badge:${placement.id}`,
            "button",
            {
              type: "button",
              "data-docent-part": "badge",
              "data-docent-nofocus": "",
              "data-docent-id": placement.id,
              "aria-hidden": "true",
            },
            [text("t", String(n))],
            {
              props: { tabIndex: -1 },
              style: {
                key: `${placement.x},${placement.y},${badgeSize},${item.interactive ? 1 : 0}`,
                apply(el) {
                  el.style.position = "absolute";
                  el.style.left = `${placement.x}px`;
                  el.style.top = `${placement.y}px`;
                  el.style.width = `${badgeSize}px`;
                  el.style.height = `${badgeSize}px`;
                  el.style.pointerEvents = item.interactive ? "auto" : "none";
                },
              },
            },
          );
        }),
      ]);
      if (!badgeClicks.has(item.element)) {
        item.element.addEventListener("click", onBadgeClick);
        badgeClicks.set(item.element, onBadgeClick);
      }
    }
    for (const [element, layer] of layers) {
      if (seen.has(element)) continue;
      layer.remove();
      layers.delete(element);
      element.removeEventListener("click", onBadgeClick);
      badgeClicks.delete(element);
      interactive.delete(element);
    }
    syncScope(modalElement, rows, state.highlightId);
    panels.sync();
    descriptions?.sync();
    scope.slot?.place();
    const box = scope.slot?.measure() ?? null;
    const used = modalElement ? box : null;
    if (!sameRect(obstacle, used)) {
      obstacle = used;
      again = true;
    }
  }

  function syncScope(
    scopeElement: Element | null,
    rows: readonly IndexRow[],
    highlightId: string | null,
  ) {
    if (!scopeElement) {
      scope.slot?.dispose();
      scope.slot = null;
      scope.scopeElement = null;
      scope.open = false;
      return;
    }
    if (scope.scopeElement !== scopeElement) {
      scope.slot?.dispose();
      scope.slot = ensureScopeIndex(scopeElement);
      scope.scopeElement = scopeElement;
      scope.open = false;
      scope.openItems.clear();
      scope.cursor = null;
    }
    const slot = scope.slot;
    if (!slot) return;
    const t = runtime.t;
    patchChildren(slot.element, [
      node(
        "index",
        "section",
        {
          "data-docent-ui": "",
          "data-docent-part": "scope-index",
          role: "region",
          "aria-label": t("panel.title"),
          dir: runtime.direction,
        },
        [
          node(
            "disclose",
            "button",
            {
              type: "button",
              "data-docent-part": "button",
              "data-docent-action": "disclose",
              "aria-expanded": scope.open ? "true" : "false",
            },
            [text("t", t("panel.title"))],
          ),
          scope.open
            ? topicListSpec({
                rows,
                readOnly: false,
                t,
                highlightId,
                globalExpanded: runtime.globalExpanded,
                openItems: scope.openItems,
                cursor: scope.cursor,
                articles: runtime.articles(),
                icon: runtime.icon,
                handlers: {
                  onClick: onScopeTopicsClick,
                  onKeyDown: onScopeKey,
                  onPointerOver: onOver,
                  onPointerOut: onOut,
                  onFocusIn: onFocus,
                  onFocusOut: onBlur,
                },
              })
            : null,
        ],
        // The guard stops click from leaving [data-docent-ui], so the
        // listener has to sit on this section, the same node React uses.
        { on: { click: onScopeClick } },
      ),
    ]);
  }

  function layerFor(element: HTMLElement): HTMLDivElement {
    let layer = layers.get(element);
    if (!layer) {
      layer = document.createElement("div");
      layer.style.pointerEvents = "none";
      layers.set(element, layer);
    }
    if (layer.parentElement !== element) element.append(layer);
    return layer;
  }

  const unsub = runtime.subscribe(render);
  const unsubHover = subscribeHover(runtime.session, render);
  render();

  return () => {
    if (!alive) return;
    alive = false;
    panels.stop();
    unsub();
    unsubHover();
    descriptions?.dispose();
    for (const [element, layer] of layers) {
      element.removeEventListener("click", onBadgeClick);
      layer.remove();
    }
    layers.clear();
    badgeClicks.clear();
    scope.slot?.dispose();
    scope.slot = null;
  };
}

function outlineSpec(clip: Rect, host: Host) {
  const start = toHostSpace({ x: clip.left, y: clip.top }, host.element);
  const end = toHostSpace(
    { x: clip.left + clip.width, y: clip.top + clip.height },
    host.element,
  );
  const width = Math.max(end.x - start.x, 0);
  const height = Math.max(end.y - start.y, 0);
  return node(
    "outline",
    "div",
    { "data-docent-part": "outline", "aria-hidden": "true" },
    [],
    {
      style: {
        key: `${start.x},${start.y},${width},${height}`,
        apply(el) {
          el.style.position = "absolute";
          el.style.left = `${start.x}px`;
          el.style.top = `${start.y}px`;
          el.style.width = `${width}px`;
          el.style.height = `${height}px`;
          el.style.pointerEvents = "none";
        },
      },
    },
  );
}

function rowOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const row = target.closest("[data-docent-part='row']");
  return row instanceof HTMLElement ? row : null;
}
