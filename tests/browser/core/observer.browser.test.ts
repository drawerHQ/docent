import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  resetShadowHostWalkCount,
  shadowHostWalkCount,
} from "../../../packages/core/src/discovery.ts";
import {
  type BadgePlacement,
  createHostManager,
  createScopeTracker,
  createWatcher,
  placeBadges,
  registerControl,
  scanControls,
  type WatchSnapshot,
} from "../../../packages/core/src/index.ts";
import { clearFixture, mount } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.margin = "0";
  performance.clearMarks();
  performance.clearMeasures();
});

afterEach(() => {
  clearFixture();
  document.body.innerHTML = "";
});

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function installStyle(css: string): void {
  const style = document.createElement("style");
  style.dataset.fixture = "";
  style.textContent = css;
  document.head.append(style);
}

const BADGE_SIZE = 24;

function badgeAnchor(
  rect: DOMRect,
  corner: BadgePlacement["corner"],
): { x: number; y: number } {
  switch (corner) {
    case "top-start":
      return { x: rect.left, y: rect.top };
    case "top-end":
      return { x: rect.right, y: rect.top };
    case "bottom-start":
      return { x: rect.left, y: rect.bottom };
    case "bottom-end":
      return { x: rect.right, y: rect.bottom };
    case "inside":
      return {
        x: rect.left + BADGE_SIZE / 2,
        y: rect.top + BADGE_SIZE / 2,
      };
  }
}

function expectBadgeOnControl(placement: BadgePlacement, rect: DOMRect): void {
  const left = placement.x;
  const top = placement.y;
  const right = left + BADGE_SIZE;
  const bottom = top + BADGE_SIZE;
  expect(
    left < rect.right &&
      right > rect.left &&
      top < rect.bottom &&
      bottom > rect.top,
  ).toBe(true);
  const anchor = badgeAnchor(rect, placement.corner);
  expect(Math.abs(left + BADGE_SIZE / 2 - anchor.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(top + BADGE_SIZE / 2 - anchor.y)).toBeLessThanOrEqual(1);
}

async function waitForStartup(): Promise<void> {
  await document.fonts?.ready?.catch(() => undefined);
  await wait(500);
}

function measureCounts(): { position: number; scan: number } {
  return {
    position: performance.getEntriesByName("docent:position", "measure").length,
    scan: performance.getEntriesByName("docent:scan", "measure").length,
  };
}

async function waitForStableMeasures(
  timeoutMs: number,
): Promise<{ position: number; scan: number }> {
  const start = Date.now();
  let prev = measureCounts();
  let stableSince = Date.now();
  let stableFrames = 0;
  while (Date.now() - start < timeoutMs) {
    await nextFrame();
    const next = measureCounts();
    if (next.position !== prev.position || next.scan !== prev.scan) {
      prev = next;
      stableSince = Date.now();
      stableFrames = 0;
      continue;
    }
    stableFrames += 1;
    // Both a time and a frame count: on a slow runner one stalled frame can
    // last 200ms on its own, which is not the loop having stopped.
    if (Date.now() - stableSince >= 200 && stableFrames >= 12) {
      return next;
    }
  }
  return measureCounts();
}

function track() {
  const tracker = createScopeTracker();
  return tracker;
}

test("data-help added notifies on the next frame", async () => {
  mount(
    `<div id="host" style="width:40px;height:40px;background:#ccc;"></div>`,
  );
  const host = document.getElementById("host");
  expect(host).toBeTruthy();
  const tracker = track();
  let seen = 0;
  const watcher = createWatcher({
    tracker,
    onChange: () => {
      seen += 1;
    },
  });
  watcher.start();
  await nextFrame();
  seen = 0;
  host?.setAttribute("data-help", "demo.added");
  await nextFrame();
  await nextFrame();
  expect(seen).toBeGreaterThanOrEqual(1);
  watcher.stop();
  tracker.dispose();
});

test("class change rescans after about 250ms", async () => {
  mount(`<button type="button" data-help="quiet.class">x</button>`);
  const btn = document.querySelector("button");
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {},
  });
  watcher.start();
  await nextFrame();
  btn?.classList.add("spin");
  await wait(500);
  const span = performance.getEntriesByName("docent:scan", "measure").length;
  expect(span).toBeGreaterThanOrEqual(1);
  watcher.stop();
  tracker.dispose();
});

