"use client";

import { HelpButton } from "@drawerhq/docent-react";
import { useSidebar } from "fumadocs-ui/components/sidebar/base";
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
import { type ComponentProps, type ReactElement, useEffect } from "react";
import {
  LuArrowUpRight,
  LuCircleHelp,
  LuFrame,
  LuHouse,
  LuMoon,
  LuSparkles,
  LuSquareTerminal,
  LuSun,
} from "react-icons/lu";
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

const sidebarLink =
  "relative flex flex-row items-center gap-2 rounded-lg p-2 text-start text-fd-muted-foreground wrap-anywhere [&_svg]:size-4 [&_svg]:shrink-0 transition-colors hover:bg-fd-accent/50 hover:text-fd-accent-foreground/80 hover:transition-none";

/* The docs sidebar. The site links (drawer.sh first, then Home, Why docent,
   UI/UX and Playground) sit in the banner, under Search, so the scroll area below
   holds only the page tree. The sidebar's help tag goes on that scroll area:
   on the whole sidebar its badge sat on docent's logo, and with the site
   links inside it the badge had no free corner. Fumadocs renders the scroll
   area itself, so the tag is set after render. */
export function SiteSidebar(props: SidebarProps): ReactElement {
  const { open } = useSidebar();
  useEffect(() => {
    // The scroll area's content box, inset like the rest of the sidebar, so
    // its badge has room on the start side.
    document
      .querySelector(
        "[data-site-sidebar] [data-radix-scroll-area-viewport] > div",
      )
      ?.setAttribute("data-help", "site.docs.sidebar");
    // The phone drawer stays mounted while closed, only made invisible, and
    // docent 1.0 still lists what is in it. Keep it out of the index.
    document
      .getElementById("nd-sidebar-mobile")
      ?.toggleAttribute("data-help-ignore", !open);
  });
  return (
    <Sidebar
      {...props}
      aria-label="Docs"
      data-site-sidebar=""
      banner={
        <>
          {props.banner}
          <nav aria-label="Site" className="flex flex-col">
            <a
              href={site.drawer}
              data-help="site.footer.drawer"
              className={sidebarLink}
            >
              <LuArrowUpRight aria-hidden />
              Part of drawer.sh
            </a>
            <Link href="/" className={sidebarLink}>
              <LuHouse aria-hidden />
              Home
            </Link>
            <Link href="/why" className={sidebarLink}>
              <LuSparkles aria-hidden />
              Why docent
            </Link>
            <Link href="/audit" className={sidebarLink}>
              <LuFrame aria-hidden />
              UI/UX
            </Link>
            <Link href="/play" className={sidebarLink}>
              <LuSquareTerminal aria-hidden />
              Playground
            </Link>
          </nav>
        </>
      }
    />
  );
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

/* The sidebar's footer bar: GitHub and Customize on the left, light/dark
   on the right. They share the theme-switch slot, the one place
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
