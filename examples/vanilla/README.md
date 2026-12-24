![Slips, the docent example app in Vanilla](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/example-vanilla.png)

# Slips (vanilla)

A small notes strip: pin a slip, search the strip, and open settings. The Help button opens a docent panel of the controls on this page. Inbox (`/`) and Archive (`/archive`) each have their own guide.

```bash
pnpm install
pnpm dev
```

Inside this monorepo, install from the repo root, then run `pnpm --filter example-vanilla dev`.

Docent is wired in `src/main.ts`. `createHelp` takes `src/help/registry.ts` and `src/help/articles.ts`. `defineElements` registers `<docent-button>`, `<docent-panel>`, and `<docent-overlay>`. The panel and overlay stay on `document.body`, outside the node the router redraws. The page router uses `history.pushState` and dispatches `popstate`, which is when this host re-reads `location.pathname`. `@drawerhq/docent-theme/theme.css` is imported once from `src/main.ts`. Controls are tagged with `data-help`.

`pnpm check` compares those tags with the registry. `pnpm build` and `pnpm preview` serve the production build.

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
