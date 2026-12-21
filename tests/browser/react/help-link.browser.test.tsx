import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { HelpLink } from "../../../packages/react/src/index.ts";
import { Shell } from "./helpers.tsx";

const settings: HelpArticle = {
  id: "guide.settings",
  title: "Settings",
  summary: "How settings work",
  body: ["Settings body."],
};

test("HelpLink uses the article title, or Help when it is not loaded", async () => {
  await render(
    <Shell content={defineHelp({})} articles={[settings]} prefetch="none">
      <HelpLink article="guide.settings" className="known-link" />
      <HelpLink article="missing.article" className="missing-link" />
    </Shell>,
  );
  expect(document.querySelector(".known-link")?.textContent).toBe("Settings");
  expect(document.querySelector(".missing-link")?.textContent).toBe("Help");
});

test("an article link opens Guides at that article", async () => {
  const screen = await render(
    <Shell content={defineHelp({})} articles={[settings]} prefetch="none">
      <HelpLink article="guide.settings" className="known-link" />
    </Shell>,
  );
  await screen.getByRole("button", { name: "Settings" }).click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='guides']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='article'] h3")?.textContent,
    )
    .toBe("Settings");
  expect(document.body.textContent).toContain("Settings body.");
});

test("a topic link opens On this page with that topic selected", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: { title: "Alpha", summary: "First control" },
      })}
      prefetch="none"
    >
      <HelpLink topic="alpha" className="topic-link" />
      <button type="button" id="alpha" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  expect(document.querySelector(".topic-link")?.textContent).toBe("Alpha");
  await screen.getByRole("button", { name: "Alpha", exact: true }).click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='page']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
  await expect
    .poll(() => document.querySelector("[data-docent-part='outline']"))
    .toBeTruthy();
});

test("a render prop receives a button click that opens the article", async () => {
  const screen = await render(
    <Shell content={defineHelp({})} articles={[settings]} prefetch="none">
      <HelpLink article="guide.settings">
        {(props) => (
          <button type={props.type} onClick={props.onClick}>
            Custom help
          </button>
        )}
      </HelpLink>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Custom help" }).click();
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='article'] h3")?.textContent,
    )
    .toBe("Settings");
});
