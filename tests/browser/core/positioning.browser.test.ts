import { afterEach, beforeEach, expect, test } from "vitest";
import {
  orderControls,
  placeBadges,
  scanControls,
} from "../../../packages/core/src/index.ts";
import { clearFixture, mount } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.margin = "0";
});

afterEach(() => {
  clearFixture();
  document.body.innerHTML = "";
});

function overlap(
  a: { x: number; y: number },
  b: { x: number; y: number },
  size: number,
  gap: number,
): boolean {
  return !(
    a.x + size + gap <= b.x ||
    b.x + size + gap <= a.x ||
    a.y + size + gap <= b.y ||
    b.y + size + gap <= a.y
  );
}

test("dense toolbar avoids overlaps or marks crowded", () => {
  const buttons = Array.from(
    { length: 8 },
    (_, i) =>
      `<button type="button" data-help="tb.${i}" style="position:absolute;left:${i * 28}px;top:0;width:24px;height:24px;">${i}</button>`,
  ).join("");
  mount(`<p style="position:relative;height:32px;width:300px;">${buttons}</p>`);
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.inset = "0";
  document.body.append(host);
  const rows = orderControls(scanControls(document.body));
  const placed = placeBadges(rows, { host, size: 24, gap: 4 });
  expect(placed.length).toBeGreaterThan(0);
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const pi = placed[i];
      const pj = placed[j];
      if (!pi || !pj) {
        continue;
      }
      if (overlap(pi, pj, 24, 4)) {
        expect(pi.crowded || pj.crowded).toBe(true);
      }
    }
  }
});

test("RTL prefers the right corner", () => {
  mount(
    `<button type="button" data-help="rtl.btn" style="width:80px;height:40px;margin:40px;">x</button>`,
  );
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.inset = "0";
  document.body.append(host);
  const rows = orderControls(scanControls(document.body), {
    direction: "rtl",
  });
  const ltr = placeBadges(rows, { host, direction: "ltr" });
  const rtl = placeBadges(rows, { host, direction: "rtl" });
  expect(rtl[0]?.corner).toBe("top-start");
  expect(ltr[0]?.x).not.toBe(rtl[0]?.x);
});

test("half-clipped control badge stays on the visible half", () => {
  mount(`
    <div style="width:120px;height:80px;overflow:hidden;border:1px solid #000;margin:20px;">
      <button type="button" data-help="clip.btn" style="margin-left:80px;width:60px;height:30px;">x</button>
    </div>
  `);
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.inset = "0";
  document.body.append(host);
  const rows = orderControls(scanControls(document.body));
  const placed = placeBadges(rows, { host });
  const btn = document.querySelector("button")?.getBoundingClientRect();
  const badge = placed[0];
  expect(btn).toBeTruthy();
  expect(badge).toBeTruthy();
  if (btn && badge) {
    const cx = badge.x + 12;
    expect(cx).toBeLessThan(btn.right);
    expect(cx).toBeGreaterThan(btn.left - 12);
  }
});

test("scaled host converts coordinates", () => {
  mount(
    `<button type="button" data-help="scale.btn" style="margin:50px;width:40px;height:40px;">x</button>`,
  );
  const wrap = document.createElement("div");
  wrap.style.transform = "scale(0.5)";
  wrap.style.transformOrigin = "top left";
  wrap.style.position = "fixed";
  wrap.style.left = "0";
  wrap.style.top = "0";
  const host = document.createElement("div");
  host.style.position = "absolute";
  host.style.inset = "0";
  wrap.append(host);
  document.body.append(wrap);
  const rows = orderControls(scanControls(document.body));
  const placed = placeBadges(rows, { host });
  const btn = document.querySelector("button")?.getBoundingClientRect();
  const p = placed[0];
  expect(btn).toBeTruthy();
  expect(p).toBeTruthy();
  if (btn && p) {
    const hostRect = host.getBoundingClientRect();
    const scaleX = host.offsetWidth > 0 ? hostRect.width / host.offsetWidth : 1;
    const scaleY =
      host.offsetHeight > 0 ? hostRect.height / host.offsetHeight : 1;
    const viewX = hostRect.left + p.x * scaleX;
    const viewY = hostRect.top + p.y * scaleY;
    const centreX = viewX + 12;
    const centreY = viewY + 12;
    expect(Math.abs(centreX - btn.left)).toBeLessThan(2);
    expect(Math.abs(centreY - btn.top)).toBeLessThan(2);
  }
});
