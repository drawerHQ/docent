import {
  type Block,
  blocksFromHelp,
  type HelpBlock,
  type Inline,
} from "@drawerhq/docent-core";
import { node, type PatchChild, type PatchEl, text } from "./patch.js";

const HEADING = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

function headingTag(level: number): (typeof HEADING)[number] {
  const index = Math.min(6, Math.max(1, Math.trunc(level))) - 1;
  return HEADING[index] ?? "h3";
}

function inlineNodes(nodes: readonly Inline[], path: string): PatchChild[] {
  return nodes.map((inline, index) => inlineNode(inline, `${path}.${index}`));
}

function inlineNode(
  inline: Inline,
  path: string,
): PatchEl | ReturnType<typeof text> {
  if (inline.type === "text") return text(path, inline.value);
  if (inline.type === "code") {
    return node(path, "code", undefined, [text("t", inline.value)]);
  }
  if (inline.type === "strong") {
    return node(path, "strong", undefined, inlineNodes(inline.children, path));
  }
  if (inline.external) {
    return node(
      path,
      "a",
      {
        href: inline.href,
        target: "_blank",
        rel: "noopener noreferrer",
      },
      inlineNodes(inline.children, path),
    );
  }
  return node(
    path,
    "a",
    {
      href: inline.href,
      "data-docent-navigate": "internal",
    },
    inlineNodes(inline.children, path),
  );
}

function blockNode(block: Block, index: number, headingLevel: number): PatchEl {
  const path = `b${index}`;
  if (block.type === "heading") {
    return node(
      path,
      headingTag(headingLevel),
      { "data-docent-part": "article-heading" },
      inlineNodes(block.children, path),
    );
  }
  if (block.type === "list") {
    return node(
      path,
      block.ordered ? "ol" : "ul",
      {
        "data-docent-part": block.ordered ? "article-steps" : "article-list",
      },
      block.items.map((item, itemIndex) =>
        node(
          `${path}.i${itemIndex}`,
          "li",
          undefined,
          inlineNodes(item, `${path}.i${itemIndex}`),
        ),
      ),
    );
  }
  return node(path, "p", undefined, inlineNodes(block.children, path));
}

/** Markdown subset for an entry description or an article body. */
export function markdownChildren(
  body: readonly HelpBlock[],
  headingLevel: number,
): PatchChild[] {
  return blocksFromHelp(body).map((block, index) =>
    blockNode(block, index, headingLevel),
  );
}
