import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

test.describe.configure({ timeout: 90_000 });

interface DocsRoute {
  href: string;
  title: string;
  sectionSample: boolean;
}

const routesPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "docs-routes.json",
);
const routes = loadRoutes(routesPath);
const sectionRoutes = routes.filter((route) => route.sectionSample);
const otherRoutes = routes.filter((route) => !route.sectionSample);
if (sectionRoutes.length === 0) {
  throw new Error("docs route list has no section samples");
}

function loadRoutes(path: string): DocsRoute[] {
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error(`docs route list is empty (${path})`);
  }
  return parsed.map((item) => {
    if (!item || typeof item !== "object") throw new Error("bad docs route");
    if (!("href" in item) || !("title" in item) || !("sectionSample" in item)) {
      throw new Error("bad docs route");
    }
    if (typeof item.href !== "string" || item.href.length === 0) {
      throw new Error("bad docs route href");
    }
    if (typeof item.title !== "string" || item.title.length === 0) {
      throw new Error("bad docs route title");
    }
    if (typeof item.sectionSample !== "boolean") {
      throw new Error("bad docs route sectionSample");
    }
    return {
      href: item.href,
      title: item.title,
      sectionSample: item.sectionSample,
    };
  });
}

function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("pageerror", (error) => {
    problems.push(error.message);
  });
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

async function openHelp(page: Page): Promise<void> {
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
    timeout: 15_000,
  });
}

async function expectPage(page: Page, route: DocsRoute): Promise<void> {
  const response = await page.goto(route.href);
  if (!response?.ok()) {
    throw new Error(
      `${route.href} returned ${response?.status() ?? "no response"}`,
    );
  }
  await expect(page.locator("h1")).toHaveText(route.title);
}

for (const route of sectionRoutes) {
  test(`axe ${route.href}`, async ({ page }) => {
    await expectPage(page, route);
    await openHelp(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

for (const route of otherRoutes) {
  test(`axe ${route.href}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "full docs axe runs on Chromium");
    await expectPage(page, route);
    await openHelp(page);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("search finds a docs page", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/docs");
  await expect(page.locator("h1")).toHaveText("Introduction");
  // The navbar has a full and a compact trigger; one shows per width.
  await page.locator("[data-help='site.header.search']:visible").click();
  await page.locator("[data-help='site.search.query']").fill("React");
  const result = page
    .getByRole("dialog")
    .getByRole("option", { name: "React", exact: true });
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/docs\/quickstart\/react$/);
  await expect(page.locator("[data-help='site.copy-page']:visible")).toHaveText(
    "Copy page as Markdown",
  );
  expect(problems).toEqual([]);
});

test("markdown copies cover every docs page", async ({ request }) => {
  const llms = await request.get("/llms.txt");
  expect(llms.ok()).toBeTruthy();
  const llmsText = await llms.text();
  const full = await request.get("/llms-full.txt");
  expect(full.ok()).toBeTruthy();
  const fullText = await full.text();
  const search = await request.get("/search.json");
  expect(search.ok()).toBeTruthy();
  const index: unknown = await search.json();
  if (!index || typeof index !== "object" || !("type" in index)) {
    throw new Error("search.json has no type");
  }
  if (index.type !== "simple")
    throw new Error("search.json is not a simple index");
  for (const route of routes) {
    const mdPath = route.href === "/docs" ? "/docs.md" : `${route.href}.md`;
    expect(llmsText, route.href).toContain(`https://docent.drawer.sh${mdPath}`);
    expect(llmsText, route.href).toContain(route.title);
    const md = await request.get(mdPath);
    expect(md.ok(), mdPath).toBeTruthy();
    const body = (await md.text()).trim();
    expect(body.length, mdPath).toBeGreaterThan(0);
    expect(fullText, mdPath).toContain(body);
  }
});
