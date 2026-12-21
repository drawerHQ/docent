import { expect, type Page, test } from "@playwright/test";
import {
  allTargets,
  type FixtureTarget,
  modalRoutesFor,
} from "./fixture-targets.ts";

const MODAL_ROUTES = [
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

type ModalRoute = (typeof MODAL_ROUTES)[number];

const EXPECTED: Record<ModalRoute, { topics: string[] }> = {
  "radix-latest": { topics: ["modal.primary", "modal.secondary"] },
  "radix-1-1-16": { topics: ["modal.primary", "modal.secondary"] },
  "radix-nested": { topics: ["modal.outer"] },
  "radix-menu": { topics: ["modal.primary", "modal.secondary"] },
  "radix-untagged": { topics: [] },
  "radix-non-modal": {
    topics: ["modal.primary", "modal.secondary", "page.behind"],
  },
  "headless-ui": { topics: ["modal.primary", "modal.secondary"] },
  mui: { topics: ["modal.primary", "modal.secondary"] },
  "react-aria": { topics: ["modal.primary", "modal.secondary"] },
  ark: { topics: ["modal.primary", "modal.secondary"] },
  mantine: { topics: ["modal.primary", "modal.secondary"] },
  "native-transform": { topics: ["modal.primary", "modal.secondary"] },
  "native-closedby": { topics: ["modal.primary", "modal.secondary"] },
};

async function openRoute(page: Page, route: ModalRoute, target: FixtureTarget) {
  await page.goto(`${target.origin}/modal/${route}?ui=${target.ui}`);
  // The dialog covers the page, so Help is opened first and the watcher
  // rescans when the dialog appears.
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await page
    .locator("[data-docent-part='panel']")
    .waitFor({ state: "attached" });
  await page.getByTestId("open-modal").click();
  await page
    .locator('[role="dialog"], dialog[open]')
    .first()
    .waitFor({ state: "visible", timeout: 15_000 });
  if (route === "radix-non-modal") {
    await page
      .locator("[data-docent-part='panel'] [data-docent-part='row']")
      .first()
      .waitFor();
    return;
  }
  await page
    .locator("[data-docent-part='scope-index']")
    .waitFor({ state: "attached" });
}

async function topicIds(page: Page): Promise<string[]> {
  const ids = await page
    .locator("[data-docent-part='panel'] [data-docent-part='row']")
    .evaluateAll((els) =>
      els
        .map((el) => el.getAttribute("data-docent-id") ?? "")
        .filter((id) => id.length > 0),
    );
  return [...new Set(ids)].sort();
}

async function pageCounter(page: Page): Promise<number> {
  return Number.parseInt(
    (await page.getByTestId("page-counter").textContent()) ?? "0",
    10,
  );
}

async function dialogOpen(page: Page): Promise<boolean> {
  return page.locator('[role="dialog"], dialog[open]').first().isVisible();
}

async function focusKey(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!(el instanceof Element)) return "";
    const index = [...document.querySelectorAll("*")].indexOf(el);
    return [
      index,
      el.tagName,
      el.id,
      el.getAttribute("data-testid") ?? "",
      el.getAttribute("data-docent-action") ?? "",
      el.getAttribute("data-docent-id") ?? "",
    ].join(":");
  });
}

function tabKeyFor(browserName: string): string {
  // macOS WebKit follows Safari's default "Tab moves between text fields
  // only" setting, so buttons are reached with Option+Tab, as Safari
  // keyboard users do. Linux WebKit tabs to buttons with plain Tab.
  return browserName === "webkit" && process.platform === "darwin"
    ? "Alt+Tab"
    : "Tab";
}

async function animationFrames(page: Page, count = 2): Promise<void> {
  await page.evaluate(
    (frames) =>
      new Promise<void>((resolve) => {
        const step = (left: number) => {
          if (left === 0) {
            resolve();
            return;
          }
          requestAnimationFrame(() => step(left - 1));
        };
        step(frames);
      }),
    count,
  );
}

function badges(page: Page, route: ModalRoute) {
  const host = route === "radix-non-modal" ? "page" : "scope";
  return page.locator(
    `[data-docent-host="${host}"] [data-docent-part="badge"]`,
  );
}

function intersects(
  box: { x: number; y: number; width: number; height: number } | null,
  viewport: { width: number; height: number } | null,
): boolean {
  if (!box || !viewport) return false;
  return (
    box.x < viewport.width &&
    box.x + box.width > 0 &&
    box.y < viewport.height &&
    box.y + box.height > 0
  );
}

