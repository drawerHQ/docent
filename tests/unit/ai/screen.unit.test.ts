import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  getScreenContext,
  highlightById,
  toPromptText,
} from "../../../packages/ai/src/index.ts";
import { createHelpStore } from "../../../packages/core/src/store.ts";
import type {
  HelpArticle,
  HelpEntry,
  HelpScope,
  IndexRow,
  WatchSnapshot,
} from "../../../packages/core/src/types.ts";

const SECRETS = [
  "123-45-6789",
  "Jane Q. Taxpayer",
  "secret-form-value",
  "secret-aria-label",
  "secret-button-text",
  "SECRET-ARTICLE-BODY",
  "account-number-secret",
  "$99999",
];

const entries: Record<string, HelpEntry> = {
  "billing.section": {
    id: "billing.section",
    title: "Billing",
    summary: "Billing tools.",
    level: "section",
  },
  "billing.export": {
    id: "billing.export",
    title: "Export",
    summary: "Download the invoice.",
    description: "Writes a PDF of the current invoice.",
    parent: "billing.section",
  },
  "billing.save": {
    id: "billing.save",
    title: "Save",
    summary: "Save the invoice.",
    parent: "billing.section",
  },
  "billing.notes": {
    id: "billing.notes",
    title: "Notes",
    summary: "Invoice notes.",
    parent: "billing.section",
  },
};

const articles: HelpArticle[] = [
  {
    id: "invoices.guide",
    title: "Invoices",
    summary: "How invoicing works.",
    routes: ["/invoices"],
    body: ["SECRET-ARTICLE-BODY"],
  },
  {
    id: "other.guide",
    title: "Other",
    summary: "Not this page.",
    routes: ["/other"],
    body: ["Somewhere else."],
  },
];

function lookup(id: string): HelpEntry | undefined {
  return entries[id];
}

function element(html: string): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = html;
  const found = host.firstElementChild;
  if (!(found instanceof HTMLElement)) throw new Error("missing element");
  return found;
}

function topic(
  id: string,
  n: number,
  state: "visible" | "offscreen",
  parentId: string | null,
  node: HTMLElement,
): IndexRow {
  const instance = {
    id,
    element: node,
    rect: { top: 0, left: 0, width: 10, height: 10 },
    clip: null,
    state,
    virtualized: false,
    global: false,
    registered: false,
  };
  return {
    kind: "topic",
    id,
    n,
    entry: lookup(id),
    missing: lookup(id) === undefined,
    instances: [instance],
    primary: instance,
    count: state === "offscreen" ? 2 : 1,
    virtualized: false,
    global: false,
    state,
    depth: parentId === null ? 0 : 1,
    parentId,
  };
}

function page(
  label: string | null,
  modal: boolean,
  kind: HelpScope["kind"],
): HelpScope {
  return {
    key: 1,
    kind,
    element: document.createElement("main"),
    modal,
    reason: kind === "page" ? "page" : "explicit",
    topLayer: modal,
    suppressed: false,
    openedSeq: 1,
    label,
  };
}

function snapshot(rows: IndexRow[], scope: HelpScope): WatchSnapshot {
  return {
    version: 1,
    scope: {
      scopes: [scope],
      active: scope,
      roots: [scope.element],
      debug: { bodyPointerEventsNone: false, bodyDataInert: false },
    },
    rows,
  };
}

describe("getScreenContext", () => {
  test("reads registry text, groups, route articles, and scope", () => {
    const exportButton = element(
      '<button data-help="billing.export">secret-button-text</button>',
    );
    const saveButton = element(
      '<button data-help="billing.save">secret-button-text</button>',
    );
    const rows = [
      topic(
        "billing.section",
        0,
        "visible",
        null,
        document.createElement("h2"),
      ),
      topic("billing.export", 1, "visible", "billing.section", exportButton),
      topic("billing.save", 2, "offscreen", "billing.section", saveButton),
    ];
    rows[0] = {
      kind: "group",
      id: "billing.section",
      n: null,
      entry: entries["billing.section"] as HelpEntry,
      depth: 0,
      parentId: null,
    };
    const context = getScreenContext({
      snapshot: snapshot(rows, page("Invoice dialog", true, "dialog")),
      lookup,
      articles,
      pathname: "/invoices",
    });
    expect(context.route).toBe("/invoices");
    expect(context.scope).toEqual({
      kind: "dialog",
      modal: true,
      label: "Invoice dialog",
    });
    expect(context.controls.map((control) => control.id)).toEqual([
      "billing.export",
      "billing.save",
    ]);
    expect(context.controls[0]).toEqual({
      id: "billing.export",
      n: 1,
      title: "Export",
      summary: "Download the invoice.",
      description: "Writes a PDF of the current invoice.",
      state: "visible",
      count: 1,
      group: "Billing",
    });
    expect(context.controls[1]?.group).toBe("Billing");
    expect(context.controls[1]?.state).toBe("offscreen");
    expect(context.articles).toEqual([
      {
        id: "invoices.guide",
        title: "Invoices",
        summary: "How invoicing works.",
      },
    ]);
  });

  test("drops offscreen controls when includeOffscreen is false", () => {
    const context = getScreenContext({
      snapshot: snapshot(
        [
          topic(
            "billing.export",
            1,
            "visible",
            "billing.section",
            document.createElement("button"),
          ),
          topic(
            "billing.save",
            2,
            "offscreen",
            "billing.section",
            document.createElement("button"),
          ),
        ],
        page(null, false, "page"),
      ),
      lookup,
      includeOffscreen: false,
    });
    expect(context.controls.map((control) => control.id)).toEqual([
      "billing.export",
    ]);
    expect(context.route).toBeNull();
  });

  test("toPromptText is stable and honours maxControls", () => {
    const context = getScreenContext({
      snapshot: snapshot(
        [
          topic(
            "billing.export",
            1,
            "visible",
            "billing.section",
            document.createElement("button"),
          ),
          topic(
            "billing.save",
            2,
            "visible",
            "billing.section",
            document.createElement("button"),
          ),
          topic(
            "billing.notes",
            3,
            "offscreen",
            null,
            document.createElement("button"),
          ),
        ],
        page("Invoice dialog", true, "dialog"),
      ),
      lookup,
      articles,
      pathname: "/invoices",
    });
    expect(toPromptText(context)).toMatchSnapshot();
    const short = toPromptText(context, { maxControls: 1 });
    expect(short).toContain("1. billing.export — Export");
    expect(short).not.toContain("billing.save");
    expect(short).toContain("… 2 more controls omitted.");
  });
});

