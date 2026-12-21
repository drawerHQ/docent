import { expect, test } from "@playwright/test";
import { allTargets } from "./fixture-targets.ts";

for (const target of allTargets) {
  test(`${target.ui}: a guide link moves to the next route and the page list follows`, async ({
    page,
  }) => {
    await page.goto(`${target.origin}/dom-matrix?ui=${target.ui}`);
    await page.getByRole("button", { name: "Help", exact: true }).click();
    // The fixture parks the panel below the viewport so badge hit targets stay
    // clear. This flow clicks inside the panel, so bring that panel on screen.
    await page.locator(".docent-fixture-panel").evaluate((el) => {
      if (!(el instanceof HTMLElement)) return;
      el.style.insetBlockStart = "0px";
      el.style.maxBlockSize = "100vh";
      el.style.overflow = "auto";
      el.style.zIndex = "2";
    });
    await page.getByRole("tab", { name: "Guides" }).click();
    await page.getByRole("searchbox", { name: "Search help" }).fill("matrix");
    await page.getByRole("button", { name: /This page/ }).click();
    await page.getByRole("heading", { name: "This page", level: 3 }).waitFor();
    await page.getByRole("link", { name: "the dialog" }).click();
    await expect(page).toHaveURL(/\/modal\/radix-latest/);
    await expect(page.locator("[data-docent-part='panel']")).toBeVisible();
    await page.getByRole("tab", { name: "On this page" }).click();
    await expect(
      page.locator("[data-docent-part='panel'] [data-docent-id='page.behind']"),
    ).toBeVisible();
    await expect(
      page.locator("[data-docent-part='panel'] [data-docent-id='c1']"),
    ).toHaveCount(0);
  });
}
