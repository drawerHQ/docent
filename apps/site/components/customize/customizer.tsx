"use client";

import { useHelp } from "@drawerhq/docent-react";
import { useTheme } from "fumadocs-ui/provider/base";
import {
  type ReactElement,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  LuAppWindow,
  LuBan,
  LuCheck,
  LuCopy,
  LuMonitorSmartphone,
  LuMoon,
  LuMoveHorizontal,
  LuPanelRight,
  LuPanelRightClose,
  LuPause,
  LuRotateCcw,
  LuShapes,
  LuShuffle,
  LuSlidersHorizontal,
  LuSparkles,
  LuSun,
} from "react-icons/lu";
import { Select } from "@/components/site/select";
import { CHOICES_KEY, CSS_KEY, sharedSheet } from "./early";
import {
  accents,
  type Choices,
  choiceValues,
  defaults,
  exportCss,
  fonts,
  readChoices,
  siteCss,
} from "./options";
import "./customize.css";

function Swatch({ colour }: { colour: string }): ReactElement {
  return <span className="cz-swatch" ref={paint(colour)} />;
}

/* Swatch colours come from data, and the strict style policy drops inline
   style attributes, so they are set through the CSSOM after mount. */
function paint(colour: string) {
  return (node: HTMLElement | null) => {
    node?.style.setProperty("--cz-swatch", colour);
  };
}

/** Swatch classes for the options that are colours (customize.css). */
function swatchFor(name: string, option: string): string | undefined {
  if (name === "accent") return `cz-sw-accent-${option.toLowerCase()}`;
  if (name === "base") return `cz-sw-base-${option.toLowerCase()}`;
  return undefined;
}

/**
 * One choice: a full-width row that opens the site's popover select. The
 * row shows the label, the current value, and a picture of it.
 */
function Row<V extends string>({
  label,
  name,
  value,
  values,
  icon,
  labels,
  onChange,
}: {
  label: string;
  name: string;
  value: V;
  values: readonly V[];
  icon: ReactNode;
  labels?: Partial<Record<V, string>>;
  onChange: (value: V) => void;
}): ReactElement {
  const labelId = useId();
  const text = (option: V) => labels?.[option] ?? option;
  return (
    <div className="cz-row">
      <Select
        labelledBy={labelId}
        className="cz-pick"
        align="end"
        value={value}
        data-customize={name}
        options={values.map((option) => ({
          value: option,
          label: text(option),
          ...(swatchFor(name, option)
            ? { swatch: swatchFor(name, option) }
            : {}),
        }))}
        onChange={onChange}
        trigger={
          <>
            <span className="cz-label">
              <span id={labelId}>{label}</span>
              <strong>{text(value)}</strong>
            </span>
            <span className="cz-icon" aria-hidden="true">
              {icon}
            </span>
          </>
        }
      />
    </div>
  );
}

function sameAsDefaults(choices: Choices): boolean {
  return (Object.keys(defaults) as (keyof Choices)[]).every(
    (key) => choices[key] === defaults[key],
  );
}

function shuffled(): Choices {
  const pick = <T,>(list: readonly T[]): T =>
    list[Math.floor(Math.random() * list.length)] as T;
  return {
    accent: pick(choiceValues.accent),
    base: pick(choiceValues.base),
    radius: pick(choiceValues.radius),
    badge: pick(choiceValues.badge),
    text: pick(choiceValues.text),
    font: pick(choiceValues.font),
    width: pick(choiceValues.width),
    icons: "Lucide",
    motion: "On",
    panel: "Auto",
  };
}

/** Opens the drawer from elsewhere; closing focuses `returnTo`. */
export type CustomizeHandle = {
  open: (returnTo: HTMLElement | null) => void;
};

/**
 * The navbar button and the drawer it opens. The drawer restyles the live
 * help panel through a constructed stylesheet, which the strict style policy
 * allows, and Copy CSS gives the same choices as plain theme variables.
 */
