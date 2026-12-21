"use client";

import { type ReactElement, useEffect, useState } from "react";
import { LuCheck, LuCopy, LuTriangleAlert } from "react-icons/lu";

export function CopyButton({
  value,
  install = false,
}: {
  value: string | (() => string);
  install?: boolean;
}): ReactElement {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  const Icon =
    status === "Copied" ? LuCheck : status ? LuTriangleAlert : LuCopy;
  const label = status || (install ? "Copy install command" : "Copy");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        typeof value === "function" ? value() : value,
      );
      setStatus("Copied");
    } catch {
      setStatus("Copy failed");
    }
  };
  const content = (
    <>
      <Icon aria-hidden size={16} />
      <span
        role="status"
        className={install && !status ? "sr-only" : undefined}
      >
        {label}
      </span>
    </>
  );
  return install ? (
    <button
      type="button"
      data-help="site.hero.copy"
      title={label}
      onClick={copy}
    >
      {content}
    </button>
  ) : (
    <button
      type="button"
      data-help="site.copy-code"
      title={label}
      onClick={copy}
    >
      {content}
    </button>
  );
}
