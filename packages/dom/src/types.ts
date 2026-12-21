import type {
  ControlTopic,
  HelpArticle,
  HelpContentProvider,
  HelpEntry,
  HelpRegistry,
  HelpState,
  HelpStore,
  Host,
  Messages,
  WatchSnapshot,
} from "@drawerhq/docent-core";

/** Where the app is, and which scope help is drawing. */
export interface HelpVisibilityContext {
  pathname: string;
  scope: WatchSnapshot["scope"]["active"] | null;
}

/** Host integration. The UI calls these; it never imports the app's router. */
export interface HelpAdapter {
  pathname?: string;
  navigate?: (href: string) => void;
  /**
   * Calls `onRouteChange` after each in-app navigation and returns an
   * unsubscribe. Routers that use `pushState` fire no `popstate`, so the
   * pathname is re-read only through this. The router adapters implement it.
   */
  subscribe?: (onRouteChange: () => void) => () => void;
  isVisible?: (
    item: HelpEntry | HelpArticle,
    context: HelpVisibilityContext,
  ) => boolean;
  onEvent?: (
    name: string,
    props: Readonly<Record<string, string | number>>,
  ) => void;
  onOpenChange?: (open: boolean) => void;
}

export interface CreateHelpOptions {
  content: HelpRegistry | HelpContentProvider;
  articles?: readonly HelpArticle[];
  adapter?: HelpAdapter;
  locale?: string;
  messages?: Partial<Messages>;
  initial?: Partial<HelpState>;
  prefetch?: "idle" | "hover" | "none";
  orderOptions?: { rowPx?: number; globalPrefix?: string };
  /** Overrides `textDirection(locale)` on every docent root. */
  dir?: "ltr" | "rtl";
  /** When false, help does not add `aria-describedby` on focused controls. */
  describe?: boolean;
  /**
   * Draws the icon an entry names with `icon`, shown in its panel row.
   * Called once per row and icon name. Return null to show no icon.
   */
  icon?: (name: string) => Node | null;
}

export interface DefineElementsOptions {
  /**
   * Element prefix. `docent` registers `<docent-button>` and the rest.
   * @experimental
   */
  prefix?: string;
}

export type HelpTranslate = (
  key: string,
  params?: Readonly<Record<string, string | number>>,
) => string;

/** One help-mode frame: the watcher snapshot plus the hosts it owns. */
export interface HelpView {
  snapshot: WatchSnapshot;
  hosts: readonly Host[];
}

/** Live inputs the watcher reads. Mutated in place so the session stays stable. */
export interface SessionInput {
  doc: Document | null;
  direction: "ltr" | "rtl";
  pathname: string;
  orderOptions?: { rowPx?: number; globalPrefix?: string };
  isVisible?: HelpAdapter["isVisible"];
  getEntry: (id: string) => HelpEntry | undefined;
  publish: (view: HelpView | null) => void;
  setRefresh: (refresh: (() => void) | null) => void;
  /** Set when `content` is a registry. Help mode lists its entries. */
  registry: HelpRegistry | null;
  /** The provider `content` resolved to. Search uses `entries()` when it has one. */
  provider: HelpContentProvider;
  /** Read live so visibility checks see the latest adapter. */
  adapter?: HelpAdapter;
}

export interface SessionHandle {
  current: SessionInput;
}

/** Where keyboard open/close should move focus. Mutated, not rendered. */
export interface FocusGate {
  opener: HTMLElement | null;
  heading: boolean;
  /** The app chose `mode`. The viewport leaves it alone. */
  explicit: boolean;
  store: HelpStore;
  /** Closes help. The open panel replaces this to return focus. */
  dismiss: () => void;
  overrides?: Partial<Messages>;
  translate: HelpTranslate;
  /** Set when help mode installs the full catalogue. */
  apply?: (overrides: Partial<Messages> | undefined) => void;
}

/** Shared state for one `createHelp()` call. */
export interface HelpRuntime {
  store: HelpStore;
  panelId: string;
  describe: boolean;
  direction: "ltr" | "rtl";
  prefetch: "idle" | "hover" | "none";
  focus: FocusGate;
  session: SessionHandle;
  destroyed: boolean;
  panelReady: boolean;
  setPanelReady: (ready: boolean) => void;
  globalExpanded: boolean;
  setGlobalExpanded: (open: boolean) => void;
  getView: () => HelpView | null;
  subscribe: (listener: () => void) => () => void;
  articles: () => readonly HelpArticle[];
  icon?: (name: string) => Node | null;
  selectTopic: (row: ControlTopic) => void;
  selectTopicId: (id: string) => void;
  close: () => void;
  t: HelpTranslate;
  navigate?: (href: string) => void;
  lookupEntry: (id: string) => HelpEntry | undefined;
  /** Class moved from `<docent-panel>` onto the rendered panel. */
  panelClass: string;
  /** Runs on `destroy()`. The return value drops the callback. */
  own: (fn: () => void) => () => void;
}

/** Value returned by `createHelp()`. */
export interface Help {
  /** @experimental */
  store: HelpStore;
  open: () => void;
  close: () => void;
  toggle: () => void;
  selectTopic: (id: string) => void;
  openArticle: (id: string | null) => void;
  /** Sets the panel mode. A later resize no longer changes it. */
  setMode: (mode: HelpState["mode"]) => void;
  /** Latest watcher snapshot. Null before help mode has loaded and scanned. */
  getScreenSnapshot: () => WatchSnapshot | null;
  destroy: () => void;
}

/** Shape of the lazy help-mode entry. */
export interface HelpModeModule {
  attach: (
    host: HTMLElement,
    kind: "panel" | "overlay",
    runtime: HelpRuntime,
  ) => (() => void) | null;
}
