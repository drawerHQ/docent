import { useSyncExternalStore } from "react";

let hoverId: string | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function setHover(id: string | null): void {
  if (hoverId === id) return;
  hoverId = id;
  emit();
}

export function clearHover(): void {
  setHover(null);
}

export function useHoverId(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => hoverId,
    () => null,
  );
}
