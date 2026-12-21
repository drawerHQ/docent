import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const article: HelpArticle = {
  id: "guide.dialog",
  title: "Dialog guide",
  summary: "How dialogs work",
  body: ["See [the dialog](/docs/dialog)."],
};

const helps: Help[] = [];

afterEach(() => {
  for (const help of helps) help.destroy();
  helps.length = 0;
  document.body.replaceChildren();
});

test("an internal markdown link navigates once, and a modified click does not", async () => {
  const calls: string[] = [];
  const help = createHelp({
    content: defineHelp({}),
    articles: [article],
    adapter: {
      navigate(href) {
        calls.push(href);
      },
    },
    prefetch: "none",
    initial: { mode: "docked" },
  });
  helps.push(help);
  defineElements(help, { prefix: "dnav" });
  const button = document.createElement("dnav-button");
  const panel = document.createElement("dnav-panel");
  document.body.append(button, panel);
  const opener = button.querySelector("button");
  if (!(opener instanceof HTMLButtonElement))
    throw new Error("missing help button");
  opener.click();
  const guides = await expect
    .poll(() => panel.querySelector("[data-docent-tab='guides']"))
    .toBeTruthy()
    .then(() => panel.querySelector("[data-docent-tab='guides']"));
  if (!(guides instanceof HTMLElement)) throw new Error("missing guides tab");
  guides.click();
  const open = await expect
    .poll(() => panel.querySelector("[data-docent-article='guide.dialog']"))
    .toBeTruthy()
    .then(() => panel.querySelector("[data-docent-article='guide.dialog']"));
  if (!(open instanceof HTMLElement)) throw new Error("missing article button");
  open.click();
  const link = await expect
    .poll(() => panel.querySelector("a[href='/docs/dialog']"))
    .toBeTruthy()
    .then(() => panel.querySelector("a[href='/docs/dialog']"));
  if (!(link instanceof HTMLAnchorElement)) {
    throw new Error("missing internal link");
  }
  expect(link.getAttribute("data-docent-navigate")).toBe("internal");
  link.addEventListener(
    "click",
    (event) => {
      event.preventDefault();
    },
    true,
  );
  link.click();
  expect(calls).toEqual(["/docs/dialog"]);
  link.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      ctrlKey: true,
      button: 0,
    }),
  );
  expect(calls).toEqual(["/docs/dialog"]);
});
