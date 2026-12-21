import {
  type ControlTopic,
  createHelpStore,
  createLocalProvider,
  createShellMessages,
  type HelpContentProvider,
  type HelpEntry,
  type HelpRegistry,
  type HelpStore,
  textDirection,
} from "@drawerhq/docent-core";
import {
  type ReactElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { HelpContext, useHelpContext } from "./context.js";
import { loadHelpMode } from "./load.js";
import { createSnapshotStore, type SnapshotStore } from "./snapshot.js";
import type {
  FocusGate,
  HelpApi,
  HelpProviderProps,
  SessionHandle,
  SessionInput,
} from "./types.js";
import { isItemVisible } from "./visibility.js";

function isRegistry(
  content: HelpProviderProps["content"],
): content is HelpRegistry {
  // Only a registry has `ids()`; providers have `get` and maybe `entries`.
  return "ids" in content;
}

function useContentVersion(provider: HelpContentProvider): number {
  const version = useRef(0);
  return useSyncExternalStore(
    (onStoreChange) => {
      if (
        !("subscribe" in provider) ||
        typeof provider.subscribe !== "function"
      ) {
        return () => {};
      }
      return provider.subscribe(() => {
        version.current += 1;
        onStoreChange();
      });
    },
    () => version.current,
    () => 0,
  );
}

export function HelpProvider({
  content,
  articles = [],
  adapter,
  locale = "en",
  messages,
  initial,
  prefetch = "idle",
  orderOptions,
  dir,
  describe = true,
  icon,
  children,
}: HelpProviderProps): ReactElement {
  const panelId = useId();
  const [panelReady, setPanelReady] = useState(false);
  const [locationPath, setLocationPath] = useState("");
  const [globalExpanded, setGlobalExpanded] = useState(false);
  const storeRef = useRef<HelpStore | null>(null);
  if (storeRef.current === null) storeRef.current = createHelpStore(initial);
  const store = storeRef.current;
  const focusRef = useRef<FocusGate>({
    opener: null,
    heading: false,
    explicit: initial?.mode !== undefined,
    store,
    dismiss: () => {
      store.close();
    },
    translate: createShellMessages(messages),
  });
  const focus = focusRef.current;
  focus.overrides = messages;
  if (focus.apply) focus.apply(messages);
  else focus.translate = createShellMessages(messages);

  const snapshotsRef = useRef<SnapshotStore | null>(null);
  if (snapshotsRef.current === null)
    snapshotsRef.current = createSnapshotStore();
  const snapshots = snapshotsRef.current;

  const refreshRef = useRef<(() => void) | null>(null);
  const sessionRef = useRef<SessionHandle | null>(null);
  if (sessionRef.current === null) {
    const input: SessionInput = {
      doc: null,
      direction: "ltr",
      pathname: "",
      getEntry: () => undefined,
      publish: (view) => snapshots.publish(view),
      setRefresh: (refresh) => {
        refreshRef.current = refresh;
      },
    };
    sessionRef.current = { current: input };
  }
  const session = sessionRef.current;

  const provider = useMemo(() => {
    if (isRegistry(content)) return createLocalProvider([content]);
    return content;
  }, [content]);
  const contentVersion = useContentVersion(provider);
  const pathname = adapter?.pathname ?? locationPath;
  const direction = dir ?? textDirection(locale);
  const state = useSyncExternalStore(
    store.subscribe,
    store.getState,
    store.getState,
  );
  const view = useSyncExternalStore(
    snapshots.subscribe,
    snapshots.get,
    snapshots.get,
  );

  const input = session.current;
  input.direction = direction;
  input.pathname = pathname;
  input.orderOptions = orderOptions;
  input.isVisible = adapter?.isVisible;
  input.getEntry = (id) => provider.get(id, locale);

  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;

  useEffect(() => {
    if (adapter?.pathname !== undefined) return;
    const read = () => setLocationPath(window.location.pathname);
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [adapter?.pathname]);

  useEffect(() => {
    let open = store.getState().open;
    return store.subscribe(() => {
      const next = store.getState().open;
      if (next === open) return;
      open = next;
      adapterRef.current?.onOpenChange?.(next);
    });
  }, [store]);

  useEffect(() => {
    if (prefetch !== "idle") return;
    const idle = window.requestIdleCallback;
    if (typeof idle === "function") {
      const id = idle(() => {
        void loadHelpMode();
      });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => {
      void loadHelpMode();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [prefetch]);

  // The watcher reads pathname, locale, and the provider from the session.
  // Listing them here is what re-scans when they change.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refresh triggers, read by the watcher
  useEffect(() => {
    refreshRef.current?.();
  }, [pathname, locale, contentVersion, provider]);

  const close = () => focusRef.current.dismiss();
  const selectRow = (row: ControlTopic): void => {
    if (row.global) setGlobalExpanded(true);
    store.setTab("page");
    store.selectTopic(row);
    adapterRef.current?.onEvent?.("select-topic", {
      id: row.id,
      count: row.count,
    });
  };
  const pendingTopic = useRef<string | null>(null);
  const selectRowRef = useRef(selectRow);
  selectRowRef.current = selectRow;

  const scope = view?.snapshot.scope.active ?? null;
  const visibleArticles = articles.filter((article) =>
    isItemVisible(article, adapter?.isVisible, { pathname, scope }),
  );
  const entries = (
    typeof content.entries === "function" ? content.entries() : []
  ).filter((entry) =>
    isItemVisible(entry, adapter?.isVisible, { pathname, scope }),
  );

  useEffect(() => {
    const id = pendingTopic.current;
    if (!id || !view) return;
    const row = view.snapshot.rows.find(
      (item): item is ControlTopic => item.kind === "topic" && item.id === id,
    );
    if (!row) return;
    selectRowRef.current(row);
    pendingTopic.current = null;
  }, [view]);
  const epoch = `${direction}:${orderOptions?.rowPx ?? ""}:${orderOptions?.globalPrefix ?? ""}`;
  const api: HelpApi = {
    state,
    open: () => {
      focusRef.current.heading = false;
      store.open();
    },
    close,
    toggle: () => {
      if (store.getState().open) close();
      else {
        focusRef.current.heading = false;
        store.open();
      }
    },
    setTab: (tab) => store.setTab(tab),
    setMode: (mode) => {
      focusRef.current.explicit = true;
      store.setMode(mode);
    },
    toggleBadges: () => store.toggleBadges(),
    openArticle: (id) => store.openArticle(id),
    setQuery: (query) => store.setQuery(query),
    selectTopic: (id) => {
      pendingTopic.current = id;
      store.setTab("page");
      store.open();
      const row = view?.snapshot.rows.find(
        (item): item is ControlTopic => item.kind === "topic" && item.id === id,
      );
      if (!row) return;
      selectRow(row);
      pendingTopic.current = null;
    },
    getScreenSnapshot: () => view?.snapshot ?? null,
    clearHighlight: () => store.clearHighlight(),
    t: (key, params) => focus.translate(key, params),
    locale,
    direction,
  };
  const lookupEntry = (id: string): HelpEntry | undefined =>
    provider.get(id, locale);

  return (
    <HelpContext.Provider
      value={{
        api,
        getState: () => store.getState(),
        session,
        snapshots,
        panelId,
        panelReady,
        setPanelReady,
        epoch,
        prefetch,
        articles: visibleArticles,
        entries,
        pathname,
        globalExpanded,
        setGlobalExpanded,
        lookupEntry,
        selectTopic: selectRow,
        navigate: adapter?.navigate,
        Link: adapter?.Link,
        icon,
        describe,
        focus: focusRef,
      }}
    >
      {children}
    </HelpContext.Provider>
  );
}

export function useHelp(): HelpApi {
  return useHelpContext().api;
}
