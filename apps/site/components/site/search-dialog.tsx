"use client";

import {
  type SearchResultRecord,
  useHighlightQuery,
  useStaticSearch,
} from "fumadocs-core/search/client";
import type { SharedProps } from "fumadocs-ui/contexts/search";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { IconType } from "react-icons";
import {
  LuArrowDown,
  LuArrowLeftRight,
  LuArrowUp,
  LuBraces,
  LuCornerDownLeft,
  LuFileText,
  LuHash,
  LuHistory,
  LuLayers,
  LuLightbulb,
  LuPanelsTopLeft,
  LuPuzzle,
  LuRocket,
  LuSearch,
  LuSquareTerminal,
  LuText,
  LuX,
} from "react-icons/lu";
import { docsPages } from "@/lib/docs-pages.generated";
import "./search.css";

const RECENT_KEY = "docent-search-recent";
const RECENT_MAX = 5;

interface Recent {
  title: string;
  url: string;
}

interface Section {
  title: string;
  url: string;
  Icon: IconType;
  tag?: { text: string; tone: "start" | "guide" | "reference" | "live" };
  /** Docs pages under this prefix are counted. */
  prefix?: string;
  meta?: string;
}

const sections: Section[] = [
  {
    title: "Why docent",
    url: "/why",
    Icon: LuLightbulb,
    tag: { text: "Start", tone: "start" },
    meta: "How it compares",
  },
  {
    title: "Quickstarts",
    url: "/docs/quickstart/react",
    Icon: LuRocket,
    tag: { text: "Start", tone: "start" },
    prefix: "/docs/quickstart/",
  },
  {
    title: "Concepts",
    url: "/docs/concepts/tags",
    Icon: LuLayers,
    tag: { text: "Guide", tone: "guide" },
    prefix: "/docs/concepts/",
  },
  {
    title: "Dialogs",
    url: "/docs/dialogs/native",
    Icon: LuPanelsTopLeft,
    tag: { text: "Guide", tone: "guide" },
    prefix: "/docs/dialogs/",
  },
  {
    title: "UI and theming",
    url: "/docs/ui/panel",
    Icon: LuPuzzle,
    tag: { text: "Guide", tone: "guide" },
    prefix: "/docs/ui/",
  },
  {
    title: "API reference",
    url: "/docs/api/core",
    Icon: LuBraces,
    tag: { text: "Reference", tone: "reference" },
    prefix: "/docs/api/",
  },
  {
    title: "Migration",
    url: "/docs/migration/introjs",
    Icon: LuArrowLeftRight,
    tag: { text: "Guide", tone: "guide" },
    prefix: "/docs/migration/",
  },
  {
    title: "Playground",
    url: "/play",
    Icon: LuSquareTerminal,
    tag: { text: "Live", tone: "live" },
    meta: "5 scenarios",
  },
];

function metaFor(section: Section): string | undefined {
  if (section.meta) return section.meta;
  if (!section.prefix) return undefined;
  const prefix = section.prefix;
  const count = docsPages.filter((page) => page.href.startsWith(prefix)).length;
  return `${count} ${count === 1 ? "page" : "pages"}`;
}

/** Page titles by URL, to name a page a recent heading came from. */
const titles = new Map<string, string>([
  ["/", "Home"],
  ["/why", "Why docent"],
  ["/play", "Playground"],
  ...docsPages.map((page): [string, string] => [page.href, page.title]),
]);

function readRecent(): Recent[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (item): item is Recent =>
          typeof item?.title === "string" && typeof item?.url === "string",
      )
      .slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

function remember(item: Recent): void {
  try {
    const next = [item, ...readRecent().filter((r) => r.url !== item.url)];
    localStorage.setItem(RECENT_KEY, JSON.stringify(next.slice(0, RECENT_MAX)));
  } catch {
    /* Recent searches are optional. */
  }
}

interface Item {
  key: string;
  url: string;
  title: string;
  icon: ReactNode;
  kind: "recent" | "section" | "page" | "heading" | "text";
  detail?: string;
  tag?: Section["tag"];
  meta?: string;
}

function isRecord(item: { type: string }): item is SearchResultRecord {
  return item.type !== "table";
}

function pageOf(url: string): string {
  return url.split("#")[0] ?? url;
}

// Read in the browser only. The static build runs in Node, whose navigator
// describes the build machine, so reading it at module scope rendered "Ctrl"
// or "⌘" by where the site was built and failed hydration on the other kind
// of computer (React error 418). The build renders "Ctrl"; a Mac switches to
// "⌘" right after hydration.
const noSubscribe = () => () => {};
const readIsMac = () =>
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const serverIsMac = () => false;

function useIsMac(): boolean {
  return useSyncExternalStore(noSubscribe, readIsMac, serverIsMac);
}

/**
 * The site search: a native modal <dialog> (the strict style policy blocks
 * the style tag a Radix dialog injects) over the static index the build
 * writes to /search.json. Before a query it lists recent pages and the
 * sections of the site; after one, matches grouped by page.
 */