describe("sensitive data", () => {
  test("page text, form values, and non-help attributes stay out of the context and the prompt", () => {
    document.body.innerHTML = `
      <form>
        <label>Social security number</label>
        <p>Jane Q. Taxpayer owes $99999</p>
        <input
          data-help="billing.export"
          name="account-number-secret"
          aria-label="secret-aria-label"
          value="123-45-6789"
        />
        <button data-help="billing.save" value="secret-form-value">
          secret-button-text
        </button>
        <input data-help="missing.control" value="secret-form-value" />
      </form>
    `;
    const input = document.querySelector("input");
    const button = document.querySelector("button");
    const missing = document.querySelectorAll("input")[1];
    if (!input || !button || !missing) throw new Error("page did not render");
    expect(input.value).toBe("123-45-6789");
    expect(button.textContent).toContain("secret-button-text");
    const context = getScreenContext({
      snapshot: snapshot(
        [
          topic("billing.export", 1, "visible", "billing.section", input),
          topic("billing.save", 2, "visible", "billing.section", button),
          topic("missing.control", 3, "visible", null, missing),
        ],
        page("Invoice dialog", true, "dialog"),
      ),
      lookup,
      articles,
      pathname: "/invoices",
    });
    const rendered = `${JSON.stringify(context)}\n${toPromptText(context)}`;
    for (const secret of SECRETS) {
      expect(rendered).not.toContain(secret);
    }
    expect(rendered).toContain("Export");
    expect(rendered).toContain("Download the invoice.");
    expect(rendered).toContain("Invoice dialog");
    expect(rendered).toContain("How invoicing works.");
    expect(context.controls.map((control) => control.id)).not.toContain(
      "missing.control",
    );
  });
});

describe("highlightById", () => {
  test("opens help and selects the topic", () => {
    const store = createHelpStore();
    expect(highlightById({ store }, "")).toBe(false);
    expect(store.getState().open).toBe(false);
    expect(highlightById({ store }, "billing.export")).toBe(true);
    expect(store.getState().open).toBe(true);
    expect(store.getState().tab).toBe("page");
    expect(store.getState().highlightId).toBe("billing.export");
    expect(store.getState().highlightIndex).toBe(0);
  });

  test("prefers selectTopic and leaves the store closed", () => {
    const store = createHelpStore();
    const selected: string[] = [];
    expect(
      highlightById(
        {
          store,
          selectTopic: (id) => {
            selected.push(id);
          },
        },
        "billing.export",
      ),
    ).toBe(true);
    expect(selected).toEqual(["billing.export"]);
    expect(store.getState().open).toBe(false);
    expect(store.getState().highlightId).toBe(null);
  });
});

describe("docent-ai stays local", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("does not call fetch or write storage", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const beforeLocal = localStorage.length;
    const beforeSession = sessionStorage.length;
    const context = getScreenContext({
      snapshot: snapshot(
        [
          topic(
            "billing.export",
            1,
            "visible",
            null,
            document.createElement("button"),
          ),
        ],
        page(null, false, "page"),
      ),
      lookup,
      articles,
      pathname: "/invoices",
    });
    toPromptText(context);
    highlightById({ store: createHelpStore() }, "billing.export");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(beforeLocal);
    expect(sessionStorage.length).toBe(beforeSession);
  });

  test("the package source does not mention network or storage APIs", () => {
    const source = readFileSync(
      join(process.cwd(), "packages/ai/src/index.ts"),
      "utf8",
    );
    expect(source).not.toMatch(/\bfetch\b/);
    expect(source).not.toMatch(
      /localStorage|sessionStorage|indexedDB|document\.cookie/,
    );
    expect(source).not.toMatch(/\bXMLHttpRequest\b/);
  });
});
