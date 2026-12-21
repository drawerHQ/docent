import type { HelpView } from "./types.js";

export interface SnapshotStore {
  get: () => HelpView | null;
  publish: (view: HelpView | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createSnapshotStore(): SnapshotStore {
  let view: HelpView | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => view,
    publish(next: HelpView | null) {
      if (next === view) return;
      view = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
