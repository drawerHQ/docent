import {
  type ControlInstance,
  registerControl,
  scanControls,
} from "@drawerhq/docent-core";
import { type ReactElement, type ReactNode, useEffect, useState } from "react";

declare global {
  interface Window {
    __docentFixture?: {
      scanCount(): number;
    };
  }
}

const EXPECT: Record<string, string> = {
  c1: "visible",
  c2: "offscreen",
  c3: "offscreen",
  c4: "hidden",
  c5: "hidden",
  c6a: "hidden",
  c6b: "hidden",
  c6c: "hidden",
  c6d: "hidden",
  c6e: "hidden",
  c7: "offscreen",
  c8: "visible",
  c9: "hidden",
  c10: "offscreen",
  c11: "visible",
  c12: "offscreen",
  c13: "visible",
  c14: "hidden",
  c15: "hidden",
  c16: "visible",
  c17: "hidden",
  c18: "visible",
  c19: "visible",
  "c20.shadow": "visible",
  "c20.slot": "visible",
  c21: "visible",
  c23: "visible",
  c24: "hidden",
  c25: "visible",
};

function Case({
  n,
  expected,
  children,
}: {
  n: number;
  expected: string;
  children: ReactNode;
}): ReactElement {
  return (
    <section
      data-case={n}
      data-expected={expected}
      style={{ border: "1px solid #ccc", margin: 8, padding: 8 }}
    >
      <header>
        <strong>Case {n}</strong>
        {" — expect "}
        <code>{expected}</code>
      </header>
      {children}
    </section>
  );
}

