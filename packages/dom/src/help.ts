import {
  type ControlTopic,
  createHelpStore,
  createLocalProvider,
  createShellMessages,
  type HelpContentProvider,
  type HelpRegistry,
  textDirection,
} from "@drawerhq/docent-core";
import { loadHelpMode } from "./load.js";
import type {
  CreateHelpOptions,
  Help,
  HelpRuntime,
  HelpView,
  SessionInput,
} from "./types.js";

let panelSerial = 0;

const runtimes = new WeakMap<Help, HelpRuntime>();

function isRegistry(
  content: CreateHelpOptions["content"],
): content is HelpRegistry {
  // Only a registry has `ids()`; providers have `get` and maybe `entries`.
  return "ids" in content;
}

function subscribeProvider(
  provider: HelpContentProvider,
  onChange: () => void,
): () => void {
  const subscribe = (provider as { subscribe?: unknown }).subscribe;
  return typeof subscribe === "function"
    ? (subscribe as (listener: () => void) => () => void)(onChange)
    : () => {};
}

function topicById(
  view: HelpView | null,
  id: string,
): ControlTopic | undefined {
  const rows = view?.snapshot.rows;
  if (!rows) return undefined;
  for (const row of rows) {
    if (row.kind === "topic" && row.id === id) return row;
  }
  return undefined;
}

/** The runtime bound to a help instance. Elements use this; apps use `Help`. */
export function runtimeFor(help: Help): HelpRuntime | undefined {
  return runtimes.get(help);
}

export function createHelp(options: CreateHelpOptions): Help {
  const locale = options.locale ?? "en";
  const direction = options.dir ?? textDirection(locale);
  const store = createHelpStore(options.initial);
  const registry = isRegistry(options.content) ? options.content : null;
  const provider = registry ? createLocalProvider([registry]) : options.content;
  const articles = options.articles ?? [];
  const adapter = options.adapter;
  let view: HelpView | null = null;
  let refresh: (() => void) | null = null;
  let pendingTopic: string | null = null;
  let destroyed = false;
  let panelReady = false;
  let globalExpanded = false;
  const listeners = new Set<() => void>();
  const teardowns = new Set<() => void>();
  panelSerial += 1;
  const panelId = `docent-panel-${panelSerial}`;

  const readPath = (): string =>
    adapter?.pathname ??
    (typeof window === "undefined" ? "" : window.location.pathname);

  const input: SessionInput = {
    doc: typeof document === "undefined" ? null : document,
    direction,
    pathname: readPath(),
    orderOptions: options.orderOptions,
    isVisible: adapter?.isVisible,
    registry,
    provider,
    adapter,
    getEntry: (id) => provider.get(id, locale),
    publish: (next) => {
      view = next;
      const id = pendingTopic;
      if (id && next) {
        const row = topicById(next, id);
        if (row) {
          pendingTopic = null;
          selectTopic(row);
        }
      }
      emit();
    },
    setRefresh: (next) => {
      refresh = next;
    },
  };

  const focus: HelpRuntime["focus"] = {
    opener: null,
    heading: false,
    explicit: options.initial?.mode !== undefined,
    store,
    dismiss: () => {
      store.close();
    },
    overrides: options.messages,
    translate: createShellMessages(options.messages),
  };

  function emit(): void {
    if (destroyed) return;
    for (const listener of [...listeners]) listener();
  }

  function syncAdapter(): void {
    input.pathname = readPath();
    input.isVisible = adapter?.isVisible;
  }

  function selectTopic(row: ControlTopic): void {
    if (destroyed) return;
    if (row.global) globalExpanded = true;
    store.setTab("page");
    store.selectTopic(row);
    adapter?.onEvent?.("select-topic", { id: row.id, count: row.count });
    emit();
  }

  function selectTopicId(id: string): void {
    if (destroyed) return;
    pendingTopic = id;
    store.setTab("page");
    store.open();
    const row = topicById(view, id);
    if (!row) return;
    selectTopic(row);
    pendingTopic = null;
  }

  const runtime: HelpRuntime = {
    store,
    panelId,
    describe: options.describe ?? true,
    direction,
    prefetch: options.prefetch ?? "idle",
    focus,
    session: { current: input },
    destroyed: false,
    get panelReady() {
      return panelReady;
    },
    setPanelReady(ready: boolean) {
      if (panelReady === ready) return;
      panelReady = ready;
      emit();
    },
    get globalExpanded() {
      return globalExpanded;
    },
    setGlobalExpanded(open: boolean) {
      if (globalExpanded === open) return;
      globalExpanded = open;
      emit();
    },
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    articles() {
      const isVisible = adapter?.isVisible;
      const context = {
        pathname: input.pathname,
        scope: view?.snapshot.scope.active ?? null,
      };
      return articles.filter(
        (article) => !isVisible || isVisible(article, context),
      );
    },
    icon: options.icon,
    selectTopic,
    selectTopicId,
    close: () => {
      focus.dismiss();
    },
    t: (key, params) => focus.translate(key, params),
    navigate: adapter?.navigate
      ? (href) => {
          adapter?.navigate?.(href);
          onPop();
        }
      : undefined,
    lookupEntry: (id) => provider.get(id, locale),
    panelClass: "",
    own(fn) {
      teardowns.add(fn);
      return () => {
        teardowns.delete(fn);
      };
    },
  };

  const help: Help = {
    store,
    open() {
      if (destroyed) return;
      focus.heading = false;
      store.open();
    },
    close() {
      if (destroyed) return;
      focus.dismiss();
    },
    toggle() {
      if (destroyed) return;
      if (store.getState().open) help.close();
      else help.open();
    },
    selectTopic: selectTopicId,
    getScreenSnapshot: () => view?.snapshot ?? null,
    setMode(mode) {
      focus.explicit = true;
      store.setMode(mode);
    },
    openArticle(id) {
      if (destroyed) return;
      store.openArticle(id);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      runtime.destroyed = true;
      for (const fn of [...teardowns]) fn();
      teardowns.clear();
      listeners.clear();
      unsubStore();
      unsubProvider();
      if (typeof window !== "undefined") {
        window.removeEventListener("popstate", onPop);
        unsubRoute?.();
        if (idleHandle !== null) window.cancelIdleCallback?.(idleHandle);
        if (timerHandle !== null) window.clearTimeout(timerHandle);
      }
      refresh = null;
    },
  };

  let open = store.getState().open;
  const unsubStore = store.subscribe(() => {
    const next = store.getState().open;
    if (next !== open) {
      open = next;
      adapter?.onOpenChange?.(next);
    }
    emit();
  });
  const unsubProvider = subscribeProvider(provider, () => {
    refresh?.();
    emit();
  });

  const onPop = () => {
    syncAdapter();
    refresh?.();
    emit();
  };
  const unsubRoute = adapter?.subscribe?.(onPop);
  let idleHandle: number | null = null;
  let timerHandle: number | null = null;
  if (typeof window !== "undefined") {
    window.addEventListener("popstate", onPop);
    if ((options.prefetch ?? "idle") === "idle") {
      const idle = window.requestIdleCallback;
      if (typeof idle === "function") {
        idleHandle = idle(() => {
          void loadHelpMode();
        });
      } else {
        timerHandle = window.setTimeout(() => {
          void loadHelpMode();
        }, 2000);
      }
    }
  }

  runtimes.set(help, runtime);
  return help;
}
