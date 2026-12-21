"use client";

import type { ReactElement } from "react";
import { LuArrowUpRight } from "react-icons/lu";

/** Scrolls to a tagged control in the hero demo and rings it for a moment. */
export function ShowInDemo({ id }: { id: string }): ReactElement {
  return (
    <button
      type="button"
      className="show-in-demo"
      data-help="site.how.show"
      onClick={() => {
        const target = document.querySelector<HTMLElement>(
          `.kit [data-help="${id}"]`,
        );
        if (!target) return;
        const still = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        target.scrollIntoView({
          block: "center",
          behavior: still ? "auto" : "smooth",
        });
        target.classList.remove("spotlit");
        // Restart the ring if the button is pressed twice in a row.
        void target.offsetWidth;
        target.classList.add("spotlit");
        window.setTimeout(() => target.classList.remove("spotlit"), 2400);
      }}
    >
      Show it in the demo <LuArrowUpRight aria-hidden />
    </button>
  );
}
