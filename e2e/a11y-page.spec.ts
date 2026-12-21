import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import {
  allTargets,
  type FixtureTarget,
  modalRoutesFor,
} from "./fixture-targets.ts";

test.describe.configure({ timeout: 120_000 });

const TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

const MODALS = [
  "radix-latest",
  "radix-1-1-16",
  "radix-nested",
  "radix-menu",
  "radix-untagged",
  "radix-non-modal",
  "headless-ui",
  "mui",
  "react-aria",
  "ark",
  "mantine",
  "native-transform",
  "native-closedby",
] as const;

function surface(target: FixtureTarget): string {
  const path =
    target.app === "vue" || target.app === "svelte" ? "/dom-matrix" : "/";
  return `${target.origin}${path}?ui=${target.ui}`;
}

async function scan(page: Page, where: string): Promise<void> {
  await page.evaluate(async () => {
    const pending = document.getAnimations().filter((animation) => {
      const iterations = animation.effect?.getComputedTiming().iterations;
      return iterations !== Number.POSITIVE_INFINITY;
    });
    await Promise.all(
      pending.map((animation) => animation.finished.catch(() => undefined)),
    );
  });
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const message = results.violations
    .map((violation) => {
      const nodes = violation.nodes
        .map((node) => node.target.join(" "))
        .join("; ");
      return `${violation.id}: ${violation.help} [${nodes}]`;
    })
    .join("\n");
  expect(results.violations, `${where}\n${message}`).toEqual([]);
}

async function park(page: Page): Promise<void> {
  const panel = page.locator(".docent-fixture-panel");
  if ((await panel.count()) === 0) return;
  await panel.evaluate((el) => {
    if (!(el instanceof HTMLElement)) return;
    el.style.insetBlockStart = "0px";
    el.style.insetInlineStart = "auto";
    el.style.insetInlineEnd = "0px";
    el.style.maxBlockSize = "100vh";
    el.style.overflow = "auto";
    el.style.zIndex = "1";
  });
}

async function openHelp(page: Page): Promise<void> {
  const help = page.getByRole("button", { name: "Help", exact: true });
  await expect(help).toBeVisible();
  await help.click();
  await page
    .locator("[data-docent-part='panel']")
    .waitFor({ state: "attached" });
  await park(page);
}

for (const target of allTargets) {
  test.describe(target.ui, () => {
    test("whole page with help closed, open, and a topic selected", async ({
      page,
    }) => {
      await page.goto(surface(target));
      await expect(
        page.getByRole("button", { name: "Help", exact: true }),
      ).toBeVisible();
      await scan(page, "help closed");
      await openHelp(page);
      await scan(page, "help open");
      const badge = page.locator("[data-docent-part='badge']").first();
      await expect(badge).toBeVisible();
      await badge.click();
      await expect(
        page
          .locator(
            "[data-docent-part='outline'], [data-docent-part='description']",
          )
          .first(),
      ).toBeAttached();
      await scan(page, "topic selected");
    });

    for (const route of modalRoutesFor(target, MODALS)) {
      test(`whole page inside ${route}`, async ({ page }) => {
        await page.goto(`${target.origin}/modal/${route}?ui=${target.ui}`);
        await openHelp(page);
        await page.getByTestId("open-modal").click();
        await page
          .locator('[role="dialog"], dialog[open]')
          .first()
          .waitFor({ state: "visible" });
        if (route !== "radix-non-modal") {
          await page
            .locator("[data-docent-part='scope-index']")
            .waitFor({ state: "attached" });
        }
        await scan(page, route);
      });
    }
  });
}
