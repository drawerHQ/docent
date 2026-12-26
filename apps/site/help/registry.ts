import {
  defineHelp,
  type HelpEntryInput,
  type HelpRegistry,
} from "@drawerhq/docent-core";

function screen(title: string, summary: string): HelpEntryInput {
  return { title, summary, level: "screen" };
}

function section(
  title: string,
  summary: string,
  parent: string,
): HelpEntryInput {
  return { title, summary, level: "section", parent };
}

function control(
  title: string,
  summary: string,
  parent: string,
): HelpEntryInput {
  return { title, summary, parent };
}

// Chrome controls sit in `data-help-global` and have no parent. The index
// folds from the first global row to the end, so a parent would pull the
// rest of the page into that fold.
function chrome(title: string, summary: string): HelpEntryInput {
  return { title, summary };
}

const record = {
  "site.screen": screen("docent", "Pages on this website."),
  "site.header": section(
    "Header",
    "Links and controls that stay on every page.",
    "site.screen",
  ),
  "site.footer": section(
    "Footer",
    "Project links at the bottom of every page.",
    "site.screen",
  ),
  "site.docs": section(
    "Docs",
    "The documentation section of this site.",
    "site.screen",
  ),
  "demo.screen": screen("Kit list", "The live demo on the landing page."),
  "demo.kit": section(
    "Kit",
    "Lines you pack, plus settings and notes.",
    "demo.screen",
  ),
  "play.screen": screen("Playground", "Scenarios that exercise help mode."),
  "play.dialogs": section(
    "Dialogs",
    "Native and Radix dialogs, including a nested dialog.",
    "play.screen",
  ),
  "play.toolbar": section(
    "Toolbar",
    "Repeated icon buttons on a dense toolbar.",
    "play.screen",
  ),
  "play.table": section(
    "Table",
    "A long ledger that mounts rows as you scroll.",
    "play.screen",
  ),
  "play.scrollers": section(
    "Scrollers",
    "Nested scroll areas and a sticky header.",
    "play.screen",
  ),
  "play.drawer": section(
    "Drawer",
    "A side drawer that opens over the page.",
    "play.screen",
  ),

  "site.header.skip": chrome("Skip to content", "Jump to the main content."),
  "site.header.home": chrome("Home", "Go back to the landing page."),
  "site.header.nav": chrome(
    "Site navigation",
    "Why docent, the UI/UX audit, docs, and the playground.",
  ),
  "site.header.menu": chrome(
    "Menu",
    "Open the site's pages, GitHub, Customize, and the theme switch.",
  ),
  "site.header.search": chrome("Search", "Find a page on this site."),
  "site.header.theme": chrome("Theme", "Switch between light and dark."),
  "site.header.customize": chrome(
    "Customize",
    "Restyle the help panel: accent, colours, radius, badges, font, and more.",
  ),
  "site.header.github": chrome("GitHub", "Open the docent repository."),
  "site.header.help": chrome("Help", "Open the help index for this page."),
  "site.search.query": control(
    "Search query",
    "Filter the list of pages.",
    "site.header",
  ),
  "site.search.close": control(
    "Close search",
    "Close the search dialog.",
    "site.header",
  ),
  "site.footer.github": chrome("GitHub", "Open the docent repository."),
  "site.footer.npm": chrome("npm", "Open the drawer.sh packages on npm."),
  "site.footer.drawer": chrome(
    "drawer.sh",
    "Open drawer.sh, the collection of tools docent is part of.",
  ),
  "site.hero.copy": control(
    "Copy install command",
    "Copy the npm install command.",
    "site.screen",
  ),
  "site.hero.docs": control(
    "Read the docs",
    "Open the documentation.",
    "site.screen",
  ),
  "site.hero.play": control(
    "Open the playground",
    "Try the scenarios.",
    "site.screen",
  ),
  "site.hero.github": control(
    "Source on GitHub",
    "Open the docent repository and its licence.",
    "site.screen",
  ),
  "site.hero.install": control(
    "Framework",
    "Pick your framework to see its install command.",
    "site.screen",
  ),
  "site.how.steps": control(
    "Steps",
    "Switch between tagging, describing, and opening help.",
    "site.screen",
  ),
  "site.how.show": control(
    "Show it in the demo",
    "Scroll to the Add item button in the demo and ring it.",
    "site.screen",
  ),
  "site.closing.help": control(
    "Help",
    "Open the help index for this page.",
    "site.screen",
  ),
  "site.closing.quickstart": control(
    "Quickstart",
    "Open the React quickstart.",
    "site.screen",
  ),
  "site.frameworks": control(
    "Framework quickstarts",
    "Links to each framework quickstart.",
    "site.screen",
  ),
  "site.copy-code": control(
    "Copy code",
    "Copy this code block.",
    "site.screen",
  ),
  "site.copy-page": control(
    "Copy page as Markdown",
    "Copy this docs page as Markdown.",
    "site.docs",
  ),
  "site.docs.sidebar": control(
    "Docs sidebar",
    "Pages in the docs.",
    "site.docs",
  ),
  "site.docs.toc": control(
    "Table of contents",
    "Headings on this docs page.",
    "site.docs",
  ),

  "demo.help": control("Help", "Open help for the kit list.", "demo.kit"),
  "demo.draft": control(
    "New item",
    "Text for the next line in the list.",
    "demo.kit",
  ),
  "demo.add": control("Add item", "Append a line to the kit list.", "demo.kit"),
  "demo.filter": control(
    "Filter",
    "Show lines that match this text.",
    "demo.kit",
  ),
  "demo.item": control(
    "Kit line",
    "Check off an item as you pack it.",
    "demo.kit",
  ),
  "demo.settings": control(
    "Settings",
    "Open the trip name dialog.",
    "demo.kit",
  ),
  "demo.notes": control("Notes", "Open the notes drawer.", "demo.kit"),
  "demo.dialog.name": control(
    "Trip name",
    "The name stored for this kit.",
    "demo.kit",
  ),
  "demo.dialog.save": control(
    "Save trip name",
    "Keep the trip name and close the dialog.",
    "demo.kit",
  ),
  "demo.dialog.close": control(
    "Close settings",
    "Close the dialog without saving.",
    "demo.kit",
  ),
  "demo.drawer.body": control(
    "Notes text",
    "Notes kept with this kit.",
    "demo.kit",
  ),
  "demo.drawer.close": control(
    "Close notes",
    "Close the notes drawer.",
    "demo.kit",
  ),

  "play.scenario": control(
    "Scenarios",
    "Pick a screen to try: dialogs, a toolbar, a table, scrollers, or a drawer.",
    "play.screen",
  ),
  "play.help": control(
    "Help",
    "Open the help index for the scenario on screen.",
    "play.screen",
  ),
  "play.editor.copy": control(
    "Copy JSON",
    "Copy the scenario registry as JSON.",
    "play.screen",
  ),
  "play.editor.source": control(
    "Registry JSON",
    "Edit the registry for the current scenario.",
    "play.screen",
  ),
  "play.editor.reset": control(
    "Reset registry",
    "Restore the scenario registry.",
    "play.screen",
  ),
  "play.example.react-vite": control(
    "Open React example",
    "Open the React Vite example in StackBlitz.",
    "play.screen",
  ),
  "play.example.nextjs": control(
    "Open Next.js example",
    "Open the Next.js example in StackBlitz.",
    "play.screen",
  ),
  "play.example.react-router": control(
    "Open React Router example",
    "Open the React Router example in StackBlitz.",
    "play.screen",
  ),
  "play.example.vue": control(
    "Open Vue example",
    "Open the Vue example in StackBlitz.",
    "play.screen",
  ),
  "play.example.svelte": control(
    "Open Svelte example",
    "Open the Svelte example in StackBlitz.",
    "play.screen",
  ),
  "play.example.vanilla": control(
    "Open vanilla example",
    "Open the vanilla example in StackBlitz.",
    "play.screen",
  ),

  "play.dialogs.native-open": control(
    "Open native dialog",
    "Open the native dialog.",
    "play.dialogs",
  ),
  "play.dialogs.native-confirm": control(
    "Confirm native dialog",
    "Confirm the native dialog.",
    "play.dialogs",
  ),
  "play.dialogs.native-close": control(
    "Close native dialog",
    "Close the native dialog.",
    "play.dialogs",
  ),
  "play.dialogs.radix-open": control(
    "Open panel dialog",
    "Open the Radix dialog.",
    "play.dialogs",
  ),
  "play.dialogs.radix-confirm": control(
    "Confirm panel dialog",
    "Confirm the Radix dialog.",
    "play.dialogs",
  ),
  "play.dialogs.radix-close": control(
    "Close panel dialog",
    "Close the Radix dialog.",
    "play.dialogs",
  ),
  "play.dialogs.outer-open": control(
    "Open outer dialog",
    "Open the outer dialog.",
    "play.dialogs",
  ),
  "play.dialogs.outer-note": control(
    "Outer note",
    "A field on the outer dialog.",
    "play.dialogs",
  ),
  "play.dialogs.outer-close": control(
    "Close outer dialog",
    "Close the outer dialog.",
    "play.dialogs",
  ),
  "play.dialogs.inner-open": control(
    "Open inner dialog",
    "Open the dialog nested inside the outer one.",
    "play.dialogs",
  ),
  "play.dialogs.inner-note": control(
    "Inner note",
    "A field on the inner dialog.",
    "play.dialogs",
  ),
  "play.dialogs.inner-close": control(
    "Close inner dialog",
    "Close the inner dialog.",
    "play.dialogs",
  ),
  "play.dialogs.behind": control(
    "Page note",
    "A control on the page, behind any open dialog.",
    "play.dialogs",
  ),

  "play.toolbar.mark": control(
    "Mark",
    "Mark the current line.",
    "play.toolbar",
  ),
  "play.toolbar.clear": control(
    "Clear",
    "Clear marks on the current line.",
    "play.toolbar",
  ),
  "play.toolbar.pin": control("Pin", "Pin the current line.", "play.toolbar"),
  "play.toolbar.move": control(
    "Move",
    "Move the current line.",
    "play.toolbar",
  ),
  "play.toolbar.note": control(
    "Note",
    "Attach a note to the current line.",
    "play.toolbar",
  ),
  "play.toolbar.flag": control(
    "Flag",
    "Flag the current line.",
    "play.toolbar",
  ),
  "play.toolbar.group": control(
    "Group",
    "Group the current line with the selection.",
    "play.toolbar",
  ),
  "play.toolbar.sort": control(
    "Sort",
    "Sort the visible lines.",
    "play.toolbar",
  ),

  "play.table.scroll": control(
    "Page through rows",
    "Move the mounted window with Page Down and Page Up.",
    "play.table",
  ),
  "play.table.filter": control(
    "Filter ledger",
    "Filter is unused in this sample; the full ledger stays mounted in a window.",
    "play.table",
  ),
  "play.table.row": control(
    "Ledger row",
    "One row in the field ledger.",
    "play.table",
  ),
  "play.table.milestone": control(
    "Marked row",
    "The row at position 5001.",
    "play.table",
  ),

  "play.scrollers.sticky": control(
    "Sticky title",
    "Stays at the top of the outer scroller.",
    "play.scrollers",
  ),
  "play.scrollers.mid": control(
    "Middle marker",
    "A control near the top of the inner scroller.",
    "play.scrollers",
  ),
  "play.scrollers.far": control(
    "Far marker",
    "A control below the visible area of the inner scroller.",
    "play.scrollers",
  ),

  "play.drawer.open": control(
    "Open drawer",
    "Open the side drawer.",
    "play.drawer",
  ),
  "play.drawer.behind": control(
    "Page field",
    "A control on the page, behind the drawer.",
    "play.drawer",
  ),
  "play.drawer.title": control(
    "Drawer title",
    "The name of this drawer.",
    "play.drawer",
  ),
  "play.drawer.save": control(
    "Save drawer",
    "Keep the drawer note.",
    "play.drawer",
  ),
  "play.drawer.close": control(
    "Close drawer",
    "Close the side drawer.",
    "play.drawer",
  ),
} satisfies Record<string, HelpEntryInput>;

