import { expect, test } from "vitest";
import {
  blocksFromHelp,
  parseInline,
  parseMarkdown,
  plainText,
  safeHref,
} from "../../../packages/core/src/index.ts";

const rejected = [
  "javascript:alert(1)",
  "JAVASCRIPT:x",
  "java\tscript:x",
  " javascript:x",
  "data:text/html,x",
  "vbscript:x",
  "//evil.example",
  "https://ok.example\n",
  "/\\evil.example",
  "\\\\evil.example",
  "/\\\\evil.example",
];

const allowed: { href: string; external: boolean }[] = [
  { href: "https://ok.example/a", external: true },
  { href: "http://ok.example/a", external: true },
  { href: "HTTPS://ok.example/a", external: true },
  { href: "/docs/a", external: false },
  { href: "docs/a", external: false },
  { href: "#part", external: false },
  { href: "?q=1", external: false },
  { href: "https:evil.example", external: true },
  { href: "http:evil.example", external: true },
];

test("inline markers nest only as far as the subset allows", () => {
  expect(parseInline("**use `id`**")).toEqual([
    {
      type: "strong",
      children: [
        { type: "text", value: "use " },
        { type: "code", value: "id" },
      ],
    },
  ]);
  expect(parseInline("[**docs**](https://ok.example/a)")).toEqual([
    {
      type: "link",
      href: "https://ok.example/a",
      external: true,
      children: [
        { type: "strong", children: [{ type: "text", value: "docs" }] },
      ],
    },
  ]);
  expect(parseInline("**see [docs](/docs/a)**")).toEqual([
    {
      type: "strong",
      children: [
        { type: "text", value: "see " },
        {
          type: "link",
          href: "/docs/a",
          external: false,
          children: [{ type: "text", value: "docs" }],
        },
      ],
    },
  ]);
  expect(parseInline("`**not bold**`")).toEqual([
    { type: "code", value: "**not bold**" },
  ]);
  expect(parseInline("**a **b** c**")).toEqual([
    { type: "strong", children: [{ type: "text", value: "a " }] },
    { type: "text", value: "b" },
    { type: "strong", children: [{ type: "text", value: " c" }] },
  ]);
  const nested = parseInline(
    "[a [b](https://ok.example/b)](https://ok.example/a)",
  );
  expect(
    nested.some(
      (token) =>
        token.type === "link" &&
        token.children.some((child) => child.type === "link"),
    ),
  ).toBe(false);
});

test("unclosed or empty markers stay literal and escapes become the character", () => {
  expect(parseInline("**hello")).toEqual([{ type: "text", value: "**hello" }]);
  expect(parseInline("`hello")).toEqual([{ type: "text", value: "`hello" }]);
  expect(parseInline("[hello]")).toEqual([{ type: "text", value: "[hello]" }]);
  expect(parseInline("[hello](https://ok.example")).toEqual([
    { type: "text", value: "[hello](https://ok.example" },
  ]);
  expect(parseInline("****")).toEqual([{ type: "text", value: "****" }]);
  expect(parseInline("``")).toEqual([{ type: "text", value: "``" }]);
  expect(parseInline("[](https://ok.example/a)")).toEqual([
    { type: "text", value: "[](https://ok.example/a)" },
  ]);
  expect(parseInline("\\* \\` \\[ \\] \\( \\) \\\\")).toEqual([
    { type: "text", value: "* ` [ ] ( ) \\" },
  ]);
  expect(parseInline("a\\*b")).toEqual([{ type: "text", value: "a*b" }]);
  expect(parseInline("\\[not](https://ok.example/a)")).toEqual([
    { type: "text", value: "[not](https://ok.example/a)" },
  ]);
});

test("angle brackets and ampersands stay text, including a script tag", () => {
  expect(parseInline("<script>alert(1)</script>")).toEqual([
    { type: "text", value: "<script>alert(1)</script>" },
  ]);
  expect(parseInline("a < b & c > d")).toEqual([
    { type: "text", value: "a < b & c > d" },
  ]);
  expect(parseMarkdown("Use <script> and **bold**")).toEqual([
    {
      type: "paragraph",
      children: [
        { type: "text", value: "Use <script> and " },
        { type: "strong", children: [{ type: "text", value: "bold" }] },
      ],
    },
  ]);
});

