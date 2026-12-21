import type { ControlTopic, HelpState } from "./types.js";

export type { HelpState };

export interface HelpStore {
  getState(): HelpState;
  setState(
    partial: Partial<HelpState> | ((state: HelpState) => Partial<HelpState>),
  ): void;
  subscribe(listener: () => void): () => void;
  open(): void;
  close(): void;
  toggle(): void;
  setTab(tab: HelpState["tab"]): void;
  setMode(mode: HelpState["mode"]): void;
  toggleBadges(): void;
  openArticle(id: string | null): void;
  setQuery(query: string): void;
  clearHighlight(): void;
  selectTopic(row: ControlTopic): void;
}

const defaultState = (): HelpState =>
  Object.freeze({
    open: false,
    tab: "page",
    mode: "docked",
    showBadges: true,
    highlightId: null,
    highlightIndex: 0,
    articleId: null,
    query: "",
  });

/**
 * Framework-free help UI state for adapters to wrap.
 * @internal Not covered by semver.
 */
export function createHelpStore(initial?: Partial<HelpState>): HelpStore {
  let state: HelpState = Object.freeze({
    ...defaultState(),
    ...initial,
  });
  const listeners = new Set<() => void>();

  const commit = (next: HelpState): void => {
    state = Object.freeze(next);
    for (const listener of listeners) {
      listener();
    }
  };

  const patch = (partial: Partial<HelpState>): void => {
    const keys = Object.keys(partial) as (keyof HelpState)[];
    let changed = false;
    for (const key of keys) {
      if (state[key] !== partial[key]) {
        changed = true;
        break;
      }
    }
    if (!changed) {
      return;
    }
    commit({ ...state, ...partial });
  };

  return {
    getState: () => state,
    setState(partialOrFn) {
      const partial =
        typeof partialOrFn === "function" ? partialOrFn(state) : partialOrFn;
      patch(partial);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    open() {
      patch({ open: true });
    },
    close() {
      patch({
        open: false,
        highlightId: null,
        highlightIndex: 0,
      });
    },
    toggle() {
      if (state.open) {
        this.close();
      } else {
        this.open();
      }
    },
    setTab(tab) {
      patch({ tab });
    },
    setMode(mode) {
      patch({ mode });
    },
    toggleBadges() {
      patch({ showBadges: !state.showBadges });
    },
    openArticle(id) {
      patch({ articleId: id });
    },
    setQuery(query) {
      patch({ query });
    },
    clearHighlight() {
      patch({ highlightId: null, highlightIndex: 0 });
    },
    selectTopic(row) {
      if (row.id !== state.highlightId) {
        const firstVisible = row.instances.findIndex(
          (i) => i.state === "visible",
        );
        patch({
          highlightId: row.id,
          highlightIndex: Math.max(firstVisible, 0),
        });
        return;
      }
      const next = (state.highlightIndex + 1) % row.instances.length;
      patch({ highlightIndex: next });
    },
  };
}
