import { expect, test } from "vitest";
import type {
  HelpArticle,
  HelpEntry,
} from "../../../packages/core/src/types.ts";
import { isItemVisible } from "../../../packages/react/src/visibility.ts";

const entry: HelpEntry = {
  id: "alpha",
  title: "Alpha",
  summary: "A control",
};

const article: HelpArticle = {
  id: "guide",
  title: "Guide",
  summary: "A guide",
  body: ["Text"],
};

test("items stay visible when the adapter has no filter", () => {
  const context = { pathname: "/home", scope: null };
  expect(isItemVisible(entry, undefined, context)).toBe(true);
  expect(isItemVisible(article, undefined, context)).toBe(true);
});

test("isVisible receives the item and the visibility context", () => {
  const seen: string[] = [];
  const visible = isItemVisible(
    entry,
    (item, context) => {
      seen.push(
        `${item.id}:${context.pathname}:${context.scope?.kind ?? "none"}`,
      );
      return item.id !== "alpha";
    },
    { pathname: "/home", scope: null },
  );
  expect(visible).toBe(false);
  expect(seen).toEqual(["alpha:/home:none"]);
});
