import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { helpModeLoadCount } from "../../../packages/react/src/load.ts";
import { css, registry, Shell } from "./helpers.tsx";

const content = registry({ alpha: { title: "Alpha", summary: "A" } });

test("shells render nothing until the first open", async () => {
  await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha
      </button>
    </Shell>,
  );
  expect(document.querySelector("[data-docent-part='panel']")).toBeNull();
  expect(document.querySelector("[data-docent-part='badge']")).toBeNull();
  expect(document.querySelector("[data-docent-host]")).toBeNull();
});

test("idle prefetch waits for requestIdleCallback", async () => {
  const queued: IdleRequestCallback[] = [];
  const originalIdle = window.requestIdleCallback;
  const originalCancel = window.cancelIdleCallback;
  window.requestIdleCallback = (cb) => {
    queued.push(cb);
    return 1;
  };
  window.cancelIdleCallback = () => {};
  const before = helpModeLoadCount();
  try {
    await render(
      <Shell content={content} prefetch="idle">
        <button type="button" data-help="alpha">
          Alpha
        </button>
      </Shell>,
    );
    expect(queued.length).toBeGreaterThan(0);
    expect(helpModeLoadCount()).toBe(before);
    const callback = queued.at(-1);
    if (!callback) throw new Error("missing idle callback");
    callback({ didTimeout: false, timeRemaining: () => 1 });
    expect(helpModeLoadCount()).toBe(before + 1);
    expect(document.querySelector("[data-docent-part='panel']")).toBeNull();
  } finally {
    window.requestIdleCallback = originalIdle;
    window.cancelIdleCallback = originalCancel;
  }
});

test("hover prefetch loads on focus and not before", async () => {
  const before = helpModeLoadCount();
  await render(
    <Shell content={content} prefetch="hover">
      <button type="button" data-help="alpha">
        Alpha
      </button>
    </Shell>,
  );
  expect(helpModeLoadCount()).toBe(before);
  await css("[data-docent-part='button']").focus();
  // The focus event can arrive after the driver call returns when several
  // browsers run at once, so wait for the load instead of reading it once.
  await expect.poll(() => helpModeLoadCount()).toBe(before + 1);
});

test("hover prefetch loads on pointer enter", async () => {
  const before = helpModeLoadCount();
  await render(
    <Shell content={content} prefetch="hover">
      <button type="button" data-help="alpha">
        Alpha
      </button>
    </Shell>,
  );
  await css("[data-docent-part='button']").hover();
  await expect.poll(() => helpModeLoadCount()).toBe(before + 1);
  expect(document.querySelector("[data-docent-part='panel']")).toBeNull();
});

test("none loads only when help is opened", async () => {
  const before = helpModeLoadCount();
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="alpha">
        Alpha
      </button>
    </Shell>,
  );
  expect(helpModeLoadCount()).toBe(before);
  await screen.getByRole("button", { name: "Help" }).click();
  // Panel and overlay each ask for the module. The promise itself is shared.
  await expect.poll(() => helpModeLoadCount()).toBe(before + 2);
  await expect
    .poll(() => document.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  await screen.getByRole("button", { name: "Close help" }).click();
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='panel']"))
    .toBeTruthy();
  expect(helpModeLoadCount()).toBe(before + 4);
});
