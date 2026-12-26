import { expect, type Page, test } from "@playwright/test";
import { allTargets } from "./fixture-targets.ts";

const panel = "[data-docent-part='panel']";

async function openSheet(page: Page, origin: string, ui: string) {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(`${origin}/dom-matrix?ui=${ui}&mode=auto`);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await expect(page.locator(panel)).toHaveAttribute(
    "data-docent-sheet",
    "half",
  );
}

/** Pixels between the control's bottom edge and the top of the sheet. */
async function clearance(page: Page, id: string): Promise<number> {
  const control = await page.locator(`button[data-help='${id}']`).boundingBox();
  const sheet = await page.locator(panel).boundingBox();
  if (!control || !sheet) return Number.NaN;
  // Above the screen counts as not in view. Allow a rounded pixel.
  return control.y < -1 ? -1 : sheet.y - (control.y + control.height);
}

for (const target of allTargets) {
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    test(`${target.ui}: a picked control lands clear of the folded sheet (motion: ${reducedMotion})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await openSheet(page, target.origin, target.ui);
      await page.evaluate(() => window.scrollTo(0, 0));
      // A DOM click, so Playwright does not scroll the page to reach the row.
      await page
        .locator(`${panel} [data-docent-part='row'][data-docent-id='c2']`)
        .evaluate((row: HTMLElement) => row.click());
      await expect(page.locator(panel)).toHaveAttribute(
        "data-docent-sheet",
        "bar",
      );
      await expect.poll(() => clearance(page, "c2")).toBeGreaterThanOrEqual(8);
    });
  }

  // Only the React fixtures app has the hidden control.
  if (target.app !== "react" && target.app !== "dom") continue;
  test(`${target.ui}: a control hidden by visibility is not listed`, async ({
    page,
  }) => {
    await openSheet(page, target.origin, target.ui);
    await expect(
      page.locator(`${panel} [data-docent-part='row'][data-docent-id='c2']`),
    ).toHaveCount(1);
    await page.waitForTimeout(300);
    await expect(
      page.locator(`${panel} [data-docent-part='row'][data-docent-id='c6b']`),
    ).toHaveCount(0);
  });
}
