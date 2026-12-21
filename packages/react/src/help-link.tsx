import type { ReactElement } from "react";
import { useHelpContext } from "./context.js";
import type { HelpLinkProps } from "./types.js";

/** @experimental */
export function HelpLink({
  article,
  topic,
  className,
  children,
}: HelpLinkProps): ReactElement {
  const ctx = useHelpContext();
  const onClick = () => {
    if (article) {
      ctx.api.setTab("guides");
      ctx.api.openArticle(article);
      ctx.api.open();
      return;
    }
    if (topic) ctx.api.selectTopic(topic);
  };
  if (typeof children === "function") {
    return <>{children({ onClick, type: "button" })}</>;
  }
  const label = linkLabel(ctx, article, topic);
  return (
    <button
      type="button"
      className={className}
      dir={ctx.api.direction}
      onClick={onClick}
    >
      {children ?? label}
    </button>
  );
}

function linkLabel(
  ctx: ReturnType<typeof useHelpContext>,
  article: string | undefined,
  topic: string | undefined,
): string {
  if (article) {
    const found = ctx.articles.find((item) => item.id === article);
    if (found) return found.title;
  }
  if (topic) {
    const entry = ctx.lookupEntry(topic);
    if (entry) return entry.title;
  }
  return ctx.api.t("helpLink.default");
}
