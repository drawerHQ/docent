import {
  articlesForRoute,
  groupArticles,
  type HelpArticle,
  type HelpEntry,
  type IndexRow,
  type SearchResult,
  safeHref,
  searchHelp,
} from "@drawerhq/docent-core";
import type { HelpTranslate } from "../types.js";
import { markdownChildren } from "./article.js";
import { node, type PatchEl, text } from "./patch.js";

export interface GuidesModel {
  rows: readonly IndexRow[];
  articles: readonly HelpArticle[];
  entries: readonly HelpEntry[];
  pathname: string;
  query: string;
  draft: string;
  debounced: string;
  articleId: string | null;
  t: HelpTranslate;
  listId: string;
  boxFocused: boolean;
  active: number;
  onInput: EventListener;
  onFocus: EventListener;
  onBlur: EventListener;
  onKeyDown: EventListener;
}

function optionId(listId: string, index: number): string {
  return `${listId}-opt-${index}`;
}

function articleButton(
  article: HelpArticle,
  id: string,
  label?: string,
): PatchEl {
  return node(
    `article:${article.id}`,
    "button",
    {
      type: "button",
      id,
      "data-docent-part": "button",
      "data-docent-action": "open-article",
      "data-docent-article": article.id,
    },
    [
      node("title", "span", { "data-docent-part": "result-title" }, [
        text("t", label ?? article.title),
      ]),
      node("summary", "span", { "data-docent-part": "result-summary" }, [
        text("t", article.summary),
      ]),
      article.group
        ? node("group", "span", { "data-docent-part": "result-group" }, [
            text("t", article.group),
          ])
        : null,
    ],
  );
}

function entryResult(
  entry: HelpEntry,
  onScreen: boolean,
  t: HelpTranslate,
  id: string,
): PatchEl {
  const kind = onScreen ? t("tab.onThisPage") : t("search.elsewhere");
  const body = [
    node("kind", "span", { "data-docent-part": "result-kind" }, [
      text("t", kind),
    ]),
    node("title", "span", { "data-docent-part": "result-title" }, [
      text("t", entry.title),
    ]),
    node("summary", "span", { "data-docent-part": "result-summary" }, [
      text("t", entry.summary),
    ]),
  ];
  if (!onScreen) {
    return node(
      `entry:${entry.id}`,
      "div",
      {
        id,
        "data-docent-part": "result-entry",
        "data-docent-id": entry.id,
      },
      body,
    );
  }
  return node(
    `entry:${entry.id}`,
    "button",
    {
      type: "button",
      id,
      "data-docent-part": "button",
      "data-docent-action": "select-entry",
      "data-docent-id": entry.id,
    },
    body,
  );
}

function articleLink(link: { label: string; href: string }): PatchEl | null {
  const safe = safeHref(link.href);
  if (!safe) {
    return node("link", "span", undefined, [text("t", link.label)]);
  }
  if (safe.external) {
    return node(
      "link",
      "a",
      {
        href: safe.href,
        target: "_blank",
        rel: "noopener noreferrer",
        "data-docent-part": "article-link",
      },
      [text("t", link.label)],
    );
  }
  return node(
    "link",
    "a",
    {
      href: safe.href,
      "data-docent-navigate": "internal",
      "data-docent-part": "article-link",
    },
    [text("t", link.label)],
  );
}

function articleView(article: HelpArticle, t: HelpTranslate): PatchEl {
  return node("article", "article", { "data-docent-part": "article" }, [
    node(
      "back",
      "button",
      {
        type: "button",
        "data-docent-part": "button",
        "data-docent-action": "guides-back",
      },
      [text("t", t("guides.back"))],
    ),
    node("title", "h3", undefined, [text("t", article.title)]),
    node(
      "body",
      "div",
      { "data-docent-part": "article-body" },
      markdownChildren(article.body, 3),
    ),
    article.link ? articleLink(article.link) : null,
  ]);
}

export function guidesSignature(model: GuidesModel): string {
  const open = model.articles.find((article) => article.id === model.articleId);
  if (open) return "article";
  return searchOf(model)
    .map((result) =>
      result.kind === "article" ? result.article.id : result.entry.id,
    )
    .join("|");
}

