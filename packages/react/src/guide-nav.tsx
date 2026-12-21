import {
  groupArticles,
  type HelpArticle,
  searchHelp,
} from "@drawerhq/docent-core";
import {
  type ReactElement,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { HelpContext } from "./context.js";
import { useDebounced } from "./debounce.js";
import { bindCatalogue } from "./help-mode/catalogue.js";

export interface GuideNavProps {
  articles?: readonly HelpArticle[];
  activeId?: string;
  onSelect?: (id: string) => void;
  hrefFor?: (id: string) => string;
  className?: string;
}

/** @experimental */
export function GuideNav({
  articles,
  activeId,
  onSelect,
  hrefFor,
  className,
}: GuideNavProps): ReactElement {
  const ctx = useContext(HelpContext);
  if (ctx) bindCatalogue(ctx.focus);
  const list = articles ?? ctx?.articles ?? [];
  const t = ctx?.api.t ?? ((key: string) => key);
  const pathname = ctx?.pathname ?? "";
  const [draft, setDraft] = useState("");
  const query = useDebounced(draft, 150);
  const narrow = useNarrow();
  const filtered = useMemo(() => {
    if (query.trim() === "") return list;
    return searchHelp(query, {
      articles: list,
      pathname,
      entries: [],
    }).flatMap((hit) => (hit.kind === "article" ? [hit.article] : []));
  }, [query, list, pathname]);
  const groups = groupArticles(filtered, t);
  const links = (
    <div data-docent-part="guide-nav-list">
      {groups.map((group) => (
        <section key={group.group}>
          <h2 data-docent-part="guide-nav-group">{group.group}</h2>
          <ul>
            {group.items.map((item) => (
              <li key={item.article.id}>
                <GuideAnchor
                  id={item.article.id}
                  label={item.label}
                  href={hrefFor?.(item.article.id) ?? `#${item.article.id}`}
                  current={item.article.id === activeId}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
  return (
    <nav
      className={className}
      dir={ctx?.api.direction ?? "ltr"}
      data-docent-part="guide-nav"
      aria-label={t("tab.guides")}
    >
      <input
        type="search"
        aria-label={t("search.placeholder")}
        placeholder={t("search.placeholder")}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      {narrow ? (
        <details>
          <summary>{t("tab.guides")}</summary>
          {links}
        </details>
      ) : (
        links
      )}
    </nav>
  );
}

function GuideAnchor({
  id,
  label,
  href,
  current,
  onSelect,
}: {
  id: string;
  label: string;
  href: string;
  current: boolean;
  onSelect?: (id: string) => void;
}): ReactElement {
  const ctx = useContext(HelpContext);
  const ariaCurrent = current ? ("page" as const) : undefined;
  const onClick = () => onSelect?.(id);
  const AdapterLink = ctx?.Link;
  if (AdapterLink) {
    return (
      <AdapterLink href={href} aria-current={ariaCurrent} onClick={onClick}>
        {label}
      </AdapterLink>
    );
  }
  return (
    <a href={href} aria-current={ariaCurrent} onClick={onClick}>
      {label}
    </a>
  );
}

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const apply = () => setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return narrow;
}