test("constant class churn rescans at most about once per second", async () => {
  mount(`<button type="button" data-help="churn">x</button>`);
  const btn = document.querySelector("button");
  const tracker = track();
  let count = 0;
  const watcher = createWatcher({
    tracker,
    onChange: () => {
      count += 1;
    },
  });
  watcher.start();
  await nextFrame();
  count = 0;
  const start = Date.now();
  while (Date.now() - start < 2200) {
    btn?.classList.toggle("a");
    await wait(30);
  }
  expect(count).toBeLessThanOrEqual(4);
  watcher.stop();
  tracker.dispose();
});

test("scroll repositions without a rescan measure", async () => {
  mount(`
    <div id="scroller" style="height:120px;overflow:auto;">
      <form style="height:400px;padding-top:200px;">
        <button type="button" data-help="scroll.btn" style="display:block;">Go</button>
      </form>
    </div>
  `);
  const scroller = document.getElementById("scroller");
  const tracker = track();
  let resolveInitial: () => void = () => {};
  const initial = new Promise<void>((resolve) => {
    resolveInitial = resolve;
  });
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {
      resolveInitial();
    },
  });
  watcher.start();
  // The first rescan can land after one animation frame.
  await initial;
  performance.clearMeasures();
  for (let i = 0; i < 5; i += 1) {
    if (scroller instanceof HTMLElement) {
      scroller.scrollTop += 20;
    }
    await nextFrame();
  }
  expect(
    performance.getEntriesByName("docent:position", "measure").length,
  ).toBeGreaterThan(0);
  expect(performance.getEntriesByName("docent:scan", "measure").length).toBe(0);
  watcher.stop();
  tracker.dispose();
});

test("mutations inside data-docent-ui do nothing", async () => {
  mount(`<button type="button" data-help="outside">x</button>`);
  const tracker = track();
  let count = 0;
  const watcher = createWatcher({
    tracker,
    onChange: () => {
      count += 1;
    },
  });
  watcher.start();
  await nextFrame();
  count = 0;
  const ui = document.createElement("div");
  ui.setAttribute("data-docent-ui", "");
  document.body.append(ui);
  ui.append(document.createElement("span"));
  await wait(400);
  expect(count).toBe(0);
  watcher.stop();
  tracker.dispose();
});

test("stop prevents further callbacks and clears timers", async () => {
  mount(`<button type="button" data-help="stop.test">x</button>`);
  const btn = document.querySelector("button");
  const tracker = track();
  let count = 0;
  const watcher = createWatcher({
    tracker,
    onChange: () => {
      count += 1;
    },
  });
  watcher.start();
  await nextFrame();
  watcher.stop();
  count = 0;
  btn?.setAttribute("data-help", "changed");
  btn?.classList.add("z");
  await wait(400);
  expect(count).toBe(0);
  tracker.dispose();
});

test("duplicate id notifies with count 2", async () => {
  mount(`
    <button type="button" data-help="dup">a</button>
  `);
  const tracker = track();
  let snap: WatchSnapshot | undefined;
  const watcher = createWatcher({
    tracker,
    onChange: (s) => {
      snap = s;
    },
  });
  watcher.start();
  await nextFrame();
  const root = document.getElementById("fixture-root");
  root?.insertAdjacentHTML(
    "beforeend",
    `<button type="button" data-help="dup" style="width:40px;height:24px;">b</button>`,
  );
  await nextFrame();
  await nextFrame();
  expect(snap).toBeDefined();
  const row = snap?.rows.find((r) => r.kind === "topic" && r.id === "dup");
  expect(row && row.kind === "topic" ? row.count : 0).toBe(2);
  watcher.stop();
  tracker.dispose();
});

test("replacing an element notifies", async () => {
  mount(`<button type="button" id="old" data-help="replace">old</button>`);
  const tracker = track();
  const versions: number[] = [];
  const watcher = createWatcher({
    tracker,
    onChange: (s) => {
      versions.push(s.version);
    },
  });
  watcher.start();
  await nextFrame();
  const prev = versions.at(-1) ?? 0;
  const replacement = document.createElement("button");
  replacement.type = "button";
  replacement.id = "new";
  replacement.setAttribute("data-help", "replace");
  replacement.textContent = "new";
  document.getElementById("old")?.replaceWith(replacement);
  await nextFrame();
  expect(versions.at(-1)).toBeGreaterThan(prev);
  watcher.stop();
  tracker.dispose();
});

