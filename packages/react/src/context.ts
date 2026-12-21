import type {
  ControlTopic,
  HelpArticle,
  HelpEntry,
} from "@drawerhq/docent-core";
import { type Context, createContext, type ReactNode, useContext } from "react";
import type { SnapshotStore } from "./snapshot.js";
import type { FocusRef, HelpAdapter, HelpApi, SessionHandle } from "./types.js";

export interface HelpContextValue {
  api: HelpApi;
  getState: () => HelpApi["state"];
  session: SessionHandle;
  snapshots: SnapshotStore;
  panelId: string;
  panelReady: boolean;
  setPanelReady: (ready: boolean) => void;
  epoch: string;
  prefetch: "idle" | "hover" | "none";
  articles: readonly HelpArticle[];
  entries: readonly HelpEntry[];
  pathname: string;
  globalExpanded: boolean;
  setGlobalExpanded: (open: boolean) => void;
  lookupEntry: (id: string) => HelpEntry | undefined;
  selectTopic: (row: ControlTopic) => void;
  navigate?: (href: string) => void;
  Link?: HelpAdapter["Link"];
  icon?: (name: string) => ReactNode;
  describe: boolean;
  focus: FocusRef;
}

export const HelpContext: Context<HelpContextValue | null> =
  createContext<HelpContextValue | null>(null);

export function useHelpContext(): HelpContextValue {
  const value = useContext(HelpContext);
  if (!value) {
    throw new Error("useHelp must be used within HelpProvider");
  }
  return value;
}
