import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";

const out = join(import.meta.dirname, "../out");
const htmlFiles = [];
collect(out, htmlFiles);
if (htmlFiles.length === 0) throw new Error(`no HTML in ${out}`);

const broken = [];
const external = new Set();
const pagesMissingOg = [];

for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  const urlPath = urlOf(file);
  for (const href of linksIn(html)) {
    const resolved = resolveLink(urlPath, href);
    if (resolved.external) {
      external.add(resolved.external);
      continue;
    }
    const target = findFile(resolved.path);
    if (!target) {
      broken.push(`${urlPath} -> ${href} (missing ${resolved.path})`);
      continue;
    }
    if (resolved.hash.length === 0) continue;
    const targetHtml = readFileSync(target, "utf8");
    const targetIds = new Set();
    for (const match of targetHtml.matchAll(
      /\s(?:id|name)=["']([^"']+)["']/g,
    )) {
      if (match[1]) targetIds.add(decodeURIComponent(match[1]));
    }
    if (!targetIds.has(resolved.hash)) {
      broken.push(`${urlPath} -> ${href} (missing #${resolved.hash})`);
    }
  }
  if (
    (urlPath === "/" || urlPath === "/docs" || urlPath.startsWith("/docs/")) &&
    !html.includes('property="og:image"') &&
    !html.includes("property='og:image'")
  ) {
    pagesMissingOg.push(urlPath);
  }
}

if (pagesMissingOg.length > 0) {
  for (const path of pagesMissingOg) {
    broken.push(`${path} has no og:image`);
  }
}
if (broken.length > 0) {
  console.error(broken.join("\n"));
  console.error(`${broken.length} broken internal links`);
  process.exit(1);
}
console.log(`0 broken internal links across ${htmlFiles.length} HTML files`);
console.log("external links (not fetched):");
for (const href of [...external].sort()) console.log(href);

function collect(dir, files) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) collect(path, files);
    else if (name.endsWith(".html")) files.push(path);
  }
}

function urlOf(file) {
  const rel = relative(out, file).split(sep).join("/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html"))
    return `/${rel.slice(0, -"/index.html".length)}`;
  if (rel.endsWith(".html")) return `/${rel.slice(0, -".html".length)}`;
  return `/${rel}`;
}

function linksIn(html) {
  const found = [];
  for (const match of html.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)) {
    if (match[1]) found.push(match[1]);
  }
  for (const match of html.matchAll(
    /property=["']og:image["'][^>]*content=["']([^"']+)["']/g,
  )) {
    if (match[1]) found.push(match[1]);
  }
  for (const match of html.matchAll(
    /content=["']([^"']+)["'][^>]*property=["']og:image["']/g,
  )) {
    if (match[1]) found.push(match[1]);
  }
  return found;
}

function resolveLink(fromPath, href) {
  if (
    href.startsWith("mailto:") ||
    href.startsWith("data:") ||
    href.startsWith("javascript:")
  ) {
    return { external: href };
  }
  const base = `https://docent.drawer.sh${fromPath.endsWith("/") ? fromPath : `${fromPath}/`}`;
  let url;
  try {
    url = new URL(href, base);
  } catch {
    return { path: href, hash: "" };
  }
  if (url.origin !== "https://docent.drawer.sh") return { external: href };
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "/";
  return { path, hash: decodeURIComponent(url.hash.replace(/^#/, "")) };
}

function findFile(pathname) {
  const safe = pathname.replace(/^\/+/, "");
  const base = join(out, safe);
  for (const candidate of [base, `${base}.html`, join(base, "index.html")]) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // try the next candidate
    }
  }
  if (extname(pathname).length > 0) return undefined;
  return undefined;
}
