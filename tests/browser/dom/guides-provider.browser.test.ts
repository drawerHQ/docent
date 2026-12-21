import {
  createLocalProvider,
  createRemoteProvider,
  defineHelp,
} from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const helps: Help[] = [];

afterEach(() => {
  for (const help of helps) help.destroy();
  helps.length = 0;
  document.body.replaceChildren();
});

test("search lists entries from a remote provider", async () => {
  const remote = createRemoteProvider({
    fallback: createLocalProvider([
      defineHelp({
        "widget.here": { title: "Keep local", summary: "Stays" },
      }),
    ]),
    load: async () => ({
      "widget.here": { title: "Widget control", summary: "Remote" },
      "widget.away": { title: "Widget elsewhere", summary: "Far" },
    }),
  });
  const help = createHelp({
    content: remote,
    prefetch: "none",
    initial: { mode: "docked" },
  });
  helps.push(help);
  defineElements(help, { prefix: "dprov" });
  const button = document.createElement("dprov-button");
  const panel = document.createElement("dprov-panel");
  const control = document.createElement("button");
  control.type = "button";
  control.setAttribute("data-help", "widget.here");
  control.textContent = "Here";
  document.body.append(button, panel, control);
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
  const box = await expect
    .poll(() => panel.querySelector("input[aria-label='Search help']"))
    .toBeTruthy()
    .then(() => panel.querySelector("input[aria-label='Search help']"));
  if (!(box instanceof HTMLInputElement)) throw new Error("missing search");
  box.value = "Widget";
  box.dispatchEvent(new Event("input", { bubbles: true }));
  await expect
    .poll(() =>
      [...panel.querySelectorAll("[data-docent-part='result-kind']")].map(
        (item) => item.textContent,
      ),
    )
    .toEqual(expect.arrayContaining(["On this page", "Elsewhere"]));
  const items = [
    ...panel.querySelectorAll("[data-docent-part='guide-results'] li"),
  ];
  const here = items.find((item) =>
    item.textContent?.includes("Widget control"),
  );
  const away = items.find((item) =>
    item.textContent?.includes("Widget elsewhere"),
  );
  if (!here || !away) throw new Error("missing provider result row");
  expect(
    here.querySelector("[data-docent-part='result-kind']")?.textContent,
  ).toBe("On this page");
  expect(
    away.querySelector("[data-docent-part='result-kind']")?.textContent,
  ).toBe("Elsewhere");
});
