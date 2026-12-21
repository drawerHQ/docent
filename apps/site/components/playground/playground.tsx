"use client";

import { HelpButton } from "@drawerhq/docent-react";
import {
  type KeyboardEvent,
  type ReactElement,
  useEffect,
  useRef,
  useState,
} from "react";
import type { IconType } from "react-icons";
import {
  LuAppWindow,
  LuCircleHelp,
  LuEye,
  LuPanelRight,
  LuPanelTop,
  LuScrollText,
  LuSheet,
} from "react-icons/lu";
import { useSiteRegistry } from "@/components/site/registry";
import { isScenario, type ScenarioName, scenarios } from "@/help/scenario";
import { DialogsScenario } from "./dialogs";
import { DrawerScenario } from "./drawer";
import { RegistryEditor } from "./editor";
import { ExampleLinks } from "./examples";
import { ScrollersScenario } from "./scrollers";
import { TableScenario } from "./table";
import { ToolbarScenario } from "./toolbar";
import "./playground.css";

interface ScenarioInfo {
  label: string;
  Icon: IconType;
  blurb: string;
  steps: string[];
  watch: string;
}

/** What each scenario exercises, and what to try in it. */
const info: Record<ScenarioName, ScenarioInfo> = {
  dialogs: {
    label: "Dialogs",
    Icon: LuAppWindow,
    blurb: "Native and Radix dialogs, one nested in another.",
    steps: [
      "Press Help. The four buttons on the page get numbers.",
      "Open the outer dialog. The index switches to the controls inside it.",
      "Open the inner dialog from there. Only its own controls are listed.",
    ],
    watch:
      "While a modal is open, the page behind it leaves the index, and the page index returns when it closes.",
  },
  toolbar: {
    label: "Toolbar",
    Icon: LuPanelTop,
    blurb: "A dense toolbar of icon buttons, some repeated.",
    steps: [
      "Press Help. Every icon button gets a number and a row.",
      "Find Mark in the panel: four buttons share one row marked ×4.",
      "Pick a row, then Go to. Focus lands on that button.",
    ],
    watch:
      "Repeated controls fold into one row with a count, so a busy toolbar stays readable.",
  },
  table: {
    label: "Table",
    Icon: LuSheet,
    blurb: "10,000 rows, with only a window of them mounted.",
    steps: [
      "Press Help. The Ledger row topic says how many rows are rendered.",
      "Scroll the ledger to row 5001. The marked row gets its own badge.",
      "Focus Page through rows and press Page Down to move the window.",
    ],
    watch:
      "A virtual list counts what is rendered, not what exists, and new rows join the index as they mount.",
  },
  scrollers: {
    label: "Scrollers",
    Icon: LuScrollText,
    blurb: "Nested scroll areas under a sticky header.",
    steps: [
      "Press Help. Far marker is listed but has no badge: it is out of view.",
      "Pick Far marker in the panel, then Go to.",
      "docent scrolls the inner area until the marker and its badge show.",
    ],
    watch:
      "The index lists what is on the screen, and badges appear only where you can see them.",
  },
  drawer: {
    label: "Drawer",
    Icon: LuPanelRight,
    blurb: "A side drawer that opens over the page.",
    steps: [
      "Press Help. Open drawer and Page field are listed.",
      "Open the drawer. The index switches to the drawer's controls.",
      "Close it. The page index comes back where you left it.",
    ],
    watch:
      'A custom drawer marked data-help-scope="modal" is treated like a dialog.',
  },
};

function readScenario(): ScenarioName {
  const value = new URLSearchParams(window.location.search).get("scenario");
  return isScenario(value) ? value : "dialogs";
}

export function Playground(): ReactElement {
  const { revision } = useSiteRegistry();
  const [scenario, setScenario] = useState<ScenarioName>("dialogs");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const apply = () => {
      setScenario(readScenario());
    };
    apply();
    window.addEventListener("popstate", apply);
    return () => {
      window.removeEventListener("popstate", apply);
    };
  }, []);

  const choose = (next: ScenarioName, focus = false) => {
    if (focus) tabs.current[scenarios.indexOf(next)]?.focus();
    if (next === scenario) return;
    setScenario(next);
    window.history.pushState(null, "", `/play?scenario=${next}`);
  };

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = scenarios.indexOf(scenario);
    const last = scenarios.length - 1;
    const target =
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
              : null;
    if (target === null) return;
    event.preventDefault();
    const next = scenarios[target];
    if (next) choose(next, true);
  };

  const current = info[scenario];

  return (
    <div className="pg">
      <header className="pg-head">
        <div>
          <p className="eyebrow">Try docent live</p>
          <h1>Playground</h1>
          <p className="pg-lede">
            Five tricky screens: dialogs, dense toolbars, virtual lists, nested
            scrolling and drawers. Pick one, press Help, and edit its registry
            to see the index change as you type.
          </p>
        </div>
        <span className="pg-help" data-help="play.help">
          <HelpButton>
            <LuCircleHelp aria-hidden size={18} />
            Help
          </HelpButton>
        </span>
      </header>

      <div
        role="tablist"
        aria-label="Scenario"
        className="pg-tabs"
        data-help="play.scenario"
        data-value={scenario}
      >
        {scenarios.map((name, index) => {
          const { label, Icon, blurb } = info[name];
          const selected = name === scenario;
          return (
            <button
              key={name}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`pg-tab-${name}`}
              aria-selected={selected}
              aria-controls="pg-stage"
              tabIndex={selected ? 0 : -1}
              className="pg-tab"
              onClick={() => choose(name)}
              onKeyDown={onTabKey}
            >
              <Icon aria-hidden size={20} />
              <span className="pg-tab-name">{label}</span>
              <span className="pg-tab-blurb">{blurb}</span>
            </button>
          );
        })}
      </div>

      <div className="pg-grid">
        <section
          id="pg-stage"
          role="tabpanel"
          aria-labelledby={`pg-tab-${scenario}`}
          className="pg-main"
        >
          <div className="pg-window">
            <div className="pg-window-bar" aria-hidden="true">
              <span className="pg-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="pg-url">app.example/{scenario}</span>
            </div>
            {/* A text-only registry edit does not republish the index until a tagged node changes. */}
            <div className="pg-stage" key={revision}>
              {scenario === "dialogs" ? <DialogsScenario /> : null}
              {scenario === "toolbar" ? <ToolbarScenario /> : null}
              {scenario === "table" ? <TableScenario /> : null}
              {scenario === "scrollers" ? <ScrollersScenario /> : null}
              {scenario === "drawer" ? <DrawerScenario /> : null}
            </div>
          </div>
          <div className="pg-guide">
            <div>
              <h2>Try this</h2>
              <ol>
                {current.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
            <p className="pg-watch">
              <LuEye aria-hidden size={18} />
              <span>
                <strong>What to look for</strong>
                {current.watch}
              </span>
            </p>
          </div>
        </section>
        <RegistryEditor scenario={scenario} />
      </div>

      <ExampleLinks />
    </div>
  );
}
