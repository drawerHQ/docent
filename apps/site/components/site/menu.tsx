"use client";

import { type ReactElement, useEffect, useId, useRef, useState } from "react";
import {
  LuBookOpen,
  LuFrame,
  LuLightbulb,
  LuMenu,
  LuSlidersHorizontal,
  LuSquareTerminal,
  LuSunMoon,
  LuX,
} from "react-icons/lu";
import { SiGithub } from "react-icons/si";
import { site } from "@/lib/site";
import { ThemePill } from "./chrome";
import "./menu.css";

const pages = [
  { href: "/why", label: "Why docent", Icon: LuLightbulb },
  { href: "/audit", label: "UI/UX", Icon: LuFrame },
  { href: "/docs", label: "Docs", Icon: LuBookOpen },
  { href: "/play", label: "Playground", Icon: LuSquareTerminal },
] as const;

/**
 * The header's menu where the full header does not fit: the pages, then the
 * tools that leave the bar. A native modal <dialog>, like the site search.
 * Its contents mount only while it is open, so the page never holds two
 * copies of a tagged control.
 */
export function SiteMenu({
  current,
  onCustomize,
}: {
  current: (href: string) => "page" | undefined;
  /** Opens Customize; focus returns to the element passed in. */
  onCustomize: (returnTo: HTMLElement | null) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // Start on the menu itself, not with a focus ring on Close.
      body.current?.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  // The menu has no button to close back to once the full header fits.
  useEffect(() => {
    const button = trigger.current;
    if (!open || !button) return;
    const observer = new ResizeObserver(() => {
      if (button.offsetWidth === 0) setOpen(false);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="site-menu-trigger"
        aria-label="Menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-help="site.header.menu"
        onClick={(event) => {
          // Safari does not focus a clicked button, and the dialog hands
          // focus back to whatever had it.
          event.currentTarget.focus();
          setOpen(true);
        }}
      >
        <LuMenu aria-hidden size={20} />
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a modal dialog natively. */}
      <dialog
        ref={dialog}
        className="site-menu"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          // A click on the backdrop lands on the dialog element itself.
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        {open ? (
          <div ref={body} tabIndex={-1} className="site-menu-body">
            <div className="site-menu-head">
              <h2 id={titleId}>Menu</h2>
              <button
                type="button"
                className="site-menu-close"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
              >
                <LuX aria-hidden size={20} />
              </button>
            </div>
            <nav aria-label="Site" data-help="site.header.nav">
              {pages.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  aria-current={current(href)}
                  onClick={() => setOpen(false)}
                >
                  <Icon aria-hidden size={18} />
                  {label}
                </a>
              ))}
            </nav>
            <div className="site-menu-tools">
              <a href={site.github} data-help="site.header.github">
                <SiGithub aria-hidden size={18} />
                GitHub
              </a>
              <button
                type="button"
                data-help="site.header.customize"
                onClick={() => {
                  // Close first: closing hands focus back to the trigger,
                  // and Customize then takes it.
                  dialog.current?.close();
                  onCustomize(trigger.current);
                }}
              >
                <LuSlidersHorizontal aria-hidden size={18} />
                Customize
              </button>
              <div className="site-menu-theme">
                <LuSunMoon aria-hidden size={18} />
                Theme
                <span data-help="site.header.theme" className="inline-flex">
                  <ThemePill />
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