test("safeHref rejects unsafe urls and keeps the original text of allowed ones", () => {
  for (const href of rejected) {
    expect(safeHref(href)).toBeNull();
    expect(parseInline(`[docs](${href})`)).toEqual([
      { type: "text", value: "docs" },
    ]);
  }
  expect(parseInline("[**docs**](javascript:alert(1))")).toEqual([
    { type: "strong", children: [{ type: "text", value: "docs" }] },
  ]);
  for (const link of allowed) {
    expect(safeHref(link.href)).toEqual(link);
    expect(parseInline(`[docs](${link.href})`)).toEqual([
      {
        type: "link",
        href: link.href,
        external: link.external,
        children: [{ type: "text", value: "docs" }],
      },
    ]);
  }
});

test("paragraphs join single newlines and lists end on a blank or other line", () => {
  expect(parseMarkdown("")).toEqual([]);
  expect(parseMarkdown("\n\n")).toEqual([]);
  expect(parseMarkdown("Hello\nworld")).toEqual([
    { type: "paragraph", children: [{ type: "text", value: "Hello world" }] },
  ]);
  expect(parseMarkdown("See **the\ndocs**")).toEqual([
    {
      type: "paragraph",
      children: [
        { type: "text", value: "See " },
        { type: "strong", children: [{ type: "text", value: "the docs" }] },
      ],
    },
  ]);
  expect(parseMarkdown("Hello\n\n\nworld")).toEqual([
    { type: "paragraph", children: [{ type: "text", value: "Hello" }] },
    { type: "paragraph", children: [{ type: "text", value: "world" }] },
  ]);
  expect(parseMarkdown("- alpha\n* beta")).toEqual([
    {
      type: "list",
      ordered: false,
      items: [
        [{ type: "text", value: "alpha" }],
        [{ type: "text", value: "beta" }],
      ],
    },
  ]);
  expect(parseMarkdown("- alpha\n- beta\n\n1. one\n2. two")).toEqual([
    {
      type: "list",
      ordered: false,
      items: [
        [{ type: "text", value: "alpha" }],
        [{ type: "text", value: "beta" }],
      ],
    },
    {
      type: "list",
      ordered: true,
      items: [
        [{ type: "text", value: "one" }],
        [{ type: "text", value: "two" }],
      ],
    },
  ]);
  expect(parseMarkdown("- alpha\n\n- beta")).toHaveLength(2);
  expect(parseMarkdown("- alpha\nStill text")).toEqual([
    {
      type: "list",
      ordered: false,
      items: [[{ type: "text", value: "alpha" }]],
    },
    { type: "paragraph", children: [{ type: "text", value: "Still text" }] },
  ]);
  expect(parseMarkdown("1.item\n# Not a heading")).toEqual([
    {
      type: "paragraph",
      children: [{ type: "text", value: "1.item # Not a heading" }],
    },
  ]);
  expect(parseMarkdown("10. Ten")).toEqual([
    { type: "list", ordered: true, items: [[{ type: "text", value: "Ten" }]] },
  ]);
});

test("article blocks and plain text drop markers", () => {
  expect(
    blocksFromHelp([
      "Hello **world**",
      { heading: "Use **layers**" },
      { list: ["alpha", "`id`"] },
      { steps: ["one", "two"] },
    ]),
  ).toEqual([
    {
      type: "paragraph",
      children: [
        { type: "text", value: "Hello " },
        { type: "strong", children: [{ type: "text", value: "world" }] },
      ],
    },
    {
      type: "heading",
      children: [
        { type: "text", value: "Use " },
        { type: "strong", children: [{ type: "text", value: "layers" }] },
      ],
    },
    {
      type: "list",
      ordered: false,
      items: [
        [{ type: "text", value: "alpha" }],
        [{ type: "code", value: "id" }],
      ],
    },
    {
      type: "list",
      ordered: true,
      items: [
        [{ type: "text", value: "one" }],
        [{ type: "text", value: "two" }],
      ],
    },
  ]);
  expect(plainText("See **[docs](/docs/a)**")).toBe("See docs");
  expect(plainText("- alpha\n- beta")).toBe("alpha beta");
  expect(plainText("<script>alert(1)</script>")).toBe(
    "<script>alert(1)</script>",
  );
});