test("refresh with no key change does not notify", async () => {
  mount(`<button type="button" data-help="noop">x</button>`);
  const tracker = track();
  const onChange = vi.fn();
  const watcher = createWatcher({ tracker, onChange });
  watcher.start();
  await nextFrame();
  onChange.mockClear();
  watcher.refresh();
  await nextFrame();
  expect(onChange).not.toHaveBeenCalled();
  watcher.stop();
  tracker.dispose();
});

test("dialog opening switches scope and syncs hosts", async () => {
  mount(`
    <dialog id="dlg"><button type="button" data-help="in.dialog">in</button></dialog>
    <button type="button" data-help="page.btn">page</button>
  `);
  const dlg = document.getElementById("dlg") as HTMLDialogElement;
  const tracker = track();
  const hosts = createHostManager(document);
  let snap: WatchSnapshot | undefined;
  const watcher = createWatcher({
    tracker,
    hosts,
    onChange: (s) => {
      snap = s;
    },
  });
  watcher.start();
  await nextFrame();
  dlg.showModal();
  await nextFrame();
  expect(snap).toBeDefined();
  expect(snap?.scope.active.reason).toBe("native");
  if (snap) {
    expect(hosts.hostFor(snap.scope.active)).toBeDefined();
  }
  watcher.stop();
  hosts.dispose();
  tracker.dispose();
});

test("ResizeObserver targets follow the instance set", async () => {
  const observed = new Set<Element>();
  const proto = ResizeObserver.prototype;
  const origObserve = proto.observe;
  const origUnobserve = proto.unobserve;
  proto.observe = function (
    this: ResizeObserver,
    target: Element,
    options?: ResizeObserverOptions,
  ): void {
    observed.add(target);
    origObserve.call(this, target, options);
  };
  proto.unobserve = function (this: ResizeObserver, target: Element): void {
    observed.delete(target);
    origUnobserve.call(this, target);
  };
  let unregister = (): void => {};
  try {
    mount(`
      <div id="ro-clip" style="overflow:auto;width:220px;height:80px">
        <button type="button" id="ro-a" data-help="ro.a" style="width:40px;height:24px">a</button>
        <button type="button" id="ro-dup" data-help="ro.a" style="width:40px;height:24px">dup</button>
      </div>
      <canvas id="ro-reg" width="20" height="20"></canvas>
    `);
    const canvas = document.getElementById("ro-reg");
    expect(canvas).toBeTruthy();
    unregister = registerControl({
      id: "ro.a",
      element: canvas as Element,
      getRect: () => ({ top: 8, left: 400, width: 20, height: 20 }),
    });
    const tracker = track();
    const watcher = createWatcher({
      tracker,
      onChange: () => {},
    });
    watcher.start();
    await nextFrame();
    const primary = document.getElementById("ro-a");
    const duplicate = document.getElementById("ro-dup");
    const clip = document.getElementById("ro-clip");
    expect(primary).toBeTruthy();
    expect(duplicate).toBeTruthy();
    expect(clip).toBeTruthy();
    expect(observed.has(document.documentElement)).toBe(true);
    expect(observed.has(clip as Element)).toBe(true);
    expect(observed.has(primary as Element)).toBe(true);
    expect(observed.has(canvas as Element)).toBe(true);
    expect(observed.has(duplicate as Element)).toBe(false);

    primary?.remove();
    await nextFrame();
    await nextFrame();
    expect(observed.has(primary as Element)).toBe(false);
    expect(observed.has(duplicate as Element)).toBe(true);
    expect(observed.has(canvas as Element)).toBe(true);
    expect(observed.has(clip as Element)).toBe(true);
    expect(observed.has(document.documentElement)).toBe(true);
    watcher.stop();
    tracker.dispose();
  } finally {
    unregister();
    proto.observe = origObserve;
    proto.unobserve = origUnobserve;
  }
});

