import type { ReactElement } from "react";
import { logo } from "./logo-paths";

/** The docent mark in the current accent colour. */
export function Mark({ size = 24 }: { size?: number }): ReactElement {
  return (
    <svg
      className="mark"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={logo.face} fill="currentColor" fillOpacity={logo.faceOpacity} />
      <path
        d={logo.outline}
        fill="none"
        stroke="currentColor"
        strokeWidth={logo.strokeWidth}
        strokeLinecap="round"
      />
      <circle {...logo.badge} fill="currentColor" />
      <path d={logo.one} fill="var(--docent-color-accent-text)" />
    </svg>
  );
}
