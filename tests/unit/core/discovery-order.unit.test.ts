import { expect, test } from "vitest";
import {
  registerControl,
  scanControls,
} from "../../../packages/core/src/discovery.ts";

function withVisibility(run: () => void): void {
  const previous = Element.prototype.checkVisibility;
  Element.prototype.checkVisibility = () => true;
  document.body.replaceChildren();
  try {
    run();
  } finally {
    Element.prototype.checkVisibility = previous;
    document.body.replaceChildren();
  }
}

function button(id: string): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("data-help", id);
  return el;
}

test("open shadow candidates keep the host's composed position", () => {
  withVisibility(() => {
    const host = document.createElement("div");
    document.body.append(button("before"), host, button("after"));
    host.attachShadow({
      mode: "open",
    }).innerHTML = `<button type="button" data-help="inside">In</button>`;
    expect(
      scanControls(document.body).instances.map((item) => item.id),
    ).toEqual(["before", "inside", "after"]);

    document.body.replaceChildren();
    const outer = document.createElement("div");
    document.body.append(button("lead"), outer, button("tail"));
    const outerShadow = outer.attachShadow({ mode: "open" });
    const inner = document.createElement("div");
    outerShadow.append(button("mid"), inner, button("end"));
    inner.attachShadow({
      mode: "open",
    }).innerHTML = `<button type="button" data-help="nested">N</button>`;
    expect(
      scanControls(document.body).instances.map((item) => item.id),
    ).toEqual(["lead", "mid", "nested", "end", "tail"]);

    document.body.replaceChildren();
    const slotHost = document.createElement("div");
    document.body.append(button("pre"), slotHost, button("post"));
    slotHost.attachShadow({
      mode: "open",
    }).innerHTML = `<slot></slot><button type="button" data-help="shadow">S</button>`;
    slotHost.append(button("slotted"));
    const ids = scanControls(document.body).instances.map((item) => item.id);
    expect(ids).toEqual(["pre", "slotted", "shadow", "post"]);
    expect(ids.filter((id) => id === "slotted")).toHaveLength(1);
  });
});

test("a shadow control before a slot stays before the slotted control", () => {
  withVisibility(() => {
    const host = document.createElement("div");
    document.body.append(button("before"), host);
    const shadow = host.attachShadow({ mode: "open" });
    const slot = document.createElement("slot");
    shadow.append(button("early"), slot, button("after"));
    host.append(button("slotted"));
    expect(
      scanControls(document.body).instances.map((item) => item.id),
    ).toEqual(["before", "early", "slotted", "after"]);
  });
});

test("a registered control keeps its element's document position", () => {
  withVisibility(() => {
    const map = document.createElement("canvas");
    document.body.append(button("toolbar"), map, button("sidebar"));
    const unregister = registerControl({
      id: "map.pin",
      element: map,
      getRect: () => ({ top: 0, left: 0, width: 20, height: 20 }),
    });
    try {
      expect(
        scanControls(document.body).instances.map((item) => item.id),
      ).toEqual(["toolbar", "map.pin", "sidebar"]);
    } finally {
      unregister();
    }
  });
});
