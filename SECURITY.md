# Security

## Supported versions

| Version | Supported |
| ------- | --------- |
| 1.x     | Yes       |

## Reporting a vulnerability

Report privately through [GitHub private vulnerability reporting](https://github.com/drawerHQ/docent/security/advisories/new) on `drawerHQ/docent`.

Please do not open a public issue for a vulnerability.

We aim to acknowledge a report within 3 working days.

## In scope

- The `@drawerhq/docent-*` packages
- The `docent` command
- The website at docent.drawer.sh

## Design guarantees

- The packages make no network requests, except a remote content provider the host configures.
- The packages do not write storage.
- Descriptions use a small Markdown subset. Links may be `http`, `https`, or relative. Other schemes, control characters, whitespace, a raw backslash, and a protocol-relative URL that starts with `//` are rejected.
