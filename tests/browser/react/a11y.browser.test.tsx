import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { css, registry, Shell } from "./helpers.tsx";

// The theme has no type declarations. The import still loads the sheet in the browser.
// @ts-expect-error side-effect stylesheet
import "../../../packages/theme/theme.css";

const content = registry({
  alpha: { title: "Alpha", summary: "About alpha" },
  beta: { title: "Beta", summary: "About beta" },
  gamma: { title: "Gamma", summary: "About gamma" },
  "modal.primary": { title: "Primary", summary: "In the dialog" },
});

function rows(): HTMLElement[] {
  return [...document.querySelectorAll("[data-docent-part='row']")].filter(
    (el): el is HTMLElement => el instanceof HTMLElement,
  );
}

async function openHelp(
  screen: Awaited<ReturnType<typeof render>>,
): Promise<void> {
  await screen.getByRole("button", { name: "Help" }).click();
  await expect.poll(() => rows().length).toBeGreaterThan(0);
}

test("row keys rove and Enter or Space selects", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
      <button type="button" data-help="beta">
        Beta control
      </button>
      <button type="button" data-help="gamma">
        Gamma control
      </button>
    </Shell>,
  );
  await openHelp(screen);
  expect(rows().map((row) => row.getAttribute("tabindex"))).toEqual([
    "0",
    "-1",
    "-1",
  ]);
  rows()[0]?.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .poll(() => document.activeElement?.getAttribute("data-docent-id"))
    .toBe("beta");
  expect(rows().map((row) => row.getAttribute("tabindex"))).toEqual([
    "-1",
    "0",
    "-1",
  ]);
  await userEvent.keyboard("{End}");
  await expect
    .poll(() => document.activeElement?.getAttribute("data-docent-id"))
    .toBe("gamma");
  await userEvent.keyboard("{Home}");
  await expect
    .poll(() => document.activeElement?.getAttribute("data-docent-id"))
    .toBe("alpha");
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => document.querySelector("[data-docent-part='outline']"))
    .toBeTruthy();
  rows()
    .find((row) => row.getAttribute("data-docent-id") === "beta")
    ?.focus();
  await userEvent.keyboard(" ");
  const beta = document.querySelector("[data-help='beta']");
  await expect
    .poll(() => {
      const outline = document.querySelector("[data-docent-part='outline']");
      if (!(beta instanceof HTMLElement) || !(outline instanceof HTMLElement)) {
        return false;
      }
      return (
        Math.abs(
          outline.getBoundingClientRect().top -
            beta.getBoundingClientRect().top,
        ) < 8
      );
    })
    .toBe(true);
});

test("ArrowDown in search sets aria-activedescendant and blur clears it", async () => {
  const screen = await render(
    <Shell
      content={registry({})}
      articles={[
        {
          id: "guide.alpha",
          title: "Alpha guide",
          summary: "First",
          body: ["Alpha body."],
        },
      ]}
      prefetch="none"
    >
      <p>Page</p>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await screen.getByRole("tab", { name: "Guides" }).click();
  const box = document.querySelector("input[type='search']");
  if (!(box instanceof HTMLInputElement)) throw new Error("missing search");
  box.focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .poll(() => box.getAttribute("aria-activedescendant"))
    .toBeTruthy();
  const id = box.getAttribute("aria-activedescendant");
  expect(id ? document.getElementById(id) : null).toBeTruthy();
  expect(document.activeElement).toBe(box);
  box.blur();
  await expect
    .poll(() => box.hasAttribute("aria-activedescendant"))
    .toBe(false);
});

test("the live region starts empty and the newest highlight wins", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
      <button type="button" data-help="beta">
        Beta control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  const live = (): Element | null =>
    document.querySelector("[data-docent-part='live']");
  await expect.poll(() => live()).toBeTruthy();
  expect(live()?.textContent).toBe("");
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(live()?.textContent).toBe("");
  document
    .querySelector("[data-docent-part='row'][data-docent-id='alpha']")
    ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  document
    .querySelector("[data-docent-part='row'][data-docent-id='beta']")
    ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(live()?.textContent).toBe("");
  await expect.poll(() => live()?.textContent).toBe("Highlighted: Beta");
});

test("a later scope change is announced once", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await openHelp(screen);
  const live = document.querySelector("[data-docent-part='live']");
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(live?.textContent).toBe("");
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  const control = document.createElement("button");
  control.type = "button";
  control.setAttribute("data-help", "modal.primary");
  control.textContent = "Primary control";
  dialog.append(control);
  document.body.append(dialog);
  try {
    await expect
      .poll(() => live?.textContent, { timeout: 3000 })
      .toBe("Showing help for this dialog");
  } finally {
    dialog.remove();
  }
});

test("keyboard open focuses the heading", async () => {
  await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  const opener = document.querySelector("button[aria-label='Help']");
  if (!(opener instanceof HTMLButtonElement)) throw new Error("missing help");
  opener.focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => document.activeElement?.getAttribute("data-docent-part"))
    .toBe("heading");
});

test("a pointer click leaves focus off the heading", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='heading']"))
    .toBeTruthy();
  expect(document.activeElement?.getAttribute("data-docent-part")).not.toBe(
    "heading",
  );
});

