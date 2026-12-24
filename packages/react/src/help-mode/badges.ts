import {
  type BadgePlacement,
  type IndexRow,
  placeBadges,
  type Rect,
} from "@drawerhq/docent-core";

/**
 * Places badges clear of `obstacle` (the in-dialog scope index). With
 * `offPanel`, no badge goes on docent's own panel: a page control under the
 * panel is hidden by it, and its badge would sit on the panel's controls.
 */
export function placeBadgesClearOf(
  rows: readonly IndexRow[],
  options: {
    host: Element;
    size?: number;
    gap?: number;
    direction?: "ltr" | "rtl";
  },
  obstacle: Rect | null,
  offPanel = false,
): BadgePlacement[] {
  const exclude: Rect[] = [];
  if (offPanel) {
    for (const panel of options.host.ownerDocument.querySelectorAll(
      "[data-docent-part='panel']",
    )) {
      const { left, top, width, height } = panel.getBoundingClientRect();
      if (width > 0 && height > 0) exclude.push({ left, top, width, height });
    }
  }
  return placeBadges([...rows], {
    ...options,
    occupied:
      obstacle && obstacle.width > 0 && obstacle.height > 0 ? [obstacle] : [],
    exclude,
  });
}

/**
 * Re-renders badges when docent's panel appears, moves on screen or changes
 * size, so no badge is left on it. Call `sync` after each paint.
 */
export function watchPanels(
  doc: Document,
  onChange: () => void,
): { sync(): void; stop(): void } {
  const resize = new ResizeObserver(onChange);
  const seen = new IntersectionObserver(onChange);
  return {
    sync() {
      for (const panel of doc.querySelectorAll("[data-docent-part='panel']")) {
        resize.observe(panel);
        seen.observe(panel);
      }
    },
    stop() {
      resize.disconnect();
      seen.disconnect();
    },
  };
}

export function sameRect(left: Rect | null, right: Rect | null): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return (
    Math.abs(left.left - right.left) < 0.5 &&
    Math.abs(left.top - right.top) < 0.5 &&
    Math.abs(left.width - right.width) < 0.5 &&
    Math.abs(left.height - right.height) < 0.5
  );
}
