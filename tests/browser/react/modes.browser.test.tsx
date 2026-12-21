import type { ReactElement } from "react";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { useHelp } from "../../../packages/react/src/index.ts";
import { css, registry, Shell } from "./helpers.tsx";

const content = registry({
  alpha: { title: "Alpha", summary: "About alpha" },
  beta: { title: "Beta", summary: "About beta" },
});

function page(): ReactElement {
  return (
    <>
      <button type="button" data-help="alpha">
        Alpha control
      </button>
      <button type="button" data-help="beta">
        Beta control
      </button>
    </>
  );
}

test("the floating panel cycles corners and Escape closes it", async () => {
  const screen = await render(
    <Shell content={content} initial={{ mode: "floating" }} prefetch="none">
      {page()}
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  const panel = (): HTMLElement | null => {
    const el = document.querySelector("[data-docent-part='panel']");
    return el instanceof HTMLElement ? el : null;
  };
  await expect
    .poll(() => panel()?.getAttribute("data-docent-mode"))
    .toBe("floating");
  expect(panel()?.getAttribute("data-docent-corner")).toBe("bottom-end");
  const parent = panel()?.parentElement;
  expect(parent?.parentElement).toBe(document.body);
  expect(parent?.hasAttribute("data-radix-aria-hidden-exclude")).toBe(true);
  expect(parent?.hasAttribute("data-react-aria-top-layer")).toBe(true);
  expect(parent?.getAttribute("data-docent-part")).toBe("presentation");
  const opener = document.querySelector("button[aria-label='Help']");
  expect(opener?.getAttribute("aria-expanded")).toBe("true");

  const corners = ["bottom-start", "top-end", "top-start", "bottom-end"];
  for (const corner of corners) {
    await screen.getByRole("button", { name: "Move" }).click();
    await expect
      .poll(() => panel()?.getAttribute("data-docent-corner"))
      .toBe(corner);
  }
  opener instanceof HTMLElement && opener.focus();
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  await expect.poll(() => panel()).toBeNull();
});

test("a narrow viewport uses a sheet that expands and then bars", async () => {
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
    const screen = await render(
      <Shell content={content} prefetch="none">
        {page()}
      </Shell>,
    );
    await screen.getByRole("button", { name: "Help" }).click();
    const panel = (): HTMLElement | null => {
      const el = document.querySelector("[data-docent-part='panel']");
      return el instanceof HTMLElement ? el : null;
    };
    await expect
      .poll(() => panel()?.getAttribute("data-docent-mode"))
      .toBe("sheet");
    expect(panel()?.getAttribute("data-docent-sheet")).toBe("half");
    await screen.getByRole("button", { name: "Resize help" }).click();
    await expect
      .poll(() => panel()?.getAttribute("data-docent-sheet"))
      .toBe("full");
    await css("[data-docent-part='row'][data-docent-id='alpha']").click();
    await expect
      .poll(() => panel()?.getAttribute("data-docent-sheet"))
      .toBe("bar");
    await expect
      .poll(() => document.querySelector("[data-docent-part='badge']"))
      .toBeTruthy();
    screen.unmount();
  } finally {
    window.matchMedia = original;
  }
});

function Probe(): ReactElement {
  const api = useHelp();
  return (
    <>
      <button type="button" onClick={() => api.setMode("floating")}>
        Use floating
      </button>
      <button type="button" onClick={() => api.setMode("sheet")}>
        Use sheet
      </button>
      <span data-docent-probe="">
        {`${api.state.highlightId ?? ""}|${api.state.tab}|${api.state.mode}`}
      </span>
    </>
  );
}

test("switching modes keeps the selection and the tab", async () => {
  const screen = await render(
    <Shell content={content} initial={{ mode: "docked" }} prefetch="none">
      {page()}
      <Probe />
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await screen.getByRole("tab", { name: "Guides" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-probe]")?.textContent)
    .toBe("alpha|guides|docked");
  await screen.getByRole("button", { name: "Use floating" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-probe]")?.textContent)
    .toBe("alpha|guides|floating");
  await screen.getByRole("button", { name: "Use sheet" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-probe]")?.textContent)
    .toBe("alpha|guides|sheet");
});