for (const target of allTargets) {
  for (const route of modalRoutesFor(target, MODAL_ROUTES)) {
    test.describe(`${target.ui} modal/${route}`, () => {
      test("listed controls match the active scope", async ({ page }) => {
        await openRoute(page, route, target);
        const before = await pageCounter(page);
        if (route === "radix-nested") {
          await page.getByTestId("open-inner").click();
          await page.getByTestId("inner-dialog").waitFor({ state: "visible" });
          await expect.poll(() => topicIds(page)).toContain("modal.inner");
          await page.getByRole("button", { name: "Close inner" }).click();
          await expect.poll(() => topicIds(page)).toContain("modal.outer");
          expect(await pageCounter(page)).toBe(before);
          return;
        }
        if (route === "radix-menu") {
          await page.getByTestId("open-menu").click();
          await page.locator('[role="menu"]').waitFor({ state: "visible" });
          await expect
            .poll(() => topicIds(page))
            .toEqual(expect.arrayContaining(["menu.one", "modal.primary"]));
          await page.keyboard.press("Escape");
          await expect.poll(() => topicIds(page)).not.toContain("menu.one");
          expect(await dialogOpen(page)).toBe(true);
          expect(await pageCounter(page)).toBe(before);
          return;
        }
        const exp = [...EXPECTED[route].topics].sort();
        await expect.poll(() => topicIds(page)).toEqual(exp);
        const scopeIndex = page.locator("[data-docent-part='scope-index']");
        if (route === "radix-non-modal") {
          await expect(scopeIndex).toHaveCount(0);
        } else {
          await expect(scopeIndex).toHaveCount(1);
        }
        expect(await pageCounter(page)).toBe(before);
      });

      test("badge presses do not dismiss or increment page counter", async ({
        page,
      }) => {
        await openRoute(page, route, target);
        const before = await pageCounter(page);
        const badge = badges(page, route).first();
        if (route === "radix-untagged") {
          await expect(badges(page, route)).toHaveCount(0);
          return;
        }
        await expect(badge).toBeVisible();
        await badge.click({ button: "left" });
        await badge.click({ button: "middle" });
        await badge.click({ button: "right" });
        expect(await dialogOpen(page)).toBe(true);
        expect(await pageCounter(page)).toBe(before);
      });

      test("Tab from dialog input reaches the scope index", async ({
        page,
        browserName,
      }) => {
        test.skip(
          route === "radix-untagged" || route === "radix-non-modal",
          "this dialog has no scope index",
        );
        await openRoute(page, route, target);
        const tabKey = tabKeyFor(browserName);
        const before = await pageCounter(page);
        const disclose = page.locator("[data-docent-action='disclose']");
        await expect(disclose).toBeVisible();
        const input = page.getByTestId("modal-input");
        await input.focus();
        await expect(input).toBeFocused();
        let previous = await focusKey(page);
        for (let i = 0; i < 40; i += 1) {
          if (await disclose.evaluate((el) => document.activeElement === el)) {
            break;
          }
          await page.keyboard.press(tabKey);
          await expect
            .poll(async () => {
              const reached = await disclose.evaluate(
                (el) => document.activeElement === el,
              );
              const active = await focusKey(page);
              return reached || active !== previous;
            })
            .toBe(true);
          previous = await focusKey(page);
        }
        await expect(disclose).toBeFocused();
        expect(await pageCounter(page)).toBe(before);
      });

      test("tabbing inside the dialog does not move docent containers", async ({
        page,
        browserName,
      }) => {
        await openRoute(page, route, target);
        const input = page.getByTestId("modal-input");
        await input.focus();
        await expect(input).toBeFocused();
        await expect
          .poll(() =>
            page.evaluate(
              () => document.querySelectorAll("[data-docent-host]").length,
            ),
          )
          .toBeGreaterThan(0);
        await animationFrames(page);
        const stableHosts = await page.evaluate(
          () => document.querySelectorAll("[data-docent-host]").length,
        );
        await animationFrames(page);
        expect(
          await page.evaluate(
            () => document.querySelectorAll("[data-docent-host]").length,
          ),
        ).toBe(stableHosts);
        await animationFrames(page);
        await page.evaluate(() => {
          let additions = 0;
          const previous = (
            window as Window & { __docentHostObs?: MutationObserver }
          ).__docentHostObs;
          previous?.disconnect();
          const observer = new MutationObserver((records) => {
            for (const record of records) {
              for (const node of record.addedNodes) {
                if (
                  node instanceof Element &&
                  node.hasAttribute("data-docent-host")
                ) {
                  additions += 1;
                }
              }
            }
          });
          observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
          });
          const state = window as Window & {
            __docentHostObs?: MutationObserver;
            __docentHostAdds?: () => number;
          };
          state.__docentHostObs = observer;
          state.__docentHostAdds = () => additions;
        });
        const tabKey = tabKeyFor(browserName);
        try {
          for (let i = 0; i < 20; i += 1) {
            await page.keyboard.press(tabKey);
            await animationFrames(page);
          }
          const additions = await page.evaluate(() => {
            const state = window as Window & {
              __docentHostAdds?: () => number;
            };
            return state.__docentHostAdds?.() ?? -1;
          });
          expect(additions).toBe(0);
        } finally {
          await page.evaluate(() => {
            const state = window as Window & {
              __docentHostObs?: MutationObserver;
            };
            state.__docentHostObs?.disconnect();
          });
        }
      });

      test("an element appended after the hosts moves them once, in order", async ({
        page,
      }) => {
        test.skip(route === "radix-non-modal", "this dialog has no scope host");
        await openRoute(page, route, target);
        const result = await page.evaluate(async () => {
          const scope = document.querySelector("[data-docent-host='scope']");
          const index = document.querySelector(
            "[data-docent-host='scope-index']",
          );
          if (!(scope instanceof Element) || !(index instanceof Element)) {
            throw new Error("missing docent hosts");
          }
          const parent = scope.parentElement;
          if (!parent || index.parentElement !== parent) {
            throw new Error("docent hosts are not siblings");
          }
          let additions = 0;
          const observer = new MutationObserver((records) => {
            for (const record of records) {
              for (const node of record.addedNodes) {
                if (
                  node instanceof Element &&
                  node.hasAttribute("data-docent-host")
                ) {
                  additions += 1;
                }
              }
            }
          });
          observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
          });
          const app = document.createElement("div");
          app.dataset.docentTestApp = "";
          parent.append(app);
          await new Promise<void>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => resolve());
            });
          });
          observer.disconnect();
          const hosts = [...parent.children].filter((el) =>
            el.hasAttribute("data-docent-host"),
          );
          return {
            additions,
            order: hosts.map((el) => el.getAttribute("data-docent-host")),
            appAt: [...parent.children].indexOf(app),
            firstHostAt: [...parent.children].indexOf(hosts[0] ?? app),
          };
        });
        expect(result.additions).toBe(2);
        expect(result.order).toEqual(["scope", "scope-index"]);
        expect(result.appAt).toBeLessThan(result.firstHostAt);
      });

      test("badge press preserves text selection in dialog input", async ({
        page,
      }) => {
        await openRoute(page, route, target);
        const before = await pageCounter(page);
        const sel = await page.evaluate(() => {
          const el = document.getElementById("modal-input") as HTMLInputElement;
          return { start: el.selectionStart, end: el.selectionEnd };
        });
        if (route === "radix-untagged") return;
        const badge = badges(page, route).first();
        await expect(badge).toBeVisible();
        await badge.click();
        const after = await page.evaluate(() => {
          const el = document.getElementById("modal-input") as HTMLInputElement;
          return { start: el.selectionStart, end: el.selectionEnd };
        });
        expect(after).toEqual(sel);
        expect(await pageCounter(page)).toBe(before);
      });

      test("badge overlaps its control clip box", async ({ page }) => {
        test.skip(
          route === "radix-untagged" || route === "radix-non-modal",
          "this dialog does not anchor a badge on a control",
        );
        await openRoute(page, route, target);
        const helpId =
          route === "radix-nested" ? "modal.outer" : "modal.primary";
        const control = page.locator(`[data-help="${helpId}"]`);
        const badge = page
          .locator(`[data-docent-part="badge"][data-docent-id="${helpId}"]`)
          .last();
        await expect(control).toHaveCount(1);
        await expect(badge).toBeVisible();
        // Open animations move the control; the watcher follows. Wait for it.
        await expect
          .poll(async () => {
            const cb = await control.boundingBox();
            const bb = await badge.boundingBox();
            if (!cb || !bb) return false;
            return (
              bb.x < cb.x + cb.width &&
              bb.x + bb.width > cb.x &&
              bb.y < cb.y + cb.height &&
              bb.y + bb.height > cb.y
            );
          })
          .toBe(true);
      });

      test("clicking a row scrolls an offscreen control into view", async ({
        page,
      }) => {
        test.skip(route === "radix-untagged", "this dialog has no help topics");
        await openRoute(page, route, target);
        const before = await pageCounter(page);
        const helpId =
          route === "radix-nested"
            ? "modal.outer"
            : route === "radix-non-modal"
              ? "page.behind"
              : "modal.primary";
        await page.evaluate((id) => {
          const el = document.querySelector(`[data-help="${id}"]`);
          if (!(el instanceof HTMLElement)) return;
          const dialog = el.closest("[role='dialog'], dialog");
          if (dialog instanceof HTMLElement) {
            dialog.style.overflow = "auto";
            dialog.style.maxBlockSize = "140px";
            el.style.marginBlockStart = "900px";
            return;
          }
          el.style.marginBlockStart = "200vh";
        }, helpId);
        const control = page.locator(`[data-help="${helpId}"]`);
        const viewport = page.viewportSize();
        expect(intersects(await control.boundingBox(), viewport)).toBe(false);
        const scopeIndex = page.locator("[data-docent-part='scope-index']");
        if ((await scopeIndex.count()) > 0) {
          await expect
            .poll(() =>
              page
                .locator(
                  `[data-docent-part='panel'] [data-docent-id='${helpId}']`,
                )
                .count(),
            )
            .toBeGreaterThan(0);
          await page.locator("[data-docent-action='disclose']").click();
          const row = page.locator(
            `[data-docent-part='scope-index'] [data-docent-id='${helpId}']`,
          );
          await row.waitFor({ state: "attached" });
          await row.evaluate((el) => {
            if (el instanceof HTMLElement) el.click();
          });
        } else {
          await page
            .locator(`[data-docent-part='panel'] [data-docent-id='${helpId}']`)
            .evaluate((el) => {
              if (el instanceof HTMLElement) el.click();
            });
        }
        await expect
          .poll(async () =>
            intersects(await control.boundingBox(), page.viewportSize()),
          )
          .toBe(true);
        expect(await dialogOpen(page)).toBe(true);
        expect(await pageCounter(page)).toBe(before);
      });

      if (route === "native-closedby") {
        test("badge does not light-dismiss; backdrop still does", async ({
          page,
        }) => {
          await openRoute(page, route, target);
          const badge = badges(page, route).first();
          await badge.click();
          expect(await dialogOpen(page)).toBe(true);
          const stillOpen = await page.evaluate(() => {
            const dlg = document.getElementById("native-closedby-dlg");
            return dlg instanceof HTMLDialogElement ? dlg.open : false;
          });
          expect(stillOpen).toBe(true);
          await page.mouse.click(8, 8);
          await page.waitForFunction(() => {
            const dlg = document.getElementById("native-closedby-dlg");
            return dlg instanceof HTMLDialogElement && !dlg.open;
          });
        });
      }

      if (route === "native-transform") {
        test("page host badges do not take clicks while the native modal is open", async ({
          page,
        }) => {
          await openRoute(page, route, target);
          const pointerEvents = await page.evaluate(() => {
            const badge = document.querySelector(
              "[data-docent-host='page'] [data-docent-part='badge']",
            );
            return badge instanceof HTMLElement
              ? getComputedStyle(badge).pointerEvents
              : "missing";
          });
          expect(pointerEvents).toBe("none");
        });
      }
    });
  }
}

for (const target of allTargets) {
  test.describe(`${target.ui} modal tap project`, () => {
    for (const route of modalRoutesFor(target, MODAL_ROUTES)) {
      test(`tap badge leaves ${route} open`, async ({ page }, testInfo) => {
        test.skip(
          testInfo.project.name !== "touch-chromium",
          "touch project only",
        );
        await openRoute(page, route, target);
        const before = await pageCounter(page);
        const badge = badges(page, route).first();
        if (route === "radix-untagged") {
          await expect(badges(page, route)).toHaveCount(0);
          return;
        }
        await expect(badge).toBeVisible();
        await badge.tap();
        expect(await dialogOpen(page)).toBe(true);
        expect(await pageCounter(page)).toBe(before);
      });
    }
  });
}
