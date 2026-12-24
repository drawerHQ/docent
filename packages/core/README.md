![@drawerhq/docent-core, the docent Engine package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/core.png)

# @drawerhq/docent-core

Registry, store, and scanning for in-app help that follows the current screen.

```bash
npm install @drawerhq/docent-core
```

Framework packages depend on this one. You usually install those instead, and import `defineHelp` from here.

```tsx
import { defineHelp } from "@drawerhq/docent-core";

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
```

## Size

Brotli budgets, measured the same way as the rest of the repository:

| Tier                                                | Budget |
| --------------------------------------------------- | ------ |
| Always loaded (`defineHelp`, local provider, store) | 3 kB   |
| Always loaded, plus the remote provider             | 4 kB   |
| Help mode (the whole entry)                         | 25 kB  |

## Docs

- [Introduction](https://docent.drawer.sh/docs)
- [API reference](https://docent.drawer.sh/docs/api/core)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
