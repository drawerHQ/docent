// Builds a Cloudflare _headers file from the static export.
// Inline scripts and style attributes are hashed so the policy can omit
// 'unsafe-inline'. A page whose policy line would pass 2,000 characters
// (Cloudflare's per-line limit) drops hashes on the directive that does not
// fit and uses 'unsafe-inline' for that directive only.
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const LINE_LIMIT = 2000;
const MAX_RULES = 100;
const SHORT_CACHE = "public, max-age=0, must-revalidate";
// Cloudflare Web Analytics, which Cloudflare injects on the live site: its
// script, and where that script reports. Cookieless; disclosed in the footer
// and on the security page.
const CF_ANALYTICS_SCRIPT = "https://static.cloudflareinsights.com";
const CF_ANALYTICS_CONNECT = "https://cloudflareinsights.com";
const LONG_CACHE = "public, max-age=31536000, immutable";

const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function sha256(content) {
  const digest = createHash("sha256").update(content, "utf8").digest("base64");
  return `'sha256-${digest}'`;
}

function decodeHtml(value) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_match, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&amp;/g, "&");
}

function emptyScan() {
  return {
    scripts: new Set(),
    styles: new Set(),
    styleAttrs: new Set(),
    handlers: new Set(),
  };
}

function addAll(target, values) {
  for (const value of values) target.add(value);
}

function absorb(scan, html) {
  const withoutNotes = html.replace(
    /<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi,
    "",
  );
  const withoutScripts = withoutNotes.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (_full, attrs, body) => {
      // A JSON-LD block is data, not script: browsers never run it, so the
      // policy needs no hash for it.
      const data = /\btype\s*=\s*["']?application\/ld\+json/i.test(attrs);
      if (!data && !/\bsrc\s*=/i.test(attrs)) scan.scripts.add(body);
      return "";
    },
  );
  const withoutStyles = withoutScripts.replace(
    /<style\b[^>]*>([\s\S]*?)<\/style>/gi,
    (_full, body) => {
      scan.styles.add(body);
      return "";
    },
  );
  for (const match of withoutStyles.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)) {
    const value = match[1];
    if (value !== undefined) scan.styleAttrs.add(decodeHtml(value));
  }
  for (const match of withoutStyles.matchAll(/\sstyle\s*=\s*'([^']*)'/gi)) {
    const value = match[1];
    if (value !== undefined) scan.styleAttrs.add(decodeHtml(value));
  }
  for (const match of withoutStyles.matchAll(/\son[a-z]+\s*=\s*"([^"]*)"/gi)) {
    const value = match[1];
    if (value !== undefined) scan.handlers.add(decodeHtml(value));
  }
  for (const match of withoutStyles.matchAll(/\son[a-z]+\s*=\s*'([^']*)'/gi)) {
    const value = match[1];
    if (value !== undefined) scan.handlers.add(decodeHtml(value));
  }
}

function hashesOf(values) {
  return [...values].sort().map((value) => sha256(value));
}

function quoted(tokens) {
  return tokens.join(" ");
}

