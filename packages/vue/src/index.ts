import {
  type CreateHelpOptions,
  createHelp,
  defineElements,
  type Help,
} from "@drawerhq/docent-dom";

type HelpState = ReturnType<Help["store"]["getState"]>;

import {
  type App,
  type DefineComponent,
  defineComponent,
  h,
  type InjectionKey,
  inject,
  onScopeDispose,
  type Plugin,
  readonly,
  shallowReactive,
} from "vue";

const docentKey: InjectionKey<Help> = Symbol("docent");

/** Store state plus the actions an app calls. */
export interface DocentApi {
  readonly state: Readonly<HelpState>;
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

/**
 * Vue plugin. `app.use(createDocent({ content, articles, adapter }))` calls
 * `createHelp` and `defineElements` from `@drawerhq/docent-dom` and provides
 * the instance.
 *
 * Single-file components that write the `<docent-*>` tags in a template must
 * set `compilerOptions.isCustomElement` to
 * `(tag) => tag.startsWith("docent-")`. The components below call `h()` with
 * those tag names, so they do not need the compiler option.
 */
export function createDocent(options: CreateHelpOptions): Plugin {
  return {
    install(app: App): void {
      const help = createHelp(options);
      defineElements(help);
      app.provide(docentKey, help);
      const unmount = app.unmount.bind(app);
      app.unmount = () => {
        help.destroy();
        unmount();
      };
    },
  };
}

/** Live store state and actions. Unsubscribes when the scope is disposed. */
export function useDocent(): DocentApi {
  const help = inject(docentKey);
  if (!help) {
    throw new Error("useDocent must be used within createDocent");
  }
  const state = shallowReactive({ ...help.store.getState() });
  const stop = help.store.subscribe(() => {
    Object.assign(state, help.store.getState());
  });
  onScopeDispose(stop);
  return {
    state: readonly(state),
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

function shell(tag: string, names: readonly string[]): DefineComponent {
  const props: Record<string, { type: StringConstructor }> = {};
  for (const name of names) {
    props[name] = { type: String };
  }
  return defineComponent({
    name: tag,
    inheritAttrs: false,
    props,
    setup(received, { slots }) {
      return () => {
        const attrs: Record<string, string> = {};
        for (const name of names) {
          const value: unknown = Reflect.get(received, name);
          if (typeof value === "string") attrs[name] = value;
        }
        return h(tag, attrs, slots.default?.());
      };
    },
  });
}

export const DocentButton: DefineComponent = shell("docent-button", ["class"]);
export const DocentPanel: DefineComponent = shell("docent-panel", [
  "class",
  "mode",
]);
export const DocentOverlay: DefineComponent = shell("docent-overlay", [
  "class",
]);
/** @experimental */
export const DocentLink: DefineComponent = shell("docent-link", [
  "class",
  "article",
  "topic",
]);
