import { afterEach, expect, test } from "vitest";
import { markdownChildren } from "../../../packages/dom/src/help-mode/article.ts";
import { patchChildren } from "../../../packages/dom/src/help-mode/patch.ts";

afterEach(() => {
  document.body.replaceChildren();
});

test("a backslash url stays text and a foreign host is an external link", () => {
  const host = document.createElement("div");
  host.setAttribute("data-docent-part", "article-body");
  document.body.append(host);
  patchChildren(
    host,
    markdownChildren(
      ["See [gone](/\\evil.example) and [out](https:evil.example)."],
      3,
    ),
  );
  const anchors = [...host.querySelectorAll("a")];
  expect(anchors).toHaveLength(1);
  expect(anchors[0]?.textContent).toBe("out");
  expect(anchors[0]?.getAttribute("href")).toBe("https:evil.example");
  expect(anchors[0]?.getAttribute("rel")).toBe("noopener noreferrer");
  expect(anchors[0]?.getAttribute("target")).toBe("_blank");
  expect(anchors[0]?.hasAttribute("data-docent-navigate")).toBe(false);
  expect(host.textContent).toContain("gone");
});