export function guidesOptionCount(model: GuidesModel): number | null {
  const open = model.articles.find((article) => article.id === model.articleId);
  if (open) return null;
  if (isGrouped(model)) return model.articles.length;
  return searchOf(model).length;
}

function isGrouped(model: GuidesModel): boolean {
  const routeArticles = articlesForRoute(model.articles, model.pathname);
  const open = model.articles.some((article) => article.id === model.articleId);
  return model.debounced.trim() === "" && routeArticles.length === 0 && !open;
}

function searchOf(model: GuidesModel): SearchResult[] {
  const onScreenIds = model.rows.flatMap((row) =>
    row.kind === "topic" ? [row.id] : [],
  );
  return searchHelp(model.debounced, {
    articles: model.articles,
    entries: model.entries,
    pathname: model.pathname,
    onScreenIds,
  });
}

export function activateGuidesOption(
  model: GuidesModel,
  index: number,
): {
  articleId?: string;
  entryId?: string;
} {
  if (isGrouped(model)) {
    const article = groupArticles(model.articles, model.t).flatMap(
      (group) => group.items,
    )[index]?.article;
    if (!article) return {};
    return { articleId: article.id };
  }
  const result = searchOf(model)[index];
  if (!result) return {};
  if (result.kind === "article") return { articleId: result.article.id };
  const onScreenIds = model.rows.flatMap((row) =>
    row.kind === "topic" ? [row.id] : [],
  );
  if (onScreenIds.includes(result.entry.id))
    return { entryId: result.entry.id };
  return {};
}

export function guidesSpec(model: GuidesModel): PatchEl {
  const open = model.articles.find((article) => article.id === model.articleId);
  const grouped = isGrouped(model);
  const results = open || grouped ? [] : searchOf(model);
  const onScreen = new Set(
    model.rows.flatMap((row) => (row.kind === "topic" ? [row.id] : [])),
  );
  const activeDesc =
    model.boxFocused && model.active >= 0
      ? optionId(model.listId, model.active)
      : null;
  let body: PatchEl;
  if (open) {
    body = articleView(open, model.t);
  } else if (grouped) {
    body = groupedArticles(model);
  } else {
    body = node(
      "results",
      "div",
      { id: model.listId, "data-docent-part": "guide-results" },
      [
        node("count", "p", { "data-docent-part": "result-count" }, [
          text("t", String(results.length)),
        ]),
        node(
          "ul",
          "ul",
          undefined,
          results.map((result, index) => {
            const id = optionId(model.listId, index);
            const child =
              result.kind === "article"
                ? articleButton(result.article, id)
                : entryResult(
                    result.entry,
                    onScreen.has(result.entry.id),
                    model.t,
                    id,
                  );
            return node(`li-${child.key}`, "li", undefined, [child]);
          }),
        ),
      ],
    );
  }
  return node("guides", "div", { "data-docent-part": "guides" }, [
    node(
      "search",
      "input",
      {
        type: "search",
        "aria-label": model.t("search.placeholder"),
        placeholder: model.t("search.placeholder"),
        "aria-controls": open ? null : model.listId,
        "aria-activedescendant": activeDesc,
      },
      [],
      {
        props: { value: model.draft },
        on: {
          input: model.onInput,
          focus: model.onFocus,
          blur: model.onBlur,
          keydown: model.onKeyDown,
        },
      },
    ),
    body,
  ]);
}

function groupedArticles(model: GuidesModel): PatchEl {
  const groups = groupArticles(model.articles, model.t);
  let index = 0;
  return node(
    "groups",
    "div",
    { id: model.listId, "data-docent-part": "guide-groups" },
    [
      node("count", "p", { "data-docent-part": "result-count" }, [
        text("t", String(model.articles.length)),
      ]),
      ...groups.map((group) =>
        node(`g:${group.group}`, "section", undefined, [
          node("h", "h3", { "data-docent-part": "guide-group" }, [
            text("t", group.group),
          ]),
          node(
            "ul",
            "ul",
            undefined,
            group.items.map((item) => {
              const id = optionId(model.listId, index);
              index += 1;
              return node(`li-${item.article.id}`, "li", undefined, [
                articleButton(item.article, id, item.label),
              ]);
            }),
          ),
        ]),
      ),
    ],
  );
}
