import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  getScreenContext,
  highlightById,
  toPromptText,
} from "../../../packages/ai/src/index.ts";
import { createHelpStore } from "../../../packages/core/src/store.ts";
import type {
  HelpEntry,
  HelpScope,
  IndexRow,
  WatchSnapshot,
} from "../../../packages/core/src/types.ts";
import { clearFixture, mount } from "../core/helpers.ts";

const entry: HelpEntry = {
  id: "billing.export",
  title: "Export",
  summary: "Download the invoice.",
};

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  clearFixture();
  vi.restoreAllMocks();
});

test("a real page's form values and text stay out of the prompt", () => {
  const host = mount(`
    <form>
      <p>Jane Q. Taxpayer owes $99999</p>
      <input data-help="billing.export" value="123-45-6789" aria-label="secret-aria-label" />
      <button data-help="billing.export">secret-button-text</button>
    </form>
  `);
  const input = host.querySelector("input");
  if (!input) throw new Error("missing input");
  const scope: HelpScope = {
    key: 1,
    kind: "page",
    element: host,
    modal: false,
    reason: "page",
    topLayer: false,
    suppressed: false,
    openedSeq: 0,
    label: "Invoices",
  };
  const instance = {
    id: "billing.export",
    element: input,
    rect: { top: 0, left: 0, width: 10, height: 10 },
    clip: null,
    state: "visible" as const,
    virtualized: false,
    global: false,
    registered: false,
  };
  const row: IndexRow = {
    kind: "topic",
    id: "billing.export",
    n: 1,
    entry,
    missing: false,
    instances: [instance],
    primary: instance,
    count: 1,
    virtualized: false,
    global: false,
    state: "visible",
    depth: 0,
    parentId: null,
  };
  const snapshot: WatchSnapshot = {
    version: 1,
    scope: {
      scopes: [scope],
      active: scope,
      roots: [host],
      debug: { bodyPointerEventsNone: false, bodyDataInert: false },
    },
    rows: [row],
  };
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const setItem = vi.spyOn(Storage.prototype, "setItem");
  const context = getScreenContext({
    snapshot,
    lookup: (id) => (id === entry.id ? entry : undefined),
  });
  const rendered = `${JSON.stringify(context)}\n${toPromptText(context)}`;
  expect(rendered).toContain("Download the invoice.");
  expect(rendered).not.toContain("123-45-6789");
  expect(rendered).not.toContain("Jane Q. Taxpayer");
  expect(rendered).not.toContain("secret-aria-label");
  expect(rendered).not.toContain("secret-button-text");
  expect(rendered).not.toContain("$99999");
  expect(highlightById({ store: createHelpStore() }, "billing.export")).toBe(
    true,
  );
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(setItem).not.toHaveBeenCalled();
});