export function SiteSearchDialog({
  open,
  onOpenChange,
}: SharedProps): ReactElement {
  const router = useRouter();
  const isMac = useIsMac();
  const { search, onSearchChange, data, isLoading } = useStaticSearch({
    from: "/search.json",
  });
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [active, setActive] = useState(0);
  const listId = useId();
  const highlight = useHighlightQuery(search);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      // Each open starts fresh: recent pages and sections, no old query.
      onSearchChange("");
      setRecent(readRecent());
      setActive(0);
      el.showModal();
      input.current?.focus();
    }
    if (!open && el.open) el.close();
  }, [open, onSearchChange]);

  const query = search.trim();
  const items = useMemo<Item[]>(() => {
    if (!query) {
      return [
        ...recent.map(
          (item): Item => ({
            key: `recent:${item.url}`,
            url: item.url,
            title: item.title,
            icon: <LuHistory />,
            kind: "recent",
          }),
        ),
        ...sections.map(
          (section): Item => ({
            key: `section:${section.url}`,
            url: section.url,
            title: section.title,
            icon: <section.Icon />,
            kind: "section",
            tag: section.tag,
            meta: metaFor(section),
          }),
        ),
      ];
    }
    const records = (data?.items ?? []).filter(isRecord);
    return records.map((record): Item => {
      const kind = record.type;
      const page = titles.get(pageOf(record.url));
      return {
        key: `${kind}:${record.id}`,
        url: record.url,
        title: record.content,
        icon:
          kind === "page" ? (
            <LuFileText />
          ) : kind === "heading" ? (
            <LuHash />
          ) : (
            <LuText />
          ),
        kind,
        ...(kind !== "page" && page ? { detail: page } : {}),
      };
    });
  }, [query, recent, data]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (item: Item, newTab: boolean) => {
    const title =
      item.kind === "heading" || item.kind === "text"
        ? (titles.get(pageOf(item.url)) ?? item.title)
        : item.title;
    remember({
      title,
      url: item.kind === "text" ? pageOf(item.url) : item.url,
    });
    if (newTab) {
      window.open(item.url, "_blank", "noopener");
      return;
    }
    onOpenChange(false);
    router.push(item.url);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const last = items.length - 1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => (index >= last ? 0 : index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => (index <= 0 ? last : index - 1));
    } else if (event.key === "Home" && !query) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && !query) {
      event.preventDefault();
      setActive(last);
    } else if (event.key === "Enter") {
      const item = items[active];
      if (!item) return;
      event.preventDefault();
      go(item, event.metaKey || event.ctrlKey);
    }
  };

  const groups: { label: string; items: Item[] }[] = query
    ? [{ label: "Results", items }]
    : [
        { label: "Recent", items: items.filter((i) => i.kind === "recent") },
        { label: "Browse", items: items.filter((i) => i.kind === "section") },
      ];

  const activeItem = items[active];
  let index = -1;

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a modal dialog natively.
    <dialog
      ref={dialog}
      aria-label="Search"
      className="site-search-dialog ss"
      onClose={() => {
        onOpenChange(false);
      }}
      onClick={(event) => {
        // A click on the backdrop lands on the dialog element itself.
        if (event.target === event.currentTarget) onOpenChange(false);
      }}
    >
      <div className="ss-head">
        <LuSearch aria-hidden className="ss-head-icon" />
        <input
          ref={input}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeItem ? `${listId}-${active}` : undefined}
          aria-label="Search the site"
          data-help="site.search.query"
          placeholder="Search docs, guides, the API…"
          autoComplete="off"
          spellCheck={false}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="ss-close"
          aria-label="Close search"
          data-help="site.search.close"
          onClick={() => onOpenChange(false)}
        >
          <LuX aria-hidden />
        </button>
      </div>

      <div
        ref={(node) => {
          list.current = node;
          highlight(node);
        }}
        id={listId}
        role="listbox"
        aria-label="Search results"
        className="ss-body"
      >
        {query && !isLoading && items.length === 0 ? (
          <p className="ss-empty">
            No results for “{query}”. Try a control, a hook, or a framework.
          </p>
        ) : null}
        {groups.map((group) =>
          group.items.length === 0 ? null : (
            // biome-ignore lint/a11y/useSemanticElements: an option group inside a listbox, not a form fieldset.
            <div
              key={group.label}
              role="group"
              aria-label={group.label}
              className="ss-group"
            >
              <p className="ss-group-label" aria-hidden="true">
                {group.label}
              </p>
              {group.items.map((item) => {
                index += 1;
                const i = index;
                return (
                  // biome-ignore lint/a11y/useKeyWithClickEvents: the input drives these through aria-activedescendant.
                  <div
                    key={item.key}
                    id={`${listId}-${i}`}
                    role="option"
                    tabIndex={-1}
                    aria-selected={i === active}
                    data-index={i}
                    data-kind={item.kind}
                    className="ss-item"
                    onPointerMove={() => {
                      if (i !== active) setActive(i);
                    }}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) =>
                      go(item, event.metaKey || event.ctrlKey)
                    }
                  >
                    <span className="ss-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="ss-text">
                      <span className="ss-title">{item.title}</span>
                      {item.detail ? (
                        <span className="ss-detail" data-highlight-ignore="">
                          {item.detail}
                        </span>
                      ) : null}
                    </span>
                    {item.tag ? (
                      <span className="ss-tag" data-tone={item.tag.tone}>
                        {item.tag.text}
                      </span>
                    ) : null}
                    {item.meta ? (
                      <span className="ss-meta">{item.meta}</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ),
        )}
      </div>

      <div className="ss-foot" aria-hidden="true">
        <span>
          <kbd>
            <LuCornerDownLeft />
          </kbd>
          Open
        </span>
        <span>
          <kbd>{isMac ? "⌘" : "Ctrl"}</kbd>
          <kbd>
            <LuCornerDownLeft />
          </kbd>
          New tab
        </span>
        <span className="ss-foot-end">
          <kbd>
            <LuArrowUp />
          </kbd>
          <kbd>
            <LuArrowDown />
          </kbd>
          Navigate
        </span>
        <span>
          <kbd>esc</kbd>
          Close
        </span>
      </div>
    </dialog>
  );
}
