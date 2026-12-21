/**
 * The React and DOM UIs share `apps/fixtures`. Vue and Svelte each have their
 * own app. Adapter apps implement the page, a native dialog (`native-transform`),
 * and an aria-modal dialog (`radix-latest`, same test ids, not the Radix widget).
 * Library dialogs, the closed-by dialog, perf, and the phase-1 probe matrix stay
 * on the React fixtures app.
 */
type FixtureApp = "react" | "dom" | "vue" | "svelte";

export interface FixtureTarget {
  app: FixtureApp;
  origin: string;
  ui: string;
}

const fixturesPort = process.env.DOCENT_FIXTURES_PORT ?? "4173";
const vuePort = process.env.DOCENT_FIXTURES_VUE_PORT ?? "4273";
const sveltePort = process.env.DOCENT_FIXTURES_SVELTE_PORT ?? "4373";

export const fixturesOrigin = `http://127.0.0.1:${fixturesPort}`;
export const vueOrigin = `http://127.0.0.1:${vuePort}`;
export const svelteOrigin = `http://127.0.0.1:${sveltePort}`;

const reactTargets: readonly FixtureTarget[] = [
  { app: "react", origin: fixturesOrigin, ui: "react" },
];

/** React 18.3 runs the React routes only. The script sets this before launch. */
export const allTargets: readonly FixtureTarget[] =
  process.env.DOCENT_FIXTURES_REACT18 === "1"
    ? reactTargets
    : [
        ...reactTargets,
        { app: "dom", origin: fixturesOrigin, ui: "dom" },
        { app: "vue", origin: vueOrigin, ui: "vue" },
        { app: "svelte", origin: svelteOrigin, ui: "svelte" },
      ];

const adapterModalRoutes: ReadonlySet<string> = new Set([
  "radix-latest",
  "native-transform",
]);

/** Library dialogs and the closed-by dialog exist only in the React fixtures app. */
export function modalRoutesFor<T extends string>(
  target: FixtureTarget,
  routes: readonly T[],
): readonly T[] {
  if (target.app === "vue" || target.app === "svelte") {
    return routes.filter((route) => adapterModalRoutes.has(route));
  }
  return routes;
}
