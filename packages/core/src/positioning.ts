import type { BadgePlacement, IndexRow, Rect } from "./types.js";

export type { BadgePlacement };

type Corner = BadgePlacement["corner"];

interface PlacedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function overlapArea(a: PlacedRect, b: PlacedRect, gap: number): number {
  const left = Math.max(a.left, b.left - gap);
  const top = Math.max(a.top, b.top - gap);
  const right = Math.min(a.left + a.width, b.left + b.width + gap);
  const bottom = Math.min(a.top + a.height, b.top + b.height + gap);
  const w = right - left;
  const h = bottom - top;
  if (w <= 0 || h <= 0) {
    return 0;
  }
  return w * h;
}

function overlaps(a: PlacedRect, b: PlacedRect, gap: number): boolean {
  return overlapArea(a, b, gap) > 0;
}

function expandRect(r: Rect, by: number): Rect {
  return {
    left: r.left - by,
    top: r.top - by,
    width: r.width + 2 * by,
    height: r.height + 2 * by,
  };
}

function viewport(): Rect {
  if (typeof window === "undefined") {
    return { top: 0, left: 0, width: 0, height: 0 };
  }
  return {
    top: 0,
    left: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

function hostUsesViewportCoords(host: Element): boolean {
  if (typeof document === "undefined") {
    return true;
  }
  const html = host as HTMLElement;
  if (
    html.matches?.(":popover-open") ||
    html.getAttribute("popover") !== null
  ) {
    return true;
  }
  const style = getComputedStyle(html);
  if (style.position !== "fixed") {
    return false;
  }
  let node: Element | null = html.parentElement;
  while (node && node !== document.documentElement) {
    const s = getComputedStyle(node);
    if (
      s.transform !== "none" ||
      s.translate !== "none" ||
      s.rotate !== "none" ||
      s.scale !== "none" ||
      s.perspective !== "none" ||
      s.filter !== "none"
    ) {
      return false;
    }
    node = node.parentElement;
  }
  return true;
}

/**
 * Converts a viewport point into the host overlay's coordinate space.
 * @internal Not covered by semver.
 */
export function toHostSpace(
  point: { x: number; y: number },
  host: Element,
): { x: number; y: number } {
  if (hostUsesViewportCoords(host)) {
    return point;
  }
  const rect = host.getBoundingClientRect();
  const html = host as HTMLElement;
  const scaleX = html.offsetWidth > 0 ? rect.width / html.offsetWidth : 1;
  const scaleY = html.offsetHeight > 0 ? rect.height / html.offsetHeight : 1;
  return {
    x: (point.x - rect.left) / scaleX,
    y: (point.y - rect.top) / scaleY,
  };
}

function candidateCenters(
  clip: Rect,
  size: number,
  direction: "ltr" | "rtl",
): { corner: Corner; cx: number; cy: number }[] {
  const startX = direction === "rtl" ? clip.left + clip.width : clip.left;
  const endX = direction === "rtl" ? clip.left : clip.left + clip.width;
  const top = clip.top;
  const bottom = clip.top + clip.height;
  const insideX =
    direction === "rtl"
      ? clip.left + clip.width - size / 2
      : clip.left + size / 2;
  return [
    { corner: "top-start", cx: startX, cy: top },
    { corner: "top-end", cx: endX, cy: top },
    { corner: "bottom-start", cx: startX, cy: bottom },
    { corner: "bottom-end", cx: endX, cy: bottom },
    { corner: "inside", cx: insideX, cy: top + size / 2 },
  ];
}

function badgeBox(cx: number, cy: number, size: number): PlacedRect {
  return {
    left: cx - size / 2,
    top: cy - size / 2,
    width: size,
    height: size,
  };
}

function validCandidate(
  clip: Rect,
  size: number,
  cx: number,
  cy: number,
  vp: Rect,
  exclude: readonly Rect[] = [],
): boolean {
  const expanded = expandRect(clip, size / 2);
  if (
    cx < expanded.left ||
    cx > expanded.left + expanded.width ||
    cy < expanded.top ||
    cy > expanded.top + expanded.height
  ) {
    return false;
  }
  const box = badgeBox(cx, cy, size);
  return (
    box.left >= vp.left &&
    box.top >= vp.top &&
    box.left + box.width <= vp.left + vp.width &&
    box.top + box.height <= vp.top + vp.height &&
    !exclude.some((area) => overlaps(area, box, 0))
  );
}

/**
 * Places numbered badges for visible topic rows without writing to the DOM.
 * `occupied` boxes are taken already, so badges avoid them where they can.
 * No badge goes on an `exclude` area, such as docent's own panel over the
 * page; a badge with no corner left is not placed. Both are in viewport space.
 * @internal Not covered by semver.
 */
export function placeBadges(
  rows: IndexRow[],
  options: {
    host: Element;
    size?: number;
    gap?: number;
    direction?: "ltr" | "rtl";
    occupied?: readonly Rect[];
    exclude?: readonly Rect[];
  },
): BadgePlacement[] {
  const size = options.size ?? 24;
  const gap = options.gap ?? 4;
  const direction = options.direction ?? "ltr";
  const exclude = options.exclude ?? [];
  const vp = viewport();
  const placed: PlacedRect[] = [...(options.occupied ?? [])];
  const out: BadgePlacement[] = [];

  for (const row of rows) {
    if (row.kind !== "topic" || row.primary.state !== "visible") {
      continue;
    }
    const clip = row.primary.clip;
    if (!clip) {
      continue;
    }
    const candidates = candidateCenters(clip, size, direction);
    let chosen: { corner: Corner; cx: number; cy: number } | null = null;
    let crowded = false;

    for (const cand of candidates) {
      if (!validCandidate(clip, size, cand.cx, cand.cy, vp, exclude)) {
        continue;
      }
      const box = badgeBox(cand.cx, cand.cy, size);
      if (!placed.some((p) => overlaps(p, box, gap))) {
        chosen = cand;
        break;
      }
    }

    if (!chosen) {
      let best: { cand: (typeof candidates)[0]; area: number } | null = null;
      for (const cand of candidates) {
        if (!validCandidate(clip, size, cand.cx, cand.cy, vp, exclude)) {
          continue;
        }
        const box = badgeBox(cand.cx, cand.cy, size);
        let area = 0;
        for (const p of placed) {
          area += overlapArea(p, box, gap);
        }
        if (!best || area < best.area) {
          best = { cand, area };
        }
      }
      if (best) {
        chosen = best.cand;
        crowded = true;
      }
    }

    if (!chosen) {
      continue;
    }

    const topLeft = toHostSpace(
      { x: chosen.cx - size / 2, y: chosen.cy - size / 2 },
      options.host,
    );
    const box = badgeBox(chosen.cx, chosen.cy, size);
    placed.push(box);
    out.push({
      id: row.id,
      n: row.n,
      x: topLeft.x,
      y: topLeft.y,
      corner: chosen.corner,
      crowded,
    });
  }

  return out;
}
