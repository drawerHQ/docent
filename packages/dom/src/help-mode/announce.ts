const ANNOUNCE_MS = 400;

/** Debounced polite announcer. The newest message wins; the region starts empty. */
export function createAnnouncer(region: () => HTMLElement | null): {
  announce: (message: string) => void;
  dispose: () => void;
} {
  let pending: string | null = null;
  let timer: number | null = null;
  return {
    announce(message: string) {
      pending = message;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        const el = region();
        const next = pending;
        pending = null;
        if (!el || next === null) return;
        el.textContent = next;
      }, ANNOUNCE_MS);
    },
    dispose() {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
    },
  };
}
