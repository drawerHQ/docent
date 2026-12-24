![@drawerhq/docent-react, the docent React package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/react.png)

# @drawerhq/docent-react

React provider, button, panel, and overlay for docent help.

```bash
npm install @drawerhq/docent-core @drawerhq/docent-react @drawerhq/docent-theme
npm install -D @drawerhq/docent-cli
npx docent init
```

Import the theme once, at the root of the app:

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

## Size

Brotli budgets. React and React DOM are not counted.

| Tier          | Budget |
| ------------- | ------ |
| Always loaded | 3 kB   |
| Help mode     | 25 kB  |
| Guides        | 5 kB   |

## Docs

- [React quickstart](https://docent.drawer.sh/docs/quickstart/react)
- [API reference](https://docent.drawer.sh/docs/api/react)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
