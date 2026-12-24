import type { ReactElement } from "react";
import {
  LuAccessibility,
  LuArrowLeftRight,
  LuBookOpen,
  LuHistory,
  LuLightbulb,
  LuLock,
  LuRocket,
  LuScale,
  LuShieldCheck,
  LuSquareTerminal,
  LuTerminal,
} from "react-icons/lu";
import { SiGithub, SiNpm } from "react-icons/si";
import { Wordmark } from "@/components/brand/wordmark";
import { site } from "@/lib/site";
import "./footer.css";

const columns = [
  {
    title: "Docs",
    links: [
      { label: "Why docent", href: "/why", Icon: LuLightbulb },
      { label: "Introduction", href: "/docs", Icon: LuBookOpen },
      {
        label: "React quickstart",
        href: "/docs/quickstart/react",
        Icon: LuRocket,
      },
      { label: "CLI", href: "/docs/cli", Icon: LuTerminal },
      { label: "Changelog", href: "/docs/changelog", Icon: LuHistory },
    ],
  },
  {
    title: "Switching",
    links: [
      {
        label: "From Intro.js",
        href: "/docs/migration/introjs",
        Icon: LuArrowLeftRight,
      },
      {
        label: "From Driver.js",
        href: "/docs/migration/driverjs",
        Icon: LuArrowLeftRight,
      },
      { label: "Playground", href: "/play", Icon: LuSquareTerminal },
    ],
  },
  {
    title: "Trust",
    links: [
      {
        label: "Security and privacy",
        href: "/docs/security",
        Icon: LuShieldCheck,
      },
      {
        label: "Accessibility",
        href: "/docs/accessibility",
        Icon: LuAccessibility,
      },
      {
        label: "Content security policy",
        href: "/docs/csp",
        Icon: LuLock,
      },
    ],
  },
] as const;

export function SiteFooter(): ReactElement {
  return (
    <footer className="site-footer" data-help-global="">
      <div className="site-footer-inner footer-grid">
        <div className="footer-about">
          <p className="footer-brand">
            <Wordmark />
            <span className="footer-part">
              part of{" "}
              <a href={site.drawer} data-help="site.footer.drawer">
                drawer.sh
              </a>
            </span>
          </p>
          <p className="footer-links">
            <a href={site.github} data-help="site.footer.github">
              <SiGithub aria-hidden size={16} />
              GitHub
            </a>
            <a href={site.npm} data-help="site.footer.npm">
              <SiNpm aria-hidden size={16} />
              npm
            </a>
            <a href={`${site.github}/blob/main/LICENSE`}>
              <LuScale aria-hidden size={16} />
              {site.licence}
            </a>
          </p>
        </div>
        {columns.map((column) => (
          <nav
            key={column.title}
            className="footer-col"
            aria-label={`Footer: ${column.title}`}
          >
            <h2>{column.title}</h2>
            <ul>
              {column.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>
                    <link.Icon aria-hidden size={16} />
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <p className="footer-note">
          This site sets no cookies. It counts visits with Cloudflare Web
          Analytics, which uses none either. The packages never send anything.
        </p>
      </div>
    </footer>
  );
}
