import { expect, test } from "vitest";
import { cdp } from "vitest/browser";
import { render } from "vitest-browser-react";

// The theme has no type declarations. The import still loads the sheet in the browser.
// @ts-expect-error side-effect stylesheet
import "../../../packages/theme/theme.css";
import { registry, Shell } from "./helpers.tsx";

function badge(): HTMLElement {
  const found = document.querySelector("[data-docent-part='badge']");
  if (!(found instanceof HTMLElement)) throw new Error("missing badge");
  return found;
}

async function openSized(
  screen: Awaited<ReturnType<typeof render>>,
): Promise<HTMLElement> {
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='badge']"))
    .toBeTruthy();
  return badge();
}

test("a badge is 24px by default", async () => {
  document.documentElement.style.removeProperty("--docent-badge-size");
  const screen = await render(
    <Shell
      content={registry({ sized: { title: "Sized", summary: "Box" } })}
      prefetch="none"
    >
      <button
        type="button"
        id="sized"
        data-help="sized"
        style={{ margin: 120 }}
      >
        Sized
      </button>
    </Shell>,
  );
  const el = await openSized(screen);
  expect(el.style.width).toBe("24px");
  expect(el.style.height).toBe("24px");
  expect(el.getBoundingClientRect().width).toBeCloseTo(24, 0);
});

test("a badge follows --docent-badge-size", async () => {
  document.documentElement.style.setProperty("--docent-badge-size", "32px");
  try {
    const screen = await render(
      <Shell
        content={registry({ sized: { title: "Sized", summary: "Box" } })}
        prefetch="none"
      >
        <button
          type="button"
          id="sized"
          data-help="sized"
          style={{ margin: 120 }}
        >
          Sized
        </button>
      </Shell>,
    );
    const el = await openSized(screen);
    expect(el.style.width).toBe("32px");
    expect(el.style.height).toBe("32px");
    expect(el.getBoundingClientRect().width).toBeCloseTo(32, 0);
  } finally {
    document.documentElement.style.removeProperty("--docent-badge-size");
  }
});

function forcedColorText(): string {
  const found: string[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (!(rule instanceof CSSMediaRule)) continue;
      if (rule.conditionText.includes("forced-colors"))
        found.push(rule.cssText);
      visit(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    try {
      visit(sheet.cssRules);
    } catch {
      // A cross-origin sheet has no cssRules.
    }
  }
  return found.join("\n");
}

test("forced-colours rules use Highlight and CanvasText", async () => {
  const text = forcedColorText().toLowerCase();
  expect(text).toContain("highlight");
  expect(text).toContain("canvastext");
  let session: {
    send(method: string, params?: Record<string, unknown>): Promise<unknown>;
  } | null = null;
  try {
    session = (await cdp()) as {
      send(method: string, params?: Record<string, unknown>): Promise<unknown>;
    };
    await session.send("Emulation.setEmulatedMedia", {
      features: [{ name: "forced-colors", value: "active" }],
    });
  } catch {
    session = null;
  }
  if (!session) return;
  try {
    expect(window.matchMedia("(forced-colors: active)").matches).toBe(true);
    const screen = await render(
      <Shell
        content={registry({ sized: { title: "Sized", summary: "Box" } })}
        prefetch="none"
      >
        <button
          type="button"
          id="sized"
          data-help="sized"
          style={{ margin: 120 }}
        >
          Sized
        </button>
      </Shell>,
    );
    const el = await openSized(screen);
    const border = getComputedStyle(el).borderTopColor;
    expect(border).not.toBe("rgb(11, 87, 208)");
    expect(getComputedStyle(el).backgroundColor).not.toBe("rgb(11, 87, 208)");
  } finally {
    await session.send("Emulation.setEmulatedMedia", { features: [] });
  }
});
