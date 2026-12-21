import { defineConfig, devices } from "@playwright/test";
import { firefoxLaunchEnv } from "./tests/firefox-home.ts";

const port = Number(process.env.DOCENT_SITE_PORT ?? 4473);
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "e2e/site",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: origin,
  },
  webServer: {
    command: `node scripts/serve-static.mjs apps/site/out ${port} --headers apps/site/out/_headers`,
    url: origin,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: { env: firefoxLaunchEnv() },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
});
