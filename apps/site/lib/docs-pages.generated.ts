export const docsPages = [
  {
    title: "Introduction",
    href: "/docs",
    description:
      "You use docent to tag the controls on a screen and show help for the ones that are there now.",
  },
  {
    title: "React",
    href: "/docs/quickstart/react",
    description:
      "You add docent to a Vite React app by tagging controls, writing a registry, and mounting the provider.",
  },
  {
    title: "Next.js",
    href: "/docs/quickstart/nextjs",
    description:
      "You mount docent in the App Router from a client provider, and a server component can still render the tagged controls.",
  },
  {
    title: "React Router",
    href: "/docs/quickstart/react-router",
    description:
      "You pass the current location and navigate into the docent adapter so the index follows the route.",
  },
  {
    title: "Vue",
    href: "/docs/quickstart/vue",
    description:
      "You register the Vue plugin, tag two controls, and keep the pathname in sync when the router moves.",
  },
  {
    title: "Svelte",
    href: "/docs/quickstart/svelte",
    description:
      "You call setDocent from a SvelteKit layout, tag two controls, and refresh help after a client navigation.",
  },
  {
    title: "Vanilla",
    href: "/docs/quickstart/vanilla",
    description:
      "You create one help instance and register the custom elements, then tag controls in the page you render.",
  },
  {
    title: "Tags and ids",
    href: "/docs/concepts/tags",
    description:
      "You put a stable id on each control with data-help, and that id is the registry key.",
  },
  {
    title: "Topics and instances",
    href: "/docs/concepts/topics",
    description:
      "One registry id is one topic, and each tagged element with that id is an instance.",
  },
  {
    title: "Rendered, visible, and relevant",
    href: "/docs/concepts/visibility",
    description:
      "Help lists controls that are on the current screen, and it only badges the ones you can see.",
  },
  {
    title: "Scopes, dialogs, and drawers",
    href: "/docs/concepts/scopes",
    description:
      "The index follows the dialog or drawer that is open, and the page index returns when it closes.",
  },
  {
    title: "Reading order",
    href: "/docs/concepts/reading-order",
    description:
      "Badge numbers follow the order a keyboard user meets the controls, with global controls folded last.",
  },
  {
    title: "Articles and route matching",
    href: "/docs/concepts/articles",
    description:
      "An article is a longer guide, and its routes decide which pages list it.",
  },
  {
    title: "Content lifecycle",
    href: "/docs/concepts/lifecycle",
    description:
      "You record which app version the text was checked against, and you point a retired id at its replacement.",
  },
  {
    title: "Content providers",
    href: "/docs/concepts/providers",
    description:
      "A provider supplies the registry for the current locale, from memory or from a loader you write.",
  },
  {
    title: "Shadow DOM",
    href: "/docs/concepts/shadow-dom",
    description:
      "The scan includes open shadow roots, and it leaves closed roots and cross-origin frames alone.",
  },
  {
    title: "Canvas controls",
    href: "/docs/concepts/canvas",
    description:
      "You register a control that has no tagged element, and you report its rectangle yourself.",
  },
  {
    title: "Radix and shadcn",
    href: "/docs/dialogs/radix",
    description:
      "Radix Dialog is detected because it hides the rest of the page. shadcn/ui wraps that dialog and is not tested on its own.",
  },
  {
    title: "React Aria",
    href: "/docs/dialogs/react-aria",
    description:
      "A React Aria modal is detected from the suppression it applies to the rest of the page.",
  },
  {
    title: "Headless UI",
    href: "/docs/dialogs/headless-ui",
    description:
      "A Headless UI dialog is detected from aria-modal on the dialog element.",
  },
  {
    title: "MUI",
    href: "/docs/dialogs/mui",
    description:
      "A Material UI dialog is detected from aria-modal on the dialog element.",
  },
  {
    title: "Ark, Chakra, and Zag",
    href: "/docs/dialogs/ark",
    description:
      "An Ark UI dialog is detected from aria-modal. Ark is built on Zag.js, and Chakra UI v3 uses Ark.",
  },
  {
    title: "Mantine",
    href: "/docs/dialogs/mantine",
    description:
      "A Mantine modal is detected from aria-modal on the dialog element.",
  },
  {
    title: "Native dialog",
    href: "/docs/dialogs/native",
    description:
      "A native dialog element that is showing as a modal is the top layer, and docent scopes help to it.",
  },
  {
    title: "Panel modes",
    href: "/docs/ui/panel",
    description:
      "The help panel is docked, floating, or a sheet. A viewport of 767px or narrower uses the sheet unless you set the mode.",
  },
  {
    title: "The UX of in-app help",
    href: "/docs/ui/design",
    description:
      "Why docent pairs numbered controls with a help panel, how that design changes inside a dialog, and when a clearer label would do more good.",
  },
  {
    title: "Row icons",
    href: "/docs/ui/icons",
    description:
      "An entry names an icon with icon, and your app draws it in that entry's panel row.",
  },
  {
    title: "Theming",
    href: "/docs/ui/theming",
    description:
      "You theme docent with the CSS variables in @drawerhq/docent-theme, including light, dark, and forced colours.",
  },
  {
    title: "Translations and RTL",
    href: "/docs/ui/i18n",
    description:
      "You replace UI strings with createMessages, and the writing direction follows the locale unless you set dir.",
  },
  {
    title: "Hotkeys",
    href: "/docs/ui/hotkeys",
    description:
      "You move through the help index with the keyboard. Nothing opens help on its own.",
  },
  {
    title: "@drawerhq/docent-core",
    href: "/docs/api/core",
    description:
      "Every public export of the engine, with the signature from the built types.",
  },
  {
    title: "@drawerhq/docent-react",
    href: "/docs/api/react",
    description:
      "Every public export of the React adapter, including the guides entry.",
  },
  {
    title: "@drawerhq/docent-dom",
    href: "/docs/api/dom",
    description: "Every public export of the custom-element adapter.",
  },
  {
    title: "@drawerhq/docent-vue",
    href: "/docs/api/vue",
    description:
      "Every public export of the Vue adapter, including the router entry.",
  },
  {
    title: "@drawerhq/docent-svelte",
    href: "/docs/api/svelte",
    description:
      "Every public export of the Svelte adapter, including the SvelteKit entry.",
  },
  {
    title: "@drawerhq/docent-theme",
    href: "/docs/api/theme",
    description: "The theme stylesheet export and the CSS variables it sets.",
  },
  {
    title: "@drawerhq/docent-ai",
    href: "/docs/api/ai",
    description: "Every public export of the screen-context helper.",
  },
  {
    title: "@drawerhq/docent-cli",
    href: "/docs/api/cli",
    description: "Playwright helpers for diagnosing a page.",
  },
  {
    title: "CLI",
    href: "/docs/cli",
    description:
      "What each docent command does, which flags it takes, and which exit codes the process returns.",
  },
  {
    title: "Accessibility",
    href: "/docs/accessibility",
    description:
      "docent aims at WCAG 2.2 AA. This page says what is automated and what has not been done.",
  },
  {
    title: "Security and privacy",
    href: "/docs/security",
    description:
      "Apart from its own code-split chunk, docent makes no network requests.",
  },
  {
    title: "Strict CSP",
    href: "/docs/csp",
    description:
      "docent runs under a Content-Security-Policy that disallows inline scripts and eval.",
  },
  {
    title: "AI",
    href: "/docs/ai",
    description:
      "You can hand a host assistant a screen summary built from registry text, and you can highlight a control by id.",
  },
  {
    title: "Testing",
    href: "/docs/testing",
    description:
      "You check that tagged controls have registry entries, in unit tests and in the browser.",
  },
  {
    title: "From Intro.js",
    href: "/docs/migration/introjs",
    description:
      "You move Intro.js hints onto data-help ids and a registry, and you drop the manual refresh.",
  },
  {
    title: "From Driver.js",
    href: "/docs/migration/driverjs",
    description:
      "You move Driver.js hints from selectors in JavaScript onto data-help ids and a registry.",
  },
  {
    title: "Changelog",
    href: "/docs/changelog",
    description:
      "Package releases, or the pending release when nothing has been published.",
  },
] as const;
