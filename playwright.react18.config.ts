import { defineConfig, devices } from "@playwright/test";
import { firefoxLaunchEnv } from "./tests/firefox-home.ts";

// Smoke and modal-matrix against the React 18.3 fixture build.
const port = Number(process.env.DOCENT_FIXTURES_PORT ?? 4180);
const origin = `http://127.0.0.1:${port}`;
const reuseExistingServer = !process.env.CI;

export default defineConfig({
  testDir: "e2e",
  testMatch: ["smoke.spec.ts", "modal-matrix.spec.ts"],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: origin,
  },
  webServer: {
    command: `pnpm --filter fixtures exec vite preview --config vite.react18.config.ts --host 127.0.0.1 --port ${port} --strictPort`,
    url: origin,
    reuseExistingServer,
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
