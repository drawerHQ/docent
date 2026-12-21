import { expect, test } from "vitest";
import {
  articlesForRoute,
  articleText,
  createMessages,
  entryText,
  groupArticles,
  type HelpArticle,
  type HelpEntry,
  routeMatches,
  searchHelp,
} from "../../../packages/core/src/index.ts";

function guide(
  id: string,
  routes?: string[],
  extra?: Partial<HelpArticle>,
): HelpArticle {
  return {
    id,
    title: extra?.title ?? id,
    summary: extra?.summary ?? `${id} summary`,
    body: extra?.body ?? [],
    ...(routes ? { routes } : {}),
    ...(extra?.group ? { group: extra.group } : {}),
    ...(extra?.link ? { link: extra.link } : {}),
  };
}

function topic(id: string, extra?: Partial<HelpEntry>): HelpEntry {
  return {
    id,
    title: extra?.title ?? id,
    summary: extra?.summary ?? `${id} summary`,
    ...extra,
  };
}

test("route patterns match the spec examples", () => {
  expect(routeMatches("/projects", "/projects")).toBe(true);
  expect(routeMatches("/projects", "/projects/a")).toBe(false);
  expect(routeMatches("/projects/*", "/projects/a")).toBe(true);
  expect(routeMatches("/projects/*", "/projects/a/b")).toBe(true);
  expect(routeMatches("/projects/*", "/projects")).toBe(false);
  expect(routeMatches("/projects/*/settings", "/projects/a/settings")).toBe(
    true,
  );
  expect(routeMatches("/projects/*/settings", "/projects/a")).toBe(false);
  expect(routeMatches("/projects/*/settings", "/projects/a/b/settings")).toBe(
    false,
  );
  expect(routeMatches("/a.b", "/axb")).toBe(false);
  expect(routeMatches("/a.b", "/a.b")).toBe(true);
  expect(routeMatches("/a*", "/ab")).toBe(false);
  expect(routeMatches("/a*", "/a*")).toBe(true);
  expect(routeMatches("/projects", "/Projects")).toBe(false);
});

test("one trailing slash, the query string, and the hash are ignored", () => {
  expect(routeMatches("/projects", "/projects/")).toBe(true);
  expect(routeMatches("/projects/", "/projects")).toBe(true);
  expect(routeMatches("/projects", "/projects?tab=1")).toBe(true);
  expect(routeMatches("/projects", "/projects#layers")).toBe(true);
  expect(routeMatches("/projects", "/projects?tab=1#layers")).toBe(true);
  expect(routeMatches("/projects", "/projects/?tab=1")).toBe(true);
});

test("the reports example ranks by specificity, then list order", () => {
  const guides = [
    guide("a", ["/reports/*"]),
    guide("b", ["/reports/*/edit"]),
    guide("c", ["/reports/new"]),
  ];
  const ids = (pathname: string): string[] => {
    return searchHelp("", { articles: guides, pathname }).map((result) => {
      return result.kind === "article" ? result.article.id : "";
    });
  };
  expect(ids("/reports/new")).toEqual(["c", "a", "b"]);
  expect(ids("/reports/7/edit")).toEqual(["b", "a", "c"]);
  expect(ids("/reports/7")).toEqual(["a", "b", "c"]);
  expect(
    articlesForRoute(guides, "/reports/new").map((article) => article.id),
  ).toEqual(["c", "a"]);
  expect(
    articlesForRoute(guides, "/reports/7/edit").map((article) => article.id),
  ).toEqual(["b", "a"]);
  expect(
    articlesForRoute(guides, "/reports/7").map((article) => article.id),
  ).toEqual(["a"]);
});

test("rank 1 is the area around a static prefix, and rank 2 is omitted", () => {
  const reports = [guide("reports", ["/reports"])];
  expect(
    articlesForRoute(reports, "/reports/q3").map((article) => article.id),
  ).toEqual(["reports"]);
  expect(articlesForRoute(reports, "/reports")).toEqual(reports);
  expect(articlesForRoute(reports, "/other")).toEqual([]);
  expect(articlesForRoute([guide("root", ["/"])], "/reports/q3")).toEqual([]);
  expect(articlesForRoute(reports, "/reports/?tab=1#top")).toEqual(reports);

  const tied = [guide("trailing", ["/a/*"]), guide("middle", ["/*/a"])];
  expect(articlesForRoute(tied, "/a/a").map((article) => article.id)).toEqual([
    "middle",
    "trailing",
  ]);
  const stars = [guide("two", ["/*/*"]), guide("one", ["/*"])];
  expect(articlesForRoute(stars, "/a/b").map((article) => article.id)).toEqual([
    "one",
    "two",
  ]);
  const same = [
    guide("first", ["/reports/new"]),
    guide("second", ["/reports/new"]),
  ];
  expect(
    articlesForRoute(same, "/reports/new").map((article) => article.id),
  ).toEqual(["first", "second"]);
});

