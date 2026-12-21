import {
  type CreateHelpOptions,
  createHelp,
  defineElements,
  type Help,
} from "@drawerhq/docent-dom";

type HelpState = ReturnType<Help["store"]["getState"]>;

import { getContext, onDestroy, setContext } from "svelte";

const KEY = Symbol();

/** Store state plus the actions an app calls. */
export interface DocentApi {
  readonly state: HelpState;
  open: () => void;
  close: () => void;
  toggle: () => void;
  selectTopic: (id: string) => void;
  openArticle: (id: string | null) => void;
  setTab: (tab: HelpState["tab"]) => void;
  setMode: (mode: HelpState["mode"]) => void;
  toggleBadges: () => void;
  setQuery: (query: string) => void;
  clearHighlight: () => void;
  getScreenSnapshot: Help["getScreenSnapshot"];
}

/** Call from a root layout. Creates the help instance and stores it in context. */
export function setDocent(options: CreateHelpOptions): void {
  const help = createHelp(options);
  defineElements(help);
  setContext(KEY, help);
  onDestroy(() => {
    help.destroy();
  });
}

/** Reactive store state and actions. Unsubscribes when the component is destroyed. */
export function getDocent(): DocentApi {
  const help = getContext<Help | undefined>(KEY);
  if (!help) {
    throw new Error("getDocent() outside setDocent()");
  }
  const state = $state({ ...help.store.getState() });
  const stop = help.store.subscribe(() => {
    Object.assign(state, help.store.getState());
  });
  onDestroy(stop);
  return {
    state,
    open: help.open,
    close: help.close,
    toggle: help.toggle,
    selectTopic: help.selectTopic,
    openArticle: help.openArticle,
    setTab: help.store.setTab,
    setMode: help.setMode,
    toggleBadges: help.store.toggleBadges,
    setQuery: help.store.setQuery,
    clearHighlight: help.store.clearHighlight,
    getScreenSnapshot: help.getScreenSnapshot,
  };
}
