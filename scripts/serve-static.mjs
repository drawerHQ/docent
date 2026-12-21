// Serves a static build for tests: node scripts/serve-static.mjs <dir> <port> [--spa <file>] [--headers <file>]
// Tries <path>, <path>.html and <path>/index.html; otherwise the --spa file (status 200) or 404.html.
// --headers is a Cloudflare _headers file. Every matching rule is applied in
// order, including the /* block. A later "! Name" removes a header an earlier rule set.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const [dirArg, portArg, ...rest] = process.argv.slice(2);
if (!dirArg || !portArg) {
  console.error(
    "usage: serve-static.mjs <dir> <port> [--spa <file>] [--headers <file>]",
  );
  process.exit(2);
}
const root = resolve(dirArg);
const port = Number(portArg);

function flag(name) {
  const index = rest.indexOf(name);
  if (index === -1) return undefined;
  const value = rest[index + 1];
  if (!value || value.startsWith("--")) {
    console.error(`missing value for ${name}`);
    process.exit(2);
  }
  return value;
}

const spa = flag("--spa");
const headersPath = flag("--headers");
if (headersPath && !existsSync(headersPath)) {
  console.error(`headers file not found: ${headersPath}`);
  process.exit(2);
}
const headerRules = headersPath
  ? parseHeaders(readFileSync(headersPath, "utf8"))
  : [];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

function isFile(path) {
  return existsSync(path) && statSync(path).isFile();
}

function find(pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(
    /^(\.\.[/\\])+/,
    "",
  );
  const base = join(root, safe);
  if (!base.startsWith(root)) return undefined;
  for (const candidate of [base, `${base}.html`, join(base, "index.html")]) {
    if (isFile(candidate)) return candidate;
  }
  return undefined;
}

function parseHeaders(text) {
  const rules = [];
  let current;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (line.trim() === "") {
      current = undefined;
      continue;
    }
    if (line.trimStart().startsWith("#")) continue;
    if (line.startsWith(" ") || line.startsWith("\t")) {
      if (!current) continue;
      const trimmed = line.trim();
      if (trimmed.startsWith("! ")) {
        current.items.push({
          name: trimmed.slice(2).trim(),
          unset: true,
        });
        continue;
      }
      const colon = trimmed.indexOf(":");
      if (colon === -1) continue;
      current.items.push({
        name: trimmed.slice(0, colon).trim(),
        value: trimmed.slice(colon + 1).trim(),
        unset: false,
      });
      continue;
    }
    current = { path: line.trim(), items: [] };
    rules.push(current);
  }
  return rules;
}

function pathMatches(pattern, pathname) {
  const star = pattern.indexOf("*");
  if (star === -1) return pattern === pathname;
  if (pattern.indexOf("*", star + 1) !== -1) return false;
  const prefix = pattern.slice(0, star);
  const suffix = pattern.slice(star + 1);
  return (
    pathname.startsWith(prefix) &&
    pathname.endsWith(suffix) &&
    pathname.length >= prefix.length + suffix.length
  );
}

function headersFor(pathname) {
  const headers = new Map();
  for (const rule of headerRules) {
    if (!pathMatches(rule.path, pathname)) continue;
    for (const item of rule.items) {
      const key = item.name.toLowerCase();
      if (item.unset) {
        headers.delete(key);
        continue;
      }
      const previous = headers.get(key);
      headers.set(key, previous ? `${previous}, ${item.value}` : item.value);
    }
  }
  return Object.fromEntries(headers);
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  let file = find(url.pathname);
  let status = 200;
  if (!file && spa && isFile(join(root, spa))) file = join(root, spa);
  if (!file) {
    status = 404;
    file = isFile(join(root, "404.html")) ? join(root, "404.html") : undefined;
  }
  const extra = headersFor(url.pathname);
  if (!file) {
    res
      .writeHead(404, {
        ...extra,
        "content-type": "text/plain; charset=utf-8",
      })
      .end("not found");
    return;
  }
  res.writeHead(status, {
    ...extra,
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
  });
  createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => {
  console.log(`serving ${root} on http://127.0.0.1:${port}`);
});
