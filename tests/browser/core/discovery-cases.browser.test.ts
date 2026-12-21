import { afterEach, beforeEach, expect, test } from "vitest";
import { repositionScan } from "../../../packages/core/src/discovery.ts";
import {
  registerControl,
  scanControls,
} from "../../../packages/core/src/index.ts";
import { clearFixture, mount, rectsClose } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.margin = "0";
});

afterEach(() => {
  clearFixture();
  document.body.innerHTML = "";
});

function scrollbarInset(): boolean {
  const style = document.createElement("style");
  style.textContent = "#c19-probe::-webkit-scrollbar{width:16px;height:16px}";
  document.head.append(style);
  const el = document.createElement("div");
  el.id = "c19-probe";
  el.style.cssText =
    "position:absolute;width:120px;height:80px;overflow:scroll;scrollbar-gutter:stable";
  const inner = document.createElement("div");
  inner.style.height = "200px";
  el.append(inner);
  document.body.append(el);
  const border = el.getBoundingClientRect();
  const paddingRight = border.left + el.clientLeft + el.clientWidth;
  const measurable = paddingRight < border.right - 0.5;
  el.remove();
  style.remove();
  return measurable;
}

// `::-webkit-scrollbar` gives Chromium and WebKit a classic 16px scrollbar
// (setting `scrollbar-width` would disable it in Chromium). Engines that only
// draw overlay scrollbars (Firefox on macOS) have no gutter to measure.
const case19 = scrollbarInset() ? test : test.skip;

function one(id: string) {
  const scan = scanControls(document.body);
  const inst = scan.instances.find((i) => i.id === id);
  if (!inst) {
    throw new Error(`missing ${id}`);
  }
  return inst;
}

test("case 1: plain button in view", () => {
  mount('<button type="button" data-help="c1">Go</button>');
  const inst = one("c1");
  expect(inst.state).toBe("visible");
  expect(inst.clip && rectsClose(inst.clip, inst.rect)).toBe(true);
});

test("case 2: button below the viewport", () => {
  mount(
    '<div style="height:200vh"></div><button type="button" data-help="c2">Below</button>',
  );
  const inst = one("c2");
  expect(inst.state).toBe("offscreen");
  expect(inst.clip).toBeNull();
});

test("case 3: scrolled out of overflow auto main", () => {
  mount(`
    <div id="scroller" style="position:relative;width:200px;height:100px;overflow:auto">
      <button type="button" data-help="c3" style="position:absolute;left:8px;top:140px">In scroll</button>
    </div>
  `);
  const inst = one("c3");
  expect(inst.state).toBe("offscreen");
});

test("case 4: zero-height overflow hidden accordion", () => {
  mount(`
    <div style="height:0;overflow:hidden">
      <button type="button" data-help="c4">Hidden panel</button>
    </div>
  `);
  const inst = one("c4");
  expect(inst.state).toBe("hidden");
});

test("case 5: off-slide overflow hidden carousel", () => {
  mount(`
    <div style="width:100px;height:60px;overflow:hidden;position:relative">
      <button type="button" data-help="c5" style="position:absolute;left:200px;top:0">Slide</button>
    </div>
  `);
  const inst = one("c5");
  expect(inst.state).toBe("hidden");
});

test("case 6: visibility tricks each hidden", () => {
  const variants = [
    `<div style="display:none"><button data-help="c6a">a</button></div>`,
    `<div style="visibility:hidden"><button data-help="c6b">b</button></div>`,
    `<button hidden data-help="c6c">c</button>`,
    `<details><button data-help="c6d">d</button></details>`,
    `<div hidden="until-found"><button data-help="c6e">e</button></div>`,
  ];
  const ids = ["c6a", "c6b", "c6c", "c6d", "c6e"];
  mount(variants.join(""));
  for (const id of ids) {
    expect(one(id).state).toBe("hidden");
  }
});

test("case 7: content-visibility auto far below fold", () => {
  mount(`
    <div style="height:150vh"></div>
    <section style="content-visibility:auto;contain-intrinsic-size:100px">
      <button type="button" data-help="c7">Far</button>
    </section>
  `);
  const inst = one("c7");
  expect(inst.state).toBe("offscreen");
});

test("case 8: overflow-x clip allows vertical overflow visible", () => {
  mount(`
    <div style="width:120px;height:40px;overflow-x:clip;overflow-y:visible">
      <button type="button" data-help="c8" style="margin-top:60px">Down</button>
    </div>
  `);
  const inst = one("c8");
  expect(inst.state).toBe("visible");
  expect(inst.clip && inst.rect.height).toBeTruthy();
  if (inst.clip) {
    expect(inst.clip.height).toBeGreaterThan(0);
  }
});

