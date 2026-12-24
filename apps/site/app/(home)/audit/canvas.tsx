"use client";
import { HelpPanel, useHelp } from "@drawerhq/docent-react";
import {
  type ReactElement,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import {
  LuArrowDown,
  LuMaximize,
  LuMessageSquareText,
  LuMinus,
  LuPlus,
} from "react-icons/lu";
import { Kit } from "./kit";

const notes = [
  [
    "A",
    "Help on demand",
    "Close Help and keep packing. The button stays in the trip header so you can bring back the instructions without restarting the task.",
    '[data-help="demo.help"]',
  ],
  [
    "B",
    "Match by number",
    "With Help open, the number beside Filter gear matches the Filter row in the panel. You can find the answer without knowing the icon’s name.",
    '[data-help="demo.filter"]',
  ],
  [
    "C",
    "Point to the field",
    "Select New item in the panel. The outline shows where to type while the explanation stays in view.",
    '[data-help="demo.draft"]',
  ],
  [
    "D",
    "Two reading paths",
    "“On this page” explains individual controls. Switch to “Guides” for the whole packing sequence.",
    '[role="tablist"]',
  ],
  [
    "E",
    "Group repeats",
    "Each checkbox does the same job. One row counts the matches and lets you step through them. Try filtering by category.",
    '[data-docent-part="topic"]:has([data-docent-id="demo.item"])',
  ],
  [
    "F",
    "Explain the outcome",
    "The Add item summary tells you where the new line goes. The button can stay short without leaving that detail out.",
    '[data-docent-part="topic"]:has([data-docent-id="demo.add"])',
  ],
] as const;

function Pointer({ selector }: { selector: string }): ReactElement {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    const board = svg?.parentElement;
    if (!svg || !board) return;
    let marked: Element | null = null;
    const draw = () => {
      const target = board.querySelector(selector);
      if (marked !== target) {
        marked?.removeAttribute("data-audit-target");
        marked = target;
        marked?.setAttribute("data-audit-target", "");
      }
      const note = board.querySelector(".audit-notes [aria-pressed=true]");
      const box = board.getBoundingClientRect();
      const start = note?.getBoundingClientRect();
      const end = target?.getBoundingClientRect();
      const clip = target
        ?.closest(".audit-screen,[data-docent-part=panel]")
        ?.getBoundingClientRect();
      if (
        !start ||
        !end ||
        !clip ||
        end.top < clip.top ||
        end.bottom > clip.bottom ||
        end.left < clip.left ||
        end.right > clip.right
      ) {
        svg.style.visibility = "hidden";
        return;
      }
      svg.style.visibility = "visible";
      const a = start.left + start.width / 2 - box.left,
        b = start.top - box.top;
      const x = end.left + end.width / 2 - box.left,
        y = end.bottom - box.top + 4;
      svg
        .querySelector("path")
        ?.setAttribute(
          "d",
          `M${a} ${b} C${a + 8} ${b - 65} ${x - 12} ${y + 65} ${x} ${y}`,
        );
      svg
        .querySelector("rect")
        ?.setAttribute(
          "transform",
          `translate(${end.left - box.left - 5} ${end.top - box.top - 4})`,
        );
      svg.querySelector("rect")?.setAttribute("width", String(end.width + 10));
      svg.querySelector("rect")?.setAttribute("height", String(end.height + 8));
      svg.querySelector("g")?.setAttribute("transform", `translate(${x} ${y})`);
    };
    const resize = new ResizeObserver(draw);
    resize.observe(board);
    const changes = new MutationObserver(draw);
    changes.observe(board, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-pressed", "data-scale", "class"],
    });
    board.addEventListener("scroll", draw, true);
    draw();
    return () => {
      marked?.removeAttribute("data-audit-target");
      resize.disconnect();
      changes.disconnect();
      board.removeEventListener("scroll", draw, true);
    };
  }, [selector]);
  return (
    <svg ref={ref} className="audit-pointer" aria-hidden="true">
      <path />
      <rect rx="5" />
      <g>
        <path d="M-8 15 Q-4 11 0 0 L3 8 10 16 M-3 6 L0 1 4 9" />
      </g>
    </svg>
  );
}

