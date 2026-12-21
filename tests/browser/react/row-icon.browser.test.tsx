import { defineHelp } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { Shell } from "./helpers.tsx";

const content = defineHelp({
  alpha: { title: "Alpha", summary: "Has an icon", icon: "star" },
  beta: { title: "Beta", summary: "No icon" },
  gamma: { title: "Gamma", summary: "Unknown icon", icon: "missing" },
});

function page() {
  return (
    <>
      <button type="button" data-help="alpha">
        Alpha control
      </button>
      <button type="button" data-help="beta">
        Beta control
      </button>
      <button type="button" data-help="gamma">
        Gamma control
      </button>
    </>
  );
}

function iconIn(id: string): Element | null {
  return document.querySelector(
    `[data-docent-part='row'][data-docent-id='${id}'] [data-docent-part='row-icon']`,
  );
}

test("a row draws its entry's icon with the provider's icon prop", async () => {
  const asked: string[] = [];
  const screen = await render(
    <Shell
      content={content}
      prefetch="none"
      icon={(name) => {
        asked.push(name);
        return name === "star" ? <svg data-testid="star-icon" /> : null;
      }}
    >
      {page()}
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect.poll(() => iconIn("alpha")).toBeTruthy();
  const icon = iconIn("alpha");
  expect(icon?.getAttribute("aria-hidden")).toBe("true");
  expect(icon?.querySelector("[data-testid='star-icon']")).toBeTruthy();
  // No icon field, or a name the app does not draw: no icon slot at all.
  expect(iconIn("beta")).toBeNull();
  expect(iconIn("gamma")).toBeNull();
  expect(asked).toContain("star");
  expect(asked).toContain("missing");
  // The icon is decoration: the row keeps its number-and-title name.
  const row = document.querySelector(
    "[data-docent-part='row'][data-docent-id='alpha']",
  );
  expect(row?.getAttribute("aria-label")).toMatch(/^\d+ Alpha$/);
});

test("without an icon prop no row has an icon slot", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      {page()}
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelectorAll("[data-docent-part='row']").length)
    .toBe(3);
  expect(document.querySelector("[data-docent-part='row-icon']")).toBeNull();
});
