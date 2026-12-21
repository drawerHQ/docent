import {
  articlesForRoute,
  type HelpArticle,
  type IndexRow,
} from "@drawerhq/docent-core";
import {
  type KeyboardEvent,
  type ReactElement,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { HelpPanelViewProps, HelpSessionView } from "../types.js";
import { findTopic, scrollPanelRow } from "./actions.js";
import { useAnnouncer } from "./announce.js";
import { bindCatalogue } from "./catalogue.js";
import { handleDocentClick } from "./clicks.js";
import { focusOwnsEscape } from "./escape.js";
import { GuidesTab } from "./guides-tab.js";
import { emptyCopy, TopicList } from "./rows.js";

const TABS = ["page", "guides"] as const;
const CORNERS = ["bottom-end", "bottom-start", "top-end", "top-start"] as const;
type Corner = (typeof CORNERS)[number];
type SheetSize = "half" | "full" | "bar";

export function HelpPanelView({
  className,
  panelId,
  view,
  state,
  t,
  direction,
  getState,
  selectTopic,
  close,
  toggleBadges,
  onMounted,
  session,
  focus,
}: HelpPanelViewProps): ReactElement {
  bindCatalogue(focus);
  const ref = useRef<HTMLElement | null>(null);
  const { ref: liveRef, announce } = useAnnouncer();
  const handler = useRef<(event: Event) => void>(() => {});
  const pendingFocus = useRef<(typeof TABS)[number] | null>(null);
  const [corner, setCorner] = useState<Corner>("bottom-end");
  const [sheet, setSheet] = useState<SheetSize>("half");
  const rows = view?.snapshot.rows ?? [];
  const active = view?.snapshot.scope.active;
  const modal = Boolean(active?.modal && active.kind !== "page");
  const topics = rows.some((row) => row.kind === "topic");
  const routeArticles = modal
    ? []
    : articlesForRoute(session.articles, session.pathname);
  const tab = state.tab === "guides" ? "guides" : "page";
  const mode = state.mode;

  handler.current = (event: Event) => {
    const root = ref.current;
    if (!root) return;
    handleDocentClick(event, root, {
      rows,
      getState,
      selectTopic,
      close,
      toggleBadges,
      session,
      onMove: () => {
        setCorner(
          (current) =>
            CORNERS[(CORNERS.indexOf(current) + 1) % CORNERS.length] ??
            "bottom-end",
        );
      },
      onSheetHandle: () => {
        setSheet((size) => (size === "full" ? "half" : "full"));
      },
      onReveal: () => {
        if (getState().mode === "sheet") setSheet("bar");
      },
    });
  };

  useEffect(() => {
    onMounted(true);
    return () => onMounted(false);
  }, [onMounted]);

  useEffect(() => {
    const gate = focus.current;
    const previous = gate.dismiss;
    gate.dismiss = () => {
      const root = ref.current;
      const inside = root?.contains(document.activeElement) ?? false;
      const opener = gate.opener;
      gate.store.close();
      if (inside && opener?.isConnected) opener.focus();
    };
    return () => {
      gate.dismiss = previous;
    };
  }, [focus]);

  useEffect(() => {
    if (!focus.current.heading) return;
    focus.current.heading = false;
    const heading = ref.current?.querySelector("[data-docent-part='heading']");
    if (heading instanceof HTMLElement) heading.focus();
  }, [focus]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const current = document.activeElement;
      if (current instanceof Element && focusOwnsEscape(current)) return;
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: switching between inline and portal rendering replaces the panel node.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const listener = (event: Event) => handler.current(event);
    root.addEventListener("click", listener);
    return () => root.removeEventListener("click", listener);
  }, [mode]);

  useEffect(() => {
    const wanted = pendingFocus.current;
    if (wanted !== state.tab) return;
    pendingFocus.current = null;
    const button = ref.current?.querySelector(
      `[data-docent-tab="${state.tab}"]`,
    );
    if (button instanceof HTMLElement) button.focus();
  }, [state.tab]);

  useEffect(() => {
    if (tab !== "page" || !state.highlightId) return;
    // The fold opens in the same turn as selection. Scroll again once it has.
    void session.globalExpanded;
    scrollPanelRow(state.highlightId);
  }, [tab, state.highlightId, session.globalExpanded]);

  useEffect(() => {
    if (mode !== "sheet") setSheet("half");
  }, [mode]);

  const highlightKey = state.highlightId
    ? `${state.highlightId}:${state.highlightIndex}`
    : "";
  const seenHighlight = useRef<string | null>(null);
  useEffect(() => {
    const previous = seenHighlight.current;
    seenHighlight.current = highlightKey;
    if (!highlightKey || previous === highlightKey) return;
    if (mode === "sheet" && previous !== null) setSheet("bar");
    const row = findTopic(rows, state.highlightId);
    const title = row?.entry?.title ?? row?.id;
    if (title) announce(t("announce.highlighted", { title }));
  }, [highlightKey, mode, rows, state.highlightId, announce, t]);

  const scopeKey = active ? `${active.key}:${active.modal ? 1 : 0}` : "";
  const seenScope = useRef<string | null>(null);
  useEffect(() => {
    if (!scopeKey || !active) return;
    if (seenScope.current === null) {
      seenScope.current = scopeKey;
      return;
    }
    if (seenScope.current === scopeKey) return;
    seenScope.current = scopeKey;
    const dialog = active.modal && active.kind !== "page";
    announce(t(dialog ? "announce.scopeDialog" : "announce.scopePage"));
  }, [scopeKey, active, announce, t]);

  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = tabDelta(event.key, direction);
    if (delta === 0) return;
    event.preventDefault();
    const current = tab === "guides" ? 1 : 0;
    const next = TABS[(current + delta + TABS.length) % TABS.length] ?? "page";
    pendingFocus.current = next;
    session.setTab(next);
  };

  const pageHost =
    view?.hosts.find((host) => host.scope.kind === "page")?.element ?? null;
  // Dialog libraries keep every ancestor of [aria-live] exposed. The region
  // lives in the page host so the app can still be hidden behind a dialog.
  const live = (
    <div
      ref={liveRef}
      data-docent-ui=""
      data-docent-part="live"
      aria-live="polite"
      aria-atomic="true"
    />
  );
  const liveNode = createPortal(live, pageHost ?? document.body);

  const panel = (
    <aside
      ref={(el) => {
        ref.current = el;
        if (el) el.style.pointerEvents = "auto";
      }}
      id={panelId}
      dir={direction}
      className={className}
      data-docent-ui=""
      data-docent-part="panel"
      data-docent-mode={mode}
      data-docent-corner={mode === "floating" ? corner : undefined}
      data-docent-sheet={mode === "sheet" ? sheet : undefined}
      aria-label={t("panel.title")}
    >
      <header>
        <h2 tabIndex={-1} data-docent-part="heading">
          {t("panel.title")}
        </h2>
        {mode === "floating" ? (
          <button
            type="button"
            data-docent-part="button"
            data-docent-action="move"
          >
            {t("panel.move")}
          </button>
        ) : null}
        {mode === "sheet" ? (
          <button
            type="button"
            data-docent-part="button"
            data-docent-action="sheet-handle"
            aria-expanded={sheet === "full"}
          >
            {t("sheet.handle")}
          </button>
        ) : null}
        <button
          type="button"
          data-docent-part="button"
          data-docent-action="badges"
          aria-pressed={state.showBadges}
        >
          {t("badges.toggle")}
        </button>
        <button
          type="button"
          data-docent-part="button"
          data-docent-action="close"
        >
          {t("panel.close")}
        </button>
      </header>
      {modal ? <p>{t("panel.readOnlyInModal")}</p> : null}
      <div role="tablist" aria-label={t("panel.title")} onKeyDown={onTabKey}>
        <TabButton
          panelId={panelId}
          tab="page"
          selected={tab === "page"}
          label={t("tab.onThisPage")}
        />
        <TabButton
          panelId={panelId}
          tab="guides"
          selected={tab === "guides"}
          label={t("tab.guides")}
        />
      </div>
      <div
        role="tabpanel"
        id={`${panelId}-panel-${tab}`}
        aria-labelledby={`${panelId}-tab-${tab}`}
        data-docent-part="tabpanel"
      >
        {tab === "page" ? (
          <PageTab
            viewReady={view !== null}
            topics={topics}
            modal={modal}
            rows={rows}
            t={t}
            highlightId={state.highlightId}
            session={session}
            routeArticles={routeArticles}
          />
        ) : (
          <GuidesTab
            rows={rows}
            session={session}
            query={state.query}
            articleId={state.articleId}
            t={t}
            announce={announce}
            onSelectEntry={(id) => {
              const row = findTopic(rows, id);
              if (row) selectTopic(row);
            }}
          />
        )}
      </div>
    </aside>
  );

  if (mode === "docked") {
    return (
      <>
        {liveNode}
        {panel}
      </>
    );
  }
  return (
    <>
      {liveNode}
      {createPortal(
        <div
          data-docent-ui=""
          data-radix-aria-hidden-exclude=""
          data-react-aria-top-layer=""
          data-docent-part="presentation"
          dir={direction}
          ref={(el) => {
            if (el) el.style.pointerEvents = "auto";
          }}
        >
          {panel}
        </div>,
        document.body,
      )}
    </>
  );
}

