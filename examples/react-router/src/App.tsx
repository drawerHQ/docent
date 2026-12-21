import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
} from "@drawerhq/docent-react";
import { type ReactElement, useRef, useState } from "react";
import {
  createBrowserRouter,
  NavLink,
  Outlet,
  RouterProvider,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router";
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

type Density = "comfortable" | "compact";

interface StripContext {
  slips: readonly Slip[];
  query: string;
  density: Density;
  pin: (id: string) => void;
}

function Strip(): ReactElement {
  const { slips, query, density, pin } = useOutletContext<StripContext>();
  const shown = visibleSlips(slips, query);
  return (
    <>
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
    </>
  );
}

function Root(): ReactElement {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [inbox, setInbox] = useState<Slip[]>(() => seed(inboxLines, "n"));
  const [archive, setArchive] = useState<Slip[]>(() => seed(archiveLines, "a"));
  const [query, setQuery] = useState("");
  const [density, setDensity] = useState<Density>("comfortable");
  const [confirm, setConfirm] = useState(false);
  const [nextId, setNextId] = useState(10);
  const settings = useRef<HTMLDialogElement>(null);
  const view = pathname === "/archive" ? "archive" : "inbox";
  const slips = view === "archive" ? archive : inbox;
  const setSlips = view === "archive" ? setArchive : setInbox;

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
      adapter={{
        pathname,
        navigate(href: string) {
          void navigate(href);
        },
      }}
    >
      <div className="slips-main">
        <header>
          <h1>Slips</h1>
          <nav aria-label="Strips">
            <NavLink to="/" end>
              Inbox
            </NavLink>
            <NavLink to="/archive">Archive</NavLink>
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
          <Outlet
            context={{ slips, query, density, pin } satisfies StripContext}
          />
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

const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: Strip },
      { path: "archive", Component: Strip },
    ],
  },
]);

export function App(): ReactElement {
  return <RouterProvider router={router} />;
}
