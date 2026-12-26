# @drawerhq/docent-react

## 1.0.2

### Patch Changes

- 8197ee6: On a phone, a control picked from the help sheet now scrolls to just above the folded sheet instead of behind it, including the last control on a page. Controls inside a `visibility: hidden` parent, such as a closed menu that stays mounted, are no longer listed or badged.
- Updated dependencies [8197ee6]
  - @drawerhq/docent-core@1.0.2

## 1.0.1

### Patch Changes

- 00cca7a: The Help panel's header and its On this page / Guides tabs stay in place; only the tab's content scrolls. Page badges no longer draw on docent's own panel: a badge that would land on it moves to a free corner of its control, or is left out when the panel covers the control.
- Updated dependencies [00cca7a]
  - @drawerhq/docent-core@1.0.1

## 1.0.0

### Major Changes

- 3d92172: docent 1.0: help mode for React, Vue, Svelte and plain DOM apps, the theme, the `docent` CLI and the AI screen-context helper.

### Patch Changes

- Updated dependencies [3d92172]
  - @drawerhq/docent-core@1.0.0
