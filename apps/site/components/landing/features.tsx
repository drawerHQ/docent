import type { ReactElement } from "react";
import {
  LuAccessibility,
  LuBot,
  LuCodeXml,
  LuLayers,
  LuListOrdered,
  LuMousePointerClick,
  LuPanelsTopLeft,
  LuShieldCheck,
} from "react-icons/lu";
import { bundleSizes, formatKb, type NamedSize } from "@/lib/sizes";

const highlights = [
  {
    Icon: LuListOrdered,
    title: "A live index of the screen",
    body: "Press Help and every tagged control gets a number, with its help text in a panel beside it. Pick a row to jump to its control.",
    href: "/docs/concepts/visibility",
  },
  {
    Icon: LuPanelsTopLeft,
    title: "Follows dialogs and drawers",
    body: "Open a dialog and the index switches to the controls inside it. Close it and the page index comes back. Native dialog, Radix, React Aria, MUI, and more.",
    href: "/docs/concepts/scopes",
  },
  {
    Icon: LuCodeXml,
    title: "Help text lives in your code",
    body: "Ids sit on the controls and text sits in a registry file, so both change in the same pull request. docent check fails CI on a tag with no text.",
    href: "/docs/cli",
  },
];

const more = [
  {
    Icon: LuMousePointerClick,
    title: "The app stays usable",
    body: "Help is an overlay, not a lock. People keep typing and clicking with the numbers up.",
  },
  {
    Icon: LuLayers,
    title: "Repeated controls",
    body: "Four Mark buttons on a toolbar show as one row marked ×4. A virtual table says how many rows are rendered.",
  },
  {
    Icon: LuBot,
    title: "Screen context for your assistant",
    body: "Hand your own AI assistant a summary of the current screen, built from registry text, and let it highlight a control by id.",
  },
  {
    Icon: LuShieldCheck,
    title: "Private by default",
    body: "No network requests beyond its own code-split chunk, unless you configure a remote provider. No telemetry, no storage.",
  },
  {
    Icon: LuAccessibility,
    title: "Accessible",
    body: "Aims at WCAG 2.2 AA: keyboard paths, screen-reader labels, and forced colours. The docs say what is still untested.",
  },
];

function find(rows: NamedSize[], name: string): NamedSize {
  const row = rows.find((item) => item.name === name);
  if (!row) throw new Error(`size report is missing ${name}`);
  return row;
}

function Sizes(): ReactElement {
  const rows = bundleSizes();
  const always = find(rows, "react: always loaded");
  const helpMode = find(rows, "react: help mode");
  const theme = find(rows, "theme");
  return (
    <div className="sizes">
      <div className="size-hero">
        <p className="size-figure">
          <strong>{formatKb(always.size)}</strong>
          <span>until someone presses Help</span>
        </p>
        <p className="size-text">
          The rest of help mode ({formatKb(helpMode.size - always.size)} more
          with React) loads the first time Help is pressed. The theme is{" "}
          {formatKb(theme.size)}. All sizes are Brotli, measured at build.
        </p>
      </div>
      <details className="size-report">
        <summary>Full size report ({rows.length} entries)</summary>
        <dl className="size-grid">
          {rows.map((row) => (
            <div key={row.name}>
              <dt title={row.name}>{row.name}</dt>
              <dd>{formatKb(row.size)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}

export function Features(): ReactElement {
  return (
    <section aria-labelledby="features-title">
      <h2 id="features-title">Features</h2>
      <ul className="feature-highlights">
        {highlights.map((feature) => (
          <li key={feature.title}>
            <feature.Icon aria-hidden size={26} />
            <h3>{feature.title}</h3>
            <p>{feature.body}</p>
            <a href={feature.href}>
              Read more<span className="sr-only"> about {feature.title}</span>
            </a>
          </li>
        ))}
      </ul>
      <ul className="feature-list">
        {more.map((feature) => (
          <li key={feature.title}>
            <feature.Icon aria-hidden size={20} />
            <div>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </div>
          </li>
        ))}
      </ul>
      <Sizes />
    </section>
  );
}
