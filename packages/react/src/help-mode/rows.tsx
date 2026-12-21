import {
  type ControlTopic,
  type HelpArticle,
  type IndexRow,
  safeHref,
} from "@drawerhq/docent-core";
import {
  type ReactElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { HelpMarkdown } from "../article-body.js";
import type { HelpTranslate } from "../types.js";
import { showMissingHint } from "./actions.js";
import { setHover } from "./hover.js";

function countLabel(row: ControlTopic, t: HelpTranslate): string | null {
  if (row.count <= 1) return null;
  const key = row.virtualized ? "count.rendered" : "count.instances";
  return t(key, { count: row.count });
}

const HEADINGS = ["h2", "h3", "h4", "h5", "h6"] as const;

function indent(depth: number): (el: HTMLElement | null) => void {
  return (el) => {
    if (!el || depth <= 0) return;
    el.style.paddingInlineStart = `${depth * 16}px`;
  };
}

function GroupHeading({
  depth,
  title,
}: {
  depth: number;
  title: string;
}): ReactElement {
  const Heading = HEADINGS[Math.min(depth, HEADINGS.length - 1)] ?? "h2";
  return (
    <Heading
      data-docent-part="group"
      data-docent-depth={depth}
      ref={indent(depth)}
    >
      {title}
    </Heading>
  );
}

export function TopicList({
  rows,
  readOnly,
  t,
  highlightId,
  globalExpanded,
  onToggleGlobal,
  articles,
  icon,
}: {
  rows: readonly IndexRow[];
  readOnly: boolean;
  t: HelpTranslate;
  highlightId: string | null;
  globalExpanded: boolean;
  onToggleGlobal: () => void;
  articles: readonly HelpArticle[];
  icon?: (name: string) => ReactNode;
}): ReactElement {
  const { page, global } = splitGlobal(rows);
  const [openItems, setOpenItems] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [cursor, setCursor] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef(onToggleGlobal);
  toggleRef.current = onToggleGlobal;

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const onClick = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element) || !root.contains(target)) return;
      const action = target
        .closest("[data-docent-action]")
        ?.getAttribute("data-docent-action");
      if (action === "global-fold") {
        toggleRef.current();
        return;
      }
      if (action !== "toggle-items") return;
      const id = target
        .closest("[data-docent-id]")
        ?.getAttribute("data-docent-id");
      if (!id) return;
      setOpenItems((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, []);

  const ordered = topicIds(page, global, globalExpanded);
  const activeId = ordered.includes(cursor ?? "")
    ? cursor
    : (ordered[0] ?? null);

  const onListKey = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    id: string,
  ) => {
    if (readOnly) return;
    const index = ordered.indexOf(id);
    if (index < 0) return;
    let next = -1;
    if (event.key === "ArrowDown")
      next = Math.min(index + 1, ordered.length - 1);
    else if (event.key === "ArrowUp") next = Math.max(index - 1, 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = ordered.length - 1;
    else return;
    event.preventDefault();
    const targetId = ordered[next];
    if (!targetId) return;
    setCursor(targetId);
    const button = ref.current?.querySelector(
      `[data-docent-part="row"][data-docent-id="${CSS.escape(targetId)}"]`,
    );
    if (button instanceof HTMLElement) button.focus();
  };

  return (
    <div ref={ref} data-docent-part="topics">
      {page.map((row) => (
        <TopicRow
          key={rowKey(row)}
          row={row}
          readOnly={readOnly}
          t={t}
          highlightId={highlightId}
          itemsOpen={row.kind === "topic" && openItems.has(row.id)}
          articles={articles}
          icon={icon}
          tabStop={!readOnly && row.kind === "topic" && row.id === activeId}
          onListKey={onListKey}
        />
      ))}
      {global.length > 0 ? (
        <section data-docent-part="global-fold">
          <button
            type="button"
            data-docent-part="button"
            data-docent-action="global-fold"
            aria-expanded={globalExpanded}
          >
            {t("group.global")}
          </button>
          {globalExpanded
            ? global.map((row) => (
                <TopicRow
                  key={rowKey(row)}
                  row={row}
                  readOnly={readOnly}
                  t={t}
                  highlightId={highlightId}
                  itemsOpen={row.kind === "topic" && openItems.has(row.id)}
                  articles={articles}
                  icon={icon}
                  tabStop={
                    !readOnly && row.kind === "topic" && row.id === activeId
                  }
                  onListKey={onListKey}
                />
              ))
            : null}
        </section>
      ) : null}
    </div>
  );
}

