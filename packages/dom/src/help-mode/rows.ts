import {
  type ControlTopic,
  type HelpArticle,
  type IndexRow,
  safeHref,
} from "@drawerhq/docent-core";
import type { HelpTranslate } from "../types.js";
import { showMissingHint } from "./actions.js";
import { markdownChildren } from "./article.js";
import { node, type PatchChild, type PatchEl, text } from "./patch.js";

const HEADINGS = ["h2", "h3", "h4", "h5", "h6"] as const;

interface TopicListHandlers {
  onClick: EventListener;
  onKeyDown: EventListener;
  onPointerOver: EventListener;
  onPointerOut: EventListener;
  onFocusIn: EventListener;
  onFocusOut: EventListener;
}

export interface TopicListOptions {
  rows: readonly IndexRow[];
  readOnly: boolean;
  t: HelpTranslate;
  highlightId: string | null;
  globalExpanded: boolean;
  openItems: ReadonlySet<string>;
  cursor: string | null;
  articles: readonly HelpArticle[];
  icon?: ((name: string) => Node | null) | undefined;
  handlers: TopicListHandlers;
}

function countLabel(row: ControlTopic, t: HelpTranslate): string | null {
  if (row.count <= 1) return null;
  const key = row.virtualized ? "count.rendered" : "count.instances";
  return t(key, { count: row.count });
}

function indent(depth: number): PatchEl["style"] {
  if (depth <= 0) {
    return {
      key: "0",
      apply(el) {
        el.style.paddingInlineStart = "";
      },
    };
  }
  const pad = `${depth * 16}px`;
  return {
    key: pad,
    apply(el) {
      el.style.paddingInlineStart = pad;
    },
  };
}

function splitGlobal(rows: readonly IndexRow[]): {
  page: IndexRow[];
  global: IndexRow[];
} {
  const first = rows.findIndex((row) => row.kind === "topic" && row.global);
  if (first === -1) return { page: [...rows], global: [] };
  let start = first;
  while (start > 0 && rows[start - 1]?.kind === "group") start -= 1;
  return { page: rows.slice(0, start), global: rows.slice(start) };
}

function topicIds(
  page: readonly IndexRow[],
  global: readonly IndexRow[],
  globalExpanded: boolean,
): string[] {
  const ids: string[] = [];
  for (const row of page) {
    if (row.kind === "topic") ids.push(row.id);
  }
  if (!globalExpanded) return ids;
  for (const row of global) {
    if (row.kind === "topic") ids.push(row.id);
  }
  return ids;
}

function rowKey(row: IndexRow): string {
  return `${row.kind}:${row.id}`;
}

function readGuide(
  article: string,
  articles: readonly HelpArticle[],
  t: HelpTranslate,
): PatchChild {
  const known = articles.some((item) => item.id === article);
  if (known) {
    return node(
      "read",
      "button",
      {
        type: "button",
        "data-docent-part": "button",
        "data-docent-action": "read-guide",
        "data-docent-article": article,
      },
      [text("t", t("guides.read"))],
    );
  }
  const safe = safeHref(article);
  if (!safe) return text("read", t("guides.read"));
  if (safe.external) {
    return node(
      "read",
      "a",
      {
        href: safe.href,
        target: "_blank",
        rel: "noopener noreferrer",
        "data-docent-action": "read-guide",
        "data-docent-article": article,
      },
      [text("t", t("guides.read"))],
    );
  }
  return node(
    "read",
    "a",
    {
      href: safe.href,
      "data-docent-navigate": "internal",
      "data-docent-action": "read-guide",
      "data-docent-article": article,
    },
    [text("t", t("guides.read"))],
  );
}

