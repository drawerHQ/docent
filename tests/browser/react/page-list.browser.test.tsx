import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { css, Shell } from "./helpers.tsx";

const account: HelpArticle = {
  id: "guide.account",
  title: "Account guide",
  summary: "How accounts work",
  body: ["Account details."],
};

function page() {
  return (
    <>
      <button type="button" id="alpha" data-help="alpha">
        Alpha control
      </button>
      <button type="button" id="account" data-help="global.menu">
        Account control
      </button>
    </>
  );
}

test("nested rows are indented and groups are headings at their depth", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        screen: { title: "Workspace", summary: "Top", level: "screen" },
        section: {
          title: "Section",
          summary: "Mid",
          level: "section",
          parent: "screen",
        },
        alpha: { title: "Alpha", summary: "Control", parent: "section" },
      })}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(
      () => document.querySelector("[data-docent-part='group']")?.tagName ?? "",
    )
    .toBe("H2");
  const groups = [...document.querySelectorAll("[data-docent-part='group']")];
  expect(groups.map((group) => group.textContent).sort()).toEqual([
    "Section",
    "Workspace",
  ]);
  for (const group of groups) {
    const depth = Number(group.getAttribute("data-docent-depth"));
    const headings = ["H2", "H3", "H4", "H5", "H6"];
    expect(group.tagName).toBe(headings[depth]);
  }
  const row = document.querySelector(
    "[data-docent-part='row'][data-docent-id='alpha']",
  );
  expect(row?.getAttribute("data-docent-depth")).toBe("1");
  expect(row instanceof HTMLElement && row.style.paddingInlineStart).toBe(
    "16px",
  );
});

test("global topics stay folded until opened, and the fold survives close", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: { title: "Alpha", summary: "On the page" },
        "global.menu": { title: "Account", summary: "Header" },
      })}
      prefetch="none"
    >
      {page()}
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  const fold = () =>
    document.querySelector("[data-docent-action='global-fold']");
  await expect.poll(() => fold()?.getAttribute("aria-expanded")).toBe("false");
  expect(fold()?.textContent).toBe("Header and global controls");
  expect(
    document.querySelector(
      "[data-docent-part='panel'] [data-docent-id='global.menu']",
    ),
  ).toBeNull();
  await css("[data-docent-action='global-fold']").click();
  await expect.poll(() => fold()?.getAttribute("aria-expanded")).toBe("true");
  expect(
    document.querySelector(
      "[data-docent-part='panel'] [data-docent-id='global.menu']",
    ),
  ).toBeTruthy();
  await screen.getByRole("button", { name: "Close help" }).click();
  await screen.getByRole("button", { name: "Help" }).click();
  await expect.poll(() => fold()?.getAttribute("aria-expanded")).toBe("true");
});

test("a badge click expands the global fold and scrolls the row into view", async () => {
  const calls: { id: string | null; block: string | undefined }[] = [];
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (
    this: Element,
    arg?: boolean | ScrollIntoViewOptions,
  ) {
    const options = typeof arg === "object" && arg !== null ? arg : undefined;
    calls.push({
      id: this.getAttribute("data-docent-id"),
      block: options?.block,
    });
  };
  try {
    const screen = await render(
      <Shell
        content={defineHelp({
          alpha: { title: "Alpha", summary: "On the page" },
          "global.menu": { title: "Account", summary: "Header" },
        })}
        prefetch="none"
      >
        {page()}
      </Shell>,
    );
    await screen.getByRole("button", { name: "Help" }).click();
    await expect
      .poll(() => document.querySelector("[data-docent-action='global-fold']"))
      .toBeTruthy();
    await css(
      "[data-docent-part='badge'][data-docent-id='global.menu']",
    ).click();
    await expect
      .poll(() =>
        calls.some(
          (call) => call.id === "global.menu" && call.block === "nearest",
        ),
      )
      .toBe(true);
    expect(
      document
        .querySelector("[data-docent-action='global-fold']")
        ?.getAttribute("aria-expanded"),
    ).toBe("true");
  } finally {
    Element.prototype.scrollIntoView = original;
  }
});