test("article and entry text include searchable fields and skip author-only source", () => {
  const article: HelpArticle = {
    id: "billing",
    title: "Billing",
    summary: "Invoices and **payments**",
    body: [
      { heading: "Quarterly close" },
      "Export a CSV.",
      { list: ["Drafts", "Sent"] },
      { steps: ["Open reports", "Choose CSV"] },
    ],
    link: { label: "External manual", href: "https://example.com/manual" },
  };
  expect(articleText(article)).toBe(
    "Billing Invoices and payments Quarterly close Export a CSV. Drafts Sent Open reports Choose CSV",
  );
  expect(articleText(article)).not.toContain("External manual");

  const entry: HelpEntry = {
    id: "projects.export",
    title: "Export",
    summary: "Download **files**",
    keywords: ["csv", "pdf"],
    description: "Sends a `CSV`.",
    items: [{ title: "Excel", summary: "Spreadsheet" }],
    source: "Fig 9",
  };
  expect(entryText(entry)).toBe(
    "Export Download files csv pdf Sends a CSV. Excel Spreadsheet",
  );
  expect(entryText(entry)).not.toContain("Fig");
});

test("search matches body text and headings, and misses when a term is absent", () => {
  const billing: HelpArticle = {
    id: "billing",
    title: "Billing",
    summary: "Money",
    body: [{ heading: "Quarterly close" }, "Export a CSV before the audit."],
  };
  const heading = searchHelp("quarterly", {
    articles: [billing],
    pathname: "/other",
  });
  expect(heading).toEqual([{ kind: "article", article: billing, score: 3 }]);
  const body = searchHelp("audit", { articles: [billing], pathname: "/other" });
  expect(body).toEqual([{ kind: "article", article: billing, score: 1 }]);
  expect(
    searchHelp("arter", { articles: [billing], pathname: "/other" })[0]?.score,
  ).toBe(1.5);
  expect(
    searchHelp("zzzzz", { articles: [billing], pathname: "/other" }),
  ).toEqual([]);
});

test("typos count only for terms of 5 or more characters, and accents fold away", () => {
  const hello = topic("greet.hello", { title: "Hello", summary: "Greeting" });
  expect(
    searchHelp("helo", { articles: [], entries: [hello], pathname: "/" }),
  ).toEqual([]);
  expect(
    searchHelp("hellp", { articles: [], entries: [hello], pathname: "/" }),
  ).toEqual([{ kind: "entry", entry: hello, score: 2 }]);

  const cafe = guide("cafe.menu", undefined, {
    title: "Café menu",
    summary: "Drinks",
  });
  const plain = guide("cafe.plain", undefined, {
    title: "Cafe menu",
    summary: "Drinks",
  });
  expect(
    searchHelp("cafe", { articles: [cafe], pathname: "/" })[0]?.score,
  ).toBe(8);
  expect(
    searchHelp("café", { articles: [plain], pathname: "/" })[0]?.score,
  ).toBe(8);
});

