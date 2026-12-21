/// <reference path="./iife-raw.d.ts" />
import { afterEach, expect, test } from "vitest";
import iifeSource from "../../../packages/core/dist/docent-core.iife.js?raw";
import { registerControl } from "../../../packages/core/src/index.ts";
import { clearFixture, mount } from "./helpers.ts";

interface IifeCore {
  scanControls(): { instances: { id: string }[] };
}

function docentCore(): IifeCore {
  const host = globalThis as { DocentCore?: IifeCore };
  const core = host.DocentCore;
  if (!core) {
    throw new Error("DocentCore did not load.");
  }
  return core;
}

afterEach(() => {
  document.querySelector("script[data-docent-iife]")?.remove();
  // The IIFE declares a global `var`, which browsers won't let tests delete.
  (globalThis as { DocentCore?: IifeCore }).DocentCore = undefined;
  clearFixture();
  document.body.innerHTML = "";
});

test("IIFE scanControls sees a control registered by the module copy", () => {
  const script = document.createElement("script");
  script.dataset.docentIife = "true";
  script.textContent = iifeSource;
  document.head.append(script);

  const root = mount(`<div id="canvas" style="width:80px;height:40px"></div>`);
  const canvas = root.querySelector("#canvas");
  if (!(canvas instanceof HTMLElement)) {
    throw new Error("missing canvas");
  }
  const unregister = registerControl({
    id: "c21",
    element: canvas,
    getRect: () => ({ top: 0, left: 0, width: 80, height: 40 }),
  });

  expect(
    docentCore()
      .scanControls()
      .instances.some((item) => item.id === "c21"),
  ).toBe(true);
  unregister();
  expect(
    docentCore()
      .scanControls()
      .instances.some((item) => item.id === "c21"),
  ).toBe(false);
});
