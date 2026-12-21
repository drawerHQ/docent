import { describe, expect, it } from "vitest";
import { createHelpStore } from "../../../packages/core/src/store.ts";
import type { ControlTopic } from "../../../packages/core/src/types.ts";

function topic(id: string, instances: ControlTopic["instances"]): ControlTopic {
  return {
    kind: "topic",
    id,
    n: 1,
    entry: undefined,
    missing: true,
    instances,
    primary: instances[0],
    count: instances.length,
    virtualized: false,
    global: false,
    state: "visible",
    depth: 0,
    parentId: null,
  };
}

const inst = (
  id: string,
  state: "visible" | "offscreen" | "hidden",
  index: number,
) => ({
  id,
  element: { tagName: `E${index}` } as unknown as Element,
  rect: { top: 0, left: 0, width: 10, height: 10 },
  clip: null,
  state,
  virtualized: false,
  global: false,
  registered: false,
});

describe("createHelpStore", () => {
  it("keeps stable snapshots until a value changes", () => {
    const store = createHelpStore();
    const a = store.getState();
    store.setState({ query: "x" });
    const b = store.getState();
    expect(a).toBe(a);
    expect(a).not.toBe(b);
    store.setState({ query: "x" });
    expect(store.getState()).toBe(b);
  });

  it("runs actions and close() clears highlight only", () => {
    const store = createHelpStore({ tab: "guides", mode: "floating" });
    store.open();
    store.setQuery("q");
    store.selectTopic(
      topic("a", [inst("a", "visible", 0), inst("a", "offscreen", 1)]),
    );
    expect(store.getState().highlightId).toBe("a");
    store.close();
    const s = store.getState();
    expect(s.open).toBe(false);
    expect(s.highlightId).toBeNull();
    expect(s.tab).toBe("guides");
    expect(s.query).toBe("q");
    expect(s.showBadges).toBe(true);
  });

  it("selectTopic picks first visible then cycles with wrap", () => {
    const store = createHelpStore();
    const row = topic("x", [
      inst("x", "offscreen", 0),
      inst("x", "visible", 1),
      inst("x", "visible", 2),
    ]);
    store.selectTopic(row);
    expect(store.getState().highlightIndex).toBe(1);
    store.selectTopic(row);
    expect(store.getState().highlightIndex).toBe(2);
    store.selectTopic(row);
    expect(store.getState().highlightIndex).toBe(0);
  });

  it("notifies subscribers on change", () => {
    const store = createHelpStore();
    let n = 0;
    const unsub = store.subscribe(() => {
      n += 1;
    });
    store.toggleBadges();
    unsub();
    store.toggleBadges();
    expect(n).toBe(1);
  });
});
