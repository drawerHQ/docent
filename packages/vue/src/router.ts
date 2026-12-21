import type { HelpAdapter } from "@drawerhq/docent-dom";
import type { Router } from "vue-router";

function pathnameOf(href: string): string {
  return new URL(href, "https://local").pathname;
}

/**
 * `{ pathname, navigate, subscribe }` for `createDocent`. `pathname` follows
 * `router.currentRoute`, `navigate` calls `router.push`, and `subscribe`
 * re-reads the pathname after each navigation (`router.afterEach`).
 *
 * `vue-router` is an optional peer. Import this from
 * `@drawerhq/docent-vue/router` so the main entry does not load it.
 */
export function vueRouterAdapter(router: Router): HelpAdapter {
  let override: string | null = null;
  return {
    get pathname() {
      return override ?? router.currentRoute.value.path;
    },
    navigate(href: string) {
      override = pathnameOf(href);
      void router.push(href).finally(() => {
        override = null;
      });
    },
    subscribe: (onRouteChange) => router.afterEach(() => onRouteChange()),
  };
}
