import { expect, test } from "vitest";
import {
  addDescribedBy,
  addDescribedByToken,
  describedByTokens,
  removeDescribedBy,
  removeDescribedByToken,
} from "../../../packages/core/src/index.ts";

test("tokens split on whitespace and ignore empties", () => {
  expect(describedByTokens(null)).toEqual([]);
  expect(describedByTokens("")).toEqual([]);
  expect(describedByTokens("  keep   other  ")).toEqual(["keep", "other"]);
});

test("add appends one id and leaves the existing order alone", () => {
  expect(addDescribedByToken(null, "docent")).toBe("docent");
  expect(addDescribedByToken("keep", "docent")).toBe("keep docent");
  expect(addDescribedByToken("keep docent extra", "docent")).toBe(
    "keep docent extra",
  );
});

test("remove drops only docent's id and does not restore a previous value", () => {
  expect(removeDescribedByToken("keep docent extra", "docent")).toBe(
    "keep extra",
  );
  expect(removeDescribedByToken("docent", "docent")).toBeNull();
  expect(removeDescribedByToken("rewritten", "docent")).toBe("rewritten");
  expect(removeDescribedByToken(null, "docent")).toBeNull();
});

test("element helpers write and clear only the kit token", () => {
  const el = document.createElement("button");
  el.setAttribute("aria-describedby", "keep");
  addDescribedBy(el, "docent");
  expect(el.getAttribute("aria-describedby")).toBe("keep docent");
  addDescribedBy(el, "docent");
  expect(el.getAttribute("aria-describedby")).toBe("keep docent");
  el.setAttribute("aria-describedby", "rewritten");
  removeDescribedBy(el, "docent");
  expect(el.getAttribute("aria-describedby")).toBe("rewritten");
  el.setAttribute("aria-describedby", "docent");
  removeDescribedBy(el, "docent");
  expect(el.hasAttribute("aria-describedby")).toBe(false);
});
