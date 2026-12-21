import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { css, registry, Shell } from "./helpers.tsx";

function outline(): DOMRect | undefined {
  return document
    .querySelector("[data-docent-part='outline']")
    ?.getBoundingClientRect();
}

function near(outlineBox: DOMRect | undefined, id: string): boolean {
  const target = document.getElementById(id)?.getBoundingClientRect();
  if (!outlineBox || !target) return false;
  return (
    Math.abs(outlineBox.top - target.top) < 48 &&
    Math.abs(outlineBox.left - target.left) < 48
  );
}

test("badges and rows render, and a row click selects then cycles", async () => {
  const screen = await render(
    <Shell
      content={registry({
        alpha: {
          title: "Alpha",
          summary: "First control",
          parent: "section",
        },
        section: { title: "Section", summary: "A group", level: "section" },
      })}
      prefetch="none"
    >
      <button type="button" id="a1" data-help="alpha">
        First
      </button>
      <button
        type="button"
        id="a2"
        data-help="alpha"
        style={{ marginTop: 180 }}
      >
        Second
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelectorAll("[data-docent-part='badge']").length)
    .toBe(1);
  await expect
    .poll(
      () => document.querySelector("[data-docent-part='group']")?.textContent,
    )
    .toBe("Section");
  const row = css("[data-docent-part='row'][data-docent-id='alpha']");
  expect(document.body.textContent).toContain("×2");
  await row.click();
  await expect.poll(() => near(outline(), "a1")).toBe(true);
  await row.click();
  await expect.poll(() => near(outline(), "a2")).toBe(true);
});

test("outline follows hover and focus, and a badge click selects", async () => {
  const screen = await render(
    <Shell
      content={registry({
        alpha: { title: "Alpha", summary: "First" },
        beta: { title: "Beta", summary: "Second" },
      })}
      prefetch="none"
    >
      <button type="button" id="alpha" data-help="alpha">
        Alpha control
      </button>
      <button
        type="button"
        id="beta"
        data-help="beta"
        style={{ marginTop: 160 }}
      >
        Beta control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  const alpha = css("[data-docent-part='row'][data-docent-id='alpha']");
  const beta = css("[data-docent-part='row'][data-docent-id='beta']");
  await expect
    .poll(() => document.querySelector("[data-docent-part='row']"))
    .toBeTruthy();
  await alpha.click();
  await expect.poll(() => near(outline(), "alpha")).toBe(true);
  await beta.hover();
  await expect.poll(() => near(outline(), "beta")).toBe(true);
  // The click already focused this row, so focus() alone would not fire again.
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  await alpha.focus();
  await expect.poll(() => near(outline(), "alpha")).toBe(true);
  const badge = css("[data-docent-part='badge'][data-docent-id='beta']");
  await badge.click();
  await expect.poll(() => near(outline(), "beta")).toBe(true);
});

test("hiding badges keeps the outline", async () => {
  const screen = await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A" } })}
      initial={{ showBadges: false }}
      prefetch="none"
    >
      <button type="button" id="alpha" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await expect.poll(() => outline()).toBeTruthy();
  expect(document.querySelector("[data-docent-part='badge']")).toBeNull();
});

test("a missing topic shows its id, and the dev hint when the build is not production", async () => {
  const screen = await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A" } })}
      prefetch="none"
    >
      <button type="button" data-help="missing.id">
        Untagged copy
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-id='missing.id']")?.textContent ??
        "",
    )
    .toContain("missing.id");
  let dev = false;
  try {
    dev = process.env.NODE_ENV !== "production";
  } catch {
    dev = false;
  }
  const text =
    document.querySelector("[data-docent-id='missing.id']")?.textContent ?? "";
  if (dev) {
    expect(text).toContain("Missing help entry");
  }
});

test("Enter on a focused row selects it", async () => {
  const screen = await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A" } })}
      prefetch="none"
    >
      <button type="button" id="alpha" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  const row = css("[data-docent-part='row'][data-docent-id='alpha']");
  await row.focus();
  await row.press("Enter");
  await expect.poll(() => near(outline(), "alpha")).toBe(true);
});
