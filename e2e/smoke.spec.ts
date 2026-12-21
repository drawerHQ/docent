import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("fixtures app exposes the demo control", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-help="demo.button"]')).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
