/** Choices in the Customize drawer, and the CSS each set of choices makes. */

interface Pair {
  light: string;
  dark: string;
}

export const accents = {
  Forest: { light: "#08694f", dark: "#80dfbd" },
  Ocean: { light: "#205ac4", dark: "#96baff" },
  Plum: { light: "#7842ab", dark: "#d6adff" },
  Ember: { light: "#af411f", dark: "#ffab89" },
  Slate: { light: "#3d5166", dark: "#a7bdd4" },
  Rose: { light: "#b02458", dark: "#ff9dbf" },
} satisfies Record<string, Pair>;

interface Tones {
  surface: string;
  text: string;
  muted: string;
  line: string;
  hover: string;
  page: string;
  subtle: string;
}

const bases = {
  Sage: {
    light: {
      surface: "#ffffff",
      text: "#152e29",
      muted: "#546561",
      line: "#dde5e1",
      hover: "#eef4f0",
      page: "#ffffff",
      subtle: "#f5f8f6",
    },
    dark: {
      surface: "#182320",
      text: "#f2f2f2",
      muted: "#b0b0b0",
      line: "#344440",
      hover: "#22332e",
      page: "#101816",
      subtle: "#182320",
    },
  },
  Neutral: {
    light: {
      surface: "#ffffff",
      text: "#171717",
      muted: "#5c5c5c",
      line: "#e5e5e5",
      hover: "#f5f5f5",
      page: "#ffffff",
      subtle: "#fafafa",
    },
    dark: {
      surface: "#1c1c1c",
      text: "#f5f5f5",
      muted: "#a3a3a3",
      line: "#333333",
      hover: "#262626",
      page: "#121212",
      subtle: "#1c1c1c",
    },
  },
  Stone: {
    light: {
      surface: "#ffffff",
      text: "#1c1917",
      muted: "#57534e",
      line: "#e7e5e4",
      hover: "#f5f5f4",
      page: "#ffffff",
      subtle: "#fafaf9",
    },
    dark: {
      surface: "#1c1917",
      text: "#f5f5f4",
      muted: "#a8a29e",
      line: "#35312e",
      hover: "#292524",
      page: "#141210",
      subtle: "#1c1917",
    },
  },
  Zinc: {
    light: {
      surface: "#ffffff",
      text: "#18181b",
      muted: "#52525b",
      line: "#e4e4e7",
      hover: "#f4f4f5",
      page: "#ffffff",
      subtle: "#fafafa",
    },
    dark: {
      surface: "#18181b",
      text: "#f4f4f5",
      muted: "#a1a1aa",
      line: "#323238",
      hover: "#27272a",
      page: "#0f0f11",
      subtle: "#18181b",
    },
  },
} satisfies Record<string, { light: Tones; dark: Tones }>;

const radii = { Sharp: "2px", Default: "8px", Round: "14px" };
const badges = { Small: "20px", Default: "24px", Large: "28px" };
const texts = { Compact: "13px", Default: "14px", Comfortable: "15px" };
const widths = { Narrow: "320px", Default: "380px", Wide: "440px" };
export const fonts = {
  "DM Sans": '"DM Sans Variable", system-ui, sans-serif',
  System: "system-ui, sans-serif",
  Serif: 'Georgia, "Times New Roman", serif',
  Mono: 'ui-monospace, "SF Mono", Menlo, monospace',
};
const iconSets = ["Lucide", "None"] as const;
const motions = ["On", "Off"] as const;
const panelModes = ["Auto", "Docked", "Floating"] as const;

export interface Choices {
  accent: keyof typeof accents;
  base: keyof typeof bases;
  radius: keyof typeof radii;
  badge: keyof typeof badges;
  text: keyof typeof texts;
  font: keyof typeof fonts;
  width: keyof typeof widths;
  icons: (typeof iconSets)[number];
  motion: (typeof motions)[number];
  panel: (typeof panelModes)[number];
}

export const defaults: Choices = {
  accent: "Forest",
  base: "Sage",
  radius: "Default",
  badge: "Default",
  text: "Default",
  font: "DM Sans",
  width: "Default",
  icons: "Lucide",
  motion: "On",
  panel: "Auto",
};

