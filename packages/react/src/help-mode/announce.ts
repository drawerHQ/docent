import { useCallback, useEffect, useRef } from "react";

const ANNOUNCE_MS = 400;

/**
 * Debounced polite announcer. The newest message wins; the region starts empty.
 * The ref is structural: `RefObject<HTMLDivElement | null>` is not a div ref on React 18.
 */
export function useAnnouncer(): {
  ref: { current: HTMLDivElement | null };
  announce: (message: string) => void;
} {
  const region = useRef<HTMLDivElement | null>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);
  const announce = useCallback((message: string) => {
    pending.current = message;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      const el = region.current;
      const next = pending.current;
      pending.current = null;
      if (!el || next === null) return;
      el.textContent = next;
    }, ANNOUNCE_MS);
  }, []);
  return { ref: region, announce };
}
