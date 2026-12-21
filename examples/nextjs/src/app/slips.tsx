"use client";

import { HelpButton } from "@drawerhq/docent-react";
import Link from "next/link";
import { type ReactElement, useRef, useState } from "react";
import {
  archiveLines,
  inboxLines,
  type Slip,
  seed,
  untitled,
  visibleSlips,
} from "../slips";

type View = "inbox" | "archive";
type Density = "comfortable" | "compact";

export function Slips({ view }: { view: View }): ReactElement {
  const [inbox, setInbox] = useState<Slip[]>(() => seed(inboxLines, "n"));
  const [archive, setArchive] = useState<Slip[]>(() => seed(archiveLines, "a"));
  const [query, setQuery] = useState("");
  const [density, setDensity] = useState<Density>("comfortable");
  const [confirm, setConfirm] = useState(false);
  const [nextId, setNextId] = useState(10);
  const settings = useRef<HTMLDialogElement>(null);

  const slips = view === "archive" ? archive : inbox;
  const setSlips = view === "archive" ? setArchive : setInbox;
  const shown = visibleSlips(slips, query);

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
    <div className="slips-main">
      <header>
        <h1>Slips</h1>
        <nav aria-label="Strips">
          <Link href="/" aria-current={view === "inbox" ? "page" : undefined}>
            Inbox
          </Link>
          <Link
            href="/archive"
            aria-current={view === "archive" ? "page" : undefined}
          >
            Archive
          </Link>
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
  );
}
