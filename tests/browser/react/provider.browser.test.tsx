import type { ReactElement } from "react";
import { expect, test } from "vitest";
import { render, renderHook } from "vitest-browser-react";
import {
  getScreenContext,
  highlightById,
} from "../../../packages/ai/src/index.ts";
import type { HelpArticle } from "../../../packages/core/src/types.ts";
import { useHelpContext } from "../../../packages/react/src/context.ts";
import { useHelp } from "../../../packages/react/src/index.ts";
import { css, registry, Shell } from "./helpers.tsx";

const article: HelpArticle = {
  id: "guide.home",
  title: "Home",
  summary: "Shown on /home",
  body: ["Home guide"],
};

function ArticleIds(): ReactElement {
  const { articles } = useHelpContext();
  return (
    <span data-testid="articles">
      {articles.map((item) => item.id).join(",")}
    </span>
  );
}

test("useHelp throws outside a provider", async () => {
  await expect(renderHook(() => useHelp())).rejects.toThrow(
    /useHelp must be used within HelpProvider/,
  );
});

test("useHelp reads the store and translates", async () => {
  const { result, act } = await renderHook(() => useHelp(), {
    wrapper: ({ children }) => (
      <Shell content={registry({ alpha: { title: "Alpha", summary: "A" } })}>
        {children}
      </Shell>
    ),
  });
  expect(result.current.state.open).toBe(false);
  expect(result.current.t("panel.title")).toBe("Help");
  expect(result.current.locale).toBe("en");
  expect(result.current.direction).toBe("ltr");
  await act(() => {
    result.current.toggle();
  });
  expect(result.current.state.open).toBe(true);
  await act(() => {
    result.current.close();
  });
  expect(result.current.state.open).toBe(false);
});

test("onOpenChange fires on transitions and select-topic sends id and count", async () => {
  const opens: boolean[] = [];
  const events: {
    name: string;
    props: Readonly<Record<string, string | number>>;
  }[] = [];
  const screen = await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A control" } })}
      adapter={{
        onOpenChange: (open) => {
          opens.push(open);
        },
        onEvent: (name, props) => {
          events.push({ name, props });
        },
      }}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  expect(opens).toEqual([]);
  await screen.getByRole("button", { name: "Help" }).click();
  await expect.poll(() => opens).toEqual([true]);
  await expect
    .poll(() => document.querySelector("[data-docent-part='row']"))
    .toBeTruthy();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await expect.poll(() => events.length).toBe(1);
  expect(events[0]?.name).toBe("select-topic");
  expect(events[0]?.props).toEqual({ id: "alpha", count: 1 });
  await screen.getByRole("button", { name: "Help" }).click();
  await expect.poll(() => opens).toEqual([true, false]);
});

test("isVisible filters entries and articles, and popstate updates pathname", async () => {
  const screen = await render(
    <Shell
      content={registry({
        alpha: { title: "Alpha", summary: "Shown" },
        beta: { title: "Beta", summary: "Hidden" },
      })}
      articles={[article]}
      adapter={{
        isVisible: (item, context) =>
          context.pathname.endsWith("/home") && item.id !== "beta",
      }}
      prefetch="none"
    >
      <ArticleIds />
      <button type="button" data-help="alpha">
        Alpha control
      </button>
      <button type="button" data-help="beta">
        Beta control
      </button>
    </Shell>,
  );
  window.history.pushState({}, "", "/home");
  window.dispatchEvent(new PopStateEvent("popstate"));
  await expect
    .poll(() => document.querySelector("[data-testid='articles']")?.textContent)
    .toBe("guide.home");
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() =>
      [...document.querySelectorAll("[data-docent-id]")].map((el) =>
        el.getAttribute("data-docent-id"),
      ),
    )
    .toContain("alpha");
  expect(
    [...document.querySelectorAll("[data-docent-id]")].some(
      (el) => el.getAttribute("data-docent-id") === "beta",
    ),
  ).toBe(false);
});

test("adapter.pathname wins over the address bar", async () => {
  await render(
    <Shell
      content={registry({ alpha: { title: "Alpha", summary: "A" } })}
      articles={[article]}
      adapter={{
        pathname: "/home",
        isVisible: (_item, context) => context.pathname === "/home",
      }}
      prefetch="none"
    >
      <ArticleIds />
    </Shell>,
  );
  await expect
    .poll(() => document.querySelector("[data-testid='articles']")?.textContent)
    .toBe("guide.home");
  window.history.pushState({}, "", "/away");
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(document.querySelector("[data-testid='articles']")?.textContent).toBe(
    "guide.home",
  );
});

test("getScreenSnapshot is null until help opens, then highlightById selects the topic", async () => {
  const events: {
    name: string;
    props: Readonly<Record<string, string | number>>;
  }[] = [];
  const content = registry({
    alpha: { title: "Alpha title", summary: "A control" },
  });
  const { result, act } = await renderHook(() => useHelp(), {
    wrapper: ({ children }) => (
      <Shell
        content={content}
        prefetch="none"
        adapter={{
          onEvent: (name, props) => {
            events.push({ name, props });
          },
        }}
      >
        <button type="button" data-help="alpha">
          Alpha control
        </button>
        {children}
      </Shell>
    ),
  });
  expect(result.current.getScreenSnapshot()).toBeNull();
  await act(() => {
    result.current.open();
  });
  await expect
    .poll(() =>
      result.current
        .getScreenSnapshot()
        ?.rows.some((row) => row.kind === "topic" && row.id === "alpha"),
    )
    .toBe(true);
  const snapshot = result.current.getScreenSnapshot();
  if (!snapshot) throw new Error("missing snapshot");
  const context = getScreenContext({
    snapshot,
    lookup: (id) => content.get(id),
  });
  expect(context.controls.map((control) => control.title)).toContain(
    "Alpha title",
  );
  expect(highlightById(result.current, "alpha")).toBe(true);
  expect(events).toEqual([
    { name: "select-topic", props: { id: "alpha", count: 1 } },
  ]);
});
