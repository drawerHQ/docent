![Slips, the docent example app in React + Vite](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/example-react-vite.png)

# Slips (React + Vite)

A small notes strip: pin a slip, search the strip, and open settings. The Help button opens a docent panel of the controls on this page. Inbox (`/`) and Archive (`/archive`) each have their own guide.

```bash
pnpm install
pnpm dev
```

Inside this monorepo, install from the repo root, then run `pnpm --filter example-react-vite dev`.

Docent is wired in `src/App.tsx`: `HelpProvider` takes `src/help/registry.ts` and `src/help/articles.ts`, and the pathname comes from a tiny `history.pushState` router. `HelpButton`, `HelpPanel`, and `HelpOverlay` are the help UI. `@drawerhq/docent-theme/theme.css` is imported once from `src/main.tsx`. Controls are tagged with `data-help`.

`pnpm check` compares those tags with the registry. `pnpm build` and `pnpm preview` serve the production build.

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
