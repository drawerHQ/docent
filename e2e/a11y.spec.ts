import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  allTargets,
  type FixtureTarget,
  modalRoutesFor,
} from "./fixture-targets.ts";

// Axe scans are slow in Firefox, more so on a loaded machine.
test.describe.configure({ timeout: 60_000 });

const MODAL_ROUTES = [
  "radix-latest",
  "radix-1-1-16",
  "radix-nested",
  "radix-menu",
  "radix-untagged",
  "headless-ui",
  "mui",
  "react-aria",
  "ark",
  "mantine",
  "native-transform",
  "native-closedby",
] as const;

// On the right, clear of the fixture's controls: docent leaves out the badge
// of a control its own panel covers.
async function parkOnScreen(page: Page): Promise<void> {
  await page.locator(".docent-fixture-panel").evaluate((el) => {
    if (!(el instanceof HTMLElement)) return;
    el.style.insetBlockStart = "0px";
    el.style.insetInlineStart = "auto";
    el.style.insetInlineEnd = "0px";
    el.style.maxBlockSize = "100vh";
    el.style.overflow = "auto";
    el.style.zIndex = "2";
  });
}

async function openDocked(page: Page, target: FixtureTarget): Promise<void> {
  await page.goto(`${target.origin}/dom-matrix?ui=${target.ui}`);
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await page
    .locator("[data-docent-part='panel']")
    .waitFor({ state: "attached" });
}

async function axe(page: Page, include: string) {
  return new AxeBuilder({ page }).include(include).analyze();
}

