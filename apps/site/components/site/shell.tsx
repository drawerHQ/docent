"use client";

import { HelpOverlay, HelpPanel, HelpProvider } from "@drawerhq/docent-react";
import { usePathname, useRouter } from "next/navigation";
import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import siteArticles from "@/help/articles";
import siteRegistry from "@/help/registry";
import { helpIcon } from "./help-icons";
import { RegistryProvider } from "./registry";
import { ThemeSync } from "./theme-toggle";

export function SiteShell({ children }: { children: ReactNode }): ReactElement {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [registry, setRegistryState] = useState(siteRegistry);
  const [revision, setRevision] = useState(0);
  const setRegistry = useCallback((next: typeof siteRegistry) => {
    setRegistryState(next);
    setRevision((value) => value + 1);
  }, []);
  const adapter = useMemo(
    () => ({
      pathname,
      isVisible: (item: { id: string }) =>
        pathname !== "/audit" || !item.id.startsWith("site."),
      navigate: (href: string) => {
        router.push(href);
      },
    }),
    [pathname, router],
  );
  const registryState = useMemo(
    () => ({ registry, setRegistry, revision }),
    [registry, setRegistry, revision],
  );
  return (
    <RegistryProvider value={registryState}>
      <HelpProvider
        content={registry}
        articles={siteArticles}
        adapter={adapter}
        icon={helpIcon}
      >
        <ThemeSync>
          {/* The help panel docks beside the Fumadocs layout on wide screens. */}
          <div className="site-frame">
            <div className="site-column">{children}</div>
            {pathname !== "/audit" && <HelpPanel />}
          </div>
          <HelpOverlay />
        </ThemeSync>
      </HelpProvider>
    </RegistryProvider>
  );
}
