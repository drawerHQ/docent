/** Facts from each project's own docs and repository, checked 2026-12-12. A dash means no published fact was found for that cell. Each docent cell links to the docs page, or the playground, that shows it. */

export const comparisonChecked = "2026-12-12";

const driverDocs = "https://driverjs.com/docs/hints";
const driverRepo = "https://github.com/nilbuild/driver.js";
const introDocs = "https://introjs.com/docs/hints/api";
const introRepo = "https://github.com/usablica/intro.js";
const helpLayerRepo = "https://github.com/Y1-Effy/HelpLayer";
const helpLayerRecipes =
  "https://github.com/Y1-Effy/HelpLayer/blob/main/RECIPES.md";

export interface ComparisonCell {
  text: string;
  href?: string;
}

export interface ComparisonRow {
  topic: string;
  docent: ComparisonCell;
  driver: ComparisonCell;
  intro: ComparisonCell;
  helpLayer: ComparisonCell;
}

const blank: ComparisonCell = { text: "—" };

export const comparisonRows: readonly ComparisonRow[] = [
  {
    topic: "Per-screen index",
    docent: {
      text: "One live index of every tagged control on the current screen, numbered in keyboard order.",
      href: "/docs/concepts/visibility",
    },
    driver: {
      text: "No index of on-screen hints. Only one hint is open at a time.",
      href: driverDocs,
    },
    intro: {
      text: "showHints() shows every data-hint at once, and lists none.",
      href: introDocs,
    },
    helpLayer: {
      text: "No built-in list of all help entries on the screen.",
      href: helpLayerRecipes,
    },
  },
  {
    topic: "Follows dialogs",
    docent: {
      text: "The index switches to the open dialog or drawer, and the page index returns when it closes.",
      href: "/docs/concepts/scopes",
    },
    driver: {
      text: "Dialog support in 1.10.x. Hints can be positioned inside a dialog. There is no modal scoping, so which hints show is not limited to the dialog.",
      href: driverRepo,
    },
    intro: blank,
    helpLayer: blank,
  },
  {
    topic: "App stays usable",
    docent: {
      text: "Badges sit over the page. The app keeps working while help is on: try it in the playground.",
      href: "/play",
    },
    driver: {
      text: "allowPageInteraction in 1.14.0. Hints leave the page usable.",
      href: driverRepo,
    },
    intro: blank,
    helpLayer: {
      text: "The host is made inert while help mode is on, so the app cannot be used until help is turned off.",
      href: helpLayerRepo,
    },
  },
  {
    topic: "Code-owned content",
    docent: {
      text: "data-help ids on the controls, and the text in a typed registry file in your repository.",
      href: "/docs/concepts/tags",
    },
    driver: {
      text: "Hints are JS selectors. No data attributes.",
      href: driverDocs,
    },
    intro: {
      text: "Hints use data-hint attributes.",
      href: introDocs,
    },
    helpLayer: {
      text: "data-help-id tags plus a separate config.",
      href: helpLayerRepo,
    },
  },
  {
    topic: "CI check",
    docent: {
      text: "docent check fails on a tag with no entry. docent freshness flags text to review after a code change.",
      href: "/docs/cli",
    },
    driver: blank,
    intro: blank,
    helpLayer: {
      text: "help-layer check reports missing and unused config.",
      href: helpLayerRepo,
    },
  },
  {
    topic: "Licence",
    docent: {
      text: "Apache-2.0",
      href: "https://github.com/drawerHQ/docent/blob/main/LICENSE",
    },
    driver: { text: "MIT", href: driverRepo },
    intro: {
      text: "AGPL-3.0, plus a paid commercial licence.",
      href: introRepo,
    },
    helpLayer: { text: "ISC", href: helpLayerRepo },
  },
];