for (const target of allTargets) {
  test.describe(target.ui, () => {
    test("the docked panel, both tabs, and an article have no axe violations", async ({
      page,
    }) => {
      await openDocked(page, target);
      await parkOnScreen(page);
      const pageTab = await axe(page, "[data-docent-part='panel']");
      expect(pageTab.violations).toEqual([]);

      const badge = page.locator("[data-docent-part='badge']").first();
      const badgeBox = await badge.boundingBox();
      expect(badgeBox?.width).toBeGreaterThanOrEqual(24);
      expect(badgeBox?.height).toBeGreaterThanOrEqual(24);
      const rowBox = await page
        .locator("[data-docent-part='panel'] [data-docent-part='row']")
        .first()
        .boundingBox();
      expect(rowBox?.height).toBeGreaterThanOrEqual(24);

      await page.getByRole("tab", { name: "Guides" }).click();
      await page.locator("[data-docent-part='guides']").waitFor();
      const guides = await axe(page, "[data-docent-part='panel']");
      expect(guides.violations).toEqual([]);

      await page.getByRole("button", { name: /This page/ }).click();
      await page
        .getByRole("heading", { name: "This page", level: 3 })
        .waitFor();
      const article = await axe(page, "[data-docent-part='panel']");
      expect(article.violations).toEqual([]);
    });

    test("the floating panel has no axe violations", async ({ page }) => {
      await page.goto(
        `${target.origin}/dom-matrix?ui=${target.ui}&mode=floating`,
      );
      await page.getByRole("button", { name: "Help", exact: true }).click();
      const panel = page.locator("[data-docent-part='panel']");
      await expect(panel).toHaveAttribute("data-docent-mode", "floating");
      await expect(
        page.getByRole("button", { name: "Help", exact: true }),
      ).toHaveAttribute("aria-expanded", "true");
      const results = await axe(page, "[data-docent-part='panel']");
      expect(results.violations).toEqual([]);
    });

    test("the sheet at 375px expands, bars, and has no axe violations", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 375, height: 700 });
      await page.goto(`${target.origin}/dom-matrix?ui=${target.ui}&mode=auto`);
      await page.getByRole("button", { name: "Help", exact: true }).click();
      const panel = page.locator("[data-docent-part='panel']");
      await expect(panel).toHaveAttribute("data-docent-mode", "sheet");
      await expect(panel).toHaveAttribute("data-docent-sheet", "half");
      const half = await panel.boundingBox();
      expect(half?.height).toBeGreaterThan(350);
      expect(half?.height).toBeLessThan(500);
      expect(half?.width).toBeGreaterThan(300);

      await page.getByRole("button", { name: "Resize help" }).click();
      await expect(panel).toHaveAttribute("data-docent-sheet", "full");
      const full = await panel.boundingBox();
      expect(full?.height).toBeGreaterThan(600);

      await page
        .locator("[data-docent-part='panel'] [data-docent-part='row']")
        .first()
        .click();
      await expect(panel).toHaveAttribute("data-docent-sheet", "bar");
      const bar = await panel.boundingBox();
      expect(bar?.height).toBeLessThan(280);
      await expect(
        page.locator("[data-docent-part='badge']").first(),
      ).toBeAttached();
      const results = await axe(page, "[data-docent-part='panel']");
      expect(results.violations).toEqual([]);
    });

    // One test per route, so each route gets the full timeout.
    for (const route of modalRoutesFor(target, MODAL_ROUTES)) {
      test(`the ${route} scope index has no axe violations`, async ({
        page,
      }) => {
        await page.goto(`${target.origin}/modal/${route}?ui=${target.ui}`);
        await page.getByRole("button", { name: "Help", exact: true }).click();
        await page
          .locator("[data-docent-part='panel']")
          .waitFor({ state: "attached" });
        await page.getByTestId("open-modal").click();
        await page
          .locator('[role="dialog"], dialog[open]')
          .first()
          .waitFor({ state: "visible", timeout: 15_000 });
        await page
          .locator("[data-docent-part='scope-index']")
          .waitFor({ state: "attached" });
        await page.locator("[data-docent-action='disclose']").click();
        const results = await axe(page, "[data-docent-part='scope-index']");
        expect(results.violations, route).toEqual([]);
      });
    }

    test("the panel is a labelled landmark and rows are named buttons", async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== "chromium", "Chromium accessibility snapshot");
      await openDocked(page, target);
      const live = page.locator("[data-docent-part='live']");
      await expect(live).toHaveAttribute("aria-live", "polite");
      await expect(live).toHaveAttribute("aria-atomic", "true");
      await expect(live).toHaveText("");
      await parkOnScreen(page);
      await expect(
        page.getByRole("complementary", { name: "Help" }),
      ).toHaveCount(1);
      const snapshot = await page
        .locator("[data-docent-part='panel']")
        .ariaSnapshot();
      expect(snapshot).toContain("complementary");
      const labels = await page
        .locator("[data-docent-part='panel'] [data-docent-part='row']")
        .evaluateAll((els) =>
          els.map((el) => el.getAttribute("aria-label") ?? ""),
        );
      expect(labels.length).toBeGreaterThan(0);
      for (const label of labels) {
        expect(label).toMatch(/^\d+ \S+/);
        expect(label).not.toContain("Help for");
      }
    });

    test.describe("forced colours", () => {
      test.use({ forcedColors: "active" });

      test("the highlight outline stays drawn", async ({ page }) => {
        await openDocked(page, target);
        await parkOnScreen(page);
        await page
          .locator("[data-docent-part='panel'] [data-docent-part='row']")
          .first()
          .click();
        const outline = page.locator("[data-docent-part='outline']");
        await expect(outline).toBeAttached();
        const style = await outline.evaluate(
          (el) => getComputedStyle(el).outlineStyle,
        );
        expect(style).not.toBe("none");
        const results = await axe(page, "[data-docent-part='panel']");
        expect(results.violations).toEqual([]);
      });
    });

    test.describe("reduced motion", () => {
      test.use({ reducedMotion: "reduce" });

      test("docent runs no animations", async ({ page }) => {
        await openDocked(page, target);
        await parkOnScreen(page);
        await page
          .locator("[data-docent-part='panel'] [data-docent-part='row']")
          .first()
          .click();
        await expect(
          page.locator("[data-docent-part='outline']"),
        ).toBeAttached();
        const running = await page.evaluate(
          () =>
            document.getAnimations().filter((anim) => {
              const effect = anim.effect;
              const target =
                effect && "target" in effect ? effect.target : null;
              if (!(target instanceof Element)) return false;
              return (
                target.closest("[data-docent-ui], [data-docent-part]") !==
                  null && anim.playState === "running"
              );
            }).length,
        );
        expect(running).toBe(0);
        const results = await axe(page, "[data-docent-part='panel']");
        expect(results.violations).toEqual([]);
      });
    });
  });
}
