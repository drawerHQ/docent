import type { ReactElement, ReactNode } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";

export default function Layout({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <>
      <SiteHeader />
      <main id="site-main" className="site-main site-content">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
