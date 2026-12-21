import { defineHelp } from "@drawerhq/docent-core";
import { afterEach, expect, test } from "vitest";
import {
  createHelp,
  defineElements,
  type Help,
} from "../../../packages/dom/src/index.ts";

const original = window.matchMedia;
const helps: Help[] = [];
const nodes: HTMLElement[] = [];

afterEach(() => {
  window.matchMedia = original;
  for (const help of helps) help.destroy();
  helps.length = 0;
  for (const node of nodes) node.remove();
  nodes.length = 0;
});

function fakeNarrowQuery(): { setMatches: (next: boolean) => void } {
  let matches = false;
  const listeners = new Set<EventListenerOrEventListenerObject>();
  window.matchMedia = (query: string) => {
    if (query !== "(max-width: 767px)") return original(query);
    return {
      get matches() {
        return matches;
      },
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: (
        _type: string,
        listener: EventListenerOrEventListenerObject,
      ) => {
        listeners.add(listener);
      },
      removeEventListener: (
        _type: string,
        listener: EventListenerOrEventListenerObject,
      ) => {
        listeners.delete(listener);
      },
      dispatchEvent: () => false,
    } as MediaQueryList;
  };
  return {
    setMatches(next) {
      matches = next;
      const event = new Event("change");
      for (const listener of listeners) {
        if (typeof listener === "function") listener(event);
        else listener.handleEvent(event);
      }
    },
  };
}

function mount(prefix: string): Help {
  const help = createHelp({
    content: defineHelp({ alpha: { title: "Alpha", summary: "A control" } }),
    prefetch: "none",
  });
  helps.push(help);
  defineElements(help, { prefix });
  const panel = document.createElement(`${prefix}-panel`);
  document.body.append(panel);
  nodes.push(panel);
  return help;
}

test("a resize changes the mode until setMode is called", () => {
  const query = fakeNarrowQuery();
  const help = mount("mode-a");
  expect(help.store.getState().mode).toBe("docked");
  query.setMatches(true);
  expect(help.store.getState().mode).toBe("sheet");
});

test("setMode stops a later resize from changing the mode", () => {
  const query = fakeNarrowQuery();
  const help = mount("mode-b");
  help.setMode("floating");
  query.setMatches(true);
  expect(help.store.getState().mode).toBe("floating");
});
