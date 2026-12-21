import type {
  ControlTopic,
  HelpArticle,
  HelpContentProvider,
  HelpEntry,
  HelpRegistry,
  HelpScope,
  HelpState,
  HelpStore,
  Host,
  Messages,
  WatchSnapshot,
} from "@drawerhq/docent-core";
import type { ComponentType, MouseEvent, ReactElement, ReactNode } from "react";

/** Where the app is, and which scope help is drawing. */
export interface HelpVisibilityContext {
  pathname: string;
  scope: HelpScope | null;
}

/** Host integration. The UI calls these; it never imports the app's router. */
export interface HelpAdapter {
  pathname?: string;
  navigate?: (href: string) => void;
  Link?: ComponentType<{
    href: string;
    children?: ReactNode;
    className?: string;
    "aria-current"?: "page";
    onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
  }>;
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

export interface HelpProviderProps {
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
   * Return null to show no icon for that name.
   */
  icon?: (name: string) => ReactNode;
  children?: ReactNode;
}

export interface HelpButtonProps {
  children?: ReactNode;
  className?: string;
}

export interface HelpLinkRenderProps {
  onClick: () => void;
  type: "button";
}

export interface HelpLinkProps {
  article?: string;
  topic?: string;
  className?: string;
  children?: ReactNode | ((props: HelpLinkRenderProps) => ReactNode);
}

export interface HelpPanelProps {
  className?: string;
}

export interface HelpOverlayProps {
  className?: string;
}

export type HelpTranslate = (
  key: string,
  params?: Readonly<Record<string, string | number>>,
) => string;

/** Value returned by `useHelp()`. */
export interface HelpApi {
  state: HelpState;
  open: () => void;
  close: () => void;
  toggle: () => void;
  setTab: (tab: HelpState["tab"]) => void;
  setMode: (mode: HelpState["mode"]) => void;
  toggleBadges: () => void;
  openArticle: (id: string | null) => void;
  setQuery: (query: string) => void;
  selectTopic: (id: string) => void;
  /** Latest watcher snapshot. Null before help mode has loaded and scanned. */
  getScreenSnapshot: () => WatchSnapshot | null;
  clearHighlight: () => void;
  t: HelpTranslate;
  locale: string;
  direction: "ltr" | "rtl";
}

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
}

export interface SessionHandle {
  current: SessionInput;
}

/** Guides and On this page inputs that live outside the help-mode bundle. */
export interface HelpSessionView {
  articles: readonly HelpArticle[];
  entries: readonly HelpEntry[];
  pathname: string;
  globalExpanded: boolean;
  setGlobalExpanded: (open: boolean) => void;
  setTab: (tab: HelpState["tab"]) => void;
  openArticle: (id: string | null) => void;
  setQuery: (query: string) => void;
  navigate?: (href: string) => void;
  Link?: HelpAdapter["Link"];
  icon?: (name: string) => ReactNode;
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

/** Session ref that always holds a gate. React 18's `RefObject<T>` types `current` as `T | null`. */
export type FocusRef = { current: FocusGate };

export interface HelpPanelViewProps {
  className?: string;
  panelId: string;
  view: HelpView | null;
  state: HelpState;
  t: HelpTranslate;
  direction: "ltr" | "rtl";
  getState: () => HelpState;
  selectTopic: (row: ControlTopic) => void;
  close: () => void;
  toggleBadges: () => void;
  onMounted: (mounted: boolean) => void;
  session: HelpSessionView;
  focus: FocusRef;
}

export interface HelpOverlayViewProps {
  className?: string;
  view: HelpView | null;
  state: HelpState;
  t: HelpTranslate;
  direction: "ltr" | "rtl";
  getState: () => HelpState;
  selectTopic: (row: ControlTopic) => void;
  session: HelpSessionView;
  describe: boolean;
  focus: FocusRef;
}

/** Shape of the lazy help-mode entry. */
export interface HelpModeModule {
  retainSession: (session: SessionHandle, epoch: string) => () => void;
  HelpPanelView: (props: HelpPanelViewProps) => ReactElement;
  HelpOverlayView: (props: HelpOverlayViewProps) => ReactElement | null;
}
