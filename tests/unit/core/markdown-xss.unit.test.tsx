import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import {
  type Block,
  blocksFromHelp,
  type HelpArticle,
  type Inline,
  safeHref,
} from "../../../packages/core/src/index.ts";
import { markdownChildren } from "../../../packages/dom/src/help-mode/article.ts";
import { patchChildren } from "../../../packages/dom/src/help-mode/patch.ts";
import { ArticleBody } from "../../../packages/react/src/article-body.tsx";

const ALLOWED = new Set([
  "DIV",
  "P",
  "STRONG",
  "CODE",
  "A",
  "UL",
  "OL",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

interface Payload {
  markdown: string;
  text: string;
  /** When set, every anchor must use this href. Otherwise the tree has no anchors. */
  href?: string;
}

const payloads: readonly Payload[] = [
  { markdown: "<script>alert(1)</script>", text: "<script>alert(1)</script>" },
  {
    markdown: "<img src=x onerror=alert(1)>",
    text: "<img src=x onerror=alert(1)>",
  },
  {
    markdown: "<img/src=x onerror=alert(1)>",
    text: "<img/src=x onerror=alert(1)>",
  },
  { markdown: "[click](javascript:alert(1))", text: "click" },
  { markdown: "[click](JAVASCRIPT:alert(1))", text: "click" },
  { markdown: "[click](JaVaScRiPt:alert(1))", text: "click" },
  { markdown: "[click](java\tscript:alert(1))", text: "click" },
  { markdown: "[click](java\nscript:alert(1))", text: "click" },
  { markdown: "[click]( javascript:alert(1))", text: "click" },
  {
    markdown: "[click](data:text/html,<script>alert(1)</script>)",
    text: "click",
  },
  { markdown: "[click](DATA:text/html,x)", text: "click" },
  { markdown: "[click](vbscript:msgbox(1))", text: "click" },
  { markdown: "[click](VBSCRIPT:msgbox(1))", text: "click" },
  { markdown: "[click](VbScRiPt:msgbox(1))", text: "click" },
  { markdown: "[click](&#106;avascript:alert(1))", text: "click" },
  { markdown: "[click](&#x6A;avascript:alert(1))", text: "click" },
  { markdown: "[click](&#X6A;avascript:alert(1))", text: "click" },
  { markdown: "[click](javascript&#58;alert(1))", text: "click" },
  { markdown: "[click](&#0000106;avascript:alert(1))", text: "click" },
  { markdown: "[click](javascript&colon;alert(1))", text: "click" },
  { markdown: "[click](JavaScript&COLON;alert(1))", text: "click" },
  { markdown: "[click](java&Tab;script:alert(1))", text: "click" },
  { markdown: "[click](java&NewLine;script:alert(1))", text: "click" },
  { markdown: "[click](java&#115;cript:alert(1))", text: "click" },
  { markdown: "[click](java&#9;script:alert(1))", text: "click" },
  { markdown: "[click](//evil.example/a)", text: "click" },
  { markdown: "[click](/\\evil.example)", text: "click" },
  { markdown: "[click](\\\\evil.example)", text: "click" },
  { markdown: "[click](/\\evil)", text: "click" },
  { markdown: "[click](\\\\evil)", text: "click" },
  { markdown: "[click](javascript\u0000:alert(1))", text: "click" },
  { markdown: "[click](java\u0001script:alert(1))", text: "click" },
  { markdown: "[click](java\u007fscript:alert(1))", text: "click" },
  {
    markdown: "**see [docs](javascript:alert(1)) and <img onerror=alert(1)>**",
    text: "see docs and <img onerror=alert(1)>",
  },
  {
    markdown: "[<script>alert(1)</script>](https://ok.example/a)",
    text: "<script>alert(1)</script>",
    href: "https://ok.example/a",
  },
  {
    markdown: "[<img src=x onerror=alert(1)>](/docs/a)",
    text: "<img src=x onerror=alert(1)>",
    href: "/docs/a",
  },
  {
    markdown: "**[click <script>alert(1)</script>](vbscript:x)**",
    text: "click <script>alert(1)</script>",
  },
  {
    markdown: "Use <script> and **bold [x](data:text/html,x)**",
    text: "Use <script> and bold x",
  },
  {
    markdown: "[ok](https://ok.example/a?x=&#106;)",
    text: "ok",
    href: "https://ok.example/a?x=&#106;",
  },
];

function article(text: string): HelpArticle {
  return {
    id: "xss",
    title: "XSS",
    summary: "payload",
    body: [text, { heading: text }, { list: [text] }],
  };
}

function walkInlines(nodes: readonly Inline[], links: Inline[]): void {
  for (const node of nodes) {
    if (node.type === "text" || node.type === "code") continue;
    if (node.type === "strong") {
      walkInlines(node.children, links);
      continue;
    }
    if (node.type === "link") {
      links.push(node);
      walkInlines(node.children, links);
      continue;
    }
    throw new Error(`unexpected inline ${JSON.stringify(node)}`);
  }
}

function linksIn(blocks: readonly Block[]): Inline[] {
  const links: Inline[] = [];
  for (const block of blocks) {
    if (block.type === "list") {
      for (const item of block.items) walkInlines(item, links);
      continue;
    }
    walkInlines(block.children, links);
  }
  return links;
}

function assertTree(payload: Payload): void {
  const links = linksIn(blocksFromHelp(article(payload.markdown).body));
  if (!payload.href) {
    expect(links, payload.markdown).toEqual([]);
    return;
  }
  expect(links.length, payload.markdown).toBeGreaterThan(0);
  for (const link of links) {
    if (link.type !== "link") throw new Error("expected a link");
    expect(link.href, payload.markdown).toBe(payload.href);
    const safe = safeHref(link.href);
    if (!safe) throw new Error(`unsafe link kept: ${link.href}`);
    const resolved = new URL(safe.href, "https://a.example/");
    expect(["http:", "https:"], link.href).toContain(resolved.protocol);
  }
}

function assertDom(root: ParentNode, payload: Payload): void {
  const parsed = document.createElement("div");
  parsed.innerHTML = root instanceof Element ? root.innerHTML : "";
  for (const scope of [root, parsed]) {
    const html = scope instanceof Element ? scope.outerHTML : "";
    expect(html.toLowerCase(), payload.markdown).not.toContain("<script");
    expect(html.toLowerCase(), payload.markdown).not.toContain("<img");
    const elements =
      scope instanceof Element
        ? [scope, ...scope.querySelectorAll("*")]
        : [...scope.querySelectorAll("*")];
    for (const el of elements) {
      expect(ALLOWED.has(el.tagName), el.outerHTML).toBe(true);
      for (const name of el.getAttributeNames()) {
        expect(
          name.toLowerCase().startsWith("on"),
          `${name} on ${el.tagName}`,
        ).toBe(false);
      }
      if (el instanceof HTMLAnchorElement) {
        const raw = el.getAttribute("href");
        if (raw === null)
          throw new Error(`anchor without href: ${el.outerHTML}`);
        if (payload.href) expect(raw, payload.markdown).toBe(payload.href);
        const fromAttr = new URL(raw, "https://a.example/");
        const fromProp = new URL(el.href, "https://a.example/");
        expect(["http:", "https:"], raw).toContain(fromAttr.protocol);
        expect(["http:", "https:"], el.href).toContain(fromProp.protocol);
      }
    }
    const anchors = [...scope.querySelectorAll("a")];
    if (payload.href) {
      expect(anchors.length, payload.markdown).toBeGreaterThan(0);
    } else {
      expect(anchors, payload.markdown).toHaveLength(0);
    }
  }
  const text = root.textContent ?? "";
  expect(text.length, payload.markdown).toBeGreaterThan(0);
  expect(text, payload.markdown).toContain(payload.text);
}

async function renderReact(text: string): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<ArticleBody article={article(text)} />);
  });
  return host;
}

function renderDom(text: string): HTMLElement {
  const host = document.createElement("div");
  patchChildren(
    host,
    markdownChildren([text, { heading: text }, { list: [text] }], 3),
  );
  return host;
}

test("markdown, React, and DOM renderers drop active content", async () => {
  expect(payloads.length).toBeGreaterThan(0);
  for (const payload of payloads) {
    assertTree(payload);
    const reactHost = await renderReact(payload.markdown);
    try {
      assertDom(reactHost, payload);
      assertDom(renderDom(payload.markdown), payload);
    } finally {
      reactHost.remove();
    }
  }
});

test("rejected destinations are not anchors", () => {
  const rejected = [
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "data:text/html,x",
    "vbscript:msgbox(1)",
    "//evil.example",
    "/\\evil",
    "\\\\evil",
    "java\u0000script:alert(1)",
    "&#106;avascript:alert(1)",
    "javascript&#58;alert(1)",
    "&#x6A;avascript:alert(1)",
    "java&#9;script:alert(1)",
  ];
  for (const href of rejected) {
    expect(safeHref(href), href).toBeNull();
    const host = renderDom(`[docs](${href})`);
    expect(host.querySelector("a"), href).toBeNull();
    expect(host.textContent, href).toContain("docs");
  }
});
