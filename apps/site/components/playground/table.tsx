"use client";

import { type ReactElement, useEffect, useRef, useState } from "react";

const ROW_COUNT = 10_000;
const ROW_HEIGHT = 32;
const VIEWPORT = 320;
const OVERSCAN = 8;
const MILESTONE = 5000;

function LedgerRow({ index }: { index: number }): ReactElement {
  const style = {
    position: "absolute" as const,
    top: index * ROW_HEIGHT,
    height: ROW_HEIGHT,
    left: 0,
    right: 0,
  };
  if (index === MILESTONE) {
    return (
      <div
        className="ledger-row"
        style={style}
        data-help="play.table.milestone"
      >
        Row 5001, the marked line
      </div>
    );
  }
  return (
    <div className="ledger-row" style={style} data-help="play.table.row">
      Row {index + 1}
    </div>
  );
}

export function TableScenario(): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      setScrollTop(el.scrollTop);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
    };
  }, []);
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visible = Math.ceil(VIEWPORT / ROW_HEIGHT) + OVERSCAN * 2;
  const end = Math.min(ROW_COUNT, start + visible);
  const indexes: number[] = [];
  for (let index = start; index < end; index += 1) indexes.push(index);
  return (
    <div className="play-panel">
      <h2>Field ledger</h2>
      <label>
        Filter
        <input
          data-help="play.table.filter"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
          }}
        />
      </label>
      <p>
        {filter.trim()
          ? `Filter text is “${filter.trim()}”. All rows stay in the ledger.`
          : "10,000 rows. Only the window is mounted."}
      </p>
      <div
        ref={ref}
        className="ledger"
        data-help-virtualized=""
        data-first-row={start}
      >
        <button
          type="button"
          className="ledger-key"
          data-help="play.table.scroll"
          onKeyDown={(event) => {
            if (event.key !== "PageDown" && event.key !== "PageUp") return;
            event.preventDefault();
            const scroller = ref.current;
            if (!scroller) return;
            const delta = event.key === "PageDown" ? VIEWPORT : -VIEWPORT;
            scroller.scrollTop += delta;
          }}
        >
          Page through rows
        </button>
        <div style={{ height: ROW_COUNT * ROW_HEIGHT, position: "relative" }}>
          {indexes.map((index) => (
            <LedgerRow key={index} index={index} />
          ))}
        </div>
      </div>
    </div>
  );
}
