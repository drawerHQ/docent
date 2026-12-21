import {
  createLocalProvider,
  createRemoteProvider,
  defineHelp,
  type HelpArticle,
  type HelpRegistry,
  type HelpState,
  type RemoteHelpProvider,
} from "@drawerhq/docent-core";

const FIXTURE_IDS = [
  "c1",
  "c2",
  "c3",
  "c4",
  "c5",
  "c6a",
  "c6b",
  "c6c",
  "c6d",
  "c6e",
  "c7",
  "c8",
  "c9",
  "c10",
  "c11",
  "c12",
  "c13",
  "c14",
  "c15",
  "c16",
  "c17",
  "c18",
  "c19",
  "c20.slot",
  "c20.shadow",
  "c22a",
  "c22b",
  "c23",
  "c24",
  "c25",
  "modal.primary",
  "modal.secondary",
  "modal.outer",
  "modal.inner",
  "menu.one",
  "menu.two",
  "page.behind",
  "demo.button",
  "global.perf.menu",
  "global.perf.search",
] as const;

export const fixtureHelp: HelpRegistry = defineHelp(
  Object.fromEntries(
    FIXTURE_IDS.map((id) => [id, { title: id, summary: `Help for ${id}` }]),
  ),
);

export const fixtureArticles: HelpArticle[] = [
  {
    id: "guide.modal",
    title: "Dialogs",
    summary: "Help for dialogs",
    routes: ["/modal/*"],
    body: ["How dialogs work."],
  },
  {
    id: "guide.page",
    title: "This page",
    summary: "Help for the DOM matrix",
    routes: ["/dom-matrix"],
    body: ["How this page works. See [the dialog](/modal/radix-latest)."],
  },
];

export const remoteArticle: HelpArticle = {
  id: "remote.guide",
  title: "Remote guide",
  summary: "How remote help loads",
  routes: ["/remote"],
  body: ["The entries come from a local JSON file."],
};

/** One fixture route fetches help JSON. The security suite is the only caller. */
export function createRemoteHelp(): RemoteHelpProvider {
  return createRemoteProvider({
    fallback: createLocalProvider([
      defineHelp({
        "remote.topic": {
          title: "Remote topic",
          summary: "Fallback before the file loads.",
        },
      }),
    ]),
    load: async () => {
      const response = await fetch("/remote-help.json");
      if (!response.ok) {
        throw new Error(`Remote help failed (${response.status})`);
      }
      const payload: unknown = await response.json();
      return payload;
    },
  });
}

export function initialState(): Partial<HelpState> | undefined {
  // The matrix parks a docked panel off-screen so badges stay clickable,
  // including on a phone-width project. `mode=floating`, `mode=sheet`, or
  // `mode=auto` (viewport decides) opt out of that.
  const mode = new URLSearchParams(window.location.search).get("mode");
  if (mode === "auto") return undefined;
  if (mode === "floating" || mode === "sheet") return { mode };
  return { mode: "docked" };
}

/** Keeps `?ui=react` or `?ui=dom` on in-app links that do not set one. */
export function withFixtureUi(href: string): string {
  const url = new URL(href, window.location.href);
  const ui = new URLSearchParams(window.location.search).get("ui");
  if ((ui === "react" || ui === "dom") && !url.searchParams.has("ui")) {
    url.searchParams.set("ui", ui);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
