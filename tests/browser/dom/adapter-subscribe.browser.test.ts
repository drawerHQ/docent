import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const articles: HelpArticle[] = [
  {
    id: "guide.a",
    title: "Route A guide",
    summary: "A",
    routes: ["/a"],
    body: [],
  },
  {
    id: "guide.b",
    title: "Route B guide",
    summary: "B",
    routes: ["/b"],
    body: [],
  },
];

const helps: Help[] = [];

afterEach(() => {
  for (const help of helps) help.destroy();
  helps.length = 0;
  document.body.replaceChildren();
});

test("a route change announced through adapter.subscribe re-reads the pathname", async () => {
  let pathname = "/a";
  let onRouteChange: (() => void) | undefined;
  let unsubscribed = 0;
  const help = createHelp({
    content: defineHelp({}),
    articles,
    adapter: {
      get pathname() {
        return pathname;
      },
      subscribe(listener) {
        onRouteChange = listener;
        return () => {
          unsubscribed += 1;
        };
      },
    },
    prefetch: "none",
    initial: { mode: "docked" },
  });
  helps.push(help);
  expect(onRouteChange).toBeTypeOf("function");
  defineElements(help, { prefix: "dsub" });
  const button = document.createElement("dsub-button");
  const panel = document.createElement("dsub-panel");
  document.body.append(button, panel);
  const opener = button.querySelector("button");
  if (!(opener instanceof HTMLButtonElement)) {
    throw new Error("missing help button");
  }
  opener.click();
  const routeButton = (id: string) =>
    panel.querySelector(`[data-docent-article='${id}']`);
  await expect.poll(() => routeButton("guide.a")).toBeTruthy();
  expect(routeButton("guide.b")).toBeNull();

  // A pushState router fires no popstate; only subscribe tells docent.
  pathname = "/b";
  onRouteChange?.();
  await expect.poll(() => routeButton("guide.b")).toBeTruthy();
  expect(routeButton("guide.a")).toBeNull();

  help.destroy();
  helps.length = 0;
  expect(unsubscribed).toBe(1);
});
