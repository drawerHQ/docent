import { expect, type Page, test } from "@playwright/test";

/* The site at phone and tablet widths. site.spec.ts covers desktop. */

const PHONE = { width: 390, height: 844 };

const helpButton = "[data-help='site.header.help'] button:visible";
const panel = "[data-docent-part='panel']";

test.use({ viewport: PHONE });

async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`${selector} has no box`);
  return found;
}

/** Opens help, retrying clicks that land before hydration. */
async function openHelp(page: Page, button = helpButton): Promise<void> {
  await expect(async () => {
    if ((await page.locator(panel).count()) === 0) {
      await page.locator(button).first().click();
    }
    await expect(page.locator(panel)).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/** Opens the menu, retrying clicks that land before hydration. */
async function openMenu(page: Page): Promise<void> {
  await expect(async () => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator("dialog.site-menu[open]")).toBeVisible({
      timeout: 1_000,
    });
  }).toPass({ timeout: 30_000 });
}

for (const width of [320, 390, 768]) {
  test(`the header is one row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    expect((await box(page, ".site-header")).height).toBeLessThanOrEqual(58);
    await expect(page.locator(".site-nav")).toBeHidden();
    await expect(page.locator(".site-menu-trigger")).toBeVisible();
  });
}

test("the full header is back at 1280px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.locator(".site-nav")).toBeVisible();
  await expect(page.locator(".site-menu-trigger")).toBeHidden();
});

test("the menu holds the pages and tools, and gives focus back", async ({
  page,
}) => {
  await page.goto("/why");
  await openMenu(page);
  const menu = page.locator("dialog.site-menu");
  for (const name of ["Why docent", "UI/UX", "Docs", "Playground", "GitHub"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(menu.getByRole("link", { name: "Why docent" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.locator(".site-menu-trigger")).toBeFocused();
});

test("the menu switches the theme and opens Customize", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await openMenu(page);
  await page
    .locator(".site-menu [data-help='site.header.theme'] button")
    .click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.locator(".site-menu [data-help='site.header.customize']").click();
  await expect(page.locator("dialog.site-menu")).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Customize" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close customize" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".site-menu-trigger")).toBeFocused();
});

for (const width of [390, 1280]) {
  test(`the settings dialog is centred at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(async () => {
      await page.locator("[data-help='demo.settings']").click();
      await expect(page.locator(".kit dialog[open]")).toBeVisible({
        timeout: 1_000,
      });
    }).toPass({ timeout: 30_000 });
    const dialog = await box(page, ".kit dialog[open]");
    const { clientWidth, innerHeight } = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      innerHeight: window.innerHeight,
    }));
    expect(
      Math.abs(dialog.x + dialog.width / 2 - clientWidth / 2),
    ).toBeLessThan(10);
    expect(
      Math.abs(dialog.y + dialog.height / 2 - innerHeight / 2),
    ).toBeLessThan(10);
  });

  for (const [name, url, opener] of [
    ["playground drawer", "/play?scenario=drawer", "play.drawer.open"],
    ["notes drawer", "/", "demo.notes"],
  ] as const) {
    test(`the ${name} is above the header at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(url);
      await expect(async () => {
        await page.locator(`[data-help='${opener}']`).click();
        await expect(page.locator(".drawer")).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 30_000 });
      const title = page.locator(".drawer h3, .drawer h2").first();
      const onTop = await title.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.left + 4,
          rect.top + rect.height / 2,
        );
        return hit?.closest(".drawer") !== null;
      });
      expect(onTop).toBe(true);
    });
  }
}

test("a playground dialog fills the phone and spaces its buttons", async ({
  page,
}) => {
  await page.goto("/play?scenario=dialogs");
  await expect(async () => {
    await page.locator("[data-help='play.dialogs.outer-open']").click();
    await expect(page.locator(".dialog-content")).toBeVisible({
      timeout: 1_000,
    });
  }).toPass({ timeout: 30_000 });
  expect((await box(page, ".dialog-content")).width).toBeGreaterThan(340);
  const inner = await box(page, "[data-help='play.dialogs.inner-open']");
  const close = await box(page, "[data-help='play.dialogs.outer-close']");
  expect(close.y - (inner.y + inner.height)).toBeGreaterThanOrEqual(8);
});

test("a picked control stays clear of the folded sheet", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await openHelp(page);
  for (const id of ["demo.filter", "demo.add", "site.how.show"]) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .locator(`[data-docent-part='row'][data-docent-id='${id}']`)
      .evaluate((row: HTMLElement) => row.click());
    await expect(page.locator(panel)).toHaveAttribute(
      "data-docent-sheet",
      "bar",
    );
    await expect
      .poll(async () => {
        const control = await box(page, `[data-help='${id}']`);
        const sheet = await box(page, panel);
        const header = await box(page, ".site-header");
        return (
          control.y >= header.y + header.height &&
          control.y + control.height <= sheet.y
        );
      })
      .toBe(true);
  }
});

test("the demo's Help brings the kit above the sheet", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await openHelp(page, "[data-help='demo.help'] button");
  await expect
    .poll(async () => {
      const filter = await box(page, "[data-help='demo.filter']");
      const sheet = await box(page, panel);
      return filter.y > 0 && filter.y + filter.height <= sheet.y;
    })
    .toBe(true);
});

test("help on a docs page leaves the closed menu out", async ({ page }) => {
  await page.goto("/docs/cli");
  await openHelp(page);
  const badge = (id: string) =>
    page.locator(`[data-docent-part='badge'][data-docent-id='${id}']`);
  await expect(badge("site.header.help")).toHaveCount(1);
  for (const id of [
    "site.header.github",
    "site.header.customize",
    "site.header.theme",
    "site.footer.drawer",
  ]) {
    await expect(badge(id)).toHaveCount(0);
  }
});

test("long code scrolls inside its block and takes focus", async ({ page }) => {
  await page.goto("/docs/cli");
  const pre = page.locator("#nd-page .site-code pre").first();
  await expect(pre).toHaveAttribute("tabindex", "0");
  const sizes = await pre.evaluate((el) => ({
    inner: el.scrollWidth,
    outer: el.clientWidth,
  }));
  expect(sizes.inner).toBeGreaterThan(sizes.outer);
});

test("the comparison switch shows the other tools", async ({ page }) => {
  await page.goto("/");
  const others = page.locator(".compare-cards dl").first();
  await expect(others).toBeHidden();
  await page.getByLabel("Show Driver.js, Intro.js and HelpLayer").check();
  await expect(others).toBeVisible();
});

test("an unknown address gets the site's own 404 page", async ({ page }) => {
  await page.goto("/404.html");
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await expect(page.locator(".site-header")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Go to the home page" }),
  ).toHaveAttribute("href", "/");
});

for (const width of [320, 390]) {
  for (const route of ["/", "/why", "/play", "/audit", "/docs/cli"]) {
    test(`no horizontal scroll on ${route} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(route);
      const over = await page.evaluate(() => {
        const root = document.documentElement;
        return root.scrollWidth - root.clientWidth;
      });
      expect(over).toBeLessThanOrEqual(1);
    });
  }
}
