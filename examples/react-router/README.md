![Slips, the docent example app in React Router](https://raw.githubusercontent.com/drawerHQ/docent/main/.github/assets/readme/example-react-router.png)

# Slips (React Router)

A small notes strip: pin a slip, search the strip, and open settings. The Help button opens a docent panel of the controls on this page. Inbox (`/`) and Archive (`/archive`) each have their own guide.

```bash
pnpm install
pnpm dev
```

Inside this monorepo, install from the repo root, then run `pnpm --filter example-react-router dev`.

Docent is wired in `src/App.tsx`. `HelpProvider` takes `src/help/registry.ts` and `src/help/articles.ts`. The pathname comes from React Router's `useLocation`, and `navigate` calls `useNavigate`. Routes are declared with `createBrowserRouter`. `HelpButton`, `HelpPanel`, and `HelpOverlay` are the help UI. `@drawerhq/docent-theme/theme.css` is imported once from `src/main.tsx`. Controls are tagged with `data-help`.

`pnpm check` compares those tags with the registry. `pnpm build` and `pnpm preview` serve the production build.

docent is part of [drawer.sh](https://drawer.sh): small, open-source tools, helpers and scripts for people who build software.
