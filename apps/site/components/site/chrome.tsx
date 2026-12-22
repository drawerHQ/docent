"use client";

import { HelpButton } from "@drawerhq/docent-react";
import { buttonVariants } from "fumadocs-ui/components/ui/button";
import { Header } from "fumadocs-ui/layouts/docs/slots/header";
import {
  Sidebar,
  type SidebarProps,
} from "fumadocs-ui/layouts/docs/slots/sidebar";
import {
  FullSearchTrigger,
  type FullSearchTriggerProps,
  SearchTrigger,
  type SearchTriggerProps,
} from "fumadocs-ui/layouts/shared/slots/search-trigger";
import type { ThemeSwitchProps } from "fumadocs-ui/layouts/shared/slots/theme-switch";
import { useTheme } from "fumadocs-ui/provider/base";
import Link from "next/link";
import type { ComponentProps, ReactElement } from "react";
import { LuCircleHelp, LuMoon, LuSun } from "react-icons/lu";
import { SiGithub } from "react-icons/si";
import { Wordmark } from "@/components/brand/wordmark";
import { Customize } from "@/components/customize/customizer";
import { site } from "@/lib/site";
import "./theme-pill.css";

/* Slots for the Fumadocs docs layout. They live in a client module so a
   layout can pass them on. docent check reads data-help only as a JSX
   attribute, so Fumadocs' own controls get thin tagged wrappers. */

export function NavTitle({
  className,
  ...props
}: ComponentProps<"a">): ReactElement {
  return (
    <Link
      {...props}
      href="/"
      data-help="site.header.home"
      className={["wordmark", className].filter(Boolean).join(" ")}
    >
      <Wordmark />
    </Link>
  );
}

// The phone-width bar; on wider screens the sidebar carries the chrome.
export function SiteDocsHeader(props: ComponentProps<"header">): ReactElement {
  return <Header {...props} data-help-global="" data-site-header="" />;
}

export function SiteSidebar(props: SidebarProps): ReactElement {
  return <Sidebar {...props} aria-label="Docs" data-help="site.docs.sidebar" />;
}

export function SiteSearchTrigger(props: SearchTriggerProps): ReactElement {
  return <SearchTrigger {...props} data-help="site.header.search" />;
}

export function SiteFullSearchTrigger(
  props: FullSearchTriggerProps,
): ReactElement {
  return <FullSearchTrigger {...props} data-help="site.header.search" />;
}

/* A static light/dark pill: the lit half comes from the html.dark class in
   theme-pill.css, so it is right before hydration, and it toggles with no
   view transition. */
export function ThemePill(): ReactElement {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      className="theme-pill"
      aria-label="Toggle light and dark theme"
      onClick={() => {
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
      }}
    >
      <LuSun aria-hidden className="theme-pill-light" />
      <LuMoon aria-hidden className="theme-pill-dark" />
    </button>
  );
}

/* The sidebar's footer bar: GitHub, Customize and drawer.sh on the left,
   light/dark on the right. They share the theme-switch slot, the one place
   Fumadocs renders controls there. */
export function SiteThemeSwitch(_props: ThemeSwitchProps): ReactElement {
  return (
    <div className="flex flex-1 items-center gap-0.5">
      <a
        href={site.github}
        data-help="site.header.github"
        aria-label="GitHub"
        title="GitHub"
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
      >
        <SiGithub aria-hidden />
      </a>
      <Customize />
      <a
        href={site.drawer}
        data-help="site.footer.drawer"
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        drawer.sh
      </a>
      <span data-help="site.header.theme" className="ms-auto inline-flex">
        <ThemePill />
      </span>
    </div>
  );
}

export function HelpAction(): ReactElement {
  return (
    <span className="site-help" data-help="site.header.help">
      <HelpButton>
        <LuCircleHelp aria-hidden size={16} />
        Help
      </HelpButton>
    </span>
  );
}
