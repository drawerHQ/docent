import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { css, registry, Shell } from "./helpers.tsx";

test("arrow keys move between tabs and activate them", async () => {
  const screen = await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A" } })}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-tab='page']"))
    .toBeTruthy();
  await css("[data-docent-tab='page']").press("ArrowRight");
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='guides']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
  expect(document.activeElement?.getAttribute("data-docent-tab")).toBe(
    "guides",
  );
  await css("[data-docent-tab='guides']").press("ArrowLeft");
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='page']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
});

test("the selected tab stays selected across close and open", async () => {
  const screen = await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A" } })}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await screen.getByRole("tab", { name: "Guides" }).click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='guides']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
  await screen.getByRole("button", { name: "Close help" }).click();
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='guides']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
});
