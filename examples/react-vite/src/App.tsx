import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
} from "@drawerhq/docent-react";
import {
  type MouseEvent,
  type ReactElement,
  useEffect,
  useRef,
  useState,
} from "react";
import articles from "./help/articles";
import registry from "./help/registry";
import {
  archiveLines,
  inboxLines,
  type Slip,
  seed,
  untitled,
  visibleSlips,
} from "./slips";

type View = "inbox" | "archive";
type Density = "comfortable" | "compact";

function viewOf(pathname: string): View {
  return pathname === "/archive" ? "archive" : "inbox";
}

export function App(): ReactElement {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [inbox, setInbox] = useState<Slip[]>(() => seed(inboxLines, "n"));
  const [archive, setArchive] = useState<Slip[]>(() => seed(archiveLines, "a"));
  const [query, setQuery] = useState("");
  const [density, setDensity] = useState<Density>("comfortable");
  const [confirm, setConfirm] = useState(false);
  const [nextId, setNextId] = useState(10);
  const settings = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const read = (): void => setPathname(window.location.pathname);
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);

  const navigate = (href: string): void => {
    const next = new URL(href, window.location.href).pathname;
    if (next === window.location.pathname) return;
    window.history.pushState(null, "", next);
    setPathname(next);
  };

  const view = viewOf(pathname);
  const slips = view === "archive" ? archive : inbox;
  const setSlips = view === "archive" ? setArchive : setInbox;
  const shown = visibleSlips(slips, query);

  const onNav = (event: MouseEvent<HTMLAnchorElement>, href: string): void => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    navigate(href);
  };

  const addNote = (): void => {
    const id = nextId + 1;
    setNextId(id);
    setSlips((current) => [
      { id: `u${id}`, text: untitled(current), pinned: false },
      ...current,
    ]);
  };

  const pin = (id: string): void => {
    setSlips((current) =>
      current.map((slip) =>
        slip.id === id ? { ...slip, pinned: !slip.pinned } : slip,
      ),
    );
  };

  return (
    <HelpProvider
      content={registry}
      articles={articles}
      adapter={{ pathname, navigate }}
    >
      <div className="slips-main">
        <header>
          <h1>Slips</h1>
          <nav aria-label="Strips">
            <a
              href="/"
              aria-current={view === "inbox" ? "page" : undefined}
              onClick={(event) => onNav(event, "/")}
            >
              Inbox
            </a>
            <a
              href="/archive"
              aria-current={view === "archive" ? "page" : undefined}
              onClick={(event) => onNav(event, "/archive")}
            >
              Archive
            </a>
          </nav>
          <HelpButton>Help</HelpButton>
          <button type="button" data-help="slips.new" onClick={addNote}>
            New note
          </button>
          <button
            type="button"
            data-help="slips.settings"
            onClick={() => settings.current?.showModal()}
          >
            Settings
          </button>
        </header>
        <main>
          <label>
            Search slips
            <input
              type="search"
              data-help="slips.search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {shown.length === 0 ? <p>No slips on this strip match.</p> : null}
          <ul className="slips-list" data-density={density}>
            {shown.map((slip) => (
              <li key={slip.id}>
                <p>{slip.text}</p>
                <button
                  type="button"
                  data-help="slips.pin"
                  onClick={() => pin(slip.id)}
                >
                  Pin
                </button>
              </li>
            ))}
          </ul>
        </main>
        <dialog ref={settings} aria-labelledby="slips-settings-title">
          <h2 id="slips-settings-title">Settings</h2>
          <label>
            Density
            <select
              data-help="slips.density"
              value={density}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "comfortable" || value === "compact") {
                  setDensity(value);
                }
              }}
            >
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              data-help="slips.confirm"
              checked={confirm}
              onChange={(event) => setConfirm(event.target.checked)}
            />
            Ask before discarding
          </label>
          {confirm ? <p>Discarding a slip will ask first.</p> : null}
          <button type="button" onClick={() => settings.current?.close()}>
            Done
          </button>
        </dialog>
      </div>
      <HelpPanel />
      <HelpOverlay />
    </HelpProvider>
  );
}
