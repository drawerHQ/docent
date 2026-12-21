import {
  createLocalProvider,
  createRemoteProvider,
  defineHelp,
  type HelpArticle,
} from "@drawerhq/docent-core";
import { expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { Shell } from "./helpers.tsx";

const articles: HelpArticle[] = [
  {
    id: "guide.alpha",
    title: "Alpha guide",
    summary: "The first guide",
    body: ["Alpha body."],
  },
  {
    id: "guide.beta",
    title: "Beta guide",
    summary: "The second guide",
    body: ["Beta body."],
  },
];

async function openGuides(
  screen: Awaited<ReturnType<typeof render>>,
): Promise<void> {
  await screen.getByRole("button", { name: "Help" }).click();
  await screen.getByRole("tab", { name: "Guides" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='guides']"))
    .toBeTruthy();
}

test("search waits 150ms before the result list changes", async () => {
  const screen = await render(
    <Shell content={defineHelp({})} articles={articles} prefetch="none">
      <p>Page</p>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  // The debounce timer belongs to the Guides tab. Install the fake clock
  // before that tab renders, so a slow driver cannot spend the 150ms.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    await screen.getByRole("tab", { name: "Guides" }).click();
    await vi.advanceTimersByTimeAsync(0);
    const box = document.querySelector("[data-docent-part='guides'] input");
    if (!(box instanceof HTMLInputElement)) {
      throw new Error("missing search");
    }
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    if (!setter) throw new Error("missing value setter");
    setter.call(box, "beta");
    box.dispatchEvent(new Event("input", { bubbles: true }));
    const before = document.body.textContent ?? "";
    if (!before.includes("Alpha guide")) {
      throw new Error("missing Alpha guide before debounce");
    }
    await vi.advanceTimersByTimeAsync(149);
    const midway = document.body.textContent ?? "";
    if (!midway.includes("Alpha guide")) {
      throw new Error("search updated before 150ms");
    }
    await vi.advanceTimersByTimeAsync(1);
  } finally {
    vi.useRealTimers();
  }
  await expect
    .poll(() => document.body.textContent?.includes("Alpha guide") ?? true)
    .toBe(false);
  const done = document.body.textContent ?? "";
  if (!done.includes("Beta guide")) {
    throw new Error("missing Beta guide");
  }
});

test("on-screen entries are listed before elsewhere entries", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        here: { title: "Visible topic", summary: "On the glass" },
        away: { title: "Distant topic", summary: "On the glass" },
      })}
      prefetch="none"
    >
      <button type="button" data-help="here">
        Here
      </button>
    </Shell>,
  );
  await openGuides(screen);
  await screen.getByRole("searchbox", { name: "Search help" }).fill("glass");
  await expect
    .poll(() => document.querySelector("[data-docent-action='select-entry']"))
    .toBeTruthy();
  const items = [
    ...document.querySelectorAll("[data-docent-part='guide-results'] li"),
  ];
  const here = items.findIndex((item) =>
    item.querySelector("[data-docent-id='here']"),
  );
  const away = items.findIndex((item) =>
    item.querySelector("[data-docent-id='away']"),
  );
  expect(here).toBeGreaterThanOrEqual(0);
  expect(away).toBeGreaterThan(here);
  expect(
    items[here]?.querySelector("[data-docent-part='result-kind']")?.textContent,
  ).toBe("On this page");
  expect(
    items[away]?.querySelector("[data-docent-part='result-kind']")?.textContent,
  ).toBe("Elsewhere");
  expect(items[away]?.querySelector("button")).toBeNull();
});

test("search lists entries from a remote provider", async () => {
  const remote = createRemoteProvider({
    fallback: createLocalProvider([
      defineHelp({
        "widget.here": { title: "Keep local", summary: "Stays" },
      }),
    ]),
    load: async () => ({
      "widget.here": { title: "Widget control", summary: "Remote" },
      "widget.away": { title: "Widget elsewhere", summary: "Far" },
    }),
  });
  const screen = await render(
    <Shell content={remote} prefetch="none">
      <button type="button" data-help="widget.here">
        Here
      </button>
    </Shell>,
  );
  await openGuides(screen);
  await screen.getByRole("searchbox", { name: "Search help" }).fill("Widget");
  await expect
    .poll(() =>
      [...document.querySelectorAll("[data-docent-part='result-kind']")].map(
        (item) => item.textContent,
      ),
    )
    .toEqual(expect.arrayContaining(["On this page", "Elsewhere"]));
  const items = [
    ...document.querySelectorAll("[data-docent-part='guide-results'] li"),
  ];
  const here = items.find((item) =>
    item.textContent?.includes("Widget control"),
  );
  const away = items.find((item) =>
    item.textContent?.includes("Widget elsewhere"),
  );
  if (!here || !away) throw new Error("missing provider result row");
  expect(
    here.querySelector("[data-docent-part='result-kind']")?.textContent,
  ).toBe("On this page");
  expect(
    away.querySelector("[data-docent-part='result-kind']")?.textContent,
  ).toBe("Elsewhere");
});

test("search matches accents", async () => {
  const cafe: HelpArticle = {
    id: "guide.cafe",
    title: "Café",
    summary: "Drinks",
    body: ["Order at the counter."],
  };
  const screen = await render(
    <Shell content={defineHelp({})} articles={[cafe]} prefetch="none">
      <p>Page</p>
    </Shell>,
  );
  await openGuides(screen);
  await screen.getByRole("searchbox", { name: "Search help" }).fill("cafe");
  await expect
    .poll(
      () =>
        document.querySelector(
          "[data-docent-part='guide-results'] [data-docent-part='result-title']",
        )?.textContent,
    )
    .toBe("Café");
});

test("opening an article shows its body, and back returns to the list", async () => {
  const screen = await render(
    <Shell content={defineHelp({})} articles={articles} prefetch="none">
      <p>Page</p>
    </Shell>,
  );
  await openGuides(screen);
  await screen.getByRole("button", { name: /Beta guide/ }).click();
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='article'] h3")?.textContent,
    )
    .toBe("Beta guide");
  expect(document.body.textContent).toContain("Beta body.");
  await screen.getByRole("button", { name: "Back" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='article']"))
    .toBeNull();
  expect(document.body.textContent).toContain("Alpha guide");
});
