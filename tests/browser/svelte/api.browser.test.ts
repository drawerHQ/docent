import { expect, test } from "vitest";
import { render } from "vitest-browser-svelte";
import { sveltekitAdapter } from "../../../packages/svelte/src/kit.ts";
import Bare from "./Bare.svelte";
import ButtonHost from "./ButtonHost.svelte";
import { childState } from "./capture.ts";
import Root from "./Root.svelte";

test("getDocent throws outside setDocent", async () => {
  await expect(render(Bare)).rejects.toThrow("getDocent() outside setDocent()");
});

test("getDocent state follows toggle", async () => {
  const screen = await render(Root);
  expect(screen.getByTestId("parent-open").element().textContent).toBe("false");
  await screen.getByTestId("toggle").click();
  expect(screen.getByTestId("parent-open").element().textContent).toBe("true");
});

test("DocentButton renders a Help button", async () => {
  const screen = await render(ButtonHost);
  expect(screen.getByRole("button", { name: "Help" }).element()).toBeTruthy();
});

test("getDocent unsubscribes when the component unmounts", async () => {
  const screen = await render(Root, { show: true });
  await screen.getByTestId("toggle").click();
  expect(childState?.open).toBe(true);
  await screen.rerender({ show: false });
  await screen.getByTestId("toggle").click();
  expect(screen.getByTestId("parent-open").element().textContent).toBe("false");
  expect(childState?.open).toBe(true);
});

test("sveltekitAdapter updates pathname and calls goto", async () => {
  let pathname = "/";
  const calls: string[] = [];
  const navigation = {
    page: {
      url: {
        get pathname() {
          return pathname;
        },
      },
    },
    goto(href: string) {
      calls.push(href);
      pathname = new URL(href, "https://local").pathname;
    },
  };
  const adapter = sveltekitAdapter(navigation);
  const navigate = adapter.navigate;
  if (!navigate) throw new Error("missing navigate");
  expect(adapter.pathname).toBe("/");
  navigate("/next");
  expect(calls).toEqual(["/next"]);
  expect(adapter.pathname).toBe("/next");
  await Promise.resolve();
  expect(adapter.pathname).toBe("/next");
  expect(pathname).toBe("/next");
});

test("sveltekitAdapter.subscribe passes the listener to afterNavigate", () => {
  let pathname = "/";
  const callbacks: (() => void)[] = [];
  const adapter = sveltekitAdapter({
    page: {
      url: {
        get pathname() {
          return pathname;
        },
      },
    },
    goto() {},
    afterNavigate(callback) {
      callbacks.push(callback);
    },
  });
  const subscribe = adapter.subscribe;
  if (!subscribe) throw new Error("missing subscribe");
  const seen: string[] = [];
  const off = subscribe(() => seen.push(adapter.pathname ?? ""));
  expect(callbacks).toHaveLength(1);
  pathname = "/next";
  for (const callback of callbacks) callback();
  expect(seen).toEqual(["/next"]);
  expect(off).toBeTypeOf("function");
});
