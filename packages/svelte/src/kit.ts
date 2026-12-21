import type { HelpAdapter } from "@drawerhq/docent-dom";

/** The pieces of SvelteKit this adapter reads. The package never imports `$app`. */
export interface SvelteKitNavigation {
  page: { readonly url: { readonly pathname: string } };
  // SvelteKit's `goto` returns void or a promise. `void` in this union is the return type.
  // biome-ignore lint/suspicious/noConfusingVoidType: matches SvelteKit goto
  goto: (href: string) => void | Promise<unknown>;
  /** SvelteKit's `afterNavigate`. Without it the help index keeps the first route. */
  afterNavigate?: (callback: () => void) => void;
}

function pathnameOf(href: string): string {
  return new URL(href, "https://local").pathname;
}

/**
 * `{ pathname, navigate, subscribe }` for `setDocent`. Pass SvelteKit's `page`
 * state, `goto` and `afterNavigate`, and call `setDocent` during component
 * setup. Import this from `@drawerhq/docent-svelte/kit`.
 */
export function sveltekitAdapter(input: SvelteKitNavigation): HelpAdapter {
  let override: string | null = null;
  return {
    get pathname() {
      return override ?? input.page.url.pathname;
    },
    navigate(href) {
      override = pathnameOf(href);
      void Promise.resolve(input.goto(href)).finally(() => {
        override = null;
      });
    },
    subscribe(onRouteChange) {
      input.afterNavigate?.(() => onRouteChange());
      // SvelteKit drops the callback when the calling component is destroyed.
      return () => {};
    },
  };
}
