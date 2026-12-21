import {
  type BadgePlacement,
  type IndexRow,
  placeBadges,
  type Rect,
  toHostSpace,
} from "@drawerhq/docent-core";

type Corner = BadgePlacement["corner"];

interface PlacedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Places badges, treating `obstacle` as an already-placed box in viewport space. */
export function placeBadgesClearOf(
  rows: readonly IndexRow[],
  options: {
    host: Element;
    size?: number;
    gap?: number;
    direction?: "ltr" | "rtl";
  },
  obstacle: Rect | null,
): BadgePlacement[] {
  if (!obstacle || obstacle.width <= 0 || obstacle.height <= 0) {
    return placeBadges([...rows], options);
  }
  const size = options.size ?? 24;
  const gap = options.gap ?? 4;
  const direction = options.direction ?? "ltr";
  const vp = viewport();
  const placed: PlacedRect[] = [
    {
      left: obstacle.left,
      top: obstacle.top,
      width: obstacle.width,
      height: obstacle.height,
    },
  ];
  const out: BadgePlacement[] = [];

  for (const row of rows) {
    if (row.kind !== "topic" || row.primary.state !== "visible") continue;
    const clip = row.primary.clip;
    if (!clip) continue;
    const candidates = candidateCenters(clip, size, direction);
    let chosen: { corner: Corner; cx: number; cy: number } | null = null;
    let crowded = false;

    for (const cand of candidates) {
      if (!validCandidate(clip, size, cand.cx, cand.cy, vp)) continue;
      const box = badgeBox(cand.cx, cand.cy, size);
      if (!placed.some((item) => overlaps(item, box, gap))) {
        chosen = cand;
        break;
      }
    }

    if (!chosen) {
      let best: { cand: (typeof candidates)[0]; area: number } | null = null;
      for (const cand of candidates) {
        if (!validCandidate(clip, size, cand.cx, cand.cy, vp)) continue;
        const box = badgeBox(cand.cx, cand.cy, size);
        let area = 0;
        for (const item of placed) area += overlapArea(item, box, gap);
        if (!best || area < best.area) best = { cand, area };
      }
      if (best) {
        chosen = best.cand;
        crowded = true;
      }
    }

    if (!chosen) continue;
    const topLeft = toHostSpace(
      { x: chosen.cx - size / 2, y: chosen.cy - size / 2 },
      options.host,
    );
    placed.push(badgeBox(chosen.cx, chosen.cy, size));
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

function overlapArea(a: PlacedRect, b: PlacedRect, gap: number): number {
  const left = Math.max(a.left, b.left - gap);
  const top = Math.max(a.top, b.top - gap);
  const right = Math.min(a.left + a.width, b.left + b.width + gap);
  const bottom = Math.min(a.top + a.height, b.top + b.height + gap);
  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) return 0;
  return width * height;
}

function overlaps(a: PlacedRect, b: PlacedRect, gap: number): boolean {
  return overlapArea(a, b, gap) > 0;
}

function expandRect(rect: Rect, by: number): Rect {
  return {
    left: rect.left - by,
    top: rect.top - by,
    width: rect.width + 2 * by,
    height: rect.height + 2 * by,
  };
}

function viewport(): Rect {
  return {
    top: 0,
    left: 0,
    width: window.innerWidth,
    height: window.innerHeight,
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
    box.top + box.height <= vp.top + vp.height
  );
}
