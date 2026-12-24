import { describe, expect, it } from "vitest";
import { placeBadges } from "../../../packages/core/src/positioning.ts";
import type { IndexRow } from "../../../packages/core/src/types.ts";

function offscreenTopic(id: string, n: number): IndexRow {
  const primary = {
    id,
    element: {} as Element,
    rect: { top: 800, left: 10, width: 40, height: 40 },
    clip: null,
    state: "offscreen" as const,
    virtualized: false,
    global: false,
    registered: false,
  };
  return {
    kind: "topic",
    id,
    n,
    entry: undefined,
    missing: true,
    instances: [primary],
    primary,
    count: 1,
    virtualized: false,
    global: false,
    state: "offscreen",
    depth: 0,
    parentId: null,
  };
}

function visibleTopic(
  id: string,
  clip: { top: number; left: number; width: number; height: number },
  n: number,
): IndexRow {
  const primary = {
    id,
    element: {} as Element,
    rect: clip,
    clip,
    state: "visible" as const,
    virtualized: false,
    global: false,
    registered: false,
  };
  return {
    kind: "topic",
    id,
    n,
    entry: undefined,
    missing: true,
    instances: [primary],
    primary,
    count: 1,
    virtualized: false,
    global: false,
    state: "visible",
    depth: 0,
    parentId: null,
  };
}

describe("placeBadges", () => {
  it("returns no placements for hidden rows", () => {
    const host = {
      getAttribute: () => null,
      matches: () => false,
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        width: 800,
        height: 600,
        right: 800,
        bottom: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    } as unknown as Element;
    const rows: IndexRow[] = [
      {
        kind: "topic",
        id: "h",
        n: 1,
        entry: undefined,
        missing: true,
        instances: [],
        primary: {
          id: "h",
          element: {} as Element,
          rect: { top: 0, left: 0, width: 10, height: 10 },
          clip: null,
          state: "hidden",
          virtualized: false,
          global: false,
          registered: false,
        },
        count: 1,
        virtualized: false,
        global: false,
        state: "offscreen",
        depth: 0,
        parentId: null,
      },
    ];
    expect(placeBadges(rows, { host })).toEqual([]);
  });

  it("centres the top-start badge on the clip corner", () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.inset = "0";
    const clip = { top: 100, left: 100, width: 40, height: 40 };
    const placed = placeBadges([visibleTopic("a", clip, 1)], {
      host,
      size: 24,
    });
    expect(placed[0]?.corner).toBe("top-start");
    expect(placed[0]?.x).toBe(88);
    expect(placed[0]?.y).toBe(88);
    const rtl = placeBadges([visibleTopic("a", clip, 1)], {
      host,
      size: 24,
      direction: "rtl",
    });
    expect(rtl[0]?.corner).toBe("top-start");
    expect(rtl[0]?.x).toBe(128);
    expect(rtl[0]?.y).toBe(88);
  });

  it("numbers visible topics in order", () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.width = "800px";
    host.style.height = "600px";
    const rows = [
      visibleTopic("a", { top: 10, left: 10, width: 40, height: 40 }, 1),
      visibleTopic("b", { top: 10, left: 200, width: 40, height: 40 }, 2),
    ];
    const placed = placeBadges(rows, { host });
    expect(placed.map((p) => p.n)).toEqual([1, 2]);
  });

  it("numbers badges from the row index when earlier rows are offscreen", () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.width = "800px";
    host.style.height = "600px";
    const rows = [
      offscreenTopic("t1", 1),
      visibleTopic("t2", { top: 10, left: 10, width: 40, height: 40 }, 2),
      visibleTopic("t5", { top: 10, left: 200, width: 40, height: 40 }, 5),
    ];
    const placed = placeBadges(rows, { host });
    expect(placed.map((p) => p.id)).toEqual(["t2", "t5"]);
    expect(placed.map((p) => p.n)).toEqual([2, 5]);
  });

  it("moves a badge off an excluded area to a free corner", () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.inset = "0";
    const clip = { top: 100, left: 100, width: 40, height: 40 };
    // The area covers the control's top edge, so both top corners are out.
    const exclude = [{ top: 0, left: 0, width: 300, height: 110 }];
    const placed = placeBadges([visibleTopic("a", clip, 1)], {
      host,
      size: 24,
      exclude,
    });
    expect(placed[0]?.corner).toBe("bottom-start");
  });

  it("drops a badge when every corner is on an excluded area", () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.inset = "0";
    const rows = [
      visibleTopic("under", { top: 100, left: 100, width: 40, height: 40 }, 1),
      visibleTopic("clear", { top: 100, left: 400, width: 40, height: 40 }, 2),
    ];
    const exclude = [{ top: 50, left: 50, width: 200, height: 200 }];
    const placed = placeBadges(rows, { host, size: 24, exclude });
    expect(placed.map((p) => p.id)).toEqual(["clear"]);
  });

  it("treats occupied boxes as taken but still places when crowded", () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.inset = "0";
    const clip = { top: 100, left: 100, width: 40, height: 40 };
    const occupied = [{ top: 80, left: 80, width: 30, height: 30 }];
    const placed = placeBadges([visibleTopic("a", clip, 1)], {
      host,
      size: 24,
      occupied,
    });
    expect(placed[0]?.corner).toBe("top-end");
    expect(placed[0]?.crowded).toBe(false);
  });
});