/** Every value for each choice, in the order the drawer lists them. */
export const choiceValues: { [K in keyof Choices]: readonly Choices[K][] } = {
  accent: Object.keys(accents) as Choices["accent"][],
  base: Object.keys(bases) as Choices["base"][],
  radius: Object.keys(radii) as Choices["radius"][],
  badge: Object.keys(badges) as Choices["badge"][],
  text: Object.keys(texts) as Choices["text"][],
  font: Object.keys(fonts) as Choices["font"][],
  width: Object.keys(widths) as Choices["width"][],
  icons: iconSets,
  motion: motions,
  panel: panelModes,
};

export function readChoices(value: unknown): Choices {
  const next = { ...defaults };
  if (typeof value !== "object" || value === null) return next;
  for (const key of Object.keys(defaults) as (keyof Choices)[]) {
    const raw = (value as Record<string, unknown>)[key];
    if ((choiceValues[key] as readonly unknown[]).includes(raw)) {
      (next as Record<string, unknown>)[key] = raw;
    }
  }
  return next;
}

function colours(c: Choices, scheme: "light" | "dark"): string[] {
  const tone = bases[c.base][scheme];
  const accent = accents[c.accent][scheme];
  return [
    `--docent-color-accent: ${accent};`,
    `--docent-color-highlight: ${accent};`,
    `--docent-color-accent-text: ${scheme === "light" ? "#ffffff" : tone.page};`,
    `--docent-color-accent-soft: color-mix(in srgb, ${accent} 12%, ${tone.surface});`,
    `--docent-color-surface: ${tone.surface};`,
    `--docent-color-text: ${tone.text};`,
    `--docent-color-muted: ${tone.muted};`,
    `--docent-color-line: ${tone.line};`,
    `--docent-color-hover: ${tone.hover};`,
  ];
}

function sizes(c: Choices): string[] {
  return [
    `--docent-radius: ${radii[c.radius]};`,
    `--docent-badge-size: ${badges[c.badge]};`,
    `--docent-font-size: ${texts[c.text]};`,
    `--docent-panel-width: ${widths[c.width]};`,
    `--docent-font-family: ${fonts[c.font]};`,
    `--docent-motion-duration: ${c.motion === "On" ? "150ms" : "0ms"};`,
  ];
}

function block(selector: string, lines: string[], indent = ""): string {
  const body = lines.map((line) => `${indent}  ${line}`).join("\n");
  return `${indent}${selector} {\n${body}\n${indent}}`;
}

/** The CSS this site applies: its own theme classes, plus its page colours. */
export function siteCss(c: Choices): string {
  const page = (scheme: "light" | "dark") => {
    const tone = bases[c.base][scheme];
    return [
      `--site-bg: ${tone.page};`,
      `--site-subtle: ${tone.subtle};`,
      `--color-fd-background: ${tone.page};`,
      `--color-fd-foreground: ${tone.text};`,
      `--color-fd-muted-foreground: ${tone.muted};`,
      `--color-fd-border: ${tone.line};`,
      `--color-fd-primary: ${accents[c.accent][scheme]};`,
    ];
  };
  const rules = [
    block(":root", sizes(c)),
    block("html.light", [...colours(c, "light"), ...page("light")]),
    block("html.dark", [...colours(c, "dark"), ...page("dark")]),
  ];
  if (c.icons === "None") {
    rules.push(block('[data-docent-part="row-icon"]', ["display: none;"]));
  }
  return rules.join("\n");
}

/** The CSS to paste into an app that uses @drawerhq/docent-theme. */
export function exportCss(c: Choices): string {
  const dark = colours(c, "dark");
  const rules = [
    "/* docent theme: paste after @drawerhq/docent-theme/theme.css */",
    block(":root", [...colours(c, "light"), ...sizes(c)]),
    block('[data-docent-theme="dark"]', dark),
    `@media (prefers-color-scheme: dark) {\n${block(':root:not([data-docent-theme="light"])', dark, "  ")}\n}`,
  ];
  if (c.icons === "None") {
    rules.push(block('[data-docent-part="row-icon"]', ["display: none;"]));
  }
  return `${rules.join("\n\n")}\n`;
}