test("case 9: overflow-x clip hides horizontal overflow", () => {
  mount(`
    <div style="width:80px;height:80px;overflow-x:clip;overflow-y:visible">
      <button type="button" data-help="c9" style="margin-left:120px">Right</button>
    </div>
  `);
  expect(one("c9").state).toBe("hidden");
});

test("case 10: clip + auto, button below box", () => {
  const root = mount(`
    <div id="box" style="width:100px;height:60px;overflow-x:clip;overflow-y:auto">
      <div style="height:200px">
        <button type="button" data-help="c10" style="margin-top:100px">Below</button>
      </div>
    </div>
  `);
  const box = root.querySelector("#box") as HTMLElement;
  box.scrollTop = 0;
  const inst = one("c10");
  expect(inst.state).toBe("offscreen");
});

test("case 11: absolute popover escapes inner overflow hidden", () => {
  mount(`
    <div style="position:relative;width:200px;height:200px">
      <div style="overflow:hidden;width:100px;height:100px">
        <div style="position:absolute;left:0;top:0;width:10px;height:10px"></div>
      </div>
      <button type="button" data-help="c11" style="position:absolute;left:130px;top:10px">Pop</button>
    </div>
  `);
  const inst = one("c11");
  expect(inst.state).toBe("visible");
});

test("case 12: fixed inside transform, scrolled out", () => {
  const root = mount(`
    <div id="scroll" style="width:200px;height:120px;overflow:auto">
      <div style="height:300px;transform:translate(0)">
        <button type="button" data-help="c12" style="position:fixed;left:20px;top:80px">Fx</button>
      </div>
    </div>
  `);
  const scroll = root.querySelector("#scroll") as HTMLElement;
  scroll.scrollTop = 250;
  const inst = one("c12");
  expect(inst.state).toBe("offscreen");
});

test("case 13: fixed without transform stays visible when scroller moves", () => {
  const root = mount(`
    <div id="scroll2" style="width:200px;height:120px;overflow:auto">
      <div style="height:400px">
        <button type="button" data-help="c13" style="position:fixed;left:24px;top:24px">Fx2</button>
      </div>
    </div>
  `);
  const scroll = root.querySelector("#scroll2") as HTMLElement;
  scroll.scrollTop = 200;
  const inst = one("c13");
  expect(inst.state).toBe("visible");
});

test("case 14: contain paint clips outside parent", () => {
  mount(`
    <div style="width:80px;height:80px;contain:paint;position:relative">
      <button type="button" data-help="c14" style="position:absolute;left:100px;top:0">Out</button>
    </div>
  `);
  expect(one("c14").state).toBe("hidden");
});

test("case 15: clip-path inset hides outside", () => {
  mount(`
    <div style="position:relative;width:100px;height:100px;clip-path:inset(0)">
      <button type="button" data-help="c15" style="position:absolute;left:120px;top:0">Out</button>
    </div>
  `);
  expect(one("c15").state).toBe("hidden");
});

test("case 16: overflow clip margin extends clip", () => {
  mount(`
    <div style="width:60px;height:60px;overflow:clip;overflow-clip-margin:20px">
      <button type="button" data-help="c16" style="position:absolute;left:65px;top:10px;width:30px;height:30px">Near</button>
    </div>
  `);
  expect(one("c16").state).toBe("visible");
});

test("case 17: legacy clip rect hides outside", () => {
  mount(`
    <div style="position:absolute;width:100px;height:100px;clip:rect(0px 50px 50px 0px)">
      <button type="button" data-help="c17" style="position:absolute;left:60px;top:10px">Out</button>
    </div>
  `);
  expect(one("c17").state).toBe("hidden");
});

test("case 18: padding box excludes border for overflow hidden", () => {
  mount(`
    <div style="width:100px;height:100px;overflow:hidden;border:10px solid black;box-sizing:border-box">
      <button type="button" data-help="c18" style="position:absolute;left:92px;top:10px;width:20px;height:20px">Edge</button>
    </div>
  `);
  const inst = one("c18");
  expect(inst.state).toBe("visible");
  expect(inst.clip).toBeTruthy();
  if (inst.clip && inst.rect) {
    expect(inst.clip.width).toBeLessThan(inst.rect.width + 1);
  }
});

