import {
  type ReactElement,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { type HelpContextValue, useHelpContext } from "./context.js";
import { loadHelpMode } from "./load.js";
import type {
  HelpModeModule,
  HelpOverlayProps,
  HelpPanelProps,
} from "./types.js";

function useHelpModule(open: boolean): HelpModeModule | null {
  const [mod, setMod] = useState<HelpModeModule | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    void loadHelpMode().then((loaded) => {
      if (live) setMod(loaded);
    });
    return () => {
      live = false;
    };
  }, [open]);
  return mod;
}

function useHelpSession(
  open: boolean,
  mod: HelpModeModule | null,
  ctx: HelpContextValue,
): void {
  const { session, epoch } = ctx;
  useEffect(() => {
    if (!open || !mod) return;
    session.current.doc = document;
    return mod.retainSession(session, epoch);
  }, [open, mod, session, epoch]);
}

export function HelpPanel({ className }: HelpPanelProps): ReactElement | null {
  const ctx = useHelpContext();
  const open = ctx.api.state.open;
  const mod = useHelpModule(open);
  useHelpSession(open, mod, ctx);
  const { focus } = ctx;
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const apply = () => {
      const gate = focus.current;
      if (gate.explicit) return;
      gate.store.setMode(query.matches ? "sheet" : "docked");
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [focus]);
  const view = useSyncExternalStore(
    ctx.snapshots.subscribe,
    ctx.snapshots.get,
    ctx.snapshots.get,
  );
  if (!open || !mod) return null;
  return (
    <mod.HelpPanelView
      className={className}
      panelId={ctx.panelId}
      view={view}
      state={ctx.api.state}
      t={ctx.api.t}
      direction={ctx.api.direction}
      getState={ctx.getState}
      selectTopic={ctx.selectTopic}
      close={ctx.api.close}
      toggleBadges={ctx.api.toggleBadges}
      onMounted={ctx.setPanelReady}
      session={sessionOf(ctx)}
      focus={ctx.focus}
    />
  );
}

export function HelpOverlay({
  className,
}: HelpOverlayProps): ReactElement | null {
  const ctx = useHelpContext();
  const open = ctx.api.state.open;
  const mod = useHelpModule(open);
  useHelpSession(open, mod, ctx);
  const view = useSyncExternalStore(
    ctx.snapshots.subscribe,
    ctx.snapshots.get,
    ctx.snapshots.get,
  );
  if (!open || !mod) return null;
  return (
    <mod.HelpOverlayView
      className={className}
      view={view}
      state={ctx.api.state}
      t={ctx.api.t}
      direction={ctx.api.direction}
      getState={ctx.getState}
      selectTopic={ctx.selectTopic}
      session={sessionOf(ctx)}
      describe={ctx.describe}
      focus={ctx.focus}
    />
  );
}

function sessionOf(ctx: HelpContextValue) {
  return {
    articles: ctx.articles,
    entries: ctx.entries,
    pathname: ctx.pathname,
    globalExpanded: ctx.globalExpanded,
    setGlobalExpanded: ctx.setGlobalExpanded,
    setTab: ctx.api.setTab,
    openArticle: ctx.api.openArticle,
    setQuery: ctx.api.setQuery,
    navigate: ctx.navigate,
    Link: ctx.Link,
    icon: ctx.icon,
  };
}
