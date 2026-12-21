"use client";

import { type ReactElement, useId, useState } from "react";

export function DrawerScenario(): ReactElement {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("Ridge cache");
  const titleId = useId();
  return (
    <div className="play-panel">
      <h2>Drawer</h2>
      <div className="cluster">
        <button
          type="button"
          data-help="play.drawer.open"
          onClick={() => {
            setOpen(true);
          }}
        >
          Open drawer
        </button>
        <label>
          Page field
          <input
            data-help="play.drawer.behind"
            defaultValue="Behind the drawer"
          />
        </label>
      </div>
      {open ? (
        <div
          className="drawer"
          role="dialog"
          aria-modal="true"
          data-help-scope="modal"
          aria-labelledby={titleId}
        >
          <h3 id={titleId} data-help="play.drawer.title">
            Side drawer
          </h3>
          <label>
            Drawer note
            <input
              data-help="play.drawer.save"
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
              }}
            />
          </label>
          <button
            type="button"
            data-help="play.drawer.close"
            onClick={() => {
              setOpen(false);
            }}
          >
            Close drawer
          </button>
        </div>
      ) : null}
    </div>
  );
}
