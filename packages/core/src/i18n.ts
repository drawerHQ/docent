/** Stable ids for the built-in UI strings. */
export type MessageKey =
  | "panel.title"
  | "tab.onThisPage"
  | "tab.guides"
  | "search.placeholder"
  | "empty.page"
  | "empty.dialog"
  | "count.instances"
  | "count.rendered"
  | "announce.highlighted"
  | "group.default"
  | "group.overview"
  | "group.global"
  | "guides.back"
  | "guides.read"
  | "helpLink.default"
  | "search.elsewhere"
  | "badges.toggle"
  | "panel.close"
  | "panel.readOnlyInModal"
  | "panel.move"
  | "sheet.handle"
  | "row.goTo"
  | "row.missing"
  | "announce.scopeDialog"
  | "announce.scopePage"
  | "search.results";

/** English UI copy, overridden per key with `createMessages`. */
export type Messages = Record<MessageKey, string>;

const RTL_LANGUAGES = new Set([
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
]);

const RTL_SCRIPTS = new Set(["Arab", "Hebr", "Thaa", "Syrc"]);

interface LocaleTextInfo {
  readonly direction?: string;
}

interface LocaleWithTextInfo extends Intl.Locale {
  getTextInfo?: () => LocaleTextInfo;
  textInfo?: LocaleTextInfo;
}

/**
 * English catalogue. Every visible UI string uses one of these keys.
 * Pass partial overrides through `messages`. A count stays inside one
 * string (`{count}`), not a separate plural form.
 */
export const defaultMessages: Messages = {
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
};

/** Returns a translator. `onMissing` reports each unknown key once. */
export function createMessages(
  overrides?: Partial<Messages>,
  onMissing?: (key: string) => void,
): (key: string, params?: Readonly<Record<string, string | number>>) => string {
  const messages: Messages = { ...defaultMessages, ...overrides };
  const reported = new Set<string>();
  return (key, params) => {
    if (!isMessageKey(key)) {
      if (!reported.has(key)) {
        reported.add(key);
        onMissing?.(key);
      }
      return key;
    }
    return fill(messages[key], params);
  };
}

/** Text direction for a locale: Intl when it knows, otherwise a small RTL list. */
export function textDirection(locale: string): "ltr" | "rtl" {
  try {
    const parsed = new Intl.Locale(locale) as LocaleWithTextInfo;
    const info = parsed.getTextInfo?.() ?? parsed.textInfo;
    if (info?.direction === "rtl" || info?.direction === "ltr")
      return info.direction;
    if (RTL_LANGUAGES.has(parsed.language.toLowerCase())) return "rtl";
    if (parsed.script !== undefined && RTL_SCRIPTS.has(parsed.script))
      return "rtl";
    return "ltr";
  } catch {
    return "ltr";
  }
}

function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(defaultMessages, key);
}

function fill(
  template: string,
  params: Readonly<Record<string, string | number>> | undefined,
): string {
  if (params === undefined) return template;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    if (!Object.hasOwn(params, name)) return match;
    return String(params[name]);
  });
}
