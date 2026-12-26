import { afterEach, beforeEach, expect, test } from "vitest";
import { scrollClearOf } from "../../../packages/core/src/index.ts";
import { clearFixture, mount } from "./helpers.ts";

const BAR = 65;

beforeEach(() => {
  document.body.style.margin = "0";
  window.scrollTo(0, 0);
});

afterEach(() => {
  clearFixture();
  document.documentElement.removeAttribute("style");
  window.scrollTo(0, 0);
});

const bar = `<div id="bar" style="position:fixed;inset:auto 0 0 0;height:${BAR}px"></div>`;
const button = `<button type="button" style="display:block;width:80px;height:24px">Pick</button>`;

function parts(root: HTMLElement) {
  return {
    cover: root.querySelector("#bar") as HTMLElement,
    control: root.querySelector("button") as HTMLElement,
  };
}

function gap(control: Element, cover: Element): number {
  return (
    cover.getBoundingClientRect().top - control.getBoundingClientRect().bottom
  );
}

test.each(["auto", "smooth"] as const)(
  "a control below the fold lands above the bar (%s)",
  async (behavior) => {
    const { cover, control } = parts(
      mount(
        `<div style="height:1500px"></div>${button}<div style="height:1500px"></div>${bar}`,
      ),
    );
    scrollClearOf(control, cover, behavior);
    expect(document.documentElement.style.length).toBe(0);
    await expect.poll(() => Math.round(gap(control, cover))).toBe(12);
  },
);

test("a control just under the bar moves out", async () => {
  const { cover, control } = parts(
    mount(
      `<div style="height:calc(100vh - 50px)"></div>${button}<div style="height:1500px"></div>${bar}`,
    ),
  );
  expect(gap(control, cover)).toBeLessThan(0);
  scrollClearOf(control, cover, "auto");
  await expect.poll(() => Math.round(gap(control, cover))).toBe(12);
});

test("a control in view already does not move", () => {
  const { cover, control } = parts(
    mount(`${button}<div style="height:3000px"></div>${bar}`),
  );
  scrollClearOf(control, cover, "auto");
  expect(window.scrollY).toBe(0);
});

test("an app that scrolls inside its own container is cleared too", async () => {
  const root = mount(`
    <div id="main" style="height:100vh;overflow:auto;scroll-padding-bottom:5px">
      <div style="height:1500px"></div>${button}<div style="height:1500px"></div>
    </div>${bar}
  `);
  const main = root.querySelector("#main") as HTMLElement;
  const { cover, control } = parts(root);
  const before = main.getAttribute("style");
  scrollClearOf(control, cover, "auto");
  expect(main.style.scrollPaddingBottom).toBe("5px");
  expect(main.style.height).toBe("100vh");
  expect(before).toContain("5px");
  await expect.poll(() => Math.round(gap(control, cover))).toBe(12);
});

test("the page's own larger scroll padding wins", async () => {
  document.documentElement.style.scrollPaddingBottom = "120px";
  const { cover, control } = parts(
    mount(
      `<div style="height:1500px"></div>${button}<div style="height:1500px"></div>${bar}`,
    ),
  );
  scrollClearOf(control, cover, "auto");
  expect(document.documentElement.style.scrollPaddingBottom).toBe("120px");
  await expect.poll(() => Math.round(gap(control, cover))).toBe(120 - BAR);
});

test("a small list inside the page keeps the control visible", async () => {
  const root = mount(`
    <div style="height:calc(100vh - 60px)"></div>
    <div id="list" style="height:60px;overflow:auto">
      ${button}<div style="height:400px"></div>
    </div>
    <div style="height:1500px"></div>${bar}
  `);
  const list = root.querySelector("#list") as HTMLElement;
  const { cover, control } = parts(root);
  list.scrollTop = 200;
  scrollClearOf(control, cover, "auto");
  await expect.poll(() => gap(control, cover)).toBeGreaterThanOrEqual(11);
  expect(control.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    list.getBoundingClientRect().top - 1,
  );
});
