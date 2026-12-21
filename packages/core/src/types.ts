/** One help topic, keyed in the registry by `id`. */
export interface HelpEntry {
  id: string;
  /** Shown in the index. */
  title: string;
  /** One or two lines. */
  summary: string;
  /** Longer text in the Markdown subset. */
  description?: string;
  /** Options of a closed menu, which are not in the DOM. */
  items?: { title: string; summary: string }[];
  /** An article id or a URL for extended help. */
  article?: string;
  /**
   * Icon name for the panel row. Core never resolves it: the panel passes it
   * to the app's `icon` option, which draws it.
   */
  icon?: string;
  keywords?: string[];
  /** Other help ids. */
  related?: string[];
  /** Defaults to "control" when omitted. */
  level?: "screen" | "section" | "control";
  /** Help id of the section or screen above this entry. */
  parent?: string;
  /** Team or module responsible for reviews. */
  owner?: string;
  /** App version the text was last checked against. */
  since?: string;
  deprecated?: boolean | { replacedBy?: string };
  /** Citation for authors. Never shown to users. */
  source?: string;
}

/** Author input before the record key is copied into `id`. */
export type HelpEntryInput = Omit<HelpEntry, "id"> & { id?: string };

/** A block of an article body. */
export type HelpBlock =
  | string
  | { heading: string }
  | { list: string[] }
  | { steps: string[] };

/** A long-form guide linked from help entries and routes. */
export interface HelpArticle {
  id: string;
  title: string;
  summary: string;
  /** Icon name for the UI. Core never resolves it. */
  icon?: string;
  /** Sidebar section. Defaults from messages ("General"). */
  group?: string;
  /** Route patterns matched against the pathname. */
  routes?: string[];
  body: HelpBlock[];
  link?: { label: string; href: string };
}

/** One validation or lifecycle finding. */
export interface HelpIssue {
  severity: "error" | "warning";
  /** Stable kebab-case code, for example "unknown-parent". */
  code: string;
  /** The entry or article this issue is about. */
  id?: string;
  /** Plain English. */
  message: string;
}

/** Active layer the help UI is scoped to. */
export interface HelpScope {
  key: number;
  kind: "page" | "dialog" | "popover";
  element: Element;
  modal: boolean;
  reason:
    | "page"
    | "explicit"
    | "native"
    | "aria-modal"
    | "suppression"
    | "non-modal";
  topLayer: boolean;
  suppressed: boolean;
  openedSeq: number;
  label: string | null;
}

/** @experimental */
export interface ScopeState {
  scopes: HelpScope[];
  active: HelpScope;
  roots: Element[];
  /** Corroborating body signals. Recorded only; they never decide modality. */
  debug: {
    bodyPointerEventsNone: boolean;
    bodyDataInert: boolean;
  };
}

/** Result of a runtime help diagnosis. */
export interface DiagnoseResult {
  scope: {
    kind: HelpScope["kind"];
    reason: HelpScope["reason"];
    label: string | null;
  };
  counts: {
    topics: number;
    instances: number;
    visible: number;
    offscreen: number;
    hidden: number;
  };
  missing: { id: string; count: number }[];
  repeated: { id: string; count: number }[];
  notRendered: string[];
  deprecatedInUse: HelpIssue[];
  issues: HelpIssue[];
}

export interface HelpState {
  open: boolean;
  tab: "page" | "guides";
  mode: "docked" | "floating" | "sheet";
  showBadges: boolean;
  highlightId: string | null;
  highlightIndex: number;
  articleId: string | null;
  query: string;
}

/** @experimental */
export interface WatchSnapshot {
  scope: ScopeState;
  rows: IndexRow[];
  version: number;
}

/** @experimental */
export interface BadgePlacement {
  id: string;
  n: number;
  x: number;
  y: number;
  corner: "top-start" | "top-end" | "bottom-start" | "bottom-end" | "inside";
  crowded: boolean;
}

/**
 * Viewport rectangle in pixels.
 * @experimental
 */
export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** @experimental */
export type InstanceState = "visible" | "offscreen" | "hidden";

/** @experimental */
export interface ControlInstance {
  id: string;
  element: Element;
  rect: Rect;
  clip: Rect | null;
  state: InstanceState;
  virtualized: boolean;
  global: boolean;
  registered: boolean;
}

/** @experimental */
export interface ScanResult {
  instances: ControlInstance[];
}

/** @experimental */
export type IndexRow =
  | {
      kind: "topic";
      id: string;
      n: number;
      entry: HelpEntry | undefined;
      missing: boolean;
      instances: ControlInstance[];
      primary: ControlInstance;
      count: number;
      virtualized: boolean;
      global: boolean;
      state: "visible" | "offscreen";
      depth: number;
      parentId: string | null;
    }
  | {
      kind: "group";
      id: string;
      n: null;
      entry: HelpEntry;
      depth: number;
      parentId: string | null;
    };

/**
 * A help topic row in the index (`kind: "topic"`).
 * @experimental
 */
export type ControlTopic = Extract<IndexRow, { kind: "topic" }>;
