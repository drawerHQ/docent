import {
  defineHelp,
  type HelpArticle,
  type HelpRegistry,
} from "@drawerhq/docent-core";

const IDS = [
  "c1",
  "c2",
  "modal.primary",
  "modal.secondary",
  "page.behind",
] as const;

export const content: HelpRegistry = defineHelp(
  Object.fromEntries(
    IDS.map((id) => [id, { title: id, summary: `Help for ${id}` }]),
  ),
);

export const articles: HelpArticle[] = [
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

/** The shared suite reads `?mode=` so sheet and floating runs share one page. */
export function initialState():
  | { mode: "docked" | "floating" | "sheet" }
  | undefined {
  const mode = new URLSearchParams(window.location.search).get("mode");
  if (mode === "auto") return undefined;
  if (mode === "floating" || mode === "sheet") return { mode };
  return { mode: "docked" };
}