export function Customize({
  ref,
}: {
  ref?: Ref<CustomizeHandle>;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [choices, setChoices] = useState<Choices>(defaults);
  const [copied, setCopied] = useState(false);
  const sheet = useRef<CSSStyleSheet | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const drawer = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const help = useHelp();
  const { resolvedTheme, setTheme } = useTheme();

  // The sheet is shared and never removed: the header remounts when the
  // layout changes, and dropping the sheet then would flash the defaults.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CHOICES_KEY);
      if (saved) setChoices(readChoices(JSON.parse(saved)));
    } catch {
      /* Storage is optional. */
    }
    sheet.current = sharedSheet();
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    // At the defaults the site's own theme stays in charge.
    const css = sameAsDefaults(choices) ? "" : siteCss(choices);
    sheet.current?.replaceSync(css);
    try {
      localStorage.setItem(CHOICES_KEY, JSON.stringify(choices));
      // The early script in the root layout reads this before first paint.
      localStorage.setItem(CSS_KEY, css);
    } catch {
      /* Keep this session's choices. */
    }
  }, [choices, mounted]);

  const set = useCallback(
    <K extends keyof Choices>(key: K, value: Choices[K]) => {
      setChoices((current) => ({ ...current, [key]: value }));
      // Help measures the badge size when it opens, so reopen it to pick up
      // the new size once the stylesheet has changed.
      if (key === "badge" && help.state.open) {
        help.close();
        window.setTimeout(() => help.open(), 60);
      }
      if (key === "panel") {
        const mode =
          value === "Docked"
            ? "docked"
            : value === "Floating"
              ? "floating"
              : window.innerWidth <= 767
                ? "sheet"
                : "docked";
        help.setMode(mode);
      }
    },
    [help],
  );

  const close = useCallback(() => {
    setOpen(false);
    (opener.current ?? trigger.current)?.focus();
    opener.current = null;
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      open: (returnTo) => {
        opener.current = returnTo;
        setOpen(true);
      },
    }),
    [],
  );

  useEffect(() => {
    if (!open) return;
    drawer.current?.querySelector<HTMLElement>(".cz-close")?.focus();
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      // An open option list handles Escape first and marks it handled.
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        close();
        return;
      }
      const typing = target?.closest(
        'input, textarea, select, [contenteditable], [role="combobox"]',
      );
      if (
        !typing &&
        (event.key === "r" || event.key === "R") &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        setChoices(shuffled());
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  const scheme = resolvedTheme === "dark" ? "dark" : "light";
  const accent = accents[choices.accent][scheme];

  const panel = (
    <div
      ref={drawer}
      className="cz"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
    >
      <div className="cz-head">
        <h2 id={titleId}>Customize</h2>
        <button
          type="button"
          className="cz-close"
          aria-label="Close customize"
          onClick={close}
        >
          <LuPanelRightClose aria-hidden size={18} />
        </button>
      </div>
      <p className="cz-intro">
        Restyle the help panel on this site. Press Help to see it.
      </p>
      <div className="cz-rows">
        <Row
          label="Accent"
          name="accent"
          values={choiceValues.accent}
          value={choices.accent}
          icon={<Swatch colour={accent} />}
          onChange={(value) => set("accent", value)}
        />
        <Row
          label="Base colour"
          name="base"
          values={choiceValues.base}
          value={choices.base}
          icon={<span className="cz-base" data-base={choices.base} />}
          onChange={(value) => set("base", value)}
        />
        <Row
          label="Radius"
          name="radius"
          values={choiceValues.radius}
          value={choices.radius}
          icon={<span className="cz-radius" data-radius={choices.radius} />}
          onChange={(value) => set("radius", value)}
        />
        <Row
          label="Badges"
          name="badge"
          values={choiceValues.badge}
          value={choices.badge}
          icon={
            <span className="cz-badge" data-badge={choices.badge}>
              1
            </span>
          }
          onChange={(value) => set("badge", value)}
        />
        <Row
          label="Text size"
          name="text"
          values={choiceValues.text}
          value={choices.text}
          icon={<span className="cz-aa">Aa</span>}
          onChange={(value) => set("text", value)}
        />
        <Row
          label="Font"
          name="font"
          values={choiceValues.font}
          value={choices.font}
          icon={
            <span className="cz-aa" ref={fontRef(fonts[choices.font])}>
              Aa
            </span>
          }
          onChange={(value) => set("font", value)}
        />
        <Row
          label="Panel width"
          name="width"
          values={choiceValues.width}
          value={choices.width}
          icon={<LuMoveHorizontal size={18} />}
          onChange={(value) => set("width", value)}
        />
        <Row
          label="Panel"
          name="panel"
          values={choiceValues.panel}
          value={choices.panel}
          icon={
            choices.panel === "Floating" ? (
              <LuAppWindow size={18} />
            ) : choices.panel === "Docked" ? (
              <LuPanelRight size={18} />
            ) : (
              <LuMonitorSmartphone size={18} />
            )
          }
          onChange={(value) => set("panel", value)}
        />
        <Row
          label="Row icons"
          name="icons"
          values={choiceValues.icons}
          value={choices.icons}
          icon={
            choices.icons === "None" ? (
              <LuBan size={18} />
            ) : (
              <LuShapes size={18} />
            )
          }
          onChange={(value) => set("icons", value)}
        />
        <Row
          label="Motion"
          name="motion"
          values={choiceValues.motion}
          value={choices.motion}
          icon={
            choices.motion === "Off" ? (
              <LuPause size={18} />
            ) : (
              <LuSparkles size={18} />
            )
          }
          onChange={(value) => set("motion", value)}
        />
        <Row
          label="Mode"
          name="mode"
          values={["light", "dark"] as const}
          labels={{ light: "Light", dark: "Dark" }}
          value={scheme}
          icon={scheme === "dark" ? <LuMoon size={18} /> : <LuSun size={18} />}
          onChange={(value) => setTheme(value)}
        />
      </div>
      <div className="cz-actions">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(exportCss(choices));
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? (
            <LuCheck aria-hidden size={14} />
          ) : (
            <LuCopy aria-hidden size={14} />
          )}
          <span role="status">{copied ? "Copied" : "Copy CSS"}</span>
        </button>
        <button
          type="button"
          title="Shuffle (R)"
          aria-keyshortcuts="R"
          onClick={() => setChoices(shuffled())}
        >
          <LuShuffle aria-hidden size={14} />
          Shuffle
        </button>
        <button
          type="button"
          onClick={() => {
            setChoices(defaults);
            help.setMode(window.innerWidth <= 767 ? "sheet" : "docked");
          }}
        >
          <LuRotateCcw aria-hidden size={14} />
          Reset
        </button>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="cz-trigger"
        aria-label="Customize"
        title="Customize"
        aria-expanded={open}
        data-help="site.header.customize"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <LuSlidersHorizontal aria-hidden size={17} />
      </button>
      {mounted && open ? createPortal(panel, document.body) : null}
    </>
  );
}

function fontRef(family: string) {
  return (node: HTMLElement | null) => {
    node?.style.setProperty("font-family", family);
  };
}
