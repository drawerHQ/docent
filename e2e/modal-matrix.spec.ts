import { expect, type Page, test } from "@playwright/test";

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

const EXPECTED: Record<ModalRoute, { reason: string; topics: string[] }> = {
  "radix-latest": {
    reason: "suppression",
    topics: ["modal.primary", "modal.secondary"],
  },
  "radix-1-1-16": {
    reason: "suppression",
    topics: ["modal.primary", "modal.secondary"],
  },
  "radix-nested": { reason: "suppression", topics: ["modal.outer"] },
  "radix-menu": {
    reason: "suppression",
    topics: ["modal.primary", "modal.secondary"],
  },
  "radix-untagged": { reason: "suppression", topics: [] },
  "radix-non-modal": {
    reason: "page",
    topics: ["modal.primary", "modal.secondary", "page.behind"],
  },
  "headless-ui": {
    reason: "aria-modal",
    topics: ["modal.primary", "modal.secondary"],
  },
  mui: { reason: "aria-modal", topics: ["modal.primary", "modal.secondary"] },
  "react-aria": {
    reason: "suppression",
    topics: ["modal.primary", "modal.secondary"],
  },
  ark: { reason: "aria-modal", topics: ["modal.primary", "modal.secondary"] },
  mantine: {
    reason: "aria-modal",
    topics: ["modal.primary", "modal.secondary"],
  },
  "native-transform": {
    reason: "native",
    topics: ["modal.primary", "modal.secondary"],
  },
  "native-closedby": {
    reason: "native",
    topics: ["modal.primary", "modal.secondary"],
  },
};

async function probeState(page: Page) {
  return page.evaluate(() => window.__docentProbe!.state());
}

