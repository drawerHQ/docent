/**
 * The docent mark: a numbered badge pinned to the corner of a control.
 * Drawn on a 24-unit grid. The outline stops short of the badge, so the
 * gap shows whatever is behind the mark and needs no knockout colour.
 */
export const logo = {
  /** The control's tinted face, cut around the badge. */
  face: "M15.7 7H18.5A4 4 0 0 1 22.5 11V18.5A4 4 0 0 1 18.5 22.5H11A4 4 0 0 1 7 18.5V15.7A7.8 7.8 0 0 0 15.7 7z",
  /** The control's outline, open where the badge sits. */
  outline:
    "M15.7 7H18.5A4 4 0 0 1 22.5 11V18.5A4 4 0 0 1 18.5 22.5H11A4 4 0 0 1 7 18.5V15.7",
  /** The "1" inside the badge. */
  one: "M9.5 4.5H8.2L6 6v1.5l2.1-1.35V11.5h1.4z",
  badge: { cx: 8, cy: 8, r: 6.2 },
  faceOpacity: 0.18,
  strokeWidth: 2.2,
} as const;
