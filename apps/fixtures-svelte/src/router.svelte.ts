/** Path the help adapter reads. Updated before docent's own popstate listener. */
export const page = $state({
  url: { pathname: window.location.pathname },
});

/** `pushState` does not fire `popstate`, so the pathname is written here too. */
export function goto(href: string): void {
  const url = new URL(href, window.location.href);
  const next = `${url.pathname}${url.search}${url.hash}`;
  window.history.pushState(null, "", next);
  page.url.pathname = url.pathname;
}

window.addEventListener("popstate", () => {
  page.url.pathname = window.location.pathname;
});
