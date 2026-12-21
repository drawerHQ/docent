import { defineConfig, devices } from "@playwright/test";
import { firefoxLaunchEnv } from "./tests/firefox-home.ts";

const base = Number(process.env.DOCENT_EXAMPLES_PORT_BASE ?? 4500);
const reuseExistingServer = !process.env.CI;

function origin(port: number): string {
  return `http://127.0.0.1:${port}`;
}

// DOCENT_EXAMPLES_FROM=registry serves the examples that `pnpm release:dry-run`
// installed from the local registry and built, so the suite proves the
// published packages work.
const fromRegistry = process.env.DOCENT_EXAMPLES_FROM === "registry";
const registryRoot = ".release-dry-run/examples";

function serve(dir: string, port: number, spa: boolean) {
  const fallback = spa ? " --spa index.html" : "";
  return {
    command: `node scripts/serve-static.mjs ${dir} ${port}${fallback}`,
    url: origin(port),
    reuseExistingServer,
  };
}

function registryServers() {
  return [
    serve(`${registryRoot}/react-vite/dist`, base, true),
    serve(`${registryRoot}/nextjs/out`, base + 1, false),
    serve(`${registryRoot}/react-router/dist`, base + 2, true),
    serve(`${registryRoot}/vue/dist`, base + 3, true),
    serve(`${registryRoot}/svelte/out`, base + 4, false),
    serve(`${registryRoot}/vanilla/dist`, base + 5, true),
  ];
}

function workspaceServers() {
  return [
    {
      command: `pnpm --filter example-react-vite exec vite preview --host 127.0.0.1 --port ${base} --strictPort`,
      url: origin(base),
      reuseExistingServer,
    },
    serve("examples/nextjs/out", base + 1, false),
    {
      command: `pnpm --filter example-react-router exec vite preview --host 127.0.0.1 --port ${base + 2} --strictPort`,
      url: origin(base + 2),
      reuseExistingServer,
    },
    {
      command: `pnpm --filter example-vue exec vite preview --host 127.0.0.1 --port ${base + 3} --strictPort`,
      url: origin(base + 3),
      reuseExistingServer,
    },
    serve("examples/svelte/out", base + 4, false),
    {
      command: `pnpm --filter example-vanilla exec vite preview --host 127.0.0.1 --port ${base + 5} --strictPort`,
      url: origin(base + 5),
      reuseExistingServer,
    },
  ];
}

export default defineConfig({
  testDir: "e2e",
  testMatch: "examples.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  webServer: fromRegistry ? registryServers() : workspaceServers(),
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