export function Canvas(): ReactElement {
  const { open, close, state, setTab, toggleBadges } = useHelp();
  const [active, setActive] = useState<(typeof notes)[number]>(notes[1]);
  const [show, setShow] = useState(true);
  const [scale, setScale] = useState(1);
  const initialOpen = useRef(open);
  const view = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(min-width:768px)").matches) initialOpen.current();
  }, []);
  const leaveCanvas = useEffectEvent(() => {
    if (!state.open || state.mode !== "sheet") return;
    // Avoid scrolling back to the opener when the sheet dismisses.
    const focused = document.activeElement;
    if (
      focused instanceof HTMLElement &&
      focused.closest('[data-docent-mode="sheet"]')
    ) {
      focused.blur();
    }
    close();
  });
  useEffect(() => {
    if (!view.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (
        entry &&
        !entry.isIntersecting &&
        entry.boundingClientRect.bottom <= 0
      )
        leaveCanvas();
    });
    observer.observe(view.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="audit">
      <div className="audit-heading">
        <h1>UI/UX audit</h1>
        <a href="#analysis">
          Read the analysis <LuArrowDown />
        </a>
        <div className="audit-tools">
          <button
            type="button"
            aria-pressed={show}
            onClick={() => setShow(!show)}
          >
            <LuMessageSquareText /> Notes
          </button>
          <div>
            <button
              type="button"
              aria-label="Zoom out"
              disabled={scale <= 0.8}
              onClick={() => setScale((Math.round(scale * 10) - 2) / 10)}
            >
              <LuMinus />
            </button>
            <output>{Math.round(scale * 100)}%</output>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={scale >= 1.8}
              onClick={() => setScale((Math.round(scale * 10) + 2) / 10)}
            >
              <LuPlus />
            </button>
            <button
              type="button"
              aria-label="Fit canvas"
              onClick={() => {
                setScale(1);
                view.current?.scrollTo(0, 0);
              }}
            >
              <LuMaximize />
            </button>
          </div>
        </div>
      </div>
      <div className="audit-board">
        <div className="audit-window">
          <div
            className="audit-screen"
            ref={view}
            data-pan={scale > 1}
            data-scale={scale}
            onPointerDown={(event) => {
              if (
                event.pointerType !== "mouse" ||
                scale <= 1 ||
                event.button !== 0 ||
                (event.target as Element).closest("button,label,input")
              )
                return;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (
                event.pointerType === "mouse" &&
                event.currentTarget.hasPointerCapture(event.pointerId)
              )
                event.currentTarget.scrollBy(
                  -event.movementX,
                  -event.movementY,
                );
            }}
          >
            {/* Zoom reflows like page zoom: the wrapper keeps the screen's
                width, and as the container the kit's layout queries read, it
                measures that width divided by the zoom. */}
            <div className="audit-zoom" style={{ zoom: scale }}>
              <Kit />
            </div>
          </div>
          <HelpPanel />
        </div>
        {show && (
          <aside className="audit-notes" aria-label="Design notes">
            {notes.map((note) => (
              <button
                key={note[0]}
                type="button"
                aria-pressed={active === note}
                onClick={() => {
                  setActive(note);
                  if (
                    !state.open &&
                    (state.mode !== "sheet" || note[0] !== "A")
                  )
                    open();
                  setTab("page");
                  if (!state.showBadges) toggleBadges();
                  requestAnimationFrame(() => {
                    const target = document.querySelector(
                      `.audit-board ${note[3]}`,
                    );
                    const pane = target?.closest(
                      ".audit-screen,[data-docent-part=panel]",
                    );
                    if (!target || !pane) return;
                    const bounds = pane.getBoundingClientRect();
                    const rect = target.getBoundingClientRect();
                    if (
                      rect.top < bounds.top ||
                      rect.bottom > bounds.bottom ||
                      rect.left < bounds.left ||
                      rect.right > bounds.right
                    ) {
                      pane.scrollBy(
                        rect.left - bounds.left - 24,
                        rect.top - bounds.top - 72,
                      );
                    }
                  });
                }}
              >
                <strong>
                  <b>{note[0]}</b>
                  {note[1]}
                </strong>
              </button>
            ))}
            <p aria-live="polite">{active[2]}</p>
          </aside>
        )}
        {show && <Pointer selector={active[3]} />}
      </div>
    </div>
  );
}
