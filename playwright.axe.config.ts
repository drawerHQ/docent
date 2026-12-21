import { defineConfig, devices } from "@playwright/test";
import {
  fixturesOrigin,
  svelteOrigin,
  vueOrigin,
} from "./e2e/fixture-targets.ts";
import { firefoxLaunchEnv } from "./tests/firefox-home.ts";

const port = Number(process.env.DOCENT_FIXTURES_PORT ?? 4173);
const vuePort = Number(process.env.DOCENT_FIXTURES_VUE_PORT ?? 4273);
const sveltePort = Number(process.env.DOCENT_FIXTURES_SVELTE_PORT ?? 4373);
const reuseExistingServer = !process.env.CI;

export default defineConfig({
  testDir: "e2e",
  testMatch: "a11y-page.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  expect: { timeout: 15_000 },
  webServer: [
    {
      command: `pnpm --filter fixtures exec vite preview --host 127.0.0.1 --port ${port} --strictPort`,
      url: fixturesOrigin,
      reuseExistingServer,
    },
    {
      command: `pnpm --filter fixtures-vue exec vite preview --host 127.0.0.1 --port ${vuePort} --strictPort`,
      url: vueOrigin,
      reuseExistingServer,
    },
    {
      command: `pnpm --filter fixtures-svelte exec vite preview --host 127.0.0.1 --port ${sveltePort} --strictPort`,
      url: svelteOrigin,
      reuseExistingServer,
    },
  ],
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
