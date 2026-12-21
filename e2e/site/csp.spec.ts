import { expect, type Page, test } from "@playwright/test";

test.describe.configure({ timeout: 90_000 });

declare global {
  interface Window {
    __cspViolations?: string[];
  }
}

async function openUnderPolicy(page: Page, path: string): Promise<void> {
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
  await page.addInitScript(() => {
    const list: string[] = [];
    window.__cspViolations = list;
    document.addEventListener("securitypolicyviolation", (event) => {
      list.push(
        `${event.violatedDirective} ${event.blockedURI} ${event.sample}`,
      );
    });
  });
  await page.goto(path);
  await page.locator("[data-help='site.header.help'] button:visible").click();
  await expect(page.locator("[data-docent-part='panel']")).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForLoadState("networkidle");
  const violations = await page.evaluate(() => window.__cspViolations ?? []);
  expect(violations).toEqual([]);
  expect(problems).toEqual([]);
}

test("landing loads under the content security policy", async ({ page }) => {
  await openUnderPolicy(page, "/");
});

test("a docs page loads under the content security policy", async ({
  page,
}) => {
  await openUnderPolicy(page, "/docs");
});

test("play loads under the content security policy", async ({ page }) => {
  await openUnderPolicy(page, "/play");
});
