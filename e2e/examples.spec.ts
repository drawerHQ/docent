import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

const base = Number(process.env.DOCENT_EXAMPLES_PORT_BASE ?? 4500);

const examples = [
  { name: "react-vite", port: base },
  { name: "nextjs", port: base + 1 },
  { name: "react-router", port: base + 2 },
  { name: "vue", port: base + 3 },
  { name: "svelte", port: base + 4 },
  { name: "vanilla", port: base + 5 },
] as const;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function intersects(left: Box, right: Box): boolean {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}

async function topicIds(page: Page): Promise<string[]> {
  const ids = await page
    .locator(
      "[data-docent-part='panel'] [data-docent-part='row'][data-docent-id]",
    )
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-docent-id") ?? ""),
    );
  return ids.filter((id) => id !== "").sort();
}

async function openHelp(page: Page): Promise<void> {
  const help = page.getByRole("button", { name: "Help", exact: true });
  await expect(help).toBeVisible();
  if ((await help.getAttribute("aria-expanded")) !== "true") {
    await help.click();
  }
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible();
}

async function expectOutlineOn(page: Page, controls: Locator): Promise<void> {
  const outline = page.locator("[data-docent-part='outline']");
  await expect(outline).toHaveCount(1);
  const outlineBox = await outline.boundingBox();
  if (!outlineBox) throw new Error("Missing outline box");
  const count = await controls.count();
  expect(count).toBeGreaterThan(0);
  const boxes: Box[] = [];
  for (let index = 0; index < count; index += 1) {
    const box = await controls.nth(index).boundingBox();
    if (!box) throw new Error("Missing control box");
    boxes.push(box);
  }
  expect(boxes.some((box) => intersects(outlineBox, box))).toBe(true);
}

test.describe.configure({ timeout: 120_000 });

for (const example of examples) {
  test.describe(example.name, () => {
    test("help follows the page, the dialog, and the route", async ({
      page,
    }) => {
      const origin = `http://127.0.0.1:${example.port}`;
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      page.on("pageerror", (error) => {
        problems.push(error.message);
      });
      page.on("response", (response) => {
        if (response.status() >= 400) {
          problems.push(`${response.status()} ${response.url()}`);
        }
      });

      await page.goto(origin);
      await expect(
        page.getByRole("heading", { name: "Slips", level: 1 }),
      ).toBeVisible();
      await openHelp(page);

      const badges = page.locator("[data-docent-part='badge'][data-docent-id]");
      // One badge per topic, on its primary instance; repeats show ×N in the index.
      await expect(badges).toHaveCount(4);
      await expect(
        page.locator("[data-docent-part='badge'][data-docent-id='slips.new']"),
      ).toHaveCount(1);
      await expect(
        page.locator("[data-docent-part='badge'][data-docent-id='slips.pin']"),
      ).toHaveCount(1);
      await expect(
        page.locator(
          "[data-docent-part='badge'][data-docent-id='slips.search']",
        ),
      ).toHaveCount(1);
      await expect(
        page.locator(
          "[data-docent-part='badge'][data-docent-id='slips.settings']",
        ),
      ).toHaveCount(1);
      for (let index = 0; index < 4; index += 1) {
        await expect(badges.nth(index)).toBeVisible();
      }

      const pinCount = page.locator(
        "[data-docent-part='topic']:has([data-docent-id='slips.pin']) [data-docent-part='row-count']",
      );
      await expect(pinCount).toHaveCount(1);
      await expect(pinCount).toHaveText("×3");

      // A focused tagged control is described by its help summary.
      const search = page.locator("[data-help='slips.search']");
      await search.focus();
      await expect(search).toHaveAccessibleDescription(
        "Find a slip by its first line.",
      );

      await page.getByRole("tab", { name: "Guides" }).click();
      await expect(
        page.locator("[data-docent-part='result-title']").first(),
      ).toHaveText("Writing a slip");
      await page.getByRole("tab", { name: "On this page" }).click();

      await page
        .locator("[data-docent-part='row'][data-docent-id='slips.pin']")
        .click();
      await expect(page.locator("[data-docent-part='description']")).toHaveText(
        "Pinned slips stay above the others.",
      );
      await expectOutlineOn(page, page.locator("[data-help='slips.pin']"));

      await page
        .locator("[data-docent-part='badge'][data-docent-id='slips.search']")
        .click();
      await expect(page.locator("[data-docent-part='description']")).toHaveText(
        "Matches the words written on each slip.",
      );
      await expectOutlineOn(page, page.locator("[data-help='slips.search']"));

      await page.getByRole("button", { name: "Settings", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Settings" });
      await expect(dialog).toBeVisible();
      await expect
        .poll(() => topicIds(page))
        .toEqual(["slips.confirm", "slips.density"]);
      await expect(
        page.locator("[data-docent-part='scope-index']"),
      ).toHaveCount(1);
      await page.getByRole("button", { name: "Done", exact: true }).click();
      await expect(dialog).toBeHidden();

      await page.getByRole("link", { name: "Archive", exact: true }).click();
      await expect(page).toHaveURL(/\/archive$/);
      await openHelp(page);
      await page.getByRole("tab", { name: "Guides" }).click();
      await expect(
        page.locator("[data-docent-part='result-title']").first(),
      ).toHaveText("The archive drawer");

      const axe = await new AxeBuilder({ page }).analyze();
      expect(axe.violations).toEqual([]);
      expect(problems).toEqual([]);
    });
  });
}
