![docent, in-app help that maps the screen. Part of drawer.sh.](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/docent.png)

# docent

Tag the controls in your app. docent turns them into a live, numbered map of the current screen, with the help text next to each one.

The app stays usable while help is on. The index follows the active dialog or drawer. Help text lives in your repository, next to the code.

Docs: [docent.drawer.sh/docs](https://docent.drawer.sh/docs). Playground: [docent.drawer.sh/play](https://docent.drawer.sh/play). Examples: [examples/](https://github.com/drawerHQ/docent/tree/main/examples).

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.

## React, in one file

```bash
npm install @drawerhq/docent-core @drawerhq/docent-react @drawerhq/docent-theme
npm install -D @drawerhq/docent-cli
npx docent init
```

```ts
import "@drawerhq/docent-theme/theme.css";
```

```tsx
import { defineHelp } from "@drawerhq/docent-core";
import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
} from "@drawerhq/docent-react";
import type { ReactElement } from "react";

const help = defineHelp({
  "slips.add": {
    title: "Add slip",
    summary: "Add a slip to the inbox.",
  },
  "slips.archive": {
    title: "Archive",
    summary: "Open the archive.",
  },
});

export function App(): ReactElement {
  return (
    <HelpProvider content={help} adapter={{ pathname: "/" }}>
      <button type="button" data-help="slips.add">
        Add
      </button>
      <a href="/archive" data-help="slips.archive">
        Archive
      </a>
      <HelpButton>Help</HelpButton>
      <HelpPanel />
      <HelpOverlay />
    </HelpProvider>
  );
}
```

## Frameworks

| Framework    | Package                   | Quickstart                                                            |
| ------------ | ------------------------- | --------------------------------------------------------------------- |
| React        | `@drawerhq/docent-react`  | [React](https://docent.drawer.sh/docs/quickstart/react)               |
| Next.js      | `@drawerhq/docent-react`  | [Next.js](https://docent.drawer.sh/docs/quickstart/nextjs)            |
| React Router | `@drawerhq/docent-react`  | [React Router](https://docent.drawer.sh/docs/quickstart/react-router) |
| Vue          | `@drawerhq/docent-vue`    | [Vue](https://docent.drawer.sh/docs/quickstart/vue)                   |
| Svelte       | `@drawerhq/docent-svelte` | [Svelte](https://docent.drawer.sh/docs/quickstart/svelte)             |
| Vanilla      | `@drawerhq/docent-dom`    | [Vanilla](https://docent.drawer.sh/docs/quickstart/vanilla)           |

`@drawerhq/docent-core` is the engine. `@drawerhq/docent-theme` is the stylesheet. `@drawerhq/docent-cli` is the `docent` command. `@drawerhq/docent-ai` builds a screen summary from registry text for an assistant you already run.

## Size

Figures are brotli, measured the same way in this repository.

| Tier          | Budget                                                          |
| ------------- | --------------------------------------------------------------- |
| Always loaded | 3 kB (3.5 kB for Vue and Svelte, which include the DOM package) |
| Help mode     | 25 kB (25.5 kB for plain DOM, Vue and Svelte)                   |
| Theme         | 3 kB, counted on its own                                        |

## Privacy

The packages do not open a connection, except a remote content provider you pass in, and they do not write `localStorage` or `sessionStorage`. `onEvent` emits ids and counts, and only to your adapter. The website can count pages with cookieless self-hosted Umami when that is enabled: no cookies and no personal data. The packages never send anything.

## Licence

[Apache-2.0](LICENSE). Contributions use the [Developer Certificate of Origin](https://developercertificate.org/). See [CONTRIBUTING.md](CONTRIBUTING.md).
