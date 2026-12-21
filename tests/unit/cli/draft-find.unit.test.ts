import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  findInSource,
  templateSkipReason,
} from "../../../packages/cli/src/draft-find.ts";
import { prepareDraftCandidate } from "../../../packages/cli/src/draft-prompt.ts";
import { fixture } from "./cli.ts";

const root = fixture("draft-app");

function signature(candidate: {
  component: string;
  element: string;
  text: string;
  props: Readonly<Record<string, string | number | boolean>>;
}): string {
  const aria =
    typeof candidate.props["aria-label"] === "string"
      ? candidate.props["aria-label"]
      : "";
  const role =
    typeof candidate.props.role === "string" ? candidate.props.role : "";
  return `${candidate.component}|${candidate.element}|${candidate.text}|${aria}|${role}`;
}

test("finds each interactive rule and skips noise, tags, hidden inputs, and pagination", () => {
  const source = readFileSync(join(root, "src/Toolbar.tsx"), "utf8");
  const found = findInSource("src/Toolbar.tsx", source);
  expect(found.warning).toBeUndefined();
  expect(found.candidates.map(signature)).toEqual([
    "Nested|button|Nested action||",
    "Toolbar|button|Export||",
    "Toolbar|button|Cancel dialog||",
    "Toolbar|a|Invoices||",
    "Toolbar|a|Docs link||",
    "Toolbar|a|Dynamic href||",
    "Toolbar|input||Name|",
    "Toolbar|input||Untitled field|",
    "Toolbar|input||Dynamic type|",
    "Toolbar|select||Status|",
    "Toolbar|textarea||Notes|",
    "Toolbar|summary|Details||",
    "Toolbar|div|Refresh||button",
    "Toolbar|div|Docs||link",
    "Toolbar|div|Rename||menuitem",
    "Toolbar|div|History||tab",
    "Toolbar|div|Alerts||switch",
    "Toolbar|div|Include||checkbox",
    "Toolbar|div|Role expr||button",
    "Toolbar|IconButton|Add||",
    "Toolbar|PrimaryLink|More||",
    "Toolbar|MenuItem|Duplicate||",
    "Toolbar|SettingsTab|Settings||",
    "Toolbar|ThemeSwitch|||",
    "Toolbar|BoldToggle|Bold||",
    "Toolbar|CountrySelect|||",
    "Toolbar|SearchInput|||",
    "Toolbar|AgreeCheckbox|||",
    "Toolbar|button|Save||",
    "Toolbar|button|||",
    "Panel|button|Panel action||",
    "render|button|Class action||",
  ]);
  const texts = found.candidates.map((candidate) => candidate.text);
  for (const skipped of [
    "Cancel",
    "close",
    "Go",
    "OK",
    "Next",
    "Previous",
    "Tagged",
    "Ignored",
    "Dynamic tag",
    "Plain anchor",
    "Nope",
    "Older",
    "Hello",
  ]) {
    expect(texts).not.toContain(skipped);
  }
  const docs = found.candidates.find(
    (candidate) => candidate.text === "Docs link",
  );
  const dynamic = found.candidates.find(
    (candidate) => candidate.text === "Dynamic href",
  );
  const link = found.candidates.find(
    (candidate) => candidate.element === "PrimaryLink",
  );
  expect(docs?.props.href).toBe("/docs");
  expect(dynamic?.props.href).toBeUndefined();
  expect(link?.props.href).toBe("/more");
  expect(
    found.candidates.some((candidate) =>
      Object.values(candidate.props).includes("hidden-secret"),
    ),
  ).toBe(false);
});

test("static props keep literals and drop expressions", () => {
  const source = `
    export function Row() {
      const name = "expression-value";
      return <button type="button" label={name} count={3} disabled={false}>Go</button>;
    }
  `;
  const found = findInSource("src/Row.tsx", source);
  expect(found.candidates).toHaveLength(1);
  expect(found.candidates[0]?.props).toEqual({
    type: "button",
    count: 3,
    disabled: false,
  });
  expect(found.candidates[0]?.component).toBe("Row");
});

test("surrounding source is at most 20 lines and long strings are truncated", () => {
  const lines = Array.from(
    { length: 40 },
    (_, index) => `const line${String(index)} = ${String(index)};`,
  );
  lines[30] = `const secret = "${"a".repeat(80)}SECRET";`;
  lines[31] = "return <button>Export</button>;";
  const source = `export function Row() {\n${lines.join("\n")}\n}\n`;
  const found = findInSource("src/Row.tsx", source);
  expect(found.candidates).toHaveLength(1);
  const context = found.candidates[0]?.context ?? "";
  expect(context.split("\n").length).toBeLessThanOrEqual(20);
  expect(context).toContain("Export");
  expect(context).toContain(`"${"a".repeat(80)}…"`);
  expect(context).not.toContain("SECRET");
  expect(context).not.toContain("line0");
});

test("a long high-entropy token is redacted and a long ordinary string is only truncated", () => {
  const token = highEntropyToken(100);
  expect(token).toHaveLength(100);
  expect(shannon(token)).toBeGreaterThanOrEqual(3.5);
  expect(token.startsWith("sk-")).toBe(false);
  const note = "Save invoice. ".repeat(8);
  expect(note.length).toBeGreaterThan(80);
  const source = `export function Row() {
    const token = "${token}";
    const note = "${note}";
    return <button>Export</button>;
  }
`;
  const found = findInSource("src/Row.tsx", source);
  expect(found.candidates).toHaveLength(1);
  const candidate = found.candidates[0];
  if (!candidate) throw new Error("missing candidate");
  const prepared = prepareDraftCandidate(candidate, "1");
  const context = prepared.payload.context ?? "";
  expect(prepared.redacted).toBeGreaterThan(0);
  expect(context).toContain('const token = "[redacted]";');
  expect(context).not.toContain(token.slice(0, 80));
  expect(context).toContain(`const note = "${note.slice(0, 80)}…";`);
  expect(context).not.toContain(note);
});

function highEntropyToken(length: number): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  let token = "";
  for (let index = 0; index < length; index += 1) {
    token += alphabet[(index * 7 + 3) % alphabet.length] ?? "";
  }
  return token;
}

function shannon(value: string): number {
  const counts = new Map<string, number>();
  for (const char of value) counts.set(char, (counts.get(char) ?? 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / value.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

test("template files are reported as skipped", () => {
  const reason =
    "Vue, Svelte, HTML, and Astro templates are not drafted in 1.0.";
  expect(templateSkipReason("src/Widget.vue")).toBe(reason);
  expect(templateSkipReason("src/Widget.svelte")).toBe(reason);
  expect(templateSkipReason("src/page.html")).toBe(reason);
  expect(templateSkipReason("src/page.astro")).toBe(reason);
  expect(templateSkipReason("src/Toolbar.tsx")).toBeUndefined();
});
