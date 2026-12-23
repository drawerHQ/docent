import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

test.describe.configure({ timeout: 90_000 });

const scenarios = [
  "dialogs",
  "toolbar",
  "table",
  "scrollers",
  "drawer",
] as const;

function tabKeyFor(browserName: string): string {
  return browserName === "webkit" && process.platform === "darwin"
    ? "Alt+Tab"
    : "Tab";
}

function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => {
    problems.push(error.message);
  });
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText ?? "failed";
    problems.push(`${request.method()} ${request.url()} ${reason}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

async function pressTabUntil(
  page: Page,
  selector: string,
  key: string,
): Promise<void> {
  const target = page.locator(selector).first();
  await expect(target).toBeAttached();
  for (let step = 0; step < 80; step += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

async function openHelp(page: Page, tabKey: string): Promise<void> {
  await pressTabUntil(
    page,
    '[data-help="site.header.help"] button:visible',
    tabKey,
  );
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
    timeout: 15_000,
  });
}

async function focusHelpRow(
  page: Page,
  id: string,
  tabKey: string,
): Promise<void> {
  const row = page.locator(
    `[data-docent-part="panel"] [data-docent-part="row"][data-docent-id="${id}"]`,
  );
  await expect(row).toBeVisible();
  let homed = false;
  for (let step = 0; step < 100; step += 1) {
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        part: el?.getAttribute("data-docent-part") ?? "",
        id: el?.getAttribute("data-docent-id") ?? "",
      };
    });
    if (state.part === "row" && state.id === id) return;
    if (state.part === "row" && !homed) {
      await page.keyboard.press("Home");
      homed = true;
      continue;
    }
    if (state.part === "row") {
      await page.keyboard.press("ArrowDown");
      continue;
    }
    await page.keyboard.press(tabKey);
  }
  await expect(row).toBeFocused();
}

async function goToControl(
  page: Page,
  id: string,
  tabKey: string,
): Promise<void> {
  await focusHelpRow(page, id, tabKey);
  await page.keyboard.press(tabKey);
  await expect(
    page.locator(`[data-docent-action="go-to"][data-docent-target="${id}"]`),
  ).toBeFocused();
  await page.keyboard.press("Enter");
}

async function expectLandmarks(
  page: Page,
  h1: string,
  { docs = false }: { docs?: boolean } = {},
): Promise<void> {
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(h1);
  await expect(page.locator("main")).toHaveCount(1);
  if (docs) {
    // The docs are driven from the sidebar: no banner or site footer on a
    // wide screen, and the page ends in Fumadocs' previous and next links.
    await expect(page.getByRole("banner")).toHaveCount(0);
    await expect(page.getByRole("contentinfo")).toHaveCount(0);
    await expect(
      page.getByRole("complementary", { name: "Docs" }),
    ).toBeVisible();
    return;
  }
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Site" })).toBeVisible();
}

// The scenario and colour-theme pickers are select-only comboboxes over a
// Fumadocs popover; data-value carries the current choice.
async function choose(
  page: Page,
  combobox: string,
  option: string,
): Promise<void> {
  await page.locator(combobox).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function contrastOf(page: Page, selector: string): Promise<number> {
  const ratio = await page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const parse = (color: string): [number, number, number, number] => {
        const match = /rgba?\(([^)]+)\)/.exec(color);
        if (!match?.[1]) throw new Error(`unparsed color ${color}`);
        const parts = match[1].split(",").map((part) => Number(part.trim()));
        return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
      };
      const channel = (value: number) => {
        const s = value / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      const lum = (rgb: [number, number, number, number]) =>
        0.2126 * channel(rgb[0]) +
        0.7152 * channel(rgb[1]) +
        0.0722 * channel(rgb[2]);
      const fg = parse(getComputedStyle(el).color);
      let bg = parse(getComputedStyle(el).backgroundColor);
      let node = el.parentElement;
      while (bg[3] < 1 && node) {
        const parent = parse(getComputedStyle(node).backgroundColor);
        const alpha = bg[3];
        bg = [
          bg[0] * alpha + parent[0] * (1 - alpha),
          bg[1] * alpha + parent[1] * (1 - alpha),
          bg[2] * alpha + parent[2] * (1 - alpha),
          alpha + parent[3] * (1 - alpha),
        ];
        node = node.parentElement;
      }
      if (bg[3] < 1) throw new Error("background stayed transparent");
      const lighter = Math.max(lum(fg), lum(bg));
      const darker = Math.min(lum(fg), lum(bg));
      return (lighter + 0.05) / (darker + 0.05);
    });
  return ratio;
}

async function expectContrast(page: Page): Promise<void> {
  await expect(
    page.locator("[data-docent-part='badge']").first(),
  ).toBeVisible();
  for (const selector of [
    "[data-site-header]",
    "main p",
    "[data-docent-part='badge']",
  ]) {
    expect(await contrastOf(page, selector)).toBeGreaterThanOrEqual(4.5);
  }
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
}

test("landing has one h1, landmarks, and a quiet console", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await expectLandmarks(page, "In-app help, right on cue.");
  await page.waitForLoadState("networkidle");
  expect(problems).toEqual([]);
});

test("docs has one h1, landmarks, and a quiet console", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/docs");
  await expectLandmarks(page, "Introduction", { docs: true });
  await expect(page.locator("[data-help='site.docs.sidebar']")).toBeVisible();
  await expect(
    page.locator("[data-help='site.docs.toc']").first(),
  ).toBeAttached();
  // Under "On this page" on a wide screen; a second copy ends narrow pages.
  await expect(
    page.locator("[data-help='site.copy-page']:visible"),
  ).toHaveCount(1);
  await expect(page.locator("[data-help='site.copy-code']")).toHaveCount(3);
  await page.waitForLoadState("networkidle");
  expect(problems).toEqual([]);
});

for (const scenario of scenarios) {
  test(`playground ${scenario} has one h1, landmarks, and a quiet console`, async ({
    page,
  }) => {
    const problems = watch(page);
    await page.goto(`/play?scenario=${scenario}`);
    await expectLandmarks(page, "Playground");
    await expect(page.locator("[data-help='play.scenario']")).toHaveAttribute(
      "data-value",
      scenario,
    );
    await page.waitForLoadState("networkidle");
    expect(problems).toEqual([]);
  });
}

test("axe finds no violations on the landing page", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
    timeout: 15_000,
  });
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test("axe finds no violations on the docs page", async ({ page }) => {
  await page.goto("/docs");
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
    timeout: 15_000,
  });
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

for (const scenario of scenarios) {
  test(`axe finds no violations on playground ${scenario}`, async ({
    page,
  }) => {
    await page.goto(`/play?scenario=${scenario}`);
    await expect(page.locator("[data-help='play.scenario']")).toHaveAttribute(
      "data-value",
      scenario,
    );
    await page.locator("[data-help='site.header.help'] button:visible").click();
    await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
      timeout: 15_000,
    });
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("keyboard path through the landing demo", async ({
  page,
  browserName,
}) => {
  const tabKey = tabKeyFor(browserName);
  await page.goto("/");
  await openHelp(page, tabKey);
  await expect(
    page.locator("[data-docent-part='badge'][data-docent-id='demo.add']"),
  ).toBeVisible();
  await expect(
    page.locator(
      "[data-docent-part='panel'] [data-docent-part='row'][data-docent-id='demo.add']",
    ),
  ).toBeVisible();
  await goToControl(page, "demo.settings", tabKey);
  await page.keyboard.press("Enter");
  await expect(page.locator("dialog[open]")).toBeVisible();
  await expect(
    page
      .locator("[data-docent-part='badge'][data-docent-id='demo.dialog.save']")
      .first(),
  ).toBeVisible();
  await expect(page.locator("[data-docent-id='demo.add']")).toHaveCount(0);
});

test("keyboard path through dialogs", async ({ page, browserName }) => {
  const tabKey = tabKeyFor(browserName);
  await page.goto("/play?scenario=dialogs");
  await expect(
    page.locator("[data-help='play.dialogs.native-open']"),
  ).toBeVisible();
  await openHelp(page, tabKey);
  await goToControl(page, "play.dialogs.native-open", tabKey);
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator(
        "[data-docent-part='badge'][data-docent-id='play.dialogs.native-confirm']",
      )
      .first(),
  ).toBeVisible();
  await expect(
    page.locator("[data-docent-id='play.dialogs.radix-confirm']"),
  ).toHaveCount(0);
  await expect(
    page.locator("[data-docent-id='play.dialogs.behind']"),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await goToControl(page, "play.dialogs.outer-open", tabKey);
  await page.keyboard.press("Enter");
  await pressTabUntil(page, "[data-help='play.dialogs.inner-open']", tabKey);
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator(
        "[data-docent-part='badge'][data-docent-id='play.dialogs.inner-note']",
      )
      .first(),
  ).toBeVisible();
  await expect(
    page.locator("[data-docent-id='play.dialogs.outer-note']"),
  ).toHaveCount(0);
});

test("keyboard path through the toolbar", async ({ page, browserName }) => {
  const tabKey = tabKeyFor(browserName);
  await page.goto("/play?scenario=toolbar");
  await expect(page.locator("[data-help='play.toolbar.mark']")).toHaveCount(4);
  await openHelp(page, tabKey);
  const topic = page.locator("[data-docent-part='topic']").filter({
    has: page.locator("[data-docent-id='play.toolbar.mark']"),
  });
  await expect(topic.locator("[data-docent-part='row-count']")).toHaveText(
    "×4",
  );
  await goToControl(page, "play.toolbar.mark", tabKey);
  await page.keyboard.press("Enter");
  await expect(page.locator(":focus")).toHaveAttribute("aria-pressed", "true");
});

test("keyboard path through the table", async ({ page, browserName }) => {
  const tabKey = tabKeyFor(browserName);
  await page.goto("/play?scenario=table");
  await expect(page.locator("[data-help='play.table.filter']")).toBeVisible();
  await openHelp(page, tabKey);
  await expect(
    page.locator("[data-docent-id='play.table.milestone']"),
  ).toHaveCount(0);
  const topic = page.locator("[data-docent-part='topic']").filter({
    has: page.locator(
      "[data-docent-part='row'][data-docent-id='play.table.row']",
    ),
  });
  await expect(topic.locator("[data-docent-part='row-count']")).toHaveText(
    /×\d+ rendered/,
  );
  const ledger = page.locator(".ledger");
  await ledger.evaluate((el) => {
    el.scrollTop = 5000 * 32;
  });
  await expect(
    page.locator(
      "[data-docent-part='badge'][data-docent-id='play.table.milestone']",
    ),
  ).toBeVisible();
  const before = await ledger.getAttribute("data-first-row");
  await page.locator("[data-help='play.table.scroll']").focus();
  await page.keyboard.press("PageDown");
  await expect(ledger).not.toHaveAttribute("data-first-row", before ?? "");
});

test("keyboard path through scrollers", async ({ page, browserName }) => {
  const tabKey = tabKeyFor(browserName);
  await page.goto("/play?scenario=scrollers");
  await expect(page.locator("[data-help='play.scrollers.far']")).toBeAttached();
  await openHelp(page, tabKey);
  await expect(
    page.locator(
      "[data-docent-part='panel'] [data-docent-part='row'][data-docent-id='play.scrollers.far']",
    ),
  ).toBeVisible();
  await expect(
    page.locator(
      "[data-docent-part='badge'][data-docent-id='play.scrollers.far']",
    ),
  ).toHaveCount(0);
  await goToControl(page, "play.scrollers.far", tabKey);
  await expect(
    page.locator("[data-help='play.scrollers.far']"),
  ).toBeInViewport();
  await expect(
    page.locator(
      "[data-docent-part='badge'][data-docent-id='play.scrollers.far']",
    ),
  ).toBeVisible();
});

test("keyboard path through the drawer", async ({ page, browserName }) => {
  const tabKey = tabKeyFor(browserName);
  await page.goto("/play?scenario=drawer");
  await expect(page.locator("[data-help='play.drawer.open']")).toBeVisible();
  await openHelp(page, tabKey);
  await goToControl(page, "play.drawer.open", tabKey);
  await page.keyboard.press("Enter");
  await expect(
    page
      .locator("[data-docent-part='badge'][data-docent-id='play.drawer.save']")
      .first(),
  ).toBeVisible();
  await expect(
    page.locator("[data-docent-id='play.drawer.behind']"),
  ).toHaveCount(0);
});

test("registry editor keeps the last valid registry", async ({ page }) => {
  await page.goto("/play?scenario=toolbar");
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
    timeout: 15_000,
  });
  const editor = page.locator("[data-help='play.editor.source']");
  await expect(editor).toContainText('"title": "Mark"');
  const source = await editor.inputValue();
  await editor.fill(source.replace('"title": "Mark"', '"title": "Stamp"'));
  await expect(
    page.locator("[data-docent-part='row-title']", { hasText: "Stamp" }),
  ).toBeVisible();
  await editor.fill("{");
  const alert = page.locator(".issue-list");
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("$");
  await expect(
    page.locator("[data-docent-part='row-title']", { hasText: "Stamp" }),
  ).toBeVisible();
  await page.locator("[data-help='play.editor.reset']").click();
  await expect(editor).toContainText('"title": "Mark"');
  await expect(
    page.locator("[data-docent-part='row-title']", { hasText: "Mark" }),
  ).toBeVisible();
});

test("scenario is stored in the URL", async ({ page }) => {
  await page.goto("/play");
  await page.getByRole("tab", { name: /^Table/ }).click();
  await expect(page).toHaveURL(/scenario=table/);
  await expect(page.locator("[data-help='play.table.filter']")).toBeVisible();
  // One history entry per change: a single Back returns to the default.
  await page.goBack();
  await expect(page).not.toHaveURL(/scenario=/);
  await expect(page.locator("[data-help='play.scenario']")).toHaveAttribute(
    "data-value",
    "dialogs",
  );
  await page.goto("/play?scenario=scrollers");
  await expect(page.locator("[data-help='play.scenario']")).toHaveAttribute(
    "data-value",
    "scrollers",
  );
  await expect(page.locator("[data-help='play.scrollers.far']")).toBeAttached();
});

test("light theme contrast is at least 4.5:1", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='badge']").first()).toBeVisible({
    timeout: 15_000,
  });
  await expectContrast(page);
});

test("dark theme contrast is at least 4.5:1", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.locator("[data-help='site.header.theme'] button").click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='badge']").first()).toBeVisible({
    timeout: 15_000,
  });
  await expectContrast(page);
});

test("forced colours contrast is at least 4.5:1", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='badge']").first()).toBeVisible({
    timeout: 15_000,
  });
  await expectContrast(page);
});

for (const width of [375, 768, 1280]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await noHorizontalScroll(page);
    await page.locator("[data-help='site.header.help'] button:visible").click();
    await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
      timeout: 15_000,
    });
    await noHorizontalScroll(page);
    if (width === 375 || width === 1280) {
      await expect(page.locator("[data-docent-part='panel']")).toHaveAttribute(
        "data-docent-mode",
        width === 375 ? "sheet" : "docked",
      );
    }
  });
}

for (const route of ["/", "/docs", "/play"]) {
  test(`guides include how this site uses docent on ${route}`, async ({
    page,
  }) => {
    await page.goto(route);
    await page.locator("[data-help='site.header.help'] button:visible").click();
    await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("tab", { name: "Guides" }).click();
    await expect(
      page.getByRole("button", { name: "How this site uses docent" }),
    ).toBeVisible();
  });
}

test("the Customize accent colors the help badges and persists", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("[data-help='demo.help'] button").click();
  const badge = page.locator("[data-docent-part='badge']").first();
  const color = () =>
    badge.evaluate((el) => getComputedStyle(el).backgroundColor);
  const original = await color();
  await page.locator("[data-help='site.header.customize']").click();
  await choose(page, "[data-customize='accent']", "Plum");
  await expect.poll(color).not.toBe(original);
  await page.reload();
  await page.locator("[data-help='site.header.customize']").click();
  await expect(page.locator("[data-customize='accent']")).toHaveAttribute(
    "data-value",
    "Plum",
  );
});

test("packing an item survives filtering the demo", async ({ page }) => {
  await page.goto("/");
  const draft = page.getByRole("textbox", { name: "New item" });
  const bottle = page.getByRole("checkbox", { name: "Water bottle" });
  // Typing before hydration can be lost, so retry the add until it lands.
  // Text typed before hydration stays in the field, and React then sees the
  // same value again and fires no change, so clear the field first.
  await expect(async () => {
    await draft.fill("");
    await draft.fill("Water bottle");
    await draft.press("Enter");
    await expect(bottle).toHaveCount(1, { timeout: 1_000 });
    // WebKit can take a while to hydrate when the whole suite runs at once.
  }).toPass({ timeout: 30_000 });
  await bottle.check();
  const filter = page.getByRole("textbox", { name: "Filter the kit list" });
  await filter.fill("map");
  await expect(bottle).toHaveCount(0);
  await filter.clear();
  await expect(bottle).toBeChecked();
});

test("help controls stay interactive when switching between dock and sheet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.locator('[data-help="site.header.help"] button:visible').click();
  const panel = page.locator('[data-docent-part="panel"]');
  await expect(panel).toHaveAttribute("data-docent-mode", "docked");
  await page.setViewportSize({ width: 390, height: 840 });
  const resize = panel.locator('[data-docent-action="sheet-handle"]');
  await resize.click();
  await expect(panel).toHaveAttribute("data-docent-sheet", "full");
  await resize.click();
  await expect(panel).toHaveAttribute("data-docent-sheet", "half");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(panel).toHaveAttribute("data-docent-mode", "docked");
  await panel.locator('[data-docent-action="close"]').click();
  await expect(panel).toHaveCount(0);
});