test("scores use the best field, and on-screen entries sort ahead of other ties", () => {
  const layers = topic("map.layers.toggle", {
    title: "Layers",
    summary: "Toggle maps",
  });
  expect(
    searchHelp("layers", { articles: [], entries: [layers], pathname: "/" })[0]
      ?.score,
  ).toBe(8);
  expect(
    searchHelp("layer", { articles: [], entries: [layers], pathname: "/" })[0]
      ?.score,
  ).toBe(8);
  expect(
    searchHelp("ayer", { articles: [], entries: [layers], pathname: "/" })[0]
      ?.score,
  ).toBe(4);
  expect(
    searchHelp("toggle layers", {
      articles: [],
      entries: [layers],
      pathname: "/",
    })[0]?.score,
  ).toBe(12);

  const download = topic("projects.export", {
    title: "Download",
    summary: "Save a copy",
    keywords: ["csv"],
  });
  expect(
    searchHelp("csv", { articles: [], entries: [download], pathname: "/" })[0]
      ?.score,
  ).toBe(6);

  const world = topic("map.world", { title: "World", summary: "Globe" });
  expect(
    searchHelp("worle", { articles: [], entries: [world], pathname: "/" })[0]
      ?.score,
  ).toBe(2);

  const exports = topic("projects.export.csv", {
    title: "Exports",
    summary: "Download data",
  });
  expect(
    searchHelp("exprots", { articles: [], entries: [exports], pathname: "/" }),
  ).toEqual([{ kind: "entry", entry: exports, score: 2 }]);

  const page = guide("page.layers", ["/reports/*"], {
    title: "Layers",
    summary: "On the page",
  });
  const elsewhere = guide("other.layers", ["/other"], {
    title: "Layers",
    summary: "Elsewhere",
  });
  const weak = guide("page.weak", ["/reports/*"], {
    title: "Other",
    summary: "Layers",
  });
  const onScreen = searchHelp("layers", {
    articles: [elsewhere],
    entries: [layers],
    pathname: "/reports/7",
    onScreenIds: ["map.layers.toggle"],
  });
  expect(onScreen.map((result) => result.kind)).toEqual(["entry", "article"]);

  const tie = searchHelp("layers", {
    articles: [page],
    entries: [layers],
    pathname: "/reports/7",
    onScreenIds: ["map.layers.toggle"],
  });
  expect(tie.map((result) => result.kind)).toEqual(["article", "entry"]);

  const higher = searchHelp("layers", {
    articles: [weak],
    entries: [layers],
    pathname: "/reports/7",
    onScreenIds: ["map.layers.toggle"],
  });
  expect(higher[0]?.kind).toBe("entry");
  expect(higher[0]?.score).toBe(8);
});

test("an empty query lists every article by rank and ignores entries", () => {
  const guides = [
    guide("a", ["/reports/*"]),
    guide("b", ["/reports"]),
    guide("c", ["/other"]),
  ];
  const entry = topic("map.layers.toggle", { title: "Layers" });
  const first = searchHelp("", {
    articles: guides,
    entries: [entry],
    pathname: "/reports/7",
  });
  const second = searchHelp("   ", {
    articles: guides,
    entries: [entry],
    pathname: "/reports/7",
  });
  expect(first).toEqual(second);
  expect(
    first.every((result) => result.kind === "article" && result.score === 0),
  ).toBe(true);
  expect(
    first.map((result) => (result.kind === "article" ? result.article.id : "")),
  ).toEqual(["a", "b", "c"]);
});

test("equal matches keep list order across two calls", () => {
  const notes = [
    guide("notes.first", undefined, { title: "Notes" }),
    guide("notes.second", undefined, { title: "Notes" }),
  ];
  const once = searchHelp("notes", { articles: notes, pathname: "/elsewhere" });
  const twice = searchHelp("notes", {
    articles: notes,
    pathname: "/elsewhere",
  });
  expect(once).toEqual(twice);
  expect(
    once.map((result) => (result.kind === "article" ? result.article.id : "")),
  ).toEqual(["notes.first", "notes.second"]);
});

test("groups keep first-appearance order and label an overview article", () => {
  const t = createMessages();
  const articles = [
    guide("billing.home", undefined, { title: "Billing", group: "Billing" }),
    guide("billing.invoices", undefined, {
      title: "Invoices",
      group: "Billing",
    }),
    guide("welcome", undefined, { title: "Welcome" }),
    guide("maps.home", undefined, { title: "Maps", group: "Maps" }),
    guide("maps.layers", undefined, { title: "Layers", group: "Maps" }),
  ];
  expect(groupArticles(articles, t)).toEqual([
    {
      group: "Billing",
      items: [
        { article: articles[0], label: "Overview" },
        { article: articles[1], label: "Invoices" },
      ],
    },
    { group: "General", items: [{ article: articles[2], label: "Welcome" }] },
    {
      group: "Maps",
      items: [
        { article: articles[3], label: "Overview" },
        { article: articles[4], label: "Layers" },
      ],
    },
  ]);

  const general = guide("general.home", undefined, { title: "General" });
  expect(groupArticles([general], t)).toEqual([
    { group: "General", items: [{ article: general, label: "Overview" }] },
  ]);
});