function TabButton({
  panelId,
  tab,
  selected,
  label,
}: {
  panelId: string;
  tab: (typeof TABS)[number];
  selected: boolean;
  label: string;
}): ReactElement {
  return (
    <button
      type="button"
      role="tab"
      id={`${panelId}-tab-${tab}`}
      data-docent-part="button"
      data-docent-action="tab"
      data-docent-tab={tab}
      aria-selected={selected}
      aria-controls={`${panelId}-panel-${tab}`}
      tabIndex={selected ? 0 : -1}
    >
      {label}
    </button>
  );
}

function PageTab({
  viewReady,
  topics,
  modal,
  rows,
  t,
  highlightId,
  session,
  routeArticles,
}: {
  viewReady: boolean;
  topics: boolean;
  modal: boolean;
  rows: readonly IndexRow[];
  t: HelpPanelViewProps["t"];
  highlightId: string | null;
  session: HelpSessionView;
  routeArticles: readonly HelpArticle[];
}): ReactElement | null {
  if (!viewReady) return null;
  return (
    <>
      {!topics ? <p data-docent-part="empty">{emptyCopy(modal, t)}</p> : null}
      {!topics
        ? routeArticles.map((article) => (
            <button
              key={article.id}
              type="button"
              data-docent-part="button"
              data-docent-action="open-article"
              data-docent-article={article.id}
            >
              {article.title}
            </button>
          ))
        : null}
      {rows.length > 0 ? (
        <TopicList
          rows={rows}
          readOnly={modal}
          t={t}
          highlightId={highlightId}
          globalExpanded={session.globalExpanded}
          onToggleGlobal={() =>
            session.setGlobalExpanded(!session.globalExpanded)
          }
          articles={session.articles}
          icon={session.icon}
        />
      ) : null}
    </>
  );
}

function tabDelta(key: string, direction: "ltr" | "rtl"): number {
  if (key === "ArrowDown") return 1;
  if (key === "ArrowUp") return -1;
  if (key === "ArrowRight") return direction === "rtl" ? -1 : 1;
  if (key === "ArrowLeft") return direction === "rtl" ? 1 : -1;
  return 0;
}
