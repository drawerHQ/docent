"use client";

import { HelpButton, useHelp } from "@drawerhq/docent-react";
import { type ReactElement, useEffect, useId, useRef, useState } from "react";
import {
  LuBackpack,
  LuCircleHelp,
  LuListFilter,
  LuNotebookPen,
  LuSettings2,
} from "react-icons/lu";
import { helpIcon } from "@/components/site/help-icons";
import { TagStep } from "@/snippets/tag";

const STARTER = ["Trail map", "Field notebook", "Headlamp"];

/* A still of help mode: the numbers and the panel rows docent shows once
   Help is pressed. Decoration only; the real ones replace them. */
function PeekBadge({ n }: { n: number }): ReactElement {
  return (
    <span className="peek-badge" aria-hidden="true">
      {n}
    </span>
  );
}

const PEEK_ROWS = [
  { n: 1, icon: "help", title: "Help", summary: "Open help for the kit list." },
  {
    n: 2,
    icon: "filter",
    title: "Filter",
    summary: "Show lines that match this text.",
  },
  {
    n: 3,
    icon: "check-square",
    title: "Kit line",
    summary: "Check off an item as you pack it.",
    count: "×3",
  },
];

function PanelPeek(): ReactElement {
  return (
    <div className="peek" aria-hidden="true">
      <div className="peek-head">
        <strong>Help</strong>
        <span className="peek-tabs">
          <span className="peek-tab-on">On this page</span>
          <span>Guides</span>
        </span>
      </div>
      <ul>
        {PEEK_ROWS.map((row) => (
          <li key={row.n}>
            <span className="peek-num">{row.n}</span>
            <span className="peek-icon">{helpIcon(row.icon)}</span>
            <span className="peek-text">
              <span className="peek-title">
                {row.title}
                {row.count ? <em>{row.count}</em> : null}
              </span>
              <span className="peek-summary">{row.summary}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function KitItem({
  label,
  packed,
  toggle,
  first,
}: {
  label: string;
  packed: boolean;
  toggle: () => void;
  first: boolean;
}): ReactElement {
  return (
    <li>
      <label data-help="demo.item">
        {first ? <PeekBadge n={3} /> : null}
        <input type="checkbox" checked={packed} onChange={toggle} />
        <span>{label}</span>
      </label>
    </li>
  );
}

export function KitList(): ReactElement {
  const [items, setItems] = useState(STARTER);
  const [packed, setPacked] = useState(STARTER.slice(0, 1));
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState("");
  const [trip, setTrip] = useState("North ridge");
  const [tripDraft, setTripDraft] = useState(trip);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState("");
  // The Help nudge stops once someone has pressed Help on the card.
  const [tried, setTried] = useState(false);
  const kit = useRef<HTMLElement>(null);
  const help = useHelp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const drawerTitleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (settingsOpen && !dialog.open) dialog.showModal();
    if (!settingsOpen && dialog.open) dialog.close();
  }, [settingsOpen]);

  function addItem() {
    const name = draft.trim();
    if (!name) return;
    if (!items.includes(name)) setItems((current) => [...current, name]);
    setDraft("");
    setFilter("");
  }

  // On a phone help opens as a sheet over the lower part of the screen, so
  // bring the card it numbers above it. 767px is where docent uses a sheet.
  function pressHelp() {
    setTried(true);
    if (help.state.open) return;
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    kit.current?.scrollIntoView({
      block: "start",
      behavior: still ? "auto" : "smooth",
    });
  }

  const visible = items.filter((item) =>
    item.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <div className="demo">
      <section ref={kit} className="kit" aria-labelledby="kit-title">
        <div className="kit-cover">
          <h2 id="kit-title">
            <LuBackpack aria-hidden />
            {trip}
          </h2>
          {tried ? null : (
            <span className="try-it" aria-hidden="true">
              Try it
            </span>
          )}
          <span
            data-help="demo.help"
            className={tried ? undefined : "nudge"}
            onClickCapture={pressHelp}
          >
            <PeekBadge n={1} />
            <HelpButton>
              <LuCircleHelp aria-hidden size={17} />
              Help
            </HelpButton>
          </span>
        </div>
        <div className="kit-body">
          <div className="kit-toolbar">
            <h3>Kit list</h3>
            <label className="kit-filter">
              <PeekBadge n={2} />
              <LuListFilter aria-hidden size={16} />
              <input
                data-help="demo.filter"
                aria-label="Filter the kit list"
                placeholder="Filter"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </label>
          </div>
          <ul className="kit-items">
            {visible.map((item, index) => (
              <KitItem
                key={item}
                first={index === 0}
                label={item}
                packed={packed.includes(item)}
                toggle={() =>
                  setPacked((current) =>
                    current.includes(item)
                      ? current.filter((name) => name !== item)
                      : [...current, item],
                  )
                }
              />
            ))}
            {!visible.length && <li>No matching items</li>}
          </ul>
          <div className="kit-add">
            <PeekBadge n={4} />
            <input
              data-help="demo.draft"
              aria-label="New item"
              placeholder="New item"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing)
                  addItem();
              }}
            />
            <span className="peek-anchor">
              <PeekBadge n={5} />
              <TagStep onAdd={addItem} />
            </span>
          </div>
        </div>
        <div className="kit-actions">
          <button
            type="button"
            data-help="demo.settings"
            onClick={() => {
              setTripDraft(trip);
              setSettingsOpen(true);
            }}
          >
            <LuSettings2 aria-hidden /> Settings
          </button>
          <button
            type="button"
            data-help="demo.notes"
            onClick={() => {
              setNotesOpen(true);
            }}
          >
            <LuNotebookPen aria-hidden /> Notes
          </button>
        </div>
        <dialog
          ref={dialogRef}
          aria-labelledby={titleId}
          onClose={() => {
            setSettingsOpen(false);
          }}
        >
          <h3 id={titleId}>Trip settings</h3>
          <label>
            Trip name
            <input
              data-help="demo.dialog.name"
              value={tripDraft}
              onChange={(event) => {
                setTripDraft(event.target.value);
              }}
            />
          </label>
          <div className="cluster">
            <button
              type="button"
              data-help="demo.dialog.save"
              onClick={() => {
                setTrip(tripDraft.trim() || trip);
                setSettingsOpen(false);
              }}
            >
              Save trip name
            </button>
            <button
              type="button"
              data-help="demo.dialog.close"
              onClick={() => {
                setSettingsOpen(false);
              }}
            >
              Close settings
            </button>
          </div>
        </dialog>
        {notesOpen ? (
          <div
            className="drawer"
            role="dialog"
            aria-modal="true"
            data-help-scope="modal"
            aria-labelledby={drawerTitleId}
          >
            <h3 id={drawerTitleId}>Notes</h3>
            <label>
              Notes
              <textarea
                data-help="demo.drawer.body"
                value={notes}
                onChange={(event) => {
                  setNotes(event.target.value);
                }}
              />
            </label>
            <button
              type="button"
              data-help="demo.drawer.close"
              onClick={() => {
                setNotesOpen(false);
              }}
            >
              Close notes
            </button>
          </div>
        ) : null}
      </section>
      <div className="demo-foot">
        <p className="kit-hint">
          <strong>Live demo</strong> A preview of help mode. Press Help for the
          real thing.
        </p>
        <PanelPeek />
      </div>
    </div>
  );
}
