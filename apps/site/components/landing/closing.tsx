"use client";

import { HelpButton } from "@drawerhq/docent-react";
import type { ReactElement } from "react";
import { LuArrowRight, LuCircleHelp } from "react-icons/lu";
import { frameworks } from "@/lib/site";
import { Install } from "./install";

export function Closing(): ReactElement {
  return (
    <section className="closing" aria-labelledby="closing-title">
      <div className="closing-text">
        <h2 id="closing-title">Try it on this page</h2>
        <p>
          Every page of this site is tagged with docent. Press Help to see the
          index for this one, then pick your framework and start.
        </p>
        <p className="cta-row">
          <span className="closing-help" data-help="site.closing.help">
            <HelpButton>
              <LuCircleHelp aria-hidden size={18} />
              Help
            </HelpButton>
          </span>
          <a
            className="btn"
            href="/docs/quickstart/react"
            data-help="site.closing.quickstart"
          >
            Quickstart <LuArrowRight aria-hidden />
          </a>
        </p>
        <p className="closing-frameworks">
          Quickstarts:{" "}
          {frameworks.map((framework, index) => (
            <span key={framework.name}>
              {index > 0 ? ", " : null}
              <a href={`/docs/quickstart/${framework.name}`}>
                {framework.label}
              </a>
            </span>
          ))}
        </p>
      </div>
      <Install className="closing-install" />
    </section>
  );
}
