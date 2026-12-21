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
import {
  type KeyboardEvent,
  type ReactElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArticleBody } from "../article-body.js";
import { useDebounced } from "../debounce.js";
import type { HelpSessionView, HelpTranslate } from "../types.js";

export function GuidesTab({
  rows,
  session,
  query,
  articleId,
  t,
  announce,
  onSelectEntry,
}: {
  rows: readonly IndexRow[];
  session: HelpSessionView;
  query: string;
  articleId: string | null;
  t: HelpTranslate;
  announce: (message: string) => void;
  onSelectEntry: (id: string) => void;
}): ReactElement {
  const [draft, setDraft] = useState(query);
  const debounced = useDebounced(draft, 150);
  const setQuery = useRef(session.setQuery);
  setQuery.current = session.setQuery;
  useEffect(() => {
    if (debounced !== query) setQuery.current(debounced);
  }, [debounced, query]);
  const onScreenIds = useMemo(
    () => rows.flatMap((row) => (row.kind === "topic" ? [row.id] : [])),
    [rows],
  );
  const routeArticles = articlesForRoute(session.articles, session.pathname);
  const results = useMemo(
    () =>
      searchHelp(debounced, {
        articles: session.articles,
        entries: session.entries,
        pathname: session.pathname,
        onScreenIds,
      }),
    [
      debounced,
      session.articles,
      session.entries,
      session.pathname,
      onScreenIds,
    ],
  );

  const open = session.articles.find((article) => article.id === articleId);
  const grouped =
    debounced.trim() === "" && routeArticles.length === 0 && !open;
  const listId = useId();
  const [boxFocused, setBoxFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const optionCount = open
    ? 0
    : grouped
      ? session.articles.length
      : results.length;
  const listSignature = open
    ? "article"
    : results
        .map((result) =>
          result.kind === "article" ? result.article.id : result.entry.id,
        )
        .join("|");
  const [trackedList, setTrackedList] = useState(listSignature);
  if (trackedList !== listSignature) {
    setTrackedList(listSignature);
    setActive(-1);
  }
  const count = open ? null : optionCount;
  useEffect(() => {
    if (count === null) return;
    announce(t("search.results", { count }));
  }, [count, announce, t]);

  const activateOption = (index: number) => {
    if (grouped) {
      const article = groupArticles(session.articles, t).flatMap(
        (group) => group.items,
      )[index]?.article;
      if (!article) return;
      session.setTab("guides");
      session.openArticle(article.id);
      return;
    }
    const result = results[index];
    if (!result) return;
    if (result.kind === "article") {
      session.setTab("guides");
      session.openArticle(result.article.id);
      return;
    }
    if (onScreenIds.includes(result.entry.id)) onSelectEntry(result.entry.id);
  };
  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (optionCount <= 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, optionCount - 1));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index <= 0 ? 0 : index - 1));
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      setActive(optionCount - 1);
      return;
    }
    if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      activateOption(active);
    }
  };
  const optionId = (index: number) => `${listId}-opt-${index}`;

  return (
    <div data-docent-part="guides">
      <input
        type="search"
        aria-label={t("search.placeholder")}
        placeholder={t("search.placeholder")}
        value={draft}
        aria-controls={open ? undefined : listId}
        aria-activedescendant={
          boxFocused && active >= 0 ? optionId(active) : undefined
        }
        onFocus={() => setBoxFocused(true)}
        onBlur={() => setBoxFocused(false)}
        onKeyDown={onSearchKey}
        onChange={(event) => setDraft(event.target.value)}
      />
      {open ? (
        <ArticleView article={open} t={t} />
      ) : grouped ? (
        <GroupedArticles
          articles={session.articles}
          t={t}
          listId={listId}
          optionId={optionId}
        />
      ) : (
        <ResultList
          results={results}
          onScreen={new Set(onScreenIds)}
          t={t}
          listId={listId}
          optionId={optionId}
        />
      )}
    </div>
  );
}

