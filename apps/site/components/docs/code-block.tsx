"use client";

import { type ReactElement, type ReactNode, useRef } from "react";

import { CopyButton } from "../landing/copy-button";
export function Pre({
  children,
  className,
  "data-language": language,
}: {
  children?: ReactNode;
  className?: string;
  "data-language"?: string;
}): ReactElement {
  const ref = useRef<HTMLPreElement>(null);
  return (
    <div className="site-code">
      <div className="code-tools">
        <span>{language ?? "Code"}</span>
        <CopyButton value={() => ref.current?.textContent ?? ""} />
      </div>
      <pre ref={ref} className={className}>
        {children}
      </pre>
    </div>
  );
}