test("Escape inside the panel restores the opener and outside leaves focus", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" id="outside">
        Outside
      </button>
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await openHelp(screen);
  rows()[0]?.focus();
  await userEvent.keyboard("{Escape}");
  await expect
    .poll(() => document.querySelector("[data-docent-part='panel']"))
    .toBeNull();
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Help");

  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  const outside = document.querySelector("#outside");
  if (!(outside instanceof HTMLElement)) throw new Error("missing outside");
  outside.focus();
  await userEvent.keyboard("{Escape}");
  await expect
    .poll(() => document.querySelector("[data-docent-part='panel']"))
    .toBeNull();
  expect(document.activeElement).toBe(outside);
});

test("Go to control is what moves focus into the page", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await openHelp(screen);
  await css("[data-docent-action='go-to'][data-docent-target='alpha']").click();
  await expect
    .poll(() => document.activeElement?.getAttribute("data-help"))
    .toBe("alpha");
});

test("aria-describedby gains and drops only the docent token", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha" aria-describedby="keep">
        Alpha control
      </button>
      <button type="button" id="elsewhere">
        Elsewhere
      </button>
    </Shell>,
  );
  await openHelp(screen);
  const control = document.querySelector("[data-help='alpha']");
  const elsewhere = document.querySelector("#elsewhere");
  if (
    !(control instanceof HTMLElement) ||
    !(elsewhere instanceof HTMLElement)
  ) {
    throw new Error("missing controls");
  }
  control.focus();
  const described = (): Element | null =>
    document.querySelector("[data-docent-part='described']");
  await expect.poll(() => described()?.textContent).toBe("About alpha");
  const id = described()?.id ?? "";
  expect(control.getAttribute("aria-describedby")?.split(/\s+/)).toEqual([
    "keep",
    id,
  ]);
  elsewhere.focus();
  await expect
    .poll(() => control.getAttribute("aria-describedby"))
    .toBe("keep");

  control.focus();
  await expect
    .poll(() => control.getAttribute("aria-describedby"))
    .toBe(`keep ${id}`);
  control.setAttribute("aria-describedby", "rewritten");
  elsewhere.focus();
  expect(control.getAttribute("aria-describedby")).toBe("rewritten");
  control.focus();
  await expect
    .poll(() => control.getAttribute("aria-describedby"))
    .toBe(`rewritten ${id}`);
});

test("describe={false} leaves controls undescribed", async () => {
  const screen = await render(
    <Shell content={content} describe={false} prefetch="none">
      <button type="button" data-help="alpha" aria-describedby="keep">
        Alpha control
      </button>
    </Shell>,
  );
  await openHelp(screen);
  const control = document.querySelector("[data-help='alpha']");
  if (!(control instanceof HTMLElement)) throw new Error("missing control");
  control.focus();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(control.getAttribute("aria-describedby")).toBe("keep");
  expect(document.querySelector("[data-docent-part='described']")).toBeNull();
});

test("an open menu, a cancelled Escape, and a modal dialog keep help open", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await openHelp(screen);
  const menu = document.createElement("div");
  menu.setAttribute("role", "menu");
  const item = document.createElement("button");
  item.type = "button";
  item.textContent = "Menu item";
  menu.append(item);
  document.body.append(menu);
  item.focus();
  await userEvent.keyboard("{Escape}");
  expect(document.querySelector("[data-docent-part='panel']")).toBeTruthy();
  menu.remove();

  const stop = (event: KeyboardEvent) => {
    if (event.key === "Escape") event.preventDefault();
  };
  document.addEventListener("keydown", stop, true);
  try {
    rows()[0]?.focus();
    await userEvent.keyboard("{Escape}");
    expect(document.querySelector("[data-docent-part='panel']")).toBeTruthy();
  } finally {
    document.removeEventListener("keydown", stop, true);
  }

  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  const inside = document.createElement("button");
  inside.type = "button";
  inside.textContent = "Dialog control";
  dialog.append(inside);
  document.body.append(dialog);
  inside.focus();
  await userEvent.keyboard("{Escape}");
  expect(document.querySelector("[data-docent-part='panel']")).toBeTruthy();
  dialog.remove();
});

test("message overrides replace the visible catalogue strings", async () => {
  const screen = await render(
    <Shell
      content={content}
      prefetch="none"
      messages={{
        "panel.title": "Aide",
        "panel.close": "Fermer",
        "row.goTo": "Aller",
      }}
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Aide" }).click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-part='panel']")
        ?.getAttribute("aria-label"),
    )
    .toBe("Aide");
  expect(screen.getByRole("button", { name: "Fermer" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Aller" })).toBeTruthy();
});

test("dir=rtl mirrors the floating corner and the row order", async () => {
  const screen = await render(
    <Shell
      content={content}
      dir="rtl"
      initial={{ mode: "floating" }}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  const panel = (): HTMLElement | null => {
    const el = document.querySelector("[data-docent-part='panel']");
    return el instanceof HTMLElement ? el : null;
  };
  await expect.poll(() => panel()?.getAttribute("dir")).toBe("rtl");
  await expect
    .poll(() => panel()?.getAttribute("data-docent-corner"))
    .toBe("bottom-end");
  await expect
    .poll(() => (panel() ? getComputedStyle(panel() as HTMLElement).left : ""))
    .toBe("16px");
  const number = document.querySelector("[data-docent-part='row-number']");
  const title = document.querySelector("[data-docent-part='row-title']");
  if (!(number instanceof HTMLElement) || !(title instanceof HTMLElement)) {
    throw new Error("missing row");
  }
  expect(number.getBoundingClientRect().left).toBeGreaterThan(
    title.getBoundingClientRect().left,
  );
});
