"use client";

import { type ReactElement, useState } from "react";

const paths = {
  mark: "M10 3a7 7 0 1 0 .1 0z",
  clear: "M4 4l12 12M16 4L4 16",
  pin: "M10 2l6 8H4l6-8zm-1 8h2v8h-2z",
  move: "M10 2l4 4h-3v8h3l-4 4-4-4h3V6H6l4-4z",
  note: "M4 3h8l4 4v10H4V3zm8 1.5V8h3.2",
  flag: "M4 2h2v16H4zm2 1h10l-2 3 2 3H6z",
  group: "M3 3h6v6H3zm8 0h6v6h-6zM3 11h6v6H3zm8 0h6v6h-6z",
  sort: "M4 5h12v2H4zm2 4h8v2H6zm2 4h4v2H8z",
} as const;

type IconName = keyof typeof paths;

function Icon({ name }: { name: IconName }): ReactElement {
  const stroke = name === "clear" || name === "note";
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      {stroke ? (
        <path
          d={paths[name]}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      ) : (
        <path d={paths[name]} fill="currentColor" />
      )}
    </svg>
  );
}

function ToggleButton({
  name,
  label,
  help,
}: {
  name: IconName;
  label: string;
  help:
    | "play.toolbar.mark"
    | "play.toolbar.clear"
    | "play.toolbar.pin"
    | "play.toolbar.move"
    | "play.toolbar.note"
    | "play.toolbar.flag"
    | "play.toolbar.group"
    | "play.toolbar.sort";
}): ReactElement {
  const [on, setOn] = useState(false);
  if (help === "play.toolbar.mark") {
    return (
      <button
        type="button"
        data-help="play.toolbar.mark"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  if (help === "play.toolbar.clear") {
    return (
      <button
        type="button"
        data-help="play.toolbar.clear"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  if (help === "play.toolbar.pin") {
    return (
      <button
        type="button"
        data-help="play.toolbar.pin"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  if (help === "play.toolbar.move") {
    return (
      <button
        type="button"
        data-help="play.toolbar.move"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  if (help === "play.toolbar.note") {
    return (
      <button
        type="button"
        data-help="play.toolbar.note"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  if (help === "play.toolbar.flag") {
    return (
      <button
        type="button"
        data-help="play.toolbar.flag"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  if (help === "play.toolbar.group") {
    return (
      <button
        type="button"
        data-help="play.toolbar.group"
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          setOn((value) => !value);
        }}
      >
        <Icon name={name} />
      </button>
    );
  }
  return (
    <button
      type="button"
      data-help="play.toolbar.sort"
      aria-label={label}
      aria-pressed={on}
      onClick={() => {
        setOn((value) => !value);
      }}
    >
      <Icon name={name} />
    </button>
  );
}

function MarkButton(): ReactElement {
  return <ToggleButton name="mark" label="Mark" help="play.toolbar.mark" />;
}
function ClearButton(): ReactElement {
  return <ToggleButton name="clear" label="Clear" help="play.toolbar.clear" />;
}
function PinButton(): ReactElement {
  return <ToggleButton name="pin" label="Pin" help="play.toolbar.pin" />;
}
function MoveButton(): ReactElement {
  return <ToggleButton name="move" label="Move" help="play.toolbar.move" />;
}
function NoteButton(): ReactElement {
  return <ToggleButton name="note" label="Note" help="play.toolbar.note" />;
}
function FlagButton(): ReactElement {
  return <ToggleButton name="flag" label="Flag" help="play.toolbar.flag" />;
}
function GroupButton(): ReactElement {
  return <ToggleButton name="group" label="Group" help="play.toolbar.group" />;
}
function SortButton(): ReactElement {
  return <ToggleButton name="sort" label="Sort" help="play.toolbar.sort" />;
}

const groups = ["north", "east", "south", "west"] as const;

export function ToolbarScenario(): ReactElement {
  return (
    <div className="play-panel">
      <h2>Toolbar</h2>
      <fieldset className="toolbar">
        <legend>Field marks</legend>
        {groups.map((group) => (
          <span key={group} className="cluster">
            <MarkButton />
            <ClearButton />
            <PinButton />
            <MoveButton />
            <NoteButton />
            <FlagButton />
            <GroupButton />
            <SortButton />
          </span>
        ))}
      </fieldset>
    </div>
  );
}
