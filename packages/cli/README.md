![@drawerhq/docent-cli, the docent CLI package](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/cli.png)

# @drawerhq/docent-cli

Command line for docent init, check, diagnose, coverage, freshness, and draft.

```bash
npm install -D @drawerhq/docent-cli
npx docent init
npx docent check
```

`docent check` reads the tags and the registry and exits 1 when a tag has no entry.

Playwright helpers live on `@drawerhq/docent-cli/playwright`:

```ts
import {
  docentDiagnose,
  expectNoMissing,
} from "@drawerhq/docent-cli/playwright";
import type { Page } from "@playwright/test";

export async function checkPage(page: Page): Promise<void> {
  const result = await docentDiagnose(page, {
    registry: "src/help/registry.ts",
    pathname: "/inbox",
  });
  expectNoMissing(result);
}
```

## Size

Brotli budgets:

| Tier             | Budget |
| ---------------- | ------ |
| Library entry    | 1 kB   |
| `docent` command | 21 kB  |

## Docs

- [CLI](https://docent.drawer.sh/docs/cli)
- [Testing](https://docent.drawer.sh/docs/testing)

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
