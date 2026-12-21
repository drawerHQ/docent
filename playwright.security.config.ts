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
const exampleBase = Number(process.env.DOCENT_EXAMPLES_PORT_BASE ?? 4500);
const reuseExistingServer = !process.env.CI;

function origin(examplePort: number): string {
  return `http://127.0.0.1:${examplePort}`;
}

export default defineConfig({
  testDir: "e2e",
  testMatch: "security.spec.ts",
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
    {
      command: `pnpm --filter example-react-vite exec vite preview --host 127.0.0.1 --port ${exampleBase} --strictPort`,
      url: origin(exampleBase),
      reuseExistingServer,
    },
    {
      command: `node scripts/serve-static.mjs examples/nextjs/out ${exampleBase + 1}`,
      url: origin(exampleBase + 1),
      reuseExistingServer,
    },
    {
      command: `pnpm --filter example-react-router exec vite preview --host 127.0.0.1 --port ${exampleBase + 2} --strictPort`,
      url: origin(exampleBase + 2),
      reuseExistingServer,
    },
    {
      command: `pnpm --filter example-vue exec vite preview --host 127.0.0.1 --port ${exampleBase + 3} --strictPort`,
      url: origin(exampleBase + 3),
      reuseExistingServer,
    },
    {
      command: `node scripts/serve-static.mjs examples/svelte/out ${exampleBase + 4}`,
      url: origin(exampleBase + 4),
      reuseExistingServer,
    },
    {
      command: `pnpm --filter example-vanilla exec vite preview --host 127.0.0.1 --port ${exampleBase + 5} --strictPort`,
      url: origin(exampleBase + 5),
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
