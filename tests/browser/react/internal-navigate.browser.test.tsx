import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { Shell } from "./helpers.tsx";

const article: HelpArticle = {
  id: "guide.dialog",
  title: "Dialog guide",
  summary: "How dialogs work",
  body: ["See [the dialog](/docs/dialog)."],
};

test("an internal markdown link navigates once, and a modified click does not", async () => {
  const calls: string[] = [];
  const screen = await render(
    <Shell
      content={defineHelp({})}
      articles={[article]}
      adapter={{
        navigate(href) {
          calls.push(href);
        },
      }}
      prefetch="none"
    >
      <p>Page</p>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await screen.getByRole("tab", { name: "Guides" }).click();
  await screen.getByRole("button", { name: /Dialog guide/ }).click();
  const link = document.querySelector("a[href='/docs/dialog']");
  if (!(link instanceof HTMLAnchorElement)) {
    throw new Error("missing internal link");
  }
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
