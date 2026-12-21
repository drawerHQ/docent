"use client";

import type * as PageTree from "fumadocs-core/page-tree";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "fumadocs-ui/layouts/docs/slots/sidebar";
import type { ReactElement, ReactNode } from "react";
import { LuHouse, LuSparkles, LuSquareTerminal } from "react-icons/lu";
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
 * site links, the page tree, then GitHub, Customize and theme at the foot.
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
      links={[
        { text: "Home", url: "/", icon: <LuHouse aria-hidden /> },
        { text: "Why docent", url: "/why", icon: <LuSparkles aria-hidden /> },
        {
          text: "Playground",
          url: "/play",
          icon: <LuSquareTerminal aria-hidden />,
        },
      ]}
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
