import {
  articlesForRoute,
  type HelpArticle,
  type HelpEntry,
  type HelpStore,
  type WatchSnapshot,
} from "@drawerhq/docent-core";

/** One tagged control, described only with registry text. */
export interface ScreenControl {
  readonly id: string;
  readonly n: number;
  readonly title: string;
  readonly summary: string;
  readonly description?: string;
  readonly state: "visible" | "offscreen";
  readonly count: number;
  /** Title of the parent entry, when the control has one. */
  readonly group: string | null;
}

/** What a host assistant is allowed to know about the current screen. */
export interface ScreenContext {
  readonly route: string | null;
  readonly scope: {
    readonly kind: "page" | "dialog" | "popover";
    readonly modal: boolean;
    readonly label: string | null;
  };
  readonly controls: readonly ScreenControl[];
  readonly articles: readonly {
    readonly id: string;
    readonly title: string;
    readonly summary: string;
  }[];
}

export interface ScreenContextOptions {
  readonly snapshot: WatchSnapshot;
  readonly lookup: (id: string) => HelpEntry | undefined;
  readonly articles?: readonly HelpArticle[];
  readonly pathname?: string;
  /** Include controls that are scrolled out of view. Defaults to true. */
  readonly includeOffscreen?: boolean;
}

export interface PromptTextOptions {
  /** How many controls to include. Defaults to 100. */
  readonly maxControls?: number;
}

const DEFAULT_MAX_CONTROLS = 100;

/**
 * Builds screen context from a watcher snapshot.
 * Text comes only from registry entries, articles, and the scope label.
 */
export function getScreenContext(options: ScreenContextOptions): ScreenContext {
  const includeOffscreen = options.includeOffscreen !== false;
  const active = options.snapshot.scope.active;
  const controls: ScreenControl[] = [];
  for (const row of options.snapshot.rows) {
    if (row.kind !== "topic") continue;
    if (!includeOffscreen && row.state === "offscreen") continue;
    const entry = options.lookup(row.id);
    if (!entry) continue;
    const parentTitle =
      row.parentId === null
        ? null
        : (options.lookup(row.parentId)?.title ?? null);
    const control: ScreenControl = {
      id: entry.id,
      n: row.n,
      title: entry.title,
      summary: entry.summary,
      state: row.state,
      count: row.count,
      group: parentTitle,
    };
    if (entry.description !== undefined && entry.description.length > 0) {
      controls.push({ ...control, description: entry.description });
    } else {
      controls.push(control);
    }
  }

  const articles = articlesForRoute(
    options.articles ?? [],
    options.pathname ?? "",
  );
  return {
    route: options.pathname ?? null,
    scope: {
      kind: active.kind,
      modal: active.modal,
      label: active.label,
    },
    controls,
    articles: articles.map((article) => ({
      id: article.id,
      title: article.title,
      summary: article.summary,
    })),
  };
}

/** Compact Markdown a host can pass to its own assistant. */
export function toPromptText(
  context: ScreenContext,
  options?: PromptTextOptions,
): string {
  const maxControls = options?.maxControls ?? DEFAULT_MAX_CONTROLS;
  const shown = context.controls.slice(0, Math.max(0, maxControls));
  const omitted = context.controls.length - shown.length;
  const controlLines =
    shown.length === 0
      ? ["(none)"]
      : shown.map((control) => controlBlock(control));
  if (omitted > 0) {
    const noun = omitted === 1 ? "control" : "controls";
    controlLines.push(`… ${String(omitted)} more ${noun} omitted.`);
  }
  const articleLines =
    context.articles.length === 0
      ? ["(none)"]
      : context.articles.map(
          (article) =>
            `- ${article.id} — ${article.title} — ${article.summary}`,
        );
  return [
    `Route: ${context.route ?? "none"}`,
    scopeLine(context.scope),
    "",
    "Controls:",
    ...controlLines,
    "",
    "Articles:",
    ...articleLines,
  ].join("\n");
}

/**
 * Opens help and selects the topic with this id.
 * Returns false when `id` is empty.
 * Calls `selectTopic` when the help object has one, so `select-topic` fires.
 * Otherwise sets the highlight on `store`.
 */
export function highlightById(
  help: {
    readonly selectTopic?: (id: string) => void;
    readonly store?: HelpStore;
  },
  id: string,
): boolean {
  if (id.length === 0) return false;
  if (typeof help.selectTopic === "function") {
    help.selectTopic(id);
    return true;
  }
  if (!help.store) return false;
  help.store.open();
  help.store.setState({
    tab: "page",
    highlightId: id,
    highlightIndex: 0,
  });
  const state = help.store.getState();
  return state.open && state.highlightId === id;
}

function scopeLine(scope: ScreenContext["scope"]): string {
  const modal = scope.modal ? " modal" : "";
  const label = scope.label === null ? "" : ` "${scope.label}"`;
  return `Scope: ${scope.kind}${modal}${label}`;
}

function controlBlock(control: ScreenControl): string {
  const group = control.group === null ? "" : ` [${control.group}]`;
  const lines = [
    `${String(control.n)}. ${control.id} — ${control.title} (${control.state}, count ${String(control.count)})${group}`,
    `   ${control.summary}`,
  ];
  if (control.description !== undefined) {
    lines.push(`   ${control.description}`);
  }
  return lines.join("\n");
}
