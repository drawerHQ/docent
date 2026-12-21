import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { registry, Shell } from "./helpers.tsx";

test("closing help removes observers, listeners, and hosts", async () => {
  let observers = 0;
  const listeners = new Map<EventTarget, Map<string, number>>();
  const OriginalMO = window.MutationObserver;
  const OriginalRO = window.ResizeObserver;
  const OriginalIO = window.IntersectionObserver;
  const originalAdd = EventTarget.prototype.addEventListener;
  const originalRemove = EventTarget.prototype.removeEventListener;

  const bump = (
    target: EventTarget,
    type: string,
    capture: boolean,
    delta: number,
  ) => {
    const key = `${type}:${capture ? "capture" : "bubble"}`;
    let counts = listeners.get(target);
    if (!counts) {
      counts = new Map();
      listeners.set(target, counts);
    }
    counts.set(key, (counts.get(key) ?? 0) + delta);
  };
  const captureOf = (
    options: boolean | AddEventListenerOptions | undefined,
  ): boolean =>
    typeof options === "boolean" ? options : Boolean(options?.capture);
  const listenerTotal = (): number => {
    let total = 0;
    const roots = new Set<EventTarget>([document, window]);
    if (window.visualViewport) roots.add(window.visualViewport);
    for (const [target, counts] of listeners) {
      if (!roots.has(target)) continue;
      for (const value of counts.values()) total += value;
    }
    return total;
  };

  window.MutationObserver = class extends OriginalMO {
    constructor(callback: MutationCallback) {
      super(callback);
      observers += 1;
    }
    override disconnect(): void {
      observers -= 1;
      super.disconnect();
    }
  };
  window.ResizeObserver = class extends OriginalRO {
    constructor(callback: ResizeObserverCallback) {
      super(callback);
      observers += 1;
    }
    override disconnect(): void {
      observers -= 1;
      super.disconnect();
    }
  };
  window.IntersectionObserver = class extends OriginalIO {
    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      super(callback, options);
      observers += 1;
    }
    override disconnect(): void {
      observers -= 1;
      super.disconnect();
    }
  };
  EventTarget.prototype.addEventListener = function (
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ) {
    bump(this, type, captureOf(options), 1);
    return originalAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ) {
    bump(this, type, captureOf(options), -1);
    return originalRemove.call(this, type, listener, options);
  };

  try {
    const screen = await render(
      <Shell
        content={registry({ alpha: { title: "Alpha", summary: "A" } })}
        prefetch="none"
      >
        <button type="button" data-help="alpha">
          Alpha
        </button>
      </Shell>,
    );
    const baselineObservers = observers;
    const baselineListeners = listenerTotal();
    await screen.getByRole("button", { name: "Help" }).click();
    await expect
      .poll(() => document.querySelectorAll("[data-docent-host]").length)
      .toBeGreaterThan(0);
    expect(observers).toBeGreaterThan(baselineObservers);
    expect(listenerTotal()).toBeGreaterThan(baselineListeners);
    await screen.getByRole("button", { name: "Close help" }).click();
    await expect
      .poll(() => document.querySelectorAll("[data-docent-host]").length)
      .toBe(0);
    expect(observers).toBe(baselineObservers);
    expect(listenerTotal()).toBe(baselineListeners);
  } finally {
    window.MutationObserver = OriginalMO;
    window.ResizeObserver = OriginalRO;
    window.IntersectionObserver = OriginalIO;
    EventTarget.prototype.addEventListener = originalAdd;
    EventTarget.prototype.removeEventListener = originalRemove;
  }
});