/* Icon names for the panel rows. components/site/help-icons.tsx draws them. */
const icons: Partial<Record<keyof typeof record, string>> = {
  "site.header.skip": "skip",
  "site.header.home": "home",
  "site.header.nav": "compass",
  "site.header.menu": "menu",
  "site.header.search": "search",
  "site.header.theme": "theme",
  "site.header.customize": "sliders",
  "site.header.github": "github",
  "site.header.help": "help",
  "site.search.query": "input",
  "site.search.close": "close",
  "site.footer.github": "github",
  "site.footer.npm": "npm",
  "site.footer.drawer": "external",
  "site.hero.copy": "copy",
  "site.hero.docs": "docs",
  "site.hero.play": "terminal",
  "site.hero.github": "github",
  "site.hero.install": "package",
  "site.how.steps": "steps",
  "site.how.show": "locate",
  "site.closing.help": "help",
  "site.closing.quickstart": "rocket",
  "site.frameworks": "layers",
  "site.copy-code": "copy",
  "site.copy-page": "file",
  "site.docs.sidebar": "sidebar",
  "site.docs.toc": "toc",
  "demo.help": "help",
  "demo.draft": "pencil",
  "demo.add": "plus",
  "demo.filter": "filter",
  "demo.item": "check-square",
  "demo.settings": "settings",
  "demo.notes": "notes",
  "demo.dialog.name": "tag",
  "demo.dialog.save": "save",
  "demo.dialog.close": "close",
  "demo.drawer.body": "text",
  "demo.drawer.close": "close",
  "play.scenario": "shapes",
  "play.editor.source": "braces",
  "play.editor.reset": "reset",
  "play.help": "help",
  "play.editor.copy": "copy",
  "play.example.react-vite": "external",
  "play.example.nextjs": "external",
  "play.example.react-router": "external",
  "play.example.vue": "external",
  "play.example.svelte": "external",
  "play.example.vanilla": "external",
  "play.dialogs.native-open": "window",
  "play.dialogs.native-confirm": "check",
  "play.dialogs.native-close": "close",
  "play.dialogs.radix-open": "window",
  "play.dialogs.radix-confirm": "check",
  "play.dialogs.radix-close": "close",
  "play.dialogs.outer-open": "window",
  "play.dialogs.outer-note": "note",
  "play.dialogs.outer-close": "close",
  "play.dialogs.inner-open": "window",
  "play.dialogs.inner-note": "note",
  "play.dialogs.inner-close": "close",
  "play.dialogs.behind": "layers",
  "play.toolbar.mark": "highlight",
  "play.toolbar.clear": "eraser",
  "play.toolbar.pin": "pin",
  "play.toolbar.move": "move",
  "play.toolbar.note": "message",
  "play.toolbar.flag": "flag",
  "play.toolbar.group": "group",
  "play.toolbar.sort": "sort",
  "play.table.scroll": "page-down",
  "play.table.filter": "filter",
  "play.table.row": "rows",
  "play.table.milestone": "milestone",
  "play.scrollers.sticky": "panel-top",
  "play.scrollers.mid": "map-pin",
  "play.scrollers.far": "map-pinned",
  "play.drawer.open": "panel-right",
  "play.drawer.behind": "input",
  "play.drawer.title": "heading",
  "play.drawer.save": "save",
  "play.drawer.close": "close",
};

const siteRegistry: HelpRegistry = defineHelp(
  Object.fromEntries(
    Object.entries(record).map(([id, entry]) => {
      const icon = icons[id as keyof typeof record];
      return [id, icon ? { ...entry, icon } : entry];
    }),
  ),
);

export default siteRegistry;
