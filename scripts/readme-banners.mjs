// README banners: one PNG per package, one for the repository and one per
// example, written to .github/assets/readme/. The READMEs link them by their
// raw.githubusercontent.com address so the same image shows on GitHub and on
// npm (npm shows a README change from the next published version).
//
// Run `pnpm banners` after changing a package's line here, and commit the
// images. It uses Playwright's Chromium; the fonts are drawer.sh's (SIL OFL,
// licences next to them in scripts/readme-banners/fonts/).
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fontDir = join(root, "scripts/readme-banners/fonts");
const outDir = join(root, ".github/assets/readme");

const WIDTH = 1280;
const HEIGHT = 328;

const PAPER = "#f4f1ea";
const INK = "#14172b";
const INK_2 = "#2c3048";
const GREEN = "#08694f";
const ULTRAMARINE = "#3443e8";
const BRASS = "#e7bd5c";

/** @type {{ file: string, kicker: string, title: string, line: string }[]} */
const banners = [
  {
    file: "docent",
    kicker: "Tool · Library",
    title: "docent",
    line: "In-app help that maps the screen. For React, Vue, Svelte and plain DOM.",
  },
  {
    file: "core",
    kicker: "Package · Engine",
    title: "@drawerhq/docent-core",
    line: "Registry, store and scanning for help that follows the current screen.",
  },
  {
    file: "theme",
    kicker: "Package · Styles",
    title: "@drawerhq/docent-theme",
    line: "One stylesheet for the badges, the help panel and the overlay.",
  },
  {
    file: "react",
    kicker: "Package · React",
    title: "@drawerhq/docent-react",
    line: "Provider, button, panel and overlay. Also covers Next.js and React Router.",
  },
  {
    file: "dom",
    kicker: "Package · Vanilla",
    title: "@drawerhq/docent-dom",
    line: "Framework-free custom elements that show help on any page.",
  },
  {
    file: "vue",
    kicker: "Package · Vue",
    title: "@drawerhq/docent-vue",
    line: "Vue plugin and components that show help for the current screen.",
  },
  {
    file: "svelte",
    kicker: "Package · Svelte",
    title: "@drawerhq/docent-svelte",
    line: "Svelte components that show help for the current screen.",
  },
  {
    file: "cli",
    kicker: "Package · CLI",
    title: "@drawerhq/docent-cli",
    line: "The docent command: init, check, diagnose, coverage, freshness and draft.",
  },
  {
    file: "ai",
    kicker: "Package · AI",
    title: "@drawerhq/docent-ai",
    line: "A screen summary built only from registry text, for an assistant you already run.",
  },
  ...[
    ["nextjs", "Next.js"],
    ["react-router", "React Router"],
    ["react-vite", "React + Vite"],
    ["vue", "Vue"],
    ["svelte", "SvelteKit"],
    ["vanilla", "Vanilla", "plain JavaScript"],
  ].map(([id, name, written = name]) => ({
    file: `example-${id}`,
    kicker: `Example · ${name}`,
    title: "Slips",
    line: `A small notes app in ${written}, with docent help for every control on the screen.`,
  })),
];

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const font = (file) =>
  `data:font/woff2;base64,${readFileSync(join(fontDir, file)).toString("base64")}`;

// docent's mark (the badge over a control), as on drawer.sh, in docent green
// with the badge number in the paper colour.
const docentMark = (size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.7 7H18.5A4 4 0 0 1 22.5 11V18.5A4 4 0 0 1 18.5 22.5H11A4 4 0 0 1 7 18.5V15.7A7.8 7.8 0 0 0 15.7 7z" fill="${GREEN}" opacity=".18"/><path d="M15.7 7H18.5A4 4 0 0 1 22.5 11V18.5A4 4 0 0 1 18.5 22.5H11A4 4 0 0 1 7 18.5V15.7" fill="none" stroke="${GREEN}" stroke-width="2.2" stroke-linecap="round"/><circle cx="8" cy="8" r="6.2" fill="${GREEN}"/><path d="M9.5 4.5H8.2L6 6v1.5l2.1-1.35V11.5h1.4z" fill="${PAPER}"/></svg>`;

// The drawer.sh mark for a light background, as in drawer.sh's Logo.astro.
const drawerMark = (size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2.5" width="19" height="8" rx="2.6" fill="${INK}"/><rect x="8" y="5.4" width="7" height="2.2" rx="1.1" fill="${PAPER}" opacity=".55"/><rect x="11" y="12" width="19" height="8" rx="2.6" fill="${ULTRAMARINE}"/><rect x="16.5" y="14.9" width="8" height="2.2" rx="1.1" fill="${BRASS}"/><rect x="2" y="21.5" width="19" height="8" rx="2.6" fill="${INK}"/><rect x="8" y="24.4" width="7" height="2.2" rx="1.1" fill="${PAPER}" opacity=".55"/></svg>`;

function html({ kicker, title, line }) {
  const size = title.length <= 8 ? 64 : 52;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:"Space Grotesk";src:url(${font("space-grotesk.woff2")}) format("woff2");font-weight:300 700}
@font-face{font-family:"Geist";src:url(${font("geist.woff2")}) format("woff2");font-weight:100 900}
@font-face{font-family:"JetBrains Mono";src:url(${font("jetbrains-mono.woff2")}) format("woff2");font-weight:100 800}
html,body{margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden}
body{box-sizing:border-box;display:flex;flex-direction:column;padding:40px 64px;
  background:radial-gradient(circle at 1px 1px,#14172b0d 1px,transparent 0) 0 0/22px 22px,${PAPER};
  color:${INK};font-family:Geist}
.top{display:flex;align-items:center;justify-content:space-between}
.name{display:flex;align-items:center;gap:14px;font:700 32px/1 "Space Grotesk";letter-spacing:-.035em}
.drawer{display:flex;align-items:center;gap:10px;font:700 22px/1 "Space Grotesk";letter-spacing:-.03em;color:${INK}}
.drawer .sh{color:${ULTRAMARINE}}
.rule{height:3px;border-radius:2px;background:${GREEN};margin:26px 0 30px}
.kicker{font:600 15px/1 "JetBrains Mono";letter-spacing:.14em;text-transform:uppercase;color:${GREEN}}
.title{margin-top:14px;font:700 ${size}px/1.05 "Space Grotesk";letter-spacing:-.035em;white-space:nowrap}
.line{margin-top:14px;font:400 23px/1.35 Geist;color:${INK_2}}
</style></head><body>
<div class="top">
  <div class="name">${docentMark(46)}docent</div>
  <div class="drawer">${drawerMark(28)}<span>drawer<span class="sh">.sh</span></span></div>
</div>
<div class="rule"></div>
<div class="kicker">${esc(kicker)}</div>
<div class="title">${esc(title)}</div>
<div class="line">${esc(line)}</div>
</body></html>`;
}

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
  });
  for (const banner of banners) {
    await page.setContent(html(banner), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(
      () => document.body.scrollHeight > window.innerHeight,
    );
    if (overflow) throw new Error(`${banner.file}: text does not fit`);
    const path = join(outDir, `${banner.file}.png`);
    await page.screenshot({ path });
    console.log(`banners: ${path.slice(root.length + 1)}`);
  }
} finally {
  await browser.close();
}