function ArticleView({
  article,
  t,
}: {
  article: HelpArticle;
  t: HelpTranslate;
}): ReactElement {
  return (
    <article data-docent-part="article">
      <button
        type="button"
        data-docent-part="button"
        data-docent-action="guides-back"
      >
        {t("guides.back")}
      </button>
      <h3>{article.title}</h3>
      <ArticleBody article={article} />
      {article.link ? <ArticleLink link={article.link} /> : null}
    </article>
  );
}

function ArticleLink({
  link,
}: {
  link: { label: string; href: string };
}): ReactElement | null {
  const safe = safeHref(link.href);
  if (!safe) return <span>{link.label}</span>;
  if (safe.external) {
    return (
      <a
        href={safe.href}
        target="_blank"
        rel="noopener noreferrer"
        data-docent-part="article-link"
      >
        {link.label}
      </a>
    );
  }
  return (
    <a
      href={safe.href}
      data-docent-navigate="internal"
      data-docent-part="article-link"
    >
      {link.label}
    </a>
  );
}

function GroupedArticles({
  articles,
  t,
  listId,
  optionId,
}: {
  articles: readonly HelpArticle[];
  t: HelpTranslate;
  listId: string;
  optionId: (index: number) => string;
}): ReactElement {
  const groups = groupArticles(articles, t);
  let index = 0;
  return (
    <div id={listId} data-docent-part="guide-groups">
      <p data-docent-part="result-count">{String(articles.length)}</p>
      {groups.map((group) => (
        <section key={group.group}>
          <h3 data-docent-part="guide-group">{group.group}</h3>
          <ul>
            {group.items.map((item) => {
              const id = optionId(index);
              index += 1;
              return (
                <li key={item.article.id}>
                  <ArticleButton
                    article={item.article}
                    label={item.label}
                    optionId={id}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ResultList({
  results,
  onScreen,
  t,
  listId,
  optionId,
}: {
  results: readonly SearchResult[];
  onScreen: ReadonlySet<string>;
  t: HelpTranslate;
  listId: string;
  optionId: (index: number) => string;
}): ReactElement {
  return (
    <div id={listId} data-docent-part="guide-results">
      <p data-docent-part="result-count">{String(results.length)}</p>
      <ul>
        {results.map((result, index) =>
          result.kind === "article" ? (
            <li key={`article:${result.article.id}`}>
              <ArticleButton
                article={result.article}
                optionId={optionId(index)}
              />
            </li>
          ) : (
            <li key={`entry:${result.entry.id}`}>
              <EntryResult
                entry={result.entry}
                onScreen={onScreen.has(result.entry.id)}
                t={t}
                optionId={optionId(index)}
              />
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function ArticleButton({
  article,
  label,
  optionId,
}: {
  article: HelpArticle;
  label?: string;
  optionId: string;
}): ReactElement {
  return (
    <button
      type="button"
      id={optionId}
      data-docent-part="button"
      data-docent-action="open-article"
      data-docent-article={article.id}
    >
      <span data-docent-part="result-title">{label ?? article.title}</span>
      <span data-docent-part="result-summary">{article.summary}</span>
      {article.group ? (
        <span data-docent-part="result-group">{article.group}</span>
      ) : null}
    </button>
  );
}

function EntryResult({
  entry,
  onScreen,
  t,
  optionId,
}: {
  entry: HelpEntry;
  onScreen: boolean;
  t: HelpTranslate;
  optionId: string;
}): ReactElement {
  const kind = onScreen ? t("tab.onThisPage") : t("search.elsewhere");
  if (!onScreen) {
    return (
      <div
        id={optionId}
        data-docent-part="result-entry"
        data-docent-id={entry.id}
      >
        <span data-docent-part="result-kind">{kind}</span>
        <span data-docent-part="result-title">{entry.title}</span>
        <span data-docent-part="result-summary">{entry.summary}</span>
      </div>
    );
  }
  return (
    <button
      type="button"
      id={optionId}
      data-docent-part="button"
      data-docent-action="select-entry"
      data-docent-id={entry.id}
    >
      <span data-docent-part="result-kind">{kind}</span>
      <span data-docent-part="result-title">{entry.title}</span>
      <span data-docent-part="result-summary">{entry.summary}</span>
    </button>
  );
}
