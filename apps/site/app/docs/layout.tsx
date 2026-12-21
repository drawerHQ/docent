import type { ReactElement, ReactNode } from "react";
import { SiteDocsLayout } from "@/components/site/docs-layout";
import { source } from "@/lib/source";

export default function Layout({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return (
    <SiteDocsLayout tree={source.getPageTree()}>{children}</SiteDocsLayout>
  );
}
