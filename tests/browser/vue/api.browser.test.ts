import { defineHelp } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-vue";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import {
  createDocent,
  type DocentApi,
  DocentButton,
  useDocent,
} from "../../../packages/vue/src/index.ts";
import { vueRouterAdapter } from "../../../packages/vue/src/router.ts";

const content = defineHelp({
  demo: { title: "Demo", summary: "A demo control" },
});

function plugin() {
  return createDocent({ content, articles: [] });
}

let childState: DocentApi["state"] | undefined;

const Child = defineComponent({
  name: "Child",
  setup() {
    const api = useDocent();
    childState = api.state;
    return () =>
      h("span", { "data-testid": "child-open" }, String(api.state.open));
  },
});

const Parent = defineComponent({
  name: "Parent",
  setup() {
    const api = useDocent();
    const show = ref(true);
    return () =>
      h("div", [
        show.value ? h(Child) : null,
        h(
          "button",
          {
            "data-testid": "hide",
            type: "button",
            onClick: () => {
              show.value = false;
            },
          },
          "hide",
        ),
        h(
          "button",
          {
            "data-testid": "toggle",
            type: "button",
            onClick: () => {
              api.toggle();
            },
          },
          "toggle",
        ),
        h("span", { "data-testid": "parent-open" }, String(api.state.open)),
      ]);
  },
});

const ButtonHost = defineComponent({
  name: "ButtonHost",
  setup() {
    return () => h(DocentButton, null, () => "Help");
  },
});

const Bare = defineComponent({
  name: "Bare",
  setup() {
    useDocent();
    return () => h("div");
  },
});

test("useDocent throws outside createDocent", async () => {
  await expect(render(Bare)).rejects.toThrow(/createDocent/);
});

test("useDocent state follows toggle", async () => {
  const screen = await render(Parent, { global: { plugins: [plugin()] } });
  expect(screen.getByTestId("parent-open").element().textContent).toBe("false");
  await screen.getByTestId("toggle").click();
  expect(screen.getByTestId("parent-open").element().textContent).toBe("true");
});

test("DocentButton renders a Help button", async () => {
  const screen = await render(ButtonHost, { global: { plugins: [plugin()] } });
  expect(screen.getByRole("button", { name: "Help" }).element()).toBeTruthy();
});

test("useDocent unsubscribes when the component unmounts", async () => {
  const screen = await render(Parent, { global: { plugins: [plugin()] } });
  await screen.getByTestId("toggle").click();
  expect(childState?.open).toBe(true);
  await screen.getByTestId("hide").click();
  await screen.getByTestId("toggle").click();
  expect(screen.getByTestId("parent-open").element().textContent).toBe("false");
  expect(childState?.open).toBe(true);
});

test("vueRouterAdapter updates pathname and calls push", async () => {
  const Home = defineComponent({ setup: () => () => h("div") });
  const Next = defineComponent({ setup: () => () => h("div") });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: Home },
      { path: "/next", component: Next },
    ],
  });
  await router.push("/");
  await router.isReady();
  const calls: string[] = [];
  const push = router.push.bind(router);
  let pending: Promise<unknown> = Promise.resolve();
  router.push = ((to: string) => {
    calls.push(to);
    pending = Promise.resolve(push(to));
    return pending;
  }) as typeof router.push;
  const adapter = vueRouterAdapter(router);
  const navigate = adapter.navigate;
  if (!navigate) throw new Error("missing navigate");
  expect(adapter.pathname).toBe("/");
  navigate("/next");
  expect(calls).toEqual(["/next"]);
  expect(adapter.pathname).toBe("/next");
  await pending;
  expect(router.currentRoute.value.path).toBe("/next");
  expect(adapter.pathname).toBe("/next");
});

test("vueRouterAdapter.subscribe fires after each navigation and unsubscribes", async () => {
  const View = defineComponent({ setup: () => () => h("div") });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: View },
      { path: "/a", component: View },
      { path: "/b", component: View },
    ],
  });
  await router.push("/");
  await router.isReady();
  const adapter = vueRouterAdapter(router);
  const subscribe = adapter.subscribe;
  if (!subscribe) throw new Error("missing subscribe");
  const seen: string[] = [];
  const off = subscribe(() => seen.push(adapter.pathname ?? ""));
  await router.push("/a");
  expect(seen).toEqual(["/a"]);
  off();
  await router.push("/b");
  expect(seen).toEqual(["/a"]);
});