function topicRow(
  row: IndexRow,
  options: TopicListOptions,
  activeId: string | null,
): PatchEl {
  if (row.kind === "group") {
    const tag = HEADINGS[Math.min(row.depth, HEADINGS.length - 1)] ?? "h2";
    return node(
      rowKey(row),
      tag,
      {
        "data-docent-part": "group",
        "data-docent-depth": String(row.depth),
      },
      [text("t", row.entry.title)],
      { style: indent(row.depth) },
    );
  }
  const title = row.entry?.title ?? row.id;
  const summary = row.entry?.summary ?? "";
  const count = countLabel(row, options.t);
  const missing =
    row.missing && showMissingHint() ? options.t("row.missing") : "";
  const name = missing ? `${row.n} ${title} ${missing}` : `${row.n} ${title}`;
  const selected = options.highlightId === row.id;
  const items = row.entry?.items ?? [];
  const description = row.entry?.description;
  const article = row.entry?.article;
  const iconName = row.entry?.icon;
  const draw = options.icon;
  const itemsOpen = options.openItems.has(row.id);
  const tabStop = !options.readOnly && row.id === activeId;
  const tabIndex = options.readOnly ? null : tabStop ? 0 : -1;
  const children: Array<PatchChild | null> = [
    node(
      "row",
      "button",
      {
        type: "button",
        "data-docent-part": "row",
        "data-docent-id": row.id,
        "data-docent-depth": String(row.depth),
        "aria-label": name,
        "aria-disabled": options.readOnly ? "true" : null,
      },
      [
        node("num", "span", { "data-docent-part": "row-number" }, [
          text("t", String(row.n)),
        ]),
        text("sp", " "),
        // The app's node is not part of the patch tree, so the patcher leaves
        // it alone. It is drawn again only when the icon name changes.
        iconName && draw
          ? node(
              "icon",
              "span",
              { "data-docent-part": "row-icon", "aria-hidden": "true" },
              [],
              {
                style: {
                  key: iconName,
                  apply: (el) => {
                    const glyph = draw(iconName);
                    el.replaceChildren(...(glyph ? [glyph] : []));
                  },
                },
              },
            )
          : null,
        node("title", "span", { "data-docent-part": "row-title" }, [
          text("t", title),
        ]),
        missing ? text("miss", ` ${missing}`) : null,
      ],
      {
        props: { disabled: options.readOnly, tabIndex },
        style: indent(row.depth),
      },
    ),
    count
      ? node("count", "span", { "data-docent-part": "row-count" }, [
          text("t", count),
        ])
      : null,
    summary
      ? node("summary", "span", { "data-docent-part": "row-summary" }, [
          text("t", summary),
        ])
      : null,
    options.readOnly
      ? null
      : node(
          "go",
          "button",
          {
            type: "button",
            "data-docent-part": "button",
            "data-docent-action": "go-to",
            "data-docent-target": row.id,
          },
          [text("t", options.t("row.goTo"))],
          { props: { tabIndex: tabStop ? 0 : -1 } },
        ),
    items.length > 0
      ? node(
          "items-btn",
          "button",
          {
            type: "button",
            "data-docent-part": "button",
            "data-docent-action": "toggle-items",
            "data-docent-id": row.id,
            "aria-expanded": itemsOpen ? "true" : "false",
          },
          [text("t", items.map((item) => item.title).join(", "))],
        )
      : null,
    itemsOpen
      ? node(
          "items",
          "ul",
          { "data-docent-part": "items" },
          items.map((item, index) =>
            node(`item-${index}`, "li", undefined, [
              node("title", "span", { "data-docent-part": "item-title" }, [
                text("t", item.title),
              ]),
              node("summary", "span", { "data-docent-part": "item-summary" }, [
                text("t", item.summary),
              ]),
            ]),
          ),
        )
      : null,
    selected && description
      ? node(
          "desc",
          "div",
          { "data-docent-part": "description" },
          markdownChildren([description], 4),
        )
      : null,
    selected && article
      ? readGuide(article, options.articles, options.t)
      : null,
  ];
  return node("topic", "div", { "data-docent-part": "topic" }, children, {
    // The wrapper key is the topic id so the row button inside is reused.
  });
}

function keyedRow(row: IndexRow, spec: PatchEl): PatchEl {
  return { ...spec, key: rowKey(row) };
}

export function topicListSpec(options: TopicListOptions): PatchEl {
  const { page, global } = splitGlobal(options.rows);
  const ordered = topicIds(page, global, options.globalExpanded);
  const activeId = ordered.includes(options.cursor ?? "")
    ? options.cursor
    : (ordered[0] ?? null);
  const pageRows = page.map((row) =>
    keyedRow(row, topicRow(row, options, activeId)),
  );
  const globalRows = options.globalExpanded
    ? global.map((row) => keyedRow(row, topicRow(row, options, activeId)))
    : [];
  return node(
    "topics",
    "div",
    { "data-docent-part": "topics" },
    [
      ...pageRows,
      global.length > 0
        ? node("global", "section", { "data-docent-part": "global-fold" }, [
            node(
              "fold",
              "button",
              {
                type: "button",
                "data-docent-part": "button",
                "data-docent-action": "global-fold",
                "aria-expanded": options.globalExpanded ? "true" : "false",
              },
              [text("t", options.t("group.global"))],
            ),
            ...globalRows,
          ])
        : null,
    ],
    { on: listenersOf(options.handlers) },
  );
}

function listenersOf(
  handlers: TopicListHandlers,
): Record<string, EventListener> {
  return {
    click: handlers.onClick,
    keydown: handlers.onKeyDown,
    pointerover: handlers.onPointerOver,
    pointerout: handlers.onPointerOut,
    focusin: handlers.onFocusIn,
    focusout: handlers.onFocusOut,
  };
}

export function emptyCopy(modal: boolean, t: HelpTranslate): string {
  return modal ? t("empty.dialog") : t("empty.page");
}

export function moveListCursor(
  event: KeyboardEvent,
  root: HTMLElement,
  ordered: readonly string[],
  id: string,
  readOnly: boolean,
  setCursor: (id: string) => void,
): void {
  if (readOnly) return;
  const index = ordered.indexOf(id);
  if (index < 0) return;
  let next = -1;
  if (event.key === "ArrowDown") next = Math.min(index + 1, ordered.length - 1);
  else if (event.key === "ArrowUp") next = Math.max(index - 1, 0);
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = ordered.length - 1;
  else return;
  event.preventDefault();
  const targetId = ordered[next];
  if (!targetId) return;
  setCursor(targetId);
  const button = root.querySelector(
    `[data-docent-part="row"][data-docent-id="${CSS.escape(targetId)}"]`,
  );
  if (button instanceof HTMLElement) button.focus();
}
