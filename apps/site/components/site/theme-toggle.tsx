"use client";

import { useTheme } from "fumadocs-ui/provider/base";
import { type ReactElement, type ReactNode, useEffect, useState } from "react";

/**
 * Keeps the root's data-docent-theme in step with the resolved light or
 * dark theme, so the help panel follows the site. Accent colours now come
 * from the Customize drawer (components/customize).
 */
export function ThemeSync({ children }: { children: ReactNode }): ReactElement {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const dark = mounted && resolvedTheme === "dark";
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.dataset.docentTheme = dark ? "dark" : "light";
  }, [mounted, dark]);
  return <>{children}</>;
}
