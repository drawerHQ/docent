"use client";

import { TOC, type TOCProps } from "fumadocs-ui/layouts/docs/page/slots/toc";
import type { ReactElement } from "react";
import { LuAlignLeft } from "react-icons/lu";

/**
 * Fumadocs' table of contents in a landmark. Its help tag is on the "On this
 * page" heading, so the badge sits by the heading rather than at the top of
 * the sticky column. The wrapper takes the grid slot, the
 * sticky offset and the layout variant that widens the TOC column (it only
 * matches a direct child of the layout); the TOC inside fills it.
 *
 * Fumadocs titles the TOC with an h3, which skips a level on pages with no
 * h2. brand.css hides that one and this h2 takes its place.
 */
export function SiteTOC({
  container,
  header,
  ...props
}: TOCProps): ReactElement {
  return (
    <nav
      aria-labelledby="site-toc-title"
      data-site-toc=""
      className="sticky top-(--fd-docs-row-1) [grid-area:toc] h-[calc(var(--fd-docs-height)-var(--fd-docs-row-1))] max-xl:hidden xl:layout:[--fd-toc-width:268px]"
    >
      <TOC
        {...props}
        header={
          <>
            {header}
            <h2
              id="site-toc-title"
              data-help="site.docs.toc"
              className="inline-flex items-center gap-1.5 text-sm font-normal text-fd-muted-foreground"
            >
              <LuAlignLeft aria-hidden className="size-4" />
              On this page
            </h2>
          </>
        }
        container={{
          ...container,
          className: "static h-full",
        }}
      />
    </nav>
  );
}
