import type { ReactElement } from "react";
import { logo } from "./logo-paths";

/** The dark-theme accent, as the site uses it. */
const mint = "#80dfbd";

export function OgCard({
  title,
  detail,
}: {
  title: string;
  detail: string;
}): ReactElement {
  const titleSize = title.length > 42 ? 48 : 68;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#101816",
        color: "#f2f2f2",
        padding: "72px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <svg
          width="56"
          height="56"
          viewBox="0 0 24 24"
          role="img"
          aria-label="docent"
        >
          {/* No <title>: the image renderer draws it as visible text. */}
          <path d={logo.face} fill={mint} fillOpacity={logo.faceOpacity} />
          <path
            d={logo.outline}
            fill="none"
            stroke={mint}
            strokeWidth={logo.strokeWidth}
            strokeLinecap="round"
          />
          <circle {...logo.badge} fill={mint} />
          <path d={logo.one} fill="#10221e" />
        </svg>
        <div style={{ display: "flex", marginLeft: "20px", fontSize: "32px" }}>
          docent
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            fontSize: `${titleSize}px`,
            lineHeight: 1.15,
            letterSpacing: "-0.03em",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "24px",
            fontSize: "28px",
            color: "#b0b0b0",
            lineHeight: 1.35,
          }}
        >
          {detail}
        </div>
      </div>
    </div>
  );
}
