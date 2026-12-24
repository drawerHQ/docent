"use client";

import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
} from "react";

import { CopyButton } from "../landing/copy-button";

/**
 * A <pre> that takes keyboard focus only while its lines run past its edge.
 * On phones long lines scroll inside the block, and Safari does not make a
 * scrolling box reachable by keyboard on its own.
 */
export function CodePre({
  children,
  ...props
}: ComponentProps<"pre">): ReactElement {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const pre = ref.current;
    if (!pre) return;
    const observer = new ResizeObserver(() => {
      if (pre.scrollWidth > pre.clientWidth) pre.tabIndex = 0;
      else pre.removeAttribute("tabindex");
    });
    observer.observe(pre);
    return () => observer.disconnect();
  }, []);
  return (
    <pre {...props} ref={ref}>
      {children}
    </pre>
  );
}

export function Pre({
  children,
  className,
  "data-language": language,
}: {
  children?: ReactNode;
  className?: string;
  "data-language"?: string;
}): ReactElement {
  const frame = useRef<HTMLDivElement>(null);
  return (
    <div className="site-code" ref={frame}>
      <div className="code-tools">
        <span>{language ?? "Code"}</span>
        <CopyButton
          value={() => frame.current?.querySelector("pre")?.textContent ?? ""}
        />
      </div>
      <CodePre className={className}>{children}</CodePre>
    </div>
  );
}