function policyFor(scan, umami, scriptInline, styleInline) {
  const script = ["'self'"];
  if (scriptInline) {
    script.push("'unsafe-inline'");
  } else {
    const handlerHashes = hashesOf(scan.handlers);
    if (handlerHashes.length > 0) script.push("'unsafe-hashes'");
    script.push(...hashesOf(scan.scripts), ...handlerHashes);
  }
  script.push(CF_ANALYTICS_SCRIPT);
  if (umami) script.push(umami);

  const style = ["'self'"];
  if (styleInline) {
    style.push("'unsafe-inline'");
  } else {
    const attrHashes = hashesOf(scan.styleAttrs);
    if (attrHashes.length > 0) style.push("'unsafe-hashes'");
    style.push(...hashesOf(scan.styles), ...attrHashes);
  }

  const connect = ["'self'", CF_ANALYTICS_CONNECT];
  if (umami) connect.push(umami);

  return [
    "default-src 'self'",
    `script-src ${quoted(script)}`,
    "img-src 'self' data:",
    `style-src ${quoted(style)}`,
    `connect-src ${quoted(connect)}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

function fitPolicy(scan, umami) {
  const attempts = [
    ["hashes", false, false],
    ["style-inline", false, true],
    ["script-inline", true, false],
    ["both-inline", true, true],
  ];
  for (const [mode, scriptInline, styleInline] of attempts) {
    const value = policyFor(scan, umami, scriptInline, styleInline);
    const line = `  Content-Security-Policy: ${value}`;
    if (line.length <= LINE_LIMIT && !value.includes("unsafe-eval")) {
      return { value, mode, length: line.length };
    }
  }
  throw new Error("no content security policy fits the Cloudflare line limit");
}

function umamiOrigin() {
  const src = process.env.DOCENT_UMAMI_SRC?.trim() ?? "";
  const id = process.env.DOCENT_UMAMI_WEBSITE_ID?.trim() ?? "";
  if (!src || !id) return undefined;
  try {
    const url = new URL(src);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

function htmlFiles(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) htmlFiles(path, found);
    else if (name.endsWith(".html")) found.push(path);
  }
  return found;
}

function urlPath(root, file) {
  const rel = relative(root, file).split(sep).join("/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) {
    const dir = rel.slice(0, -"/index.html".length);
    return dir.length === 0 ? "/" : `/${dir}`;
  }
  if (rel.endsWith(".html")) return `/${rel.slice(0, -".html".length)}`;
  return `/${rel}`;
}

function merge(into, extra) {
  addAll(into.scripts, extra.scripts);
  addAll(into.styles, extra.styles);
  addAll(into.styleAttrs, extra.styleAttrs);
  addAll(into.handlers, extra.handlers);
}

function render(htmlRoot) {
  const files = htmlFiles(htmlRoot);
  if (files.length === 0) {
    throw new Error(`no HTML in ${htmlRoot}`);
  }
  const byUrl = new Map();
  let notFound;
  for (const file of files) {
    const scan = emptyScan();
    absorb(scan, readFileSync(file, "utf8"));
    const rel = relative(htmlRoot, file).split(sep).join("/");
    if (rel === "404.html") notFound = scan;
    const url = urlPath(htmlRoot, file);
    const existing = byUrl.get(url);
    if (existing) merge(existing, scan);
    else byUrl.set(url, scan);
  }

  const umami = umamiOrigin();
  // On Cloudflare a "/" rule does not replace the /* policy: the home page got
  // both, and the browser enforced both, which blocked its inline scripts. So
  // the home page has no rule of its own; /* covers it and the 404 page.
  const home = byUrl.get("/");
  let starScan;
  if (notFound || home) {
    starScan = emptyScan();
    if (notFound) merge(starScan, notFound);
    if (home) merge(starScan, home);
  } else {
    starScan = filesScan(byUrl);
  }
  const star = fitPolicy(starScan, umami);
  const modes = new Map([[star.mode, 1]]);
  let longest = star.length;
  const pages = [];
  const urls = [...byUrl.keys()].sort((a, b) => {
    if (a === "/") return -1;
    if (b === "/") return 1;
    return a.localeCompare(b);
  });
  for (const url of urls) {
    if (url === "/") continue;
    const scan = byUrl.get(url);
    if (!scan) continue;
    const fitted = fitPolicy(scan, umami);
    if (fitted.value === star.value) continue;
    pages.push({ url, ...fitted });
    modes.set(fitted.mode, (modes.get(fitted.mode) ?? 0) + 1);
    if (fitted.length > longest) longest = fitted.length;
  }

  const collapsed = 2 + pages.length > MAX_RULES;
  const lines = [
    "# Generated during the site build. Do not edit.",
    "# /* keeps a short cache on HTML, Markdown, llms*.txt, and search.json.",
    "# /_next/static/* replaces that cache. A page replaces the policy with its own hashes.",
    "",
  ];
  if (collapsed) {
    const union = emptyScan();
    for (const scan of byUrl.values()) merge(union, scan);
    const fitted = fitPolicy(union, umami);
    lines.push(...starLines(fitted.value));
    console.log(
      `headers: collapsed ${byUrl.size} pages into /* (${fitted.mode}, line ${fitted.length})`,
    );
  } else {
    lines.push(...starLines(star.value));
    lines.push(
      "",
      "/_next/static/*",
      "  ! Cache-Control",
      `  Cache-Control: ${LONG_CACHE}`,
    );
    for (const page of pages) {
      lines.push(
        "",
        page.url,
        "  ! Content-Security-Policy",
        `  Content-Security-Policy: ${page.value}`,
      );
    }
    const modeText = [...modes]
      .map(([mode, count]) => `${mode}=${count}`)
      .join(" ");
    console.log(
      `headers: ${byUrl.size} pages, ${pages.length} page rules, longest line ${longest}, ${modeText}`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

function filesScan(byUrl) {
  const scan = emptyScan();
  for (const extra of byUrl.values()) merge(scan, extra);
  return scan;
}

function starLines(policy) {
  return [
    "/*",
    `  Content-Security-Policy: ${policy}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    `  Cache-Control: ${SHORT_CACHE}`,
  ];
}

const htmlRoot = resolve(arg("--html") ?? join(siteRoot, "out"));
const dest = arg("--dest");
const text = render(htmlRoot);
if (dest) {
  mkdirSync(dirname(resolve(dest)), { recursive: true });
  writeFileSync(dest, text);
} else {
  const publicFile = join(siteRoot, "public", "_headers");
  const outFile = join(htmlRoot, "_headers");
  mkdirSync(dirname(publicFile), { recursive: true });
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(publicFile, text);
  writeFileSync(outFile, text);
}
