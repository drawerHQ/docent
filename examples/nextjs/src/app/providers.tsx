"use client";

import { HelpOverlay, HelpPanel, HelpProvider } from "@drawerhq/docent-react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactElement, ReactNode } from "react";
import articles from "../help/articles";
import registry from "../help/registry";

export function Providers({ children }: { children: ReactNode }): ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  return (
    <HelpProvider
      content={registry}
      articles={articles}
      adapter={{
        pathname,
        navigate(href: string) {
          router.push(href);
        },
      }}
    >
      {children}
      <HelpPanel />
      <HelpOverlay />
    </HelpProvider>
  );
}
