import {
  articlesForRoute,
  type HelpEntry,
  type IndexRow,
} from "@drawerhq/docent-core";
import type { HelpRuntime } from "../types.js";
import { findTopic, scrollPanelRow } from "./actions.js";
import { createAnnouncer } from "./announce.js";
import { bindCatalogue } from "./catalogue.js";
import { handleDocentClick } from "./clicks.js";
import { focusOwnsEscape } from "./escape.js";
import {
  activateGuidesOption,
  type GuidesModel,
  guidesOptionCount,
  guidesSignature,
  guidesSpec,
} from "./guides.js";
import { setHover } from "./hover.js";
import { node, patchChildren, text } from "./patch.js";
import { emptyCopy, moveListCursor, topicListSpec } from "./rows.js";

function listEntries(runtime: HelpRuntime): readonly HelpEntry[] {
  const input = runtime.session.current;
  const listed = input.registry
    ? input.registry.entries()
    : (input.provider.entries?.() ?? []);
  const visible = input.adapter?.isVisible;
  const context = {
    pathname: input.pathname,
    scope: runtime.getView()?.snapshot.scope.active ?? null,
  };
  return listed.filter((entry) => (visible ? visible(entry, context) : true));
}

const TABS = ["page", "guides"] as const;
const CORNERS = ["bottom-end", "bottom-start", "top-end", "top-start"] as const;
type Corner = (typeof CORNERS)[number];
type SheetSize = "half" | "full" | "bar";
type TabName = (typeof TABS)[number];

function tabDelta(key: string, direction: "ltr" | "rtl"): number {
  if (key === "ArrowDown") return 1;
  if (key === "ArrowUp") return -1;
  if (key === "ArrowRight") return direction === "rtl" ? -1 : 1;
  if (key === "ArrowLeft") return direction === "rtl" ? 1 : -1;
  return 0;
}

function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) {
    el.removeAttribute(name);
    return;
  }
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

