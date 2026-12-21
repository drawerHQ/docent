"use client";

import { buttonVariants } from "fumadocs-ui/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "fumadocs-ui/components/ui/popover";
import {
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { LuCheck, LuChevronsUpDown } from "react-icons/lu";

interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** A class that paints the dot before the label. */
  swatch?: string;
}

interface SelectProps<T extends string> {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  /** Names the control. */
  label?: string;
  /** Id of a visible element that names the control, in place of label. */
  labelledBy?: string;
  /** Replaces the trigger's content (the current label and a chevron). */
  trigger?: ReactNode;
  /** Which edge of the trigger the menu lines up with. */
  align?: "start" | "center" | "end";
  className?: string;
  title?: string;
  /** data-* attributes for the trigger, such as data-help. */
  [data: `data-${string}`]: string | undefined;
}

function cx(...parts: (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * A select-only combobox (WAI-ARIA APG) whose listbox opens in a Fumadocs
 * popover. Focus stays on the trigger; arrows, Home, End, typing, Enter,
 * Space, Escape and Tab work as they do on a native select.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  labelledBy,
  trigger,
  align = "start",
  className,
  title,
  ...data
}: SelectProps<T>): ReactElement {
  const id = useId();
  const listId = `${id}-list`;
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const [open, setOpen] = useState(false);
  const selected = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [active, setActive] = useState(selected);
  const current = options[selected];

  useEffect(() => {
    if (!open) return;
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = (index = selected) => {
    setActive(index);
    setOpen(true);
  };
  const commit = (index: number) => {
    const option = options[index];
    setOpen(false);
    if (option && option.value !== value) onChange(option.value);
  };
  const seek = (key: string) => {
    const now = Date.now();
    const text = now - typed.current.at > 600 ? key : typed.current.text + key;
    typed.current = { text, at: now };
    const from = open ? active : selected;
    const order = [...options.slice(from + 1), ...options.slice(0, from + 1)];
    const match = order.find((option) =>
      option.label.toLowerCase().startsWith(text.toLowerCase()),
    );
    if (!match) return;
    const index = options.indexOf(match);
    if (open) setActive(index);
    else show(index);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1;
    const move = (index: number) => {
      event.preventDefault();
      if (open) setActive(index);
      else show(index);
    };
    switch (event.key) {
      case "ArrowDown":
        return move(
          open && !event.altKey ? Math.min(last, active + 1) : selected,
        );
      case "ArrowUp":
        if (open && event.altKey) {
          event.preventDefault();
          return commit(active);
        }
        return move(open ? Math.max(0, active - 1) : selected);
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "PageDown":
        return move(Math.min(last, active + 10));
      case "PageUp":
        return move(Math.max(0, active - 10));
      case "Enter":
      case " ":
        event.preventDefault();
        if (open) commit(active);
        else show();
        return;
      case "Tab":
        if (open) commit(active);
        return;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
          event.preventDefault();
          seek(event.key);
        }
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) show();
        else setOpen(false);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          className={cx(
            trigger
              ? buttonVariants({ variant: "ghost", size: "icon-sm" })
              : buttonVariants({
                  variant: "outline",
                  className:
                    "h-9 justify-between gap-2 bg-fd-background px-3 text-fd-foreground",
                }),
            "site-select",
            className,
          )}
          aria-label={label}
          aria-labelledby={labelledBy}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? `${id}-${active}` : undefined}
          {...data}
          data-value={value}
          title={title}
          onKeyDown={onKeyDown}
        >
          {trigger ?? (
            <>
              <span className="flex flex-1 items-center gap-2 truncate text-start">
                {current?.swatch ? (
                  <span
                    className={cx("site-swatch", current.swatch)}
                    aria-hidden
                  />
                ) : null}
                {current?.label}
              </span>
              <LuChevronsUpDown
                aria-hidden
                className="size-4 shrink-0 text-fd-muted-foreground"
              />
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        ref={list}
        id={listId}
        role="listbox"
        aria-label={label}
        aria-labelledby={labelledBy}
        align={align}
        className="flex min-w-(--radix-popover-trigger-width) flex-col gap-0.5 p-1"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
        }}
      >
        {options.map((option, index) => (
          // Focus stays on the combobox, which drives these through
          // aria-activedescendant, so the keyboard handler lives there.
          // biome-ignore lint/a11y/useKeyWithClickEvents: see above.
          <div
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            tabIndex={-1}
            aria-selected={index === selected}
            data-index={index}
            data-active={index === active || undefined}
            className="flex cursor-default select-none items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-fd-muted-foreground aria-selected:font-medium aria-selected:text-fd-primary data-active:bg-fd-accent data-active:text-fd-accent-foreground"
            onPointerMove={() => {
              if (index !== active) setActive(index);
            }}
            onMouseDown={(event) => {
              event.preventDefault();
            }}
            onClick={() => {
              commit(index);
            }}
          >
            {option.swatch ? (
              <span className={cx("site-swatch", option.swatch)} aria-hidden />
            ) : null}
            <span className="flex-1">{option.label}</span>
            <LuCheck
              aria-hidden
              className={cx(
                "size-4 shrink-0",
                index === selected ? "visible" : "invisible",
              )}
            />
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
