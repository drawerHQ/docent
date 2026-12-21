"use client";

import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";

export interface TabItem {
  key: string;
  label: ReactNode;
  panel: ReactNode;
}

/**
 * ARIA tabs with arrow-key, Home and End movement. Every panel is rendered
 * and the inactive ones are hidden, so the server HTML holds all of them.
 */
export function Tabs({
  items,
  label,
  className,
  onChange,
}: {
  items: readonly TabItem[];
  label: string;
  className?: string;
  onChange?: (key: string) => void;
}): ReactElement {
  const base = useId();
  const [active, setActive] = useState(items[0]?.key ?? "");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    const item = items[index];
    if (!item) return;
    setActive(item.key);
    onChange?.(item.key);
    tabs.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = items.length - 1;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : undefined;
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  }

  return (
    <div className={["tabs", className].filter(Boolean).join(" ")}>
      <div role="tablist" aria-label={label} className="tab-list">
        {items.map((item, index) => {
          const selected = item.key === active;
          return (
            <button
              key={item.key}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${item.key}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${item.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.key}
          role="tabpanel"
          id={`${base}-panel-${item.key}`}
          aria-labelledby={`${base}-tab-${item.key}`}
          className="tab-panel"
          hidden={item.key !== active}
        >
          {item.panel}
        </div>
      ))}
    </div>
  );
}
