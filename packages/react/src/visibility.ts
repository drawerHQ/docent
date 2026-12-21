import type { HelpArticle, HelpEntry } from "@drawerhq/docent-core";
import type { HelpAdapter, HelpVisibilityContext } from "./types.js";

export function isItemVisible(
  item: HelpEntry | HelpArticle,
  isVisible: HelpAdapter["isVisible"],
  context: HelpVisibilityContext,
): boolean {
  if (!isVisible) return true;
  return isVisible(item, context);
}