test("an entry with items expands into titles and summaries", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: {
          title: "Alpha",
          summary: "Menu",
          items: [{ title: "Sign out", summary: "Leave the app" }],
        },
      })}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-action='toggle-items']"))
    .toBeTruthy();
  expect(document.querySelector("[data-docent-part='items']")).toBeNull();
  await css("[data-docent-action='toggle-items']").click();
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='item-title']")?.textContent,
    )
    .toBe("Sign out");
  expect(
    document.querySelector("[data-docent-part='item-summary']")?.textContent,
  ).toBe("Leave the app");
});

test("a selected topic shows its description as markdown", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: {
          title: "Alpha",
          summary: "Control",
          description: "Use **Account** to switch.",
        },
      })}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='description'] strong")
          ?.textContent,
    )
    .toBe("Account");
});

test("Read the guide opens the article in the Guides tab", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: {
          title: "Alpha",
          summary: "Control",
          article: "guide.account",
        },
      })}
      articles={[account]}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await expect
    .poll(() => document.querySelector("[data-docent-action='read-guide']"))
    .toBeTruthy();
  await css("[data-docent-action='read-guide']").click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-tab='guides']")
        ?.getAttribute("aria-selected"),
    )
    .toBe("true");
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='article'] h3")?.textContent,
    )
    .toBe("Account guide");
});

test("a guide URL opens in a new tab, and an unsafe URL stays text", async () => {
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: {
          title: "Alpha",
          summary: "Control",
          article: "https://example.com/help",
        },
        beta: {
          title: "Beta",
          summary: "Other",
          article: "javascript:alert(1)",
        },
      })}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
      <button type="button" data-help="beta">
        Beta control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await expect
    .poll(() =>
      document
        .querySelector("[data-docent-action='read-guide']")
        ?.getAttribute("href"),
    )
    .toBe("https://example.com/help");
  const external = document.querySelector("[data-docent-action='read-guide']");
  expect(external?.getAttribute("target")).toBe("_blank");
  expect(external?.getAttribute("rel")).toBe("noopener noreferrer");
  await css("[data-docent-part='row'][data-docent-id='beta']").click();
  await expect
    .poll(() => betaGuide()?.textContent ?? "")
    .toContain("Read the guide");
  expect(betaGuide()?.querySelector("a")).toBeNull();
  expect(document.querySelector("a[href^='javascript:']")).toBeNull();
});

function betaGuide(): Element | null {
  return (
    document.querySelector("[data-docent-part='row'][data-docent-id='beta']")
      ?.parentElement ?? null
  );
}

test("an internal guide URL navigates through the adapter", async () => {
  const hrefs: string[] = [];
  const screen = await render(
    <Shell
      content={defineHelp({
        alpha: {
          title: "Alpha",
          summary: "Control",
          article: "/settings/profile",
        },
      })}
      adapter={{ navigate: (href) => hrefs.push(href) }}
      prefetch="none"
    >
      <button type="button" data-help="alpha">
        Alpha control
      </button>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await css("[data-docent-part='row'][data-docent-id='alpha']").click();
  await expect
    .poll(() => document.querySelector("a[data-docent-navigate='internal']"))
    .toBeTruthy();
  await css("a[data-docent-navigate='internal']").click();
  await expect.poll(() => hrefs).toEqual(["/settings/profile"]);
});

test("an empty page lists the route's articles as guides", async () => {
  const settings: HelpArticle = {
    id: "guide.settings",
    title: "Settings guide",
    summary: "For this page",
    routes: ["/settings"],
    body: ["Settings body."],
  };
  const screen = await render(
    <Shell
      content={defineHelp({
        unused: { title: "Unused", summary: "Not on the page" },
      })}
      articles={[settings]}
      adapter={{ pathname: "/settings" }}
      prefetch="none"
    >
      <p>No tags</p>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(
      () => document.querySelector("[data-docent-part='empty']")?.textContent,
    )
    .toBe("No help for this page yet.");
  await screen.getByRole("button", { name: "Settings guide" }).click();
  await expect
    .poll(
      () =>
        document.querySelector("[data-docent-part='article']")?.textContent ??
        "",
    )
    .toContain("Settings body.");
});
