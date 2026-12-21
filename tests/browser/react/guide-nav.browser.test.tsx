import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import { expect, test, vi } from "vitest";
import { render } from "vitest-browser-react";
import { GuideNav } from "../../../packages/react/src/guides.ts";
import { HelpProvider } from "../../../packages/react/src/index.ts";

const articles: HelpArticle[] = [
  {
    id: "start.intro",
    title: "Intro",
    summary: "Begin",
    group: "Start",
    body: ["Start here."],
  },
  {
    id: "later.next",
    title: "Next",
    summary: "Continue",
    group: "Later",
    body: ["Then this."],
  },
];

function Nav({
  activeId,
  onSelect,
}: {
  activeId?: string;
  onSelect?: (id: string) => void;
}) {
  return (
    <HelpProvider content={defineHelp({})} articles={articles}>
      <GuideNav activeId={activeId} onSelect={onSelect} />
    </HelpProvider>
  );
}

test("GuideNav groups articles and marks the active one", async () => {
  await render(<Nav activeId="start.intro" />);
  const groups = [
    ...document.querySelectorAll("[data-docent-part='guide-nav-group']"),
  ].map((node) => node.textContent);
  expect(groups).toEqual(["Start", "Later"]);
  const current = document.querySelector("[aria-current='page']");
  expect(current?.textContent).toBe("Intro");
  expect(current?.getAttribute("href")).toBe("#start.intro");
});

test("the filter narrows the grouped list after the debounce", async () => {
  await render(<Nav />);
  const initial = document.body.textContent ?? "";
  if (!initial.includes("Intro")) throw new Error("missing Intro");
  // The filter waits 150ms. A slow fill can spend that wait, so drive the
  // input on a fake clock instead of the browser's.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    const box = document.querySelector("[data-docent-part='guide-nav'] input");
    if (!(box instanceof HTMLInputElement)) throw new Error("missing search");
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    if (!setter) throw new Error("missing value setter");
    setter.call(box, "next");
    box.dispatchEvent(new Event("input", { bubbles: true }));
    const typed = document.body.textContent ?? "";
    if (!typed.includes("Intro")) {
      throw new Error("missing Intro before debounce");
    }
    await vi.advanceTimersByTimeAsync(149);
    const midway = document.body.textContent ?? "";
    if (!midway.includes("Intro")) {
      throw new Error("search updated before 150ms");
    }
    await vi.advanceTimersByTimeAsync(1);
  } finally {
    vi.useRealTimers();
  }
  await expect
    .poll(() => document.body.textContent?.includes("Intro") ?? true)
    .toBe(false);
  const done = document.body.textContent ?? "";
  if (!done.includes("Next")) throw new Error("missing Next");
});

test("selecting a link reports its id", async () => {
  const selected: string[] = [];
  const screen = await render(
    <Nav
      onSelect={(id) => {
        selected.push(id);
      }}
    />,
  );
  const details = document.querySelector("details");
  if (details instanceof HTMLDetailsElement) details.open = true;
  await screen.getByRole("link", { name: "Next" }).click();
  expect(selected).toEqual(["later.next"]);
});

test("a narrow viewport folds the list into a disclosure", async () => {
  const original = window.matchMedia;
  window.matchMedia = (query: string) => {
    if (query !== "(max-width: 767px)") return original(query);
    return {
      matches: true,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    };
  };
  try {
    await render(<Nav />);
    await expect.poll(() => document.querySelector("details")).toBeTruthy();
    expect(document.querySelector("details summary")?.textContent).toBe(
      "Guides",
    );
    expect(document.querySelector("details input")).toBeNull();
    expect(
      document.querySelector("[data-docent-part='guide-nav'] > input"),
    ).toBeTruthy();
  } finally {
    window.matchMedia = original;
  }
});
