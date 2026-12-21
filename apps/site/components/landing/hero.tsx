import type { ReactElement } from "react";
import {
  LuAccessibility,
  LuArrowRight,
  LuFeather,
  LuShieldCheck,
  LuSquareTerminal,
} from "react-icons/lu";
import { site } from "@/lib/site";
import { bundleSizes, formatKb } from "@/lib/sizes";

export function Hero(): ReactElement {
  const always = bundleSizes().find(
    (row) => row.name === "react: always loaded",
  );
  if (!always) throw new Error("size report is missing react: always loaded");
  const proof = [
    { Icon: LuFeather, text: `${formatKb(always.size)} until Help` },
    { Icon: LuShieldCheck, text: "No telemetry" },
    { Icon: LuAccessibility, text: "Aims at WCAG 2.2 AA" },
  ];
  return (
    <section className="hero" aria-labelledby="hero-title">
      <p className="eyebrow">
        <a href={site.github} data-help="site.hero.github">
          Open source on GitHub <span aria-hidden="true">·</span> {site.licence}
        </a>
      </p>
      <h1 id="hero-title">
        In-app help, <em>right on cue.</em>
      </h1>
      <p className="lede">
        Tag the controls in your app. Press Help, and docent numbers every
        control on the screen, with its help text beside it. Open a dialog and
        the index follows.
      </p>
      <p className="cta-row">
        <a className="btn btn-primary" href="/docs" data-help="site.hero.docs">
          Read the docs <LuArrowRight aria-hidden />
        </a>
        <a className="btn" href="/play" data-help="site.hero.play">
          <LuSquareTerminal aria-hidden /> Playground
        </a>
      </p>
      <ul className="proof">
        {proof.map(({ Icon, text }) => (
          <li key={text}>
            <Icon aria-hidden />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