case19("case 19: scrollbar groove excluded from clip", () => {
  const style = document.createElement("style");
  style.textContent = "#c19-scroll::-webkit-scrollbar{width:16px;height:16px}";
  document.head.append(style);
  mount(`
    <div id="c19-scroll" style="position:relative;width:120px;height:80px;overflow:scroll;scrollbar-gutter:stable">
      <div style="height:200px"></div>
      <button type="button" data-help="c19" style="position:absolute;right:0;top:10px;width:40px;height:30px">Sb</button>
    </div>
  `);
  try {
    const scroller = document.getElementById("c19-scroll");
    if (!(scroller instanceof HTMLElement)) throw new Error("missing scroller");
    const border = scroller.getBoundingClientRect();
    const paddingRight =
      border.left + scroller.clientLeft + scroller.clientWidth;
    expect(paddingRight).toBeLessThan(border.right - 0.5);
    const inst = one("c19");
    expect(inst.state).toBe("visible");
    const clip = inst.clip;
    if (!clip) throw new Error("missing clip");
    expect(clip.left + clip.width).toBeLessThanOrEqual(paddingRight + 0.5);
  } finally {
    style.remove();
  }
});

test("case 24: shadow control before a slot precedes the slotted control", () => {
  const host = document.createElement("div");
  const before = document.createElement("button");
  before.type = "button";
  before.dataset.help = "before";
  const early = document.createElement("button");
  early.type = "button";
  early.dataset.help = "early";
  const slotted = document.createElement("button");
  slotted.type = "button";
  slotted.dataset.help = "slotted";
  const after = document.createElement("button");
  after.type = "button";
  after.dataset.help = "after";
  const slot = document.createElement("slot");
  document.body.append(before, host);
  const shadow = host.attachShadow({ mode: "open" });
  shadow.append(early, slot, after);
  host.append(slotted);
  expect(scanControls(document.body).instances.map((item) => item.id)).toEqual([
    "before",
    "early",
    "slotted",
    "after",
  ]);
});

test("case 25: registered control keeps its element's position", () => {
  const toolbar = document.createElement("button");
  toolbar.type = "button";
  toolbar.dataset.help = "toolbar";
  const map = document.createElement("canvas");
  map.style.width = "40px";
  map.style.height = "40px";
  const sidebar = document.createElement("button");
  sidebar.type = "button";
  sidebar.dataset.help = "sidebar";
  document.body.append(toolbar, map, sidebar);
  const unregister = registerControl({
    id: "map.pin",
    element: map,
    getRect: () => ({ top: 4, left: 4, width: 20, height: 20 }),
  });
  try {
    expect(
      scanControls(document.body).instances.map((item) => item.id),
    ).toEqual(["toolbar", "map.pin", "sidebar"]);
  } finally {
    unregister();
  }
});

