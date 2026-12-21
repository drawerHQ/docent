"use client";

import { buttonVariants } from "fumadocs-ui/components/ui/button";
import { type ReactElement, useState } from "react";
import { LuCheck, LuCopy } from "react-icons/lu";

export function CopyPage({ markdown }: { markdown: string }): ReactElement {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      data-help="site.copy-page"
      className={buttonVariants({
        variant: "ghost",
        size: "sm",
        className:
          "mt-4 justify-start gap-2 self-start px-0 text-fd-muted-foreground hover:bg-transparent [&_svg]:size-3.5",
      })}
      onClick={() => {
        void navigator.clipboard.writeText(markdown).then(
          () => {
            setCopied(true);
          },
          () => {
            setCopied(false);
          },
        );
      }}
    >
      {copied ? <LuCheck aria-hidden /> : <LuCopy aria-hidden />}
      {copied ? "Copied" : "Copy page as Markdown"}
    </button>
  );
}
