import { HelpButton } from "@drawerhq/docent-react";
import { type ReactElement, useState } from "react";
import {
  LuCalendarDays,
  LuChevronRight,
  LuCircleHelp,
  LuMapPin,
  LuMountainSnow,
  LuPlus,
  LuSearch,
} from "react-icons/lu";

const gear = [
  ["Trail map", "Navigation"],
  ["Headlamp", "Lighting"],
  ["Water bottle", "Hydration"],
  ["Rain shell", "Clothing"],
  ["First aid kit", "Safety"],
  ["Field notebook", "Personal"],
  ["Sleeping bag", "Camp"],
  ["Trekking poles", "Equipment"],
] as const;

function Ridge(): ReactElement {
  return (
    <svg
      className="ridge"
      viewBox="0 0 520 150"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="shade"
          width="6"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M1 -1L1.6 9" stroke="currentColor" opacity=".65" />
        </pattern>
        <path
          id="fir"
          d="M0 0L-1 40M0 2l-6 10 7-6 5 6-6-4-9 12 9-6 8 5-9-2-11 11 11-6 11 6-12-3-11 10 12-5 13 5"
        />
      </defs>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M370 35c-3-26 35-30 39-6 6 26-35 31-39 6zm-6-1-9 2m14-15-8-5m20-8-2-6m18 7 4-7m10 15 7-5m-3 17 15-2m-16 14 10 4m-19 5 5 8m-25-2-1 6m-12-15-7 7" />
        <path
          opacity=".55"
          d="M68 115l35-14 12 2 59-43 27 16 25-4M310 64l22-11 40 28 60-42 31 24 24-11 42 24M433 41l-19 24 17-10-1 5 11-8"
        />
        <path d="M46 134l40-8 27-13 24 5 50-37 13 1 40-39 12-3 24-25 9 9 7 2 31 32 15 4 45 42 19-7 41 14 47-12 39 9" />
        <path
          fill="url(#shade)"
          d="M277 17l-6 23 12 8-3 7 18 21-7 3 18 18 46 5-8-11 28 6-40-35-12-3-36-35z"
        />
        <path d="M219 65l24-11-4 12 19-20 10 6 8-34m-24 41-42 43 9-18-43 28m110-45 16 17m16-14 32 23m-62-5 20 16" />
        <path
          opacity=".55"
          d="M132 124l40-11 56-8 24-13 46 12 30-3 55 8m-193-31 15-2 32-34 15-4 21-24m10 7 15 7 22 25"
        />
        <path d="M16 141q61 2 107-9l61 6 78-19 18 3 36-10 24 4 60-12 43 8 72-15M115 147l98-6 37-8 47 3 50-7 62-1 76-13" />
        {[115, 145, 165, 349, 369, 385, 414, 458, 480, 500].map((x, i) => (
          <use
            key={x}
            href="#fir"
            transform={`translate(${x} ${(i < 3 ? 130 : 116) - 32 * (1 + (i % 3) * 0.35)}) scale(${0.73 + (i % 3) * 0.25} ${1 + (i % 3) * 0.35})`}
          />
        ))}
      </g>
    </svg>
  );
}

export function Kit(): ReactElement {
  const [items, setItems] =
    useState<readonly (readonly [string, string])[]>(gear);
  const [packed, setPacked] = useState([
    "Trail map",
    "Water bottle",
    "Rain shell",
  ]);
  const [filter, setFilter] = useState("");
  const [draft, setDraft] = useState("");
  const visible = items.filter((item) =>
    item.join(" ").toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const duplicate = items.some(
    ([name]) => name.toLowerCase() === draft.trim().toLowerCase(),
  );
  return (
    <div className="trip">
      <div className="trip-nav">
        <LuMountainSnow size={23} />
        <strong>Trailbook</strong>
        <LuChevronRight />
        Trips
        <LuChevronRight />
        North Ridge
        <span data-help="demo.help">
          <HelpButton>
            <LuCircleHelp /> Help
          </HelpButton>
        </span>
      </div>
      <div className="trip-content">
        <div className="trip-cover">
          <Ridge />
          <h2>North Ridge</h2>
          <div>
            <LuMapPin />
            Manali <LuCalendarDays />3 days
          </div>
        </div>
        <div className="trip-progress">
          <strong>Kit list</strong>
          <span>
            {packed.length} of {items.length} packed
          </span>
          <progress
            aria-label="Packed items"
            max={items.length}
            value={packed.length}
          />
        </div>
        <div className="trip-tools">
          <label>
            <LuSearch />
            <input
              data-help="demo.filter"
              aria-label="Filter gear"
              type="search"
              placeholder="Filter gear"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.trim() || duplicate) return;
              setItems([...items, [draft.trim(), "Personal"]]);
              setDraft("");
              setFilter("");
            }}
          >
            <input
              data-help="demo.draft"
              aria-label="New item"
              placeholder="New item"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button data-help="demo.add" type="submit">
              <LuPlus />
              Add item
            </button>
          </form>
        </div>
        {duplicate && <p role="status">That item is already on your list.</p>}
        <div className="trip-list">
          <div>
            <span>Equipment</span>
            <span>Category</span>
          </div>
          {visible.map(([name, category]) => (
            <label key={name} data-help="demo.item">
              <input
                type="checkbox"
                checked={packed.includes(name)}
                onChange={(e) =>
                  setPacked(
                    e.target.checked
                      ? [...packed, name]
                      : packed.filter((item) => item !== name),
                  )
                }
              />
              <span>{name}</span>
              <small>{category}</small>
            </label>
          ))}
          {!visible.length && (
            <p>No matching gear. Clear the filter to see your whole kit.</p>
          )}
        </div>
      </div>
    </div>
  );
}