export function mountPanel(
  host: HTMLElement,
  runtime: HelpRuntime,
): () => void {
  bindCatalogue(runtime.focus);
  let alive = true;
  let painting = false;
  let again = false;
  const model = {
    corner: "bottom-end" as Corner,
    sheet: "half" as SheetSize,
    openItems: new Set<string>(),
    cursor: null as string | null,
    draft: runtime.store.getState().query,
    debounced: runtime.store.getState().query,
    boxFocused: false,
    active: -1,
    trackedList: "",
    seenHighlight: null as string | null,
    seenScope: null as string | null,
    pendingTab: null as TabName | null,
    searchArmed: true,
    lastSearch: null as number | null,
    lastScroll: "",
  };
  let debounce: number | null = null;
  const liveRows = { current: [] as readonly IndexRow[] };
  const aside = document.createElement("aside");
  aside.style.pointerEvents = "auto";
  const portal = document.createElement("div");
  portal.setAttribute("data-docent-ui", "");
  portal.setAttribute("data-radix-aria-hidden-exclude", "");
  portal.setAttribute("data-react-aria-top-layer", "");
  portal.setAttribute("data-docent-part", "presentation");
  portal.style.pointerEvents = "auto";
  const live = document.createElement("div");
  live.setAttribute("data-docent-ui", "");
  live.setAttribute("data-docent-part", "live");
  live.setAttribute("aria-live", "polite");
  live.setAttribute("aria-atomic", "true");
  const announcer = createAnnouncer(() => (live.isConnected ? live : null));
  const listId = `${runtime.panelId}-search`;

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

  const guidesModel = (): GuidesModel => ({
    rows: liveRows.current,
    articles: runtime.articles(),
    entries: listEntries(runtime),
    pathname: runtime.session.current.pathname,
    query: runtime.store.getState().query,
    draft: model.draft,
    debounced: model.debounced,
    articleId: runtime.store.getState().articleId,
    t: runtime.t,
    listId,
    boxFocused: model.boxFocused,
    active: model.active,
    onInput,
    onFocus,
    onBlur,
    onKeyDown: onSearchKey,
  });

  function onInput(event: Event) {
    if (!(event.target instanceof HTMLInputElement)) return;
    model.draft = event.target.value;
    if (debounce !== null) window.clearTimeout(debounce);
    debounce = window.setTimeout(() => {
      debounce = null;
      model.debounced = model.draft;
      runtime.store.setQuery(model.debounced);
    }, 150);
    render();
  }
  function onFocus() {
    model.boxFocused = true;
    render();
  }
  function onBlur() {
    model.boxFocused = false;
    render();
  }
  function onSearchKey(event: Event) {
    if (!(event instanceof KeyboardEvent)) return;
    const count = guidesOptionCount(guidesModel());
    if (count === null || count <= 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      model.active = Math.min(model.active + 1, count - 1);
      render();
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      model.active = model.active <= 0 ? 0 : model.active - 1;
      render();
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      model.active = 0;
      render();
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      model.active = count - 1;
      render();
      return;
    }
    if (event.key === "Enter" && model.active >= 0) {
      event.preventDefault();
      const hit = activateGuidesOption(guidesModel(), model.active);
      if (hit.articleId) {
        runtime.store.setTab("guides");
        runtime.store.openArticle(hit.articleId);
        return;
      }
      if (!hit.entryId) return;
      const row = findTopic(liveRows.current, hit.entryId);
      if (row) runtime.selectTopic(row);
    }
  }

  const onTopicsClick: EventListener = (event) => {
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
    if (model.openItems.has(id)) model.openItems.delete(id);
    else model.openItems.add(id);
    render();
  };
  const onTopicsKey: EventListener = (event) => {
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
    moveListCursor(
      event,
      event.currentTarget,
      ordered,
      id,
      panelReadOnly(),
      (next) => {
        model.cursor = next;
        render();
      },
    );
  };
  const onTopicsOver: EventListener = (event) => {
    const row = rowOf(event.target);
    if (!row) return;
    setHover(runtime.session, row.getAttribute("data-docent-id"));
  };
  const onTopicsOut: EventListener = (event) => {
    const row = rowOf(event.target);
    if (!row) return;
    const related = event instanceof PointerEvent ? event.relatedTarget : null;
    if (related instanceof Node && row.contains(related)) return;
    setHover(runtime.session, null);
  };
  const onTopicsFocus: EventListener = (event) => {
    const row = rowOf(event.target);
    if (!row) return;
    setHover(runtime.session, row.getAttribute("data-docent-id"));
  };
  const onTopicsBlur: EventListener = (event) => {
    const row = rowOf(event.target);
    if (!row) return;
    const related = event instanceof FocusEvent ? event.relatedTarget : null;
    if (related instanceof Node && row.contains(related)) return;
    setHover(runtime.session, null);
  };
  const onTabKey: EventListener = (event) => {
    if (!(event instanceof KeyboardEvent)) return;
    const delta = tabDelta(event.key, runtime.direction);
    if (delta === 0) return;
    event.preventDefault();
    const tab = runtime.store.getState().tab === "guides" ? 1 : 0;
    const next = TABS[(tab + delta + TABS.length) % TABS.length] ?? "page";
    model.pendingTab = next;
    runtime.store.setTab(next);
  };
  const onAsideClick = (event: Event) => {
    handleDocentClick(event, aside, {
      rows: liveRows.current,
      getState: () => runtime.store.getState(),
      selectTopic: runtime.selectTopic,
      runtime,
      close: () => runtime.close(),
      toggleBadges: () => runtime.store.toggleBadges(),
      onMove: () => {
        const index = CORNERS.indexOf(model.corner);
        model.corner = CORNERS[(index + 1) % CORNERS.length] ?? "bottom-end";
        render();
      },
      onSheetHandle: () => {
        model.sheet = model.sheet === "full" ? "half" : "full";
        render();
      },
      onReveal: () => {
        if (runtime.store.getState().mode === "sheet") {
          model.sheet = "bar";
          render();
        }
      },
    });
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const current = document.activeElement;
    if (current instanceof Element && focusOwnsEscape(current)) return;
    runtime.close();
  };

  aside.addEventListener("click", onAsideClick);
  document.addEventListener("keydown", onKey);
  const previousDismiss = runtime.focus.dismiss;
  runtime.focus.dismiss = () => {
    const inside = aside.contains(document.activeElement);
    const opener = runtime.focus.opener;
    runtime.focus.store.close();
    if (inside && opener?.isConnected) opener.focus();
  };

  function panelReadOnly(): boolean {
    const active = runtime.getView()?.snapshot.scope.active;
    return Boolean(active?.modal && active.kind !== "page");
  }

  function paint() {
    const view = runtime.getView();
    const state = runtime.store.getState();
    const rows = view?.snapshot.rows ?? [];
    liveRows.current = rows;
    const active = view?.snapshot.scope.active;
    const modal = Boolean(active?.modal && active.kind !== "page");
    const topics = rows.some((row) => row.kind === "topic");
    const tab: TabName = state.tab === "guides" ? "guides" : "page";
    const mode = state.mode;
    const t = runtime.t;
    if (mode !== "sheet" && model.sheet !== "half") model.sheet = "half";
    const highlightKey = state.highlightId
      ? `${state.highlightId}:${state.highlightIndex}`
      : "";
    if (highlightKey && highlightKey !== model.seenHighlight) {
      const previous = model.seenHighlight;
      model.seenHighlight = highlightKey;
      if (mode === "sheet" && previous !== null) model.sheet = "bar";
      const row = findTopic(rows, state.highlightId);
      const title = row?.entry?.title ?? row?.id;
      if (title) announcer.announce(t("announce.highlighted", { title }));
    }
    const scopeKey = active ? `${active.key}:${active.modal ? 1 : 0}` : "";
    if (scopeKey && active) {
      if (model.seenScope === null) model.seenScope = scopeKey;
      else if (model.seenScope !== scopeKey) {
        model.seenScope = scopeKey;
        const dialog = active.modal && active.kind !== "page";
        announcer.announce(
          t(dialog ? "announce.scopeDialog" : "announce.scopePage"),
        );
      }
    }
    let guides = guidesModel();
    const signature = guidesSignature(guides);
    if (signature !== model.trackedList) {
      model.trackedList = signature;
      model.active = -1;
      guides = guidesModel();
    }
    const searchCount = tab === "guides" ? guidesOptionCount(guides) : null;
    if (searchCount === null) model.searchArmed = true;
    else if (model.searchArmed || searchCount !== model.lastSearch) {
      model.searchArmed = false;
      model.lastSearch = searchCount;
      announcer.announce(t("search.results", { count: searchCount }));
    }

    const routeArticles = modal
      ? []
      : articlesForRoute(runtime.articles(), runtime.session.current.pathname);
    const pageBody = !view
      ? []
      : [
          topics
            ? null
            : node("empty", "p", { "data-docent-part": "empty" }, [
                text("t", emptyCopy(modal, t)),
              ]),
          ...(topics
            ? []
            : routeArticles.map((article) =>
                node(
                  `route:${article.id}`,
                  "button",
                  {
                    type: "button",
                    "data-docent-part": "button",
                    "data-docent-action": "open-article",
                    "data-docent-article": article.id,
                  },
                  [text("t", article.title)],
                ),
              )),
          rows.length > 0
            ? topicListSpec({
                rows,
                readOnly: modal,
                t,
                highlightId: state.highlightId,
                globalExpanded: runtime.globalExpanded,
                openItems: model.openItems,
                cursor: model.cursor,
                articles: runtime.articles(),
                icon: runtime.icon,
                handlers: {
                  onClick: onTopicsClick,
                  onKeyDown: onTopicsKey,
                  onPointerOver: onTopicsOver,
                  onPointerOut: onTopicsOut,
                  onFocusIn: onTopicsFocus,
                  onFocusOut: onTopicsBlur,
                },
              })
            : null,
        ];

    setAttr(aside, "id", runtime.panelId);
    setAttr(aside, "dir", runtime.direction);
    setAttr(aside, "class", runtime.panelClass || null);
    setAttr(aside, "data-docent-ui", "");
    setAttr(aside, "data-docent-part", "panel");
    setAttr(aside, "data-docent-mode", mode);
    setAttr(
      aside,
      "data-docent-corner",
      mode === "floating" ? model.corner : null,
    );
    setAttr(aside, "data-docent-sheet", mode === "sheet" ? model.sheet : null);
    setAttr(aside, "aria-label", t("panel.title"));
    setAttr(portal, "dir", runtime.direction);

    patchChildren(aside, [
      node("header", "header", undefined, [
        node(
          "heading",
          "h2",
          { "data-docent-part": "heading" },
          [text("t", t("panel.title"))],
          { props: { tabIndex: -1 } },
        ),
        mode === "floating"
          ? node(
              "move",
              "button",
              {
                type: "button",
                "data-docent-part": "button",
                "data-docent-action": "move",
              },
              [text("t", t("panel.move"))],
            )
          : null,
        mode === "sheet"
          ? node(
              "sheet",
              "button",
              {
                type: "button",
                "data-docent-part": "button",
                "data-docent-action": "sheet-handle",
                "aria-expanded": model.sheet === "full" ? "true" : "false",
              },
              [text("t", t("sheet.handle"))],
            )
          : null,
        node(
          "badges",
          "button",
          {
            type: "button",
            "data-docent-part": "button",
            "data-docent-action": "badges",
            "aria-pressed": state.showBadges ? "true" : "false",
          },
          [text("t", t("badges.toggle"))],
        ),
        node(
          "close",
          "button",
          {
            type: "button",
            "data-docent-part": "button",
            "data-docent-action": "close",
          },
          [text("t", t("panel.close"))],
        ),
      ]),
      modal
        ? node("readonly", "p", undefined, [
            text("t", t("panel.readOnlyInModal")),
          ])
        : null,
      node(
        "tabs",
        "div",
        { role: "tablist", "aria-label": t("panel.title") },
        [
          tabButton(
            runtime.panelId,
            "page",
            tab === "page",
            t("tab.onThisPage"),
          ),
          tabButton(
            runtime.panelId,
            "guides",
            tab === "guides",
            t("tab.guides"),
          ),
        ],
        { on: { keydown: onTabKey } },
      ),
      node(
        "panel",
        "div",
        {
          role: "tabpanel",
          id: `${runtime.panelId}-panel-${tab}`,
          "aria-labelledby": `${runtime.panelId}-tab-${tab}`,
          "data-docent-part": "tabpanel",
        },
        tab === "page" ? pageBody : [guidesSpec(guides)],
      ),
    ]);

    const pageHost =
      view?.hosts.find((item) => item.scope.kind === "page")?.element ?? null;
    const liveParent = pageHost ?? document.body;
    if (live.parentElement !== liveParent) liveParent.append(live);
    if (mode === "docked") {
      if (portal.parentElement) portal.remove();
      if (aside.parentElement !== host) host.append(aside);
    } else {
      if (portal.parentElement !== document.body) document.body.append(portal);
      if (aside.parentElement !== portal) portal.append(aside);
    }

    if (runtime.focus.heading) {
      runtime.focus.heading = false;
      const heading = aside.querySelector("[data-docent-part='heading']");
      if (heading instanceof HTMLElement) heading.focus();
    }
    if (model.pendingTab === state.tab) {
      model.pendingTab = null;
      const button = aside.querySelector(`[data-docent-tab="${state.tab}"]`);
      if (button instanceof HTMLElement) button.focus();
    }
    const scrollKey = `${tab}:${state.highlightId ?? ""}:${runtime.globalExpanded ? 1 : 0}`;
    if (tab === "page" && state.highlightId && scrollKey !== model.lastScroll) {
      model.lastScroll = scrollKey;
      scrollPanelRow(state.highlightId);
    }
    runtime.setPanelReady(true);
  }

  const unsub = runtime.subscribe(render);
  render();

  return () => {
    if (!alive) return;
    alive = false;
    unsub();
    runtime.focus.dismiss = previousDismiss;
    runtime.setPanelReady(false);
    aside.removeEventListener("click", onAsideClick);
    document.removeEventListener("keydown", onKey);
    if (debounce !== null) window.clearTimeout(debounce);
    announcer.dispose();
    aside.remove();
    portal.remove();
    live.remove();
  };
}

function tabButton(
  panelId: string,
  tab: TabName,
  selected: boolean,
  label: string,
) {
  return node(
    `tab-${tab}`,
    "button",
    {
      type: "button",
      role: "tab",
      id: `${panelId}-tab-${tab}`,
      "data-docent-part": "button",
      "data-docent-action": "tab",
      "data-docent-tab": tab,
      "aria-selected": selected ? "true" : "false",
      "aria-controls": `${panelId}-panel-${tab}`,
    },
    [text("t", label)],
    { props: { tabIndex: selected ? 0 : -1 } },
  );
}

function rowOf(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const row = target.closest("[data-docent-part='row']");
  return row instanceof HTMLElement ? row : null;
}