async function openRoute(page: Page, route: ModalRoute) {
  await page.goto(`/modal/${route}?probe=1`);
  await page.getByTestId("open-modal").click();
  await page
    .locator('[role="dialog"], dialog[open]')
    .first()
    .waitFor({ state: "visible", timeout: 15_000 })
    .catch(() => undefined);
  await page.evaluate(() => {
    window.__docentProbe?.sync();
  });
  if (route !== "radix-non-modal") {
    await page.waitForFunction(
      () => window.__docentProbe?.state().active.reason !== "page",
    );
  }
  await page.evaluate(() => {
    window.__docentProbe?.sync();
  });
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

async function requireBadge(page: Page, route: ModalRoute) {
  const badge = page.locator("[data-docent-nofocus]").first();
  if (route === "radix-untagged") {
    expect(await badge.count()).toBe(0);
    return null;
  }
  expect(await badge.count()).toBeGreaterThan(0);
  return badge;
}

for (const route of MODAL_ROUTES) {
  test.describe(`modal/${route}`, () => {
    test("active scope, reason and listed controls", async ({ page }) => {
      await openRoute(page, route);
      if (route === "radix-nested") {
        await page.getByTestId("open-inner").click();
        await page.getByTestId("inner-dialog").waitFor({ state: "visible" });
        await page.evaluate(() => {
          window.__docentProbe?.sync();
        });
        await page.waitForFunction(() =>
          window.__docentProbe?.state().topicIds.includes("modal.inner"),
        );
        const inner = await probeState(page);
        expect(inner.active.kind).toBe("dialog");
        expect(inner.topicIds).toContain("modal.inner");
        await page.getByRole("button", { name: "Close inner" }).click();
        await page.evaluate(() => {
          window.__docentProbe?.sync();
        });
        await page.waitForFunction(() =>
          window.__docentProbe?.state().topicIds.includes("modal.outer"),
        );
        return;
      }
      if (route === "radix-menu") {
        await page.getByTestId("open-menu").click();
        await page.locator('[role="menu"]').waitFor({ state: "visible" });
        await page.evaluate(() => {
          window.__docentProbe?.sync();
        });
        await page.waitForFunction(() =>
          window.__docentProbe?.state().topicIds.includes("menu.one"),
        );
        const menu = await probeState(page);
        expect(menu.active.kind).toBe("dialog");
        expect(menu.topicIds).toEqual(
          expect.arrayContaining(["menu.one", "modal.primary"]),
        );
        await page.keyboard.press("Escape");
        await page.waitForFunction(
          () => !window.__docentProbe?.state().topicIds.includes("menu.one"),
        );
        const after = await probeState(page);
        expect(after.active.kind).toBe("dialog");
        return;
      }
      const state = await probeState(page);
      const exp = EXPECTED[route];
      expect(state.active.reason).toBe(exp.reason);
      if (route !== "radix-non-modal") {
        expect(state.active.kind).toBe("dialog");
      }
      if (route === "radix-untagged") {
        expect(state.topicIds).toEqual([]);
        expect(state.active.modal).toBe(true);
      } else if (route === "radix-non-modal") {
        expect(state.active.reason).toBe("page");
        expect(state.topicIds.sort()).toEqual(exp.topics.sort());
      } else {
        expect(state.topicIds.sort()).toEqual(exp.topics.sort());
      }
    });

    test("badge presses do not dismiss or increment page counter", async ({
      page,
    }) => {
      await openRoute(page, route);
      const before = await pageCounter(page);
      const badge = await requireBadge(page, route);
      if (!badge) {
        return;
      }
      await expect(badge).toBeVisible();
      await badge.click({ button: "left" });
      await badge.click({ button: "middle" });
      await badge.click({ button: "right" });
      expect(await dialogOpen(page)).toBe(true);
      expect(await pageCounter(page)).toBe(before);
    });

    test("Tab from dialog input reaches probe row buttons", async ({
      page,
    }) => {
      await openRoute(page, route);
      if (route === "radix-untagged" || route === "radix-non-modal") {
        return;
      }
      const input = page.getByTestId("modal-input");
      const row = page.locator("[data-docent-row]").first();
      await input.focus();
      let focused = false;
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press("Tab");
        if (await row.evaluate((el) => document.activeElement === el)) {
          focused = true;
          break;
        }
      }
      expect(focused).toBe(true);
    });

    test("badge press preserves text selection in dialog input", async ({
      page,
    }) => {
      await openRoute(page, route);
      const sel = await page.evaluate(() => {
        const el = document.getElementById("modal-input") as HTMLInputElement;
        return { start: el.selectionStart, end: el.selectionEnd };
      });
      const badge = await requireBadge(page, route);
      if (!badge) {
        return;
      }
      await badge.click();
      const after = await page.evaluate(() => {
        const el = document.getElementById("modal-input") as HTMLInputElement;
        return { start: el.selectionStart, end: el.selectionEnd };
      });
      expect(after).toEqual(sel);
    });

    test("badge overlaps its control clip box", async ({ page }) => {
      await openRoute(page, route);
      if (route === "radix-untagged" || route === "radix-non-modal") {
        return;
      }
      const helpId = route === "radix-nested" ? "modal.outer" : "modal.primary";
      const control = page.locator(`[data-help="${helpId}"]`);
      const badge = page.locator("[data-docent-nofocus]").first();
      // The probe draws its badges only on sync(). Open animations (Mantine,
      // transformed dialogs) move the control after the first sync, so
      // re-sync on every poll until the animation has finished.
      await expect
        .poll(async () => {
          await page.evaluate(() => {
            window.__docentProbe?.sync();
          });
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

    if (route === "native-closedby") {
      test("badge does not light-dismiss; backdrop still does", async ({
        page,
      }) => {
        await openRoute(page, route);
        const badge = page.locator("[data-docent-nofocus]").first();
        await badge.click();
        expect(await dialogOpen(page)).toBe(true);
        const closed = await page.evaluate(() => {
          const dlg = document.getElementById(
            "native-closedby-dlg",
          ) as HTMLDialogElement | null;
          return dlg?.open ?? false;
        });
        expect(closed).toBe(true);
        await page.mouse.click(8, 8);
        await page.waitForFunction(() => {
          const dlg = document.getElementById(
            "native-closedby-dlg",
          ) as HTMLDialogElement | null;
          return !dlg?.open;
        });
      });
    }

    if (route === "native-transform") {
      test("page host is non-interactive while native modal is open", async ({
        page,
      }) => {
        await openRoute(page, route);
        const state = await probeState(page);
        expect(state.pageHostInteractive).toBe(false);
      });
    }
  });
}

test.describe("modal tap project", () => {
  for (const route of MODAL_ROUTES) {
    test(`tap badge leaves ${route} open`, async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name !== "touch-chromium",
        "touch project only",
      );
      await openRoute(page, route);
      const before = await pageCounter(page);
      const badge = await requireBadge(page, route);
      if (!badge) {
        return;
      }
      await badge.tap();
      expect(await dialogOpen(page)).toBe(true);
      expect(await pageCounter(page)).toBe(before);
    });
  }
});
