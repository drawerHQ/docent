"use client";

import type * as PageTree from "fumadocs-core/page-tree";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "fumadocs-ui/layouts/docs/slots/sidebar";
import type { ReactElement, ReactNode } from "react";
import {
  HelpAction,
  NavTitle,
  SiteDocsHeader,
  SiteFullSearchTrigger,
  SiteSearchTrigger,
  SiteSidebar,
  SiteThemeSwitch,
} from "./chrome";

/**
 * Fumadocs' docs layout, driven from the sidebar: title and Help, search,
 * the site links (in SiteSidebar's banner), the page tree, then GitHub,
 * Customize and theme at the foot.
 * Phones get Fumadocs' slim bar and a drawer.
 */
export function SiteDocsLayout({
  tree,
  children,
}: {
  tree: PageTree.Root;
  children: ReactNode;
}): ReactElement {
  return (
    <DocsLayout
      tree={tree}
      nav={{ children: <HelpAction /> }}
      slots={{
        navTitle: NavTitle,
        header: SiteDocsHeader,
        themeSwitch: SiteThemeSwitch,
        searchTrigger: { sm: SiteSearchTrigger, full: SiteFullSearchTrigger },
        sidebar: {
          provider: SidebarProvider,
          root: SiteSidebar,
          trigger: SidebarTrigger,
          useSidebar,
        },
      }}
    >
      {children}
    </DocsLayout>
  );
}