function TopicRow({
  row,
  readOnly,
  t,
  highlightId,
  itemsOpen,
  articles,
  icon,
  tabStop,
  onListKey,
}: {
  row: IndexRow;
  readOnly: boolean;
  t: HelpTranslate;
  highlightId: string | null;
  itemsOpen: boolean;
  articles: readonly HelpArticle[];
  icon?: (name: string) => ReactNode;
  tabStop: boolean;
  onListKey: (event: ReactKeyboardEvent<HTMLButtonElement>, id: string) => void;
}): ReactElement {
  if (row.kind === "group") {
    return <GroupHeading depth={row.depth} title={row.entry.title} />;
  }
  const title = row.entry?.title ?? row.id;
  const summary = row.entry?.summary ?? "";
  const count = countLabel(row, t);
  const missing = row.missing && showMissingHint() ? t("row.missing") : "";
  const name = missing ? `${row.n} ${title} ${missing}` : `${row.n} ${title}`;
  const selected = highlightId === row.id;
  const items = row.entry?.items ?? [];
  const description = row.entry?.description;
  const article = row.entry?.article;
  const iconName = row.entry?.icon;
  const glyph = iconName && icon ? icon(iconName) : null;
  return (
    <div data-docent-part="topic">
      <button
        type="button"
        data-docent-part="row"
        data-docent-id={row.id}
        data-docent-depth={row.depth}
        disabled={readOnly}
        aria-disabled={readOnly ? true : undefined}
        aria-label={name}
        tabIndex={readOnly ? undefined : tabStop ? 0 : -1}
        ref={indent(row.depth)}
        onKeyDown={(event) => onListKey(event, row.id)}
        onFocus={() => setHover(row.id)}
        onBlur={() => setHover(null)}
        onPointerEnter={() => setHover(row.id)}
        onPointerLeave={() => setHover(null)}
      >
        <span data-docent-part="row-number">{row.n}</span>{" "}
        {glyph ? (
          <span data-docent-part="row-icon" aria-hidden="true">
            {glyph}
          </span>
        ) : null}
        <span data-docent-part="row-title">{title}</span>
        {missing ? <> {missing}</> : null}
      </button>
      {count ? <span data-docent-part="row-count">{count}</span> : null}
      {summary ? <span data-docent-part="row-summary">{summary}</span> : null}
      {readOnly ? null : (
        <button
          type="button"
          data-docent-part="button"
          data-docent-action="go-to"
          data-docent-target={row.id}
          tabIndex={tabStop ? 0 : -1}
          onKeyDown={(event) => onListKey(event, row.id)}
        >
          {t("row.goTo")}
        </button>
      )}
      {items.length > 0 ? (
        <button
          type="button"
          data-docent-part="button"
          data-docent-action="toggle-items"
          data-docent-id={row.id}
          aria-expanded={itemsOpen}
        >
          {items.map((item) => item.title).join(", ")}
        </button>
      ) : null}
      {itemsOpen ? (
        <ul data-docent-part="items">
          {items.map((item) => (
            <li key={item.title}>
              <span data-docent-part="item-title">{item.title}</span>
              <span data-docent-part="item-summary">{item.summary}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {selected && description ? (
        <div data-docent-part="description">
          <HelpMarkdown text={description} />
        </div>
      ) : null}
      {selected && article ? (
        <ReadGuide article={article} articles={articles} t={t} />
      ) : null}
    </div>
  );
}

function ReadGuide({
  article,
  articles,
  t,
}: {
  article: string;
  articles: readonly HelpArticle[];
  t: HelpTranslate;
}): ReactElement {
  const known = articles.some((item) => item.id === article);
  if (known) {
    return (
      <button
        type="button"
        data-docent-part="button"
        data-docent-action="read-guide"
        data-docent-article={article}
      >
        {t("guides.read")}
      </button>
    );
  }
  const safe = safeHref(article);
  if (!safe) return <>{t("guides.read")}</>;
  if (safe.external) {
    return (
      <a
        href={safe.href}
        target="_blank"
        rel="noopener noreferrer"
        data-docent-action="read-guide"
        data-docent-article={article}
      >
        {t("guides.read")}
      </a>
    );
  }
  return (
    <a
      href={safe.href}
      data-docent-navigate="internal"
      data-docent-action="read-guide"
      data-docent-article={article}
    >
      {t("guides.read")}
    </a>
  );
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

export function emptyCopy(modal: boolean, t: HelpTranslate): string {
  return modal ? t("empty.dialog") : t("empty.page");
}
