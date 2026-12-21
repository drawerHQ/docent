import { expect, test } from "vitest";
import { scanControls } from "../../../packages/core/src/discovery.ts";
import { orderControls } from "../../../packages/core/src/order.ts";
import type {
  ControlInstance,
  HelpEntry,
  ScanResult,
} from "../../../packages/core/src/types.ts";

function inst(
  id: string,
  top: number,
  left: number,
  extra?: Partial<ControlInstance>,
): ControlInstance {
  const rect = { top, left, width: 20, height: 20 };
  return {
    id,
    element: {} as Element,
    rect,
    clip: extra?.state === "visible" ? rect : null,
    state: extra?.state ?? "visible",
    virtualized: extra?.virtualized ?? false,
    global: extra?.global ?? false,
    registered: extra?.registered ?? false,
    ...extra,
  };
}

function scan(instances: ControlInstance[]): ScanResult {
  return { instances };
}

test("5.1 example reading order", () => {
  const rows = orderControls(
    scan([
      inst("a", 0, 10),
      inst("b", 2, 300),
      inst("c", 100, 50),
      inst("d", 101, 5),
    ]),
  );
  expect(rows.map((r) => r.id)).toEqual(["a", "b", "d", "c"]);
});

test("tops 3 and 5 share one row", () => {
  const rows = orderControls(
    scan([inst("x", 0, 0), inst("y", 3, 50), inst("z", 5, 100)]),
    { rowPx: 8 },
  );
  expect(rows.map((r) => r.id)).toEqual(["x", "y", "z"]);
});

test("equal positions in a row keep document order", () => {
  const rows = orderControls(scan([inst("b", 5, 10), inst("a", 0, 10)]));
  expect(rows.map((row) => row.id)).toEqual(["b", "a"]);

  const rtl = orderControls(scan([inst("second", 4, 0), inst("first", 0, 0)]), {
    direction: "rtl",
  });
  expect(rtl.map((row) => row.id)).toEqual(["second", "first"]);
});

test("RTL row order", () => {
  const rows = orderControls(scan([inst("l", 0, 10), inst("r", 0, 100)]), {
    direction: "rtl",
  });
  expect(rows.map((r) => r.id)).toEqual(["r", "l"]);
});

test("global by prefix and container after page topics", () => {
  const rects = HTMLElement.prototype.getBoundingClientRect;
  const visibility = Element.prototype.checkVisibility;
  HTMLElement.prototype.getBoundingClientRect = function (): DOMRect {
    const id = this.getAttribute("data-help");
    const left =
      id === "page" ? 10 : id === "global.header" ? 20 : id === "nav" ? 30 : 0;
    return new DOMRect(left, 0, id ? 20 : 800, id ? 20 : 600);
  };
  Element.prototype.checkVisibility = () => true;
  document.body.replaceChildren();
  const header = document.createElement("header");
  header.setAttribute("data-help-global", "");
  const nav = document.createElement("button");
  nav.setAttribute("data-help", "nav");
  header.append(nav);
  const page = document.createElement("button");
  page.setAttribute("data-help", "page");
  const prefixed = document.createElement("button");
  prefixed.setAttribute("data-help", "global.header");
  const custom = document.createElement("button");
  custom.setAttribute("data-help", "app.menu");
  document.body.append(custom, header, page, prefixed);

  try {
    const scanned = scanControls(document.body);
    const flag = (id: string) =>
      scanned.instances.find((item) => item.id === id)?.global;
    expect(flag("nav")).toBe(true);
    expect(flag("page")).toBe(false);
    expect(flag("global.header")).toBe(false);
    expect(flag("app.menu")).toBe(false);
    expect(scanned.instances.every((item) => item.state === "visible")).toBe(
      true,
    );

    const rows = orderControls(scanned, { globalPrefix: "app." });
    expect(rows.map((row) => row.id)).toEqual([
      "page",
      "global.header",
      "app.menu",
      "nav",
    ]);
  } finally {
    HTMLElement.prototype.getBoundingClientRect = rects;
    Element.prototype.checkVisibility = visibility;
    document.body.replaceChildren();
  }
});

test("repeated id: place first, primary first visible", () => {
  const rows = orderControls(
    scan([
      inst("dup", 0, 0, { state: "offscreen" }),
      inst("dup", 50, 0, { state: "visible" }),
    ]),
  );
  const row = rows[0];
  expect(row?.kind).toBe("topic");
  if (row?.kind === "topic") {
    expect(row.primary.rect.top).toBe(50);
    expect(row.count).toBe(2);
    expect(row.instances[0]?.rect.top).toBe(0);
  }
});

test("virtualized flag on topic", () => {
  const rows = orderControls(scan([inst("v", 0, 0, { virtualized: true })]));
  expect(rows[0]?.kind).toBe("topic");
  if (rows[0]?.kind === "topic") {
    expect(rows[0].virtualized).toBe(true);
  }
});

test("hierarchy with untagged section and depth-first numbering", () => {
  const lookup = (id: string): HelpEntry | undefined => {
    const entries: Record<string, HelpEntry> = {
      "app.home": {
        id: "app.home",
        title: "Home",
        summary: "Screen",
        level: "screen",
      },
      "section.projects": {
        id: "section.projects",
        title: "Projects",
        summary: "Section",
        level: "section",
        parent: "app.home",
      },
      "btn.create": {
        id: "btn.create",
        title: "Create",
        summary: "Btn",
        parent: "section.projects",
      },
    };
    return entries[id];
  };
  const rows = orderControls(scan([inst("btn.create", 0, 0)]), { lookup });
  expect(rows.some((r) => r.kind === "group" && r.id === "app.home")).toBe(
    true,
  );
  expect(
    rows.some((r) => r.kind === "group" && r.id === "section.projects"),
  ).toBe(true);
  const topics = rows.filter((r) => r.kind === "topic");
  expect(topics.length).toBe(1);
  if (topics[0]?.kind === "topic") {
    expect(topics[0].n).toBe(1);
    expect(topics[0].depth).toBeGreaterThan(0);
  }
});

test("missing parent treated as root", () => {
  const lookup = (id: string): HelpEntry | undefined =>
    id === "orphan"
      ? { id: "orphan", title: "O", summary: "S", parent: "missing" }
      : undefined;
  const rows = orderControls(scan([inst("orphan", 0, 0)]), { lookup });
  const topic = rows[0];
  expect(topic?.kind).toBe("topic");
  if (topic?.kind === "topic") {
    expect(topic.depth).toBe(0);
    expect(topic.parentId).toBeNull();
  }
});

test("globals last in hierarchical output", () => {
  const lookup = (id: string): HelpEntry | undefined => {
    if (id === "parent") {
      return { id: "parent", title: "P", summary: "s", level: "section" };
    }
    if (id === "child") {
      return { id: "child", title: "C", summary: "s", parent: "parent" };
    }
    return undefined;
  };
  const rows = orderControls(
    scan([inst("child", 0, 0), inst("global.z", 0, 0, { global: true })]),
    { lookup, globalPrefix: "global." },
  );
  const topicIds = rows.filter((r) => r.kind === "topic").map((r) => r.id);
  expect(topicIds.at(-1)).toBe("global.z");
});

test("missing entries listed", () => {
  const rows = orderControls(scan([inst("no.entry", 0, 0)]));
  const row = rows[0];
  expect(row?.kind).toBe("topic");
  if (row?.kind === "topic") {
    expect(row.missing).toBe(true);
    expect(row.entry).toBeUndefined();
  }
});
