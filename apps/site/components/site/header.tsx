"use client";

import { HelpButton } from "@drawerhq/docent-react";
import { useSearchContext } from "fumadocs-ui/contexts/search";
import { usePathname } from "next/navigation";
import { type ReactElement, useEffect, useRef } from "react";
import { LuCircleHelp, LuSearch } from "react-icons/lu";
import { SiGithub } from "react-icons/si";
import { Wordmark } from "@/components/brand/wordmark";
import {
  Customize,
  type CustomizeHandle,
} from "@/components/customize/customizer";
import { site } from "@/lib/site";
import { ThemePill } from "./chrome";
import { SiteMenu } from "./menu";

function current(pathname: string, href: string): "page" | undefined {
  return pathname === href || pathname.startsWith(`${href}/`)
    ? "page"
    : undefined;
}

/** The header on the landing page and the playground; the docs use the
 * Fumadocs sidebar instead. Where one row cannot hold it all, the pages and
 * the lesser tools move into the menu. */
export function SiteHeader(): ReactElement {
  const pathname = usePathname() ?? "/";
  const { setOpenSearch } = useSearchContext();
  const header = useRef<HTMLElement>(null);
  const customize = useRef<CustomizeHandle>(null);
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty("--navbar-height", `${element.offsetHeight}px`);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--navbar-height");
    };
  }, []);
  return (
    <header
      ref={header}
      className="site-header"
      data-site-header=""
      data-help-global=""
    >
      <a className="skip-link" href="#site-main" data-help="site.header.skip">
        Skip to content
      </a>
      <a className="site-brand wordmark" href="/" data-help="site.header.home">
        <Wordmark />
      </a>
      <nav className="site-nav" aria-label="Site" data-help="site.header.nav">
        <a href="/why" aria-current={current(pathname, "/why")}>
          Why
        </a>
        <a href="/audit" aria-current={current(pathname, "/audit")}>
          UI/UX
        </a>
        <a href="/docs" aria-current={current(pathname, "/docs")}>
          Docs
        </a>
        <a href="/play" aria-current={current(pathname, "/play")}>
          Playground
        </a>
      </nav>
      <div className="site-tools">
        <button
          type="button"
          className="site-search"
          aria-label="Search"
          data-help="site.header.search"
          onClick={() => {
            setOpenSearch(true);
          }}
        >
          <LuSearch size={17} aria-hidden />
          <span>Search</span>
        </button>
        <a
          href={site.github}
          data-help="site.header.github"
          aria-label="GitHub"
          title="GitHub"
        >
          <SiGithub aria-hidden size={21} />
        </a>
        <Customize ref={customize} />
        <span data-help="site.header.theme" className="inline-flex">
          <ThemePill />
        </span>
        <span data-help="site.header.help">
          <HelpButton>
            <LuCircleHelp aria-hidden size={17} />
            Help
          </HelpButton>
        </span>
        <SiteMenu
          current={(href) => current(pathname, href)}
          onCustomize={(returnTo) => customize.current?.open(returnTo)}
        />
      </div>
    </header>
  );
}