export function DomMatrix(): ReactElement {
  const [live, setLive] = useState<Record<string, ControlInstance>>({});

  useEffect(() => {
    const scroll = document.getElementById("c12-scroll") as HTMLElement | null;
    if (scroll) {
      scroll.scrollTop = 250;
    }
    document.getElementById("c6e-wrap")?.setAttribute("hidden", "until-found");
    const shadowHost = document.getElementById("c20-host");
    if (shadowHost && !shadowHost.shadowRoot) {
      const shadow = shadowHost.attachShadow({ mode: "open" });
      shadow.innerHTML = `<slot></slot><button type="button" data-help="c20.shadow">Shadow</button>`;
    }
    const canvas = document.getElementById("c21-canvas");
    const unregister =
      canvas === null
        ? () => {}
        : registerControl({
            id: "c21",
            element: canvas,
            getRect: () => {
              const rect = canvas.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) {
                return null;
              }
              return {
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
              };
            },
          });
    window.__docentFixture = {
      scanCount: () => scanControls(document.body).instances.length,
    };
    const scan = scanControls(
      document.getElementById("dom-matrix-root") ?? document.body,
    );
    const map: Record<string, ControlInstance> = {};
    for (const inst of scan.instances) {
      map[inst.id] = inst;
    }
    setLive(map);
    return () => {
      unregister();
      delete window.__docentFixture;
    };
  }, []);

  return (
    <div id="dom-matrix-root">
      <h1>DOM matrix (spec 1b §7)</h1>
      <p>
        Each panel is labelled with its case number and expected classifier
        state.
      </p>
      <ul>
        {Object.entries(EXPECT).map(([id, exp]) => {
          const got = live[id]?.state ?? "absent";
          return (
            <li key={id}>
              <code>{id}</code>: expected {exp}, got {got}
            </li>
          );
        })}
      </ul>

      <Case n={1} expected="visible">
        <button type="button" data-help="c1">
          Plain
        </button>
      </Case>
      <Case n={2} expected="offscreen">
        <div style={{ height: "150vh" }} />
        <button type="button" data-help="c2">
          Below viewport
        </button>
      </Case>
      <Case n={3} expected="offscreen">
        <div
          id="c3-scroller"
          style={{
            position: "relative",
            width: 200,
            height: 100,
            overflow: "auto",
          }}
        >
          <button
            type="button"
            data-help="c3"
            style={{ position: "absolute", left: 8, top: 140 }}
          >
            Scrolled column
          </button>
        </div>
      </Case>
      <Case n={4} expected="hidden">
        <div style={{ height: 0, overflow: "hidden" }}>
          <button type="button" data-help="c4">
            Accordion
          </button>
        </div>
      </Case>
      <Case n={5} expected="hidden">
        <div
          style={{
            width: 100,
            height: 60,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <button
            type="button"
            data-help="c5"
            style={{ position: "absolute", left: 200, top: 0 }}
          >
            Carousel slide
          </button>
        </div>
      </Case>
      <Case n={6} expected="hidden (each)">
        <div style={{ display: "none" }}>
          <button type="button" data-help="c6a">
            a
          </button>
        </div>
        <div style={{ visibility: "hidden" }}>
          <button type="button" data-help="c6b">
            b
          </button>
        </div>
        <button type="button" hidden data-help="c6c">
          c
        </button>
        <details>
          <button type="button" data-help="c6d">
            d
          </button>
        </details>
        <div id="c6e-wrap">
          <button type="button" data-help="c6e">
            e
          </button>
        </div>
      </Case>
      <Case n={7} expected="offscreen">
        <div style={{ height: "150vh" }} />
        <section
          style={{ contentVisibility: "auto", containIntrinsicSize: "100px" }}
        >
          <button type="button" data-help="c7">
            c-v auto
          </button>
        </section>
      </Case>
      <Case n={8} expected="visible">
        <div
          style={{
            width: 120,
            height: 40,
            overflowX: "clip",
            overflowY: "visible",
          }}
        >
          <button type="button" data-help="c8" style={{ marginTop: 60 }}>
            Down
          </button>
        </div>
      </Case>
      <Case n={9} expected="hidden">
        <div
          style={{
            width: 80,
            height: 80,
            overflowX: "clip",
            overflowY: "visible",
          }}
        >
          <button type="button" data-help="c9" style={{ marginLeft: 120 }}>
            Right
          </button>
        </div>
      </Case>
      <Case n={10} expected="offscreen">
        <div
          style={{
            width: 100,
            height: 60,
            overflowX: "clip",
            overflowY: "auto",
          }}
        >
          <div style={{ height: 200 }}>
            <button type="button" data-help="c10" style={{ marginTop: 100 }}>
              Below
            </button>
          </div>
        </div>
      </Case>
      <Case n={11} expected="visible">
        <div style={{ position: "relative", width: 200, height: 200 }}>
          <div style={{ overflow: "hidden", width: 100, height: 100 }}>
            <div style={{ position: "absolute", width: 10, height: 10 }} />
          </div>
          <button
            type="button"
            data-help="c11"
            style={{ position: "absolute", left: 130, top: 10 }}
          >
            Popover
          </button>
        </div>
      </Case>
      <Case n={12} expected="offscreen">
        <div
          id="c12-scroll"
          style={{ width: 200, height: 120, overflow: "auto" }}
        >
          <div style={{ height: 300, transform: "translate(0)" }}>
            <button
              type="button"
              data-help="c12"
              style={{ position: "fixed", left: 20, top: 80 }}
            >
              Fixed in transform
            </button>
          </div>
        </div>
      </Case>
      <Case n={13} expected="visible">
        <div style={{ width: 200, height: 120, overflow: "auto" }}>
          <div style={{ height: 400 }}>
            <button
              type="button"
              data-help="c13"
              style={{ position: "fixed", left: 24, top: 24 }}
            >
              Fixed plain
            </button>
          </div>
        </div>
      </Case>
      <Case n={14} expected="hidden">
        <div
          style={{
            width: 80,
            height: 80,
            contain: "paint",
            position: "relative",
          }}
        >
          <button
            type="button"
            data-help="c14"
            style={{ position: "absolute", left: 100, top: 0 }}
          >
            Outside contain
          </button>
        </div>
      </Case>
      <Case n={15} expected="hidden">
        <div
          style={{
            position: "relative",
            width: 100,
            height: 100,
            clipPath: "inset(0)",
          }}
        >
          <button
            type="button"
            data-help="c15"
            style={{ position: "absolute", left: 120, top: 0 }}
          >
            Outside clip-path
          </button>
        </div>
      </Case>
      <Case n={16} expected="visible">
        <div
          style={{
            width: 60,
            height: 60,
            overflow: "clip",
            overflowClipMargin: "20px",
          }}
        >
          <button
            type="button"
            data-help="c16"
            style={{
              position: "absolute",
              left: 65,
              top: 10,
              width: 30,
              height: 30,
            }}
          />
        </div>
      </Case>
      <Case n={17} expected="hidden">
        <div
          style={{
            position: "absolute",
            width: 100,
            height: 100,
            clip: "rect(0px 50px 50px 0px)",
          }}
        >
          <button
            type="button"
            data-help="c17"
            style={{ position: "absolute", left: 60, top: 10 }}
          >
            Legacy clip
          </button>
        </div>
      </Case>
      <Case n={18} expected="visible (clip excludes border)">
        <div
          style={{
            width: 100,
            height: 100,
            overflow: "hidden",
            border: "10px solid black",
            boxSizing: "border-box",
          }}
        >
          <button
            type="button"
            data-help="c18"
            style={{
              position: "absolute",
              left: 92,
              top: 10,
              width: 20,
              height: 20,
            }}
          />
        </div>
      </Case>
      <Case n={19} expected="visible">
        <div style={{ width: 100, height: 80, overflow: "scroll" }}>
          <div style={{ height: 200 }} />
          <button
            type="button"
            data-help="c19"
            style={{
              position: "absolute",
              right: 0,
              top: 10,
              width: 40,
              height: 30,
            }}
          />
        </div>
      </Case>
      <Case n={20} expected="both found">
        <div id="c20-host">
          <button type="button" data-help="c20.slot">
            Slotted
          </button>
        </div>
      </Case>
      <Case n={21} expected="visible">
        <canvas
          id="c21-canvas"
          width={80}
          height={40}
          style={{ display: "block", width: 80, height: 40 }}
        />
      </Case>
      <Case n={22} expected="absent">
        <div data-docent-ui>
          <button type="button" data-help="c22a">
            UI
          </button>
        </div>
        <button type="button" data-help="c22b" data-help-ignore>
          Ignored
        </button>
      </Case>
      <Case n={23} expected="visible">
        <div data-help="c23" style={{ display: "contents" }}>
          <button type="button">Contents child</button>
        </div>
      </Case>
      <Case n={24} expected="hidden">
        <span
          data-help="c24"
          style={{
            display: "inline-block",
            width: 0,
            height: 0,
            overflow: "hidden",
          }}
        >
          x
        </span>
      </Case>
      <Case n={25} expected="visible">
        <button type="button" data-help="c25" disabled>
          Disabled
        </button>
      </Case>
    </div>
  );
}
