import { expect, test, vi } from "vitest";
import {
  createMessages,
  defaultMessages,
  textDirection,
} from "../../../packages/core/src/index.ts";

test("default messages are the English catalogue", () => {
  expect(defaultMessages).toEqual({
    "panel.title": "Help",
    "tab.onThisPage": "On this page",
    "tab.guides": "Guides",
    "search.placeholder": "Search help",
    "empty.page": "No help for this page yet.",
    "empty.dialog": "No help for this dialog.",
    "count.instances": "×{count}",
    "count.rendered": "×{count} rendered",
    "announce.highlighted": "Highlighted: {title}",
    "group.default": "General",
    "group.overview": "Overview",
    "group.global": "Header and global controls",
    "guides.back": "Back",
    "guides.read": "Read the guide",
    "helpLink.default": "Help",
    "search.elsewhere": "Elsewhere",
    "badges.toggle": "Show numbers",
    "panel.close": "Close help",
    "panel.readOnlyInModal": "Use the list inside the dialog",
    "panel.move": "Move",
    "sheet.handle": "Resize help",
    "row.goTo": "Go to control",
    "row.missing": "Missing help entry",
    "announce.scopeDialog": "Showing help for this dialog",
    "announce.scopePage": "Showing help for this page",
    "search.results": "{count} results",
  });
  for (const value of Object.values(defaultMessages))
    expect(value).not.toMatch(/[<>]/);
});

test("placeholders fill, missing params stay visible, and overrides replace one key", () => {
  const t = createMessages();
  expect(t("panel.title")).toBe("Help");
  expect(t("count.instances", { count: 4 })).toBe("×4");
  expect(t("count.instances", { count: 0 })).toBe("×0");
  expect(t("count.rendered", { count: 12 })).toBe("×12 rendered");
  expect(t("announce.highlighted", { title: "Create project" })).toBe(
    "Highlighted: Create project",
  );
  expect(t("count.instances")).toBe("×{count}");
  expect(t("count.instances", {})).toBe("×{count}");
  expect(t("count.instances", { title: "nope" })).toBe("×{count}");
  expect(t("announce.highlighted", { title: "<b>Layers</b>" })).toBe(
    "Highlighted: <b>Layers</b>",
  );

  const translated = createMessages({
    "panel.title": "Aide",
    "empty.page": "Rien ici.",
  });
  expect(translated("panel.title")).toBe("Aide");
  expect(translated("empty.page")).toBe("Rien ici.");
  expect(translated("tab.guides")).toBe("Guides");
});

test("an unknown key is returned and reported once", () => {
  const onMissing = vi.fn();
  const t = createMessages(undefined, onMissing);
  expect(t("missing.key")).toBe("missing.key");
  expect(t("missing.key", { count: 1 })).toBe("missing.key");
  expect(t("missing.key")).toBe("missing.key");
  expect(t("other.key")).toBe("other.key");
  expect(onMissing).toHaveBeenCalledTimes(2);
  expect(onMissing).toHaveBeenNthCalledWith(1, "missing.key");
  expect(onMissing).toHaveBeenNthCalledWith(2, "other.key");
  expect(t("panel.title")).toBe("Help");
  expect(onMissing).toHaveBeenCalledTimes(2);
});

test("textDirection follows Intl and rejects invalid locales", () => {
  expect(textDirection("ar")).toBe("rtl");
  expect(textDirection("he-IL")).toBe("rtl");
  expect(textDirection("fa")).toBe("rtl");
  expect(textDirection("ur-PK")).toBe("rtl");
  expect(textDirection("en")).toBe("ltr");
  expect(textDirection("de")).toBe("ltr");
  expect(textDirection("zh-Hant")).toBe("ltr");
  expect(textDirection("!!!")).toBe("ltr");
  expect(textDirection("")).toBe("ltr");
  expect(textDirection("not a locale")).toBe("ltr");
});

test("textDirection uses the language and script lists when Intl has no direction", () => {
  // Newer engines (Node 26, current browsers) have Intl.Locale#getTextInfo();
  // older ones only the textInfo getter. Stub both so every engine takes the
  // same path.
  const proto = Intl.Locale.prototype;
  const saved = (["getTextInfo", "textInfo"] as const).map(
    (key) => [key, Object.getOwnPropertyDescriptor(proto, key)] as const,
  );
  const stubTextInfo = (info: { direction: string } | undefined) => {
    Object.defineProperty(proto, "getTextInfo", {
      configurable: true,
      writable: true,
      value: () => info,
    });
    Object.defineProperty(proto, "textInfo", {
      configurable: true,
      get: () => info,
    });
  };
  try {
    stubTextInfo({ direction: "ltr" });
    expect(textDirection("ar")).toBe("ltr");

    stubTextInfo(undefined);
    for (const locale of [
      "ar",
      "arc",
      "dv",
      "fa",
      "he",
      "khw",
      "ks",
      "ps",
      "sd",
      "ur",
      "yi",
      "he-IL",
      "ur-PK",
      "ku-Arab",
    ]) {
      expect(textDirection(locale)).toBe("rtl");
    }
    expect(textDirection("en")).toBe("ltr");
    expect(textDirection("de")).toBe("ltr");
    expect(textDirection("fr")).toBe("ltr");
    expect(textDirection("zh-Hant")).toBe("ltr");
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(proto, key, descriptor);
      else Reflect.deleteProperty(proto, key);
    }
  }
});