test("case 20: open shadow root and slotted once", () => {
  const root = mount(`<div id="host"></div>`);
  const host = root.querySelector("#host") as HTMLElement;
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <slot></slot>
    <button type="button" data-help="c20.shadow">Shadow</button>
  `;
  const slotted = document.createElement("button");
  slotted.type = "button";
  slotted.dataset.help = "c20.slot";
  slotted.textContent = "Slot";
  host.append(slotted);
  const scan = scanControls(document.body);
  const shadowInst = scan.instances.filter((i) => i.id === "c20.shadow");
  const slotInst = scan.instances.filter((i) => i.id === "c20.slot");
  expect(shadowInst.length).toBe(1);
  expect(slotInst.length).toBe(1);
});

test("case 21: registered canvas control", () => {
  const root = mount(`<div id="canvas" style="width:100px;height:80px"></div>`);
  const canvas = root.querySelector("#canvas") as HTMLElement;
  const unregister = registerControl({
    id: "c21",
    element: canvas,
    getRect: () => ({ top: 10, left: 10, width: 40, height: 30 }),
  });
  expect(one("c21").state).toBe("visible");
  unregister();
  expect(
    scanControls(document.body).instances.some((i) => i.id === "c21"),
  ).toBe(false);

  registerControl({
    id: "c21b",
    element: canvas,
    getRect: () => null,
  });
  expect(one("c21b").state).toBe("hidden");
});

test("case 22: docent-ui and help-ignore skipped", () => {
  mount(`
    <div data-docent-ui><button data-help="c22a">A</button></div>
    <button data-help="c22b" data-help-ignore>B</button>
    <div data-help-ignore><button data-help="c22c">C</button></div>
  `);
  const ids = scanControls(document.body).instances.map((i) => i.id);
  expect(ids).not.toContain("c22a");
  expect(ids).not.toContain("c22b");
  expect(ids).not.toContain("c22c");
});

test("case 23: display contents wrapper", () => {
  mount(`
    <div data-help="c23" style="display:contents">
      <button type="button">Inner</button>
    </div>
  `);
  const inst = one("c23");
  expect(inst.state).toBe("visible");
  const btn = document.querySelector("button");
  expect(btn).toBeTruthy();
  const inner = btn?.getBoundingClientRect();
  expect(inner).toBeTruthy();
  if (inner) {
    expect(
      rectsClose(inst.rect, {
        top: inner.top,
        left: inner.left,
        width: inner.width,
        height: inner.height,
      }),
    ).toBe(true);
  }
});

test("case 24: zero-size tagged element", () => {
  mount(
    `<span data-help="c24" style="display:inline-block;width:0;height:0;overflow:hidden">x</span>`,
  );
  expect(one("c24").state).toBe("hidden");
});

test("case 25: disabled button still listed visible", () => {
  mount(`<button type="button" data-help="c25" disabled>Off</button>`);
  const inst = one("c25");
  expect(inst.state).toBe("visible");
});

function saveBodyLockStyles(): { position: string; overflow: string } {
  return {
    position: document.body.style.position,
    overflow: document.body.style.overflow,
  };
}

function restoreBodyLockStyles(saved: { position: string; overflow: string }) {
  document.body.style.position = saved.position;
  document.body.style.overflow = saved.overflow;
}

test("fixed menu inside scroll-locked body", () => {
  const saved = saveBodyLockStyles();
  try {
    document.body.style.position = "relative";
    document.body.style.overflow = "hidden";
    mount(`
      <div style="position:fixed;left:20px;top:20px">
        <button type="button" data-help="lock-menu">Menu</button>
      </div>
    `);
    expect(one("lock-menu").state).toBe("visible");
  } finally {
    restoreBodyLockStyles(saved);
  }
});

test("child of fixed ancestor inside a transformed ancestor in a scroller, scrolled out", () => {
  const root = mount(`
    <div id="scroll-lock" style="width:200px;height:120px;overflow:auto">
      <div style="height:300px;transform:translate(0)">
        <div style="position:fixed;left:20px;top:80px">
          <button type="button" data-help="fixed-in-tx">Child</button>
        </div>
      </div>
    </div>
  `);
  const scroll = root.querySelector("#scroll-lock") as HTMLElement;
  scroll.scrollTop = 250;
  expect(one("fixed-in-tx").state).toBe("offscreen");
});

test("fixed element whose only positioned ancestor is relative with overflow hidden, button outside box", () => {
  mount(`
    <div style="position:relative;width:100px;height:100px;overflow:hidden">
      <div style="position:fixed;left:180px;top:10px">
        <button type="button" data-help="fixed-out-rel">Out</button>
      </div>
    </div>
  `);
  expect(one("fixed-out-rel").state).toBe("visible");
});

test("translate 0 0 ancestor makes fixed child scroll with scroller", () => {
  const root = mount(`
    <div id="scroll-tx" style="width:200px;height:120px;overflow:auto">
      <div style="height:300px;translate:0 0">
        <button type="button" data-help="tx-fixed" style="position:fixed;left:20px;top:80px">Tx</button>
      </div>
    </div>
  `);
  const scroll = root.querySelector("#scroll-tx") as HTMLElement;
  scroll.scrollTop = 250;
  expect(one("tx-fixed").state).toBe("offscreen");
});

test("inner overflow auto decides offscreen inside an equal-size overflow hidden box", () => {
  const root = mount(`
    <div id="outer-clip" style="box-sizing:border-box;width:200px;height:100px;overflow:hidden;padding:0;border:0">
      <div id="inner-clip" style="box-sizing:border-box;width:200px;height:100px;overflow-x:hidden;overflow-y:auto;padding:0;border:0">
        <div style="height:400px">
          <button type="button" data-help="nested.clip" style="display:block;width:80px;height:24px">Out</button>
        </div>
      </div>
    </div>
  `);
  const outer = root.querySelector("#outer-clip") as HTMLElement;
  const inner = root.querySelector("#inner-clip") as HTMLElement;
  const button = root.querySelector("button") as HTMLElement;
  inner.scrollTop = 200;

  const buttonRect = button.getBoundingClientRect();
  const outerTop = outer.getBoundingClientRect().top + outer.clientTop;
  const innerTop = inner.getBoundingClientRect().top + inner.clientTop;
  expect(outer.clientHeight).toBe(inner.clientHeight);
  expect(buttonRect.bottom).toBeLessThanOrEqual(outerTop);
  expect(buttonRect.bottom).toBeLessThanOrEqual(innerTop);

  const scan = scanControls(document.body);
  const scanned = scan.instances.find((i) => i.id === "nested.clip");
  expect(scanned?.state).toBe("offscreen");

  const moved = repositionScan(scan).instances.find(
    (i) => i.id === "nested.clip",
  );
  expect(moved?.state).toBe("offscreen");
});