test("shadow host cache refreshes on childList and is reused for attributes", async () => {
  mount(`<div id="shadow-slot"></div>`);
  const tracker = track();
  let snap: WatchSnapshot | undefined;
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: (s) => {
      snap = s;
    },
  });
  resetShadowHostWalkCount();
  watcher.start();
  await nextFrame();
  const walksAfterStart = shadowHostWalkCount();
  expect(walksAfterStart).toBeGreaterThan(0);

  resetShadowHostWalkCount();
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<button type="button" data-help="shadow.new" style="width:40px;height:24px">s</button>`;
  document.getElementById("shadow-slot")?.append(host);
  await wait(500);
  await nextFrame();
  expect(shadowHostWalkCount()).toBeGreaterThan(0);
  const row = snap?.rows.find(
    (r) => r.kind === "topic" && r.id === "shadow.new",
  );
  expect(row && row.kind === "topic" ? row.count : 0).toBe(1);

  resetShadowHostWalkCount();
  performance.clearMeasures();
  host.classList.add("marker");
  await wait(500);
  await nextFrame();
  expect(
    performance.getEntriesByName("docent:scan", "measure").length,
  ).toBeGreaterThan(0);
  expect(shadowHostWalkCount()).toBe(0);
  const still = watcher
    .current()
    ?.rows.find((r) => r.kind === "topic" && r.id === "shadow.new");
  expect(still && still.kind === "topic" ? still.count : 0).toBe(1);
  watcher.stop();
  tracker.dispose();
});

test("intersection observer stays idle with a repeated id and a hidden control", async () => {
  mount(`
    <button type="button" data-help="dup.idle" style="width:40px;height:24px">a</button>
    <button type="button" data-help="dup.idle" style="width:40px;height:24px">b</button>
    <button type="button" data-help="hidden.idle" hidden>h</button>
  `);
  const scan = scanControls(document.body);
  expect(scan.instances.filter((i) => i.id === "dup.idle")).toHaveLength(2);
  expect(scan.instances.find((i) => i.id === "hidden.idle")?.state).toBe(
    "hidden",
  );

  const tracker = track();
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {},
  });
  await document.fonts?.ready?.catch(() => undefined);
  watcher.start();
  await nextFrame();
  const row = watcher
    .current()
    ?.rows.find((r) => r.kind === "topic" && r.id === "dup.idle");
  expect(row && row.kind === "topic" ? row.count : 0).toBe(2);

  // Cover the initial intersection entries and the fonts quiet rescan.
  await wait(600);
  const settled =
    performance.getEntriesByName("docent:position", "measure").length +
    performance.getEntriesByName("docent:scan", "measure").length;
  expect(settled).toBeGreaterThan(0);
  performance.clearMarks();
  performance.clearMeasures();
  await wait(1000);
  expect(
    performance.getEntriesByName("docent:position", "measure").length,
  ).toBe(0);
  expect(performance.getEntriesByName("docent:scan", "measure").length).toBe(0);
  watcher.stop();
  tracker.dispose();
});

test("text nodes outside docent UI take the quiet path", async () => {
  mount(
    `<p id="copy">Hello</p><button type="button" data-help="t.node">x</button>`,
  );
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {},
  });
  await document.fonts?.ready?.catch(() => undefined);
  watcher.start();
  await nextFrame();
  await wait(600);
  performance.clearMarks();
  performance.clearMeasures();

  const copy = document.getElementById("copy");
  copy?.append(" more");
  await nextFrame();
  await nextFrame();
  expect(performance.getEntriesByName("docent:scan", "measure").length).toBe(0);
  await wait(500);
  expect(
    performance.getEntriesByName("docent:scan", "measure").length,
  ).toBeGreaterThan(0);

  performance.clearMarks();
  performance.clearMeasures();
  copy?.firstChild?.remove();
  await nextFrame();
  await nextFrame();
  expect(performance.getEntriesByName("docent:scan", "measure").length).toBe(0);
  await wait(500);
  expect(
    performance.getEntriesByName("docent:scan", "measure").length,
  ).toBeGreaterThan(0);
  watcher.stop();
  tracker.dispose();
});

test("stop leaves no timer from document.fonts.ready", async () => {
  mount(`<button type="button" data-help="font.stop">x</button>`);
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    onChange: () => {},
  });
  let scheduled = 0;
  const orig = window.setTimeout;
  window.setTimeout = ((...params: Parameters<typeof window.setTimeout>) => {
    scheduled += 1;
    return orig(...params);
  }) as typeof window.setTimeout;
  try {
    watcher.start();
    watcher.stop();
    scheduled = 0;
    await document.fonts?.ready?.catch(() => undefined);
    await Promise.resolve();
    expect(scheduled).toBe(0);
  } finally {
    watcher.stop();
    window.setTimeout = orig;
    tracker.dispose();
  }
});

test("a transform animation ends with the badge on the control", async () => {
  installStyle(`
    @keyframes docent-slide {
      from { transform: translateY(48px); }
      to { transform: translateY(0px); }
    }
  `);
  mount(`
    <div id="badge-host" data-docent-ui style="position:fixed;left:0;top:0;width:0;height:0"></div>
  `);
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    onChange: () => {},
  });
  try {
    watcher.start();
    await waitForStartup();
    document.getElementById("fixture-root")?.insertAdjacentHTML(
      "beforeend",
      `<div id="mover" style="margin:96px 0 0 96px;width:max-content;animation:docent-slide 300ms linear forwards">
        <button type="button" data-help="anim.slide" style="display:block;width:88px;height:32px;padding:0;border:0">Go</button>
      </div>`,
    );
    const mover = document.getElementById("mover");
    const host = document.getElementById("badge-host");
    const btn = mover?.querySelector("button");
    if (
      !(mover instanceof HTMLElement) ||
      !(host instanceof HTMLElement) ||
      !(btn instanceof HTMLElement)
    ) {
      throw new Error("fixture missing");
    }
    const anim = mover.getAnimations()[0];
    expect(anim).toBeTruthy();
    await anim?.finished;
    let placement: BadgePlacement | undefined;
    let rect = btn.getBoundingClientRect();
    const deadline = Date.now() + 1000;
    while (Date.now() < deadline) {
      rect = btn.getBoundingClientRect();
      placement = placeBadges(watcher.current()?.rows ?? [], {
        host,
        size: BADGE_SIZE,
      }).find((item) => item.id === "anim.slide");
      if (placement) {
        const left = placement.x;
        const top = placement.y;
        const anchor = badgeAnchor(rect, placement.corner);
        const aligned =
          Math.abs(left + BADGE_SIZE / 2 - anchor.x) <= 1 &&
          Math.abs(top + BADGE_SIZE / 2 - anchor.y) <= 1;
        if (aligned) {
          break;
        }
      }
      await nextFrame();
    }
    expect(anim?.playState).toBe("finished");
    expect(placement).toBeTruthy();
    if (placement) {
      expectBadgeOnControl(placement, rect);
    }
  } finally {
    watcher.stop();
    tracker.dispose();
  }
}, 15_000);

test("an infinite animation stops the settle loop after 60 frames", async () => {
  installStyle(`
    @keyframes docent-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
  `);
  mount(`
    <button type="button" id="spin-btn" style="display:block;position:absolute;top:180px;left:180px;width:120px;height:16px;padding:0;border:0;animation:docent-spin 700ms linear infinite;transform-origin:center">Go</button>
  `);
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {},
  });
  try {
    watcher.start();
    await waitForStartup();
    performance.clearMarks();
    performance.clearMeasures();
    document.getElementById("spin-btn")?.setAttribute("data-help", "inf.spin");
    const counts = await waitForStableMeasures(4000);
    expect(counts.scan).toBe(1);
    // 60 frames, plus a few when a late trigger (for example the
    // IntersectionObserver's first callback) restarts the count, as spec 1d.2
    // allows. What matters is that the loop stops.
    expect(counts.position).toBeGreaterThanOrEqual(60);
    expect(counts.position).toBeLessThanOrEqual(70);
    // The loop has stopped. WebKit's IntersectionObserver can still report the
    // spinning button at 0.99 and then 1 on the next frame (rounding of the
    // rotated box), which crosses the 1 threshold twice and repositions twice.
    // A loop still running would add a frame every frame, 30 or more a second.
    const before = measureCounts().position;
    await wait(1000);
    expect(measureCounts().position - before).toBeLessThanOrEqual(6);
    expect(measureCounts().scan).toBe(1);
  } finally {
    watcher.stop();
    tracker.dispose();
  }
}, 15_000);

test("motion events reposition unless the target is docent UI", async () => {
  mount(`
    <button type="button" id="motion-btn" data-help="motion.btn" style="width:40px;height:24px">x</button>
    <div data-docent-ui><span id="ui-bit">ui</span></div>
  `);
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {},
  });
  try {
    watcher.start();
    await waitForStartup();
    const btn = document.getElementById("motion-btn");
    expect(btn).toBeTruthy();
    for (const type of [
      "transitionend",
      "transitioncancel",
      "animationend",
      "animationcancel",
    ]) {
      performance.clearMarks();
      performance.clearMeasures();
      btn?.dispatchEvent(new Event(type, { bubbles: true }));
      await wait(200);
      expect(measureCounts().position).toBe(2);
      expect(measureCounts().scan).toBe(0);
    }
    performance.clearMarks();
    performance.clearMeasures();
    document
      .getElementById("ui-bit")
      ?.dispatchEvent(new Event("animationend", { bubbles: true }));
    await wait(200);
    expect(measureCounts().position).toBe(0);
    expect(measureCounts().scan).toBe(0);
  } finally {
    watcher.stop();
    tracker.dispose();
  }
}, 15_000);

test("nothing runs after stop", async () => {
  installStyle(`
    @keyframes docent-spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
  `);
  mount(`
    <button type="button" id="spin-btn" style="display:block;position:absolute;top:180px;left:180px;width:120px;height:16px;padding:0;border:0;animation:docent-spin 700ms linear infinite;transform-origin:center">Go</button>
  `);
  const tracker = track();
  const watcher = createWatcher({
    tracker,
    measure: true,
    onChange: () => {},
  });
  try {
    watcher.start();
    await waitForStartup();
    performance.clearMarks();
    performance.clearMeasures();
    const btn = document.getElementById("spin-btn");
    btn?.setAttribute("data-help", "stop.spin");
    const started = Date.now();
    while (measureCounts().position < 3 && Date.now() - started < 2000) {
      await nextFrame();
    }
    expect(measureCounts().position).toBeGreaterThanOrEqual(3);
    watcher.stop();
    performance.clearMarks();
    performance.clearMeasures();
    await wait(400);
    expect(measureCounts().position).toBe(0);
    expect(measureCounts().scan).toBe(0);
    for (const type of [
      "transitionend",
      "transitioncancel",
      "animationend",
      "animationcancel",
    ]) {
      btn?.dispatchEvent(new Event(type, { bubbles: true }));
    }
    await nextFrame();
    await nextFrame();
    await wait(100);
    expect(measureCounts().position).toBe(0);
    expect(measureCounts().scan).toBe(0);
  } finally {
    watcher.stop();
    tracker.dispose();
  }
}, 15_000);

test("a control hidden by visibility stays out of the rows after the settle frames", async () => {
  installStyle(".closed-menu { visibility: hidden; }");
  const root = mount(`
    <button type="button" data-help="shown" style="display:block;width:80px;height:24px">Shown</button>
    <div class="closed-menu">
      <button type="button" data-help="menu.item" style="display:block;width:80px;height:24px">Item</button>
    </div>
  `);
  const menu = root.querySelector("div") as HTMLElement;
  const seen: string[][] = [];
  const watcher = createWatcher({
    tracker: createScopeTracker(),
    onChange: (snapshot) => {
      seen.push(snapshot.rows.map((row) => row.id));
    },
  });
  watcher.start();
  try {
    // Every scan is followed by a few position-only frames.
    await wait(200);
    expect(seen).toEqual([["shown"]]);

    window.dispatchEvent(new Event("resize"));
    await wait(100);
    expect(seen).toEqual([["shown"]]);

    menu.classList.remove("closed-menu");
    await expect.poll(() => seen.at(-1)).toEqual(["shown", "menu.item"]);
    menu.classList.add("closed-menu");
    await expect.poll(() => seen.at(-1)).toEqual(["shown"]);
    await wait(200);
    expect(seen.at(-1)).toEqual(["shown"]);
  } finally {
    watcher.stop();
  }
});

test("a control follows its visibility through a transition", async () => {
  installStyle(`
    .drawer { visibility: hidden; transition: visibility 400ms linear; }
    .drawer[data-state="open"] { visibility: visible; }
  `);
  const root = mount(`
    <button type="button" data-help="shown" style="display:block;width:80px;height:24px">Shown</button>
    <div class="drawer" data-state="open">
      <button type="button" data-help="drawer.item" style="display:block;width:80px;height:24px">Item</button>
    </div>
  `);
  const drawer = root.querySelector(".drawer") as HTMLElement;
  const watcher = createWatcher({
    tracker: createScopeTracker(),
    onChange: () => {},
  });
  const ids = () => watcher.current()?.rows.map((row) => row.id);
  watcher.start();
  try {
    await expect.poll(ids).toEqual(["shown", "drawer.item"]);
    // Still visible when the attribute changes, hidden when the transition ends.
    drawer.dataset.state = "closed";
    await wait(600);
    await expect.poll(ids).toEqual(["shown"]);
    drawer.dataset.state = "open";
    await expect.poll(ids).toEqual(["shown", "drawer.item"]);
  } finally {
    watcher.stop();
  }
});
