import type { Metadata } from "next";
import type { ReactElement } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";

export const metadata: Metadata = { title: "Page not found: docent" };

/** Unknown addresses. The host serves the exported 404.html with a 404. */
export default function NotFound(): ReactElement {
  return (
    <>
      <SiteHeader />
      <main id="site-main" className="site-main site-content not-found">
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <p className="lede">
          There is nothing at this address. The page may have moved, or the link
          may have a typo.
        </p>
        <div className="cta-row">
          <a className="btn btn-primary" href="/">
            Go to the home page
          </a>
          <a className="btn" href="/docs">
            Read the docs
          </a>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
