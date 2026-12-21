import type { HelpArticle } from "@drawerhq/docent-core";

const siteArticles: HelpArticle[] = [
  {
    id: "demo.pack",
    title: "Pack for North Ridge",
    summary: "Find gear, add missing items and check your progress.",
    group: "Kit list",
    routes: ["/audit"],
    body: [
      "Search for a piece of gear by name or category. Check its box once it’s in your pack.",
      "If something is missing, type its name in New item and press Enter. The filter clears so you can see the new row.",
      "Your packing list lasts until you reload this demo.",
    ],
  },
  {
    id: "site.uses-docent",
    title: "How this site uses docent",
    summary: "The same help mode runs on every page of this site.",
    group: "This site",
    routes: ["/", "/docs", "/docs/*", "/play"],
    body: [
      "The header Help button opens a live index of the controls on the current screen.",
      {
        list: [
          "Tags use data-help with a stable id.",
          "The text lives in help/registry.ts.",
          "A dialog or drawer replaces the index while it is open.",
        ],
      },
    ],
  },
  {
    id: "site.landing",
    title: "Landing page",
    summary: "The kit list is a small app running the React package.",
    group: "Landing",
    routes: ["/"],
    body: [
      "Press Help on the kit list. Badges appear on the tagged controls, and the index lists them.",
      "Open Settings. The index switches to the controls inside that dialog.",
    ],
  },
  {
    id: "site.docs",
    title: "Docs on this site",
    summary:
      "Documentation pages are tagged the same way as the rest of the site.",
    group: "Docs",
    routes: ["/docs", "/docs/*"],
    body: [
      "The sidebar, the table of contents, Copy page as Markdown, and the code-block copy buttons are tagged.",
      "Repeated copy buttons share one id and show a count.",
    ],
  },
  {
    id: "site.playground",
    title: "Playground",
    summary: "Each scenario changes which controls are on screen.",
    group: "Playground",
    routes: ["/play"],
    body: [
      "The scenario name is in the URL, so a link opens that scenario.",
      "The registry editor applies JSON after it validates. A bad edit keeps the last valid registry.",
    ],
  },
];

export default siteArticles;
