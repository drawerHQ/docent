import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import type { ReactElement, ReactNode } from "react";
import { earlyScript } from "@/components/customize/early";
import { SiteSearchDialog } from "@/components/site/search-dialog";
import { SiteShell } from "@/components/site/shell";
import { site } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://docent.drawer.sh"),
  title: "docent",
  description: site.description,
  authors: [{ name: "drawer.sh", url: site.drawer }],
  publisher: "drawer.sh",
};

/* Search engines read this to tie the site to drawer.sh. The @id values
   match the ones drawer.sh publishes for itself. A JSON-LD block is data,
   not script, so the CSP does not need its hash. */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://docent.drawer.sh/#website",
      url: "https://docent.drawer.sh/",
      name: "docent",
      description: site.description,
      inLanguage: "en",
      publisher: { "@id": `${site.drawer}/#org` },
      isPartOf: { "@id": `${site.drawer}/#website` },
    },
    {
      "@type": "Organization",
      "@id": `${site.drawer}/#org`,
      name: "drawer.sh",
      url: `${site.drawer}/`,
    },
  ],
};

const umamiSrc = process.env.DOCENT_UMAMI_SRC?.trim();
const umamiWebsiteId = process.env.DOCENT_UMAMI_WEBSITE_ID?.trim();
const umami =
  umamiSrc && umamiWebsiteId
    ? { src: umamiSrc, websiteId: umamiWebsiteId }
    : null;

export default function Layout({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Applies saved Customize colours before first paint. */}
        {/* A fixed string from this repo; the build hashes it for the CSP. */}
        <script dangerouslySetInnerHTML={{ __html: earlyScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
        {umami ? (
          <script
            defer
            src={umami.src}
            data-website-id={umami.websiteId}
            data-do-not-track="true"
            data-exclude-search="true"
          />
        ) : null}
        <RootProvider
          search={{ SearchDialog: SiteSearchDialog }}
          theme={{
            attribute: "class",
            defaultTheme: "system",
            // next-themes would inject an inline <style> on every theme
            // change, which the strict style-src policy blocks.
            disableTransitionOnChange: false,
          }}
        >
          <SiteShell>{children}</SiteShell>
        </RootProvider>
      </body>
    </html>
  );
}
