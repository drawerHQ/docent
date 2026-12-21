import { defineHelp, type HelpArticle } from "@drawerhq/docent-core";
import type { ReactNode } from "react";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { ArticleBody } from "../../../packages/react/src/guides.ts";
import { HelpProvider } from "../../../packages/react/src/index.ts";

const article: HelpArticle = {
  id: "guide.all",
  title: "All blocks",
  summary: "Every token",
  body: [
    "A paragraph with **bold**, `code`, and [docs](https://example.com/docs).",
    { heading: "Heading" },
    { list: ["bullet"] },
    { steps: ["step"] },
    "See [inside](/next), [bad](javascript:alert(1)), <script>alert(1)</script>, and [data](data:text/html,hi).",
  ],
};

test("ArticleBody renders every block and token, and unsafe urls stay text", async () => {
  await render(<ArticleBody article={article} />);
  expect(document.querySelector("p")?.textContent).toContain("A paragraph");
  expect(document.querySelector("strong")?.textContent).toBe("bold");
  expect(document.querySelector("code")?.textContent).toBe("code");
  const external = document.querySelector("a[href='https://example.com/docs']");
  expect(external?.getAttribute("target")).toBe("_blank");
  expect(external?.getAttribute("rel")).toBe("noopener noreferrer");
  expect(document.querySelector("h3")?.textContent).toBe("Heading");
  expect(document.querySelector("ul li")?.textContent).toBe("bullet");
  expect(document.querySelector("ol li")?.textContent).toBe("step");
  const internal = document.querySelector("a[href='/next']");
  expect(internal?.getAttribute("data-docent-navigate")).toBe("internal");
  expect(document.querySelector("a[href^='javascript:']")).toBeNull();
  expect(document.querySelector("a[href^='data:']")).toBeNull();
  const root = document.querySelector("[data-docent-part='article-body']");
  expect(root?.querySelector("script")).toBeNull();
  expect(root?.textContent).toContain("<script>alert(1)</script>");
  expect(root?.textContent).toContain("bad");
  expect(root?.textContent).toContain("data");
});

test("a backslash url stays text and a foreign host is an external link", async () => {
  const tricky: HelpArticle = {
    id: "guide.tricky",
    title: "Tricky",
    summary: "Hosts",
    body: ["See [gone](/\\evil.example) and [out](https:evil.example)."],
  };
  await render(<ArticleBody article={tricky} />);
  const root = document.querySelector("[data-docent-part='article-body']");
  if (!(root instanceof HTMLElement)) throw new Error("missing article body");
  const anchors = [...root.querySelectorAll("a")];
  expect(anchors).toHaveLength(1);
  expect(anchors[0]?.textContent).toBe("out");
  expect(anchors[0]?.getAttribute("href")).toBe("https:evil.example");
  expect(anchors[0]?.getAttribute("rel")).toBe("noopener noreferrer");
  expect(anchors[0]?.getAttribute("target")).toBe("_blank");
  expect(anchors[0]?.hasAttribute("data-docent-navigate")).toBe(false);
  expect(root.textContent).toContain("gone");
});

test("headingLevel chooses the heading tag", async () => {
  await render(<ArticleBody article={article} headingLevel={2} />);
  expect(document.querySelector("h2")?.textContent).toBe("Heading");
  expect(document.querySelector("h3")).toBeNull();
});

test("components replace link, code, and strong", async () => {
  await render(
    <ArticleBody
      article={article}
      components={{
        Link: ({ href, children, external }) => (
          <a
            data-docent-part="custom-link"
            data-external={external ? "true" : "false"}
            href={href}
          >
            {children}
          </a>
        ),
        Code: ({ children }) => (
          <code data-docent-part="custom-code">{children}</code>
        ),
        Strong: ({ children }) => (
          <strong data-docent-part="custom-strong">{children}</strong>
        ),
      }}
    />,
  );
  expect(
    document.querySelector("[data-docent-part='custom-strong']")?.textContent,
  ).toBe("bold");
  expect(
    document.querySelector("[data-docent-part='custom-code']")?.textContent,
  ).toBe("code");
  const docs = document.querySelector(
    "[data-docent-part='custom-link'][href='https://example.com/docs']",
  );
  expect(docs?.getAttribute("data-external")).toBe("true");
  const inside = document.querySelector(
    "[data-docent-part='custom-link'][href='/next']",
  );
  expect(inside?.getAttribute("data-external")).toBe("false");
});

test("an internal link uses adapter.Link", async () => {
  function Link({
    href,
    children,
  }: {
    href: string;
    children?: ReactNode;
  }): ReactNode {
    return (
      <a data-docent-part="adapter-link" href={href}>
        {children}
      </a>
    );
  }
  await render(
    <HelpProvider content={defineHelp({})} adapter={{ Link }}>
      <ArticleBody article={article} />
    </HelpProvider>,
  );
  expect(
    document
      .querySelector("[data-docent-part='adapter-link']")
      ?.getAttribute("href"),
  ).toBe("/next");
  expect(
    document
      .querySelector("a[href='https://example.com/docs']")
      ?.getAttribute("target"),
  ).toBe("_blank");
});

test("an internal click calls navigate, and a modifier click does not", async () => {
  const hrefs: string[] = [];
  await render(
    <HelpProvider
      content={defineHelp({})}
      adapter={{ navigate: (href) => hrefs.push(href) }}
    >
      <ArticleBody article={article} />
    </HelpProvider>,
  );
  const internal = document.querySelector("a[href='/next']");
  if (!(internal instanceof HTMLAnchorElement)) {
    throw new Error("missing internal link");
  }
  // Keep the browser from following the link, so the test frame never
  // navigates: on Linux, Meta+click is an ordinary click, not "open in a new
  // tab". ArticleBody decides from the modifier keys, not defaultPrevented.
  internal.addEventListener("click", (event) => event.preventDefault(), true);
  const link = page.elementLocator(internal);
  await link.click({ modifiers: ["Meta"] });
  expect(hrefs).toEqual([]);
  await link.click();
  expect(hrefs).toEqual(["/next"]);
});
