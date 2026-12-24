// @vitest-environment node
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const writer = join(repoRoot, "apps/site/scripts/write-headers.mjs");
const server = join(repoRoot, "scripts/serve-static.mjs");
const SCRIPT = "window.__docent = 1;";
const STYLE = "color: red";

function sha256(content: string): string {
  const digest = createHash("sha256").update(content, "utf8").digest("base64");
  return `'sha256-${digest}'`;
}

function childEnv(
  extra: Record<string, string | undefined>,
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.DOCENT_UMAMI_SRC;
  delete env.DOCENT_UMAMI_WEBSITE_ID;
  for (const [key, value] of Object.entries(extra)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  return env;
}

function writeFixture(dir: string): void {
  writeFileSync(
    join(dir, "index.html"),
    `<!doctype html><script>${SCRIPT}</script><div style="${STYLE}"></div>`,
  );
}

function generate(
  dir: string,
  extra: Record<string, string | undefined>,
): string {
  const dest = join(dir, "_headers");
  execFileSync(process.execPath, [writer, "--html", dir, "--dest", dest], {
    cwd: repoRoot,
    env: childEnv(extra),
    encoding: "utf8",
  });
  return readFileSync(dest, "utf8");
}

function policies(text: string): string[] {
  return text
    .split("\n")
    .filter((line) => line.includes("Content-Security-Policy:"))
    .map((line) => line.slice(line.indexOf(":") + 1).trim());
}

function directive(policy: string, name: string): string {
  const found = policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part === name || part.startsWith(`${name} `));
  if (!found) throw new Error(`${name} missing from ${policy}`);
  return found;
}

function expectBasePolicy(policy: string): void {
  expect(directive(policy, "default-src")).toBe("default-src 'self'");
  expect(directive(policy, "img-src")).toBe("img-src 'self' data:");
  expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
  expect(directive(policy, "base-uri")).toBe("base-uri 'self'");
  expect(directive(policy, "form-action")).toBe("form-action 'self'");
  expect(directive(policy, "script-src")).toContain("'self'");
  expect(directive(policy, "script-src")).toContain(sha256(SCRIPT));
  expect(directive(policy, "style-src")).toContain("'self'");
  expect(directive(policy, "style-src")).toContain("'unsafe-hashes'");
  expect(directive(policy, "style-src")).toContain(sha256(STYLE));
  expect(directive(policy, "connect-src")).toContain("'self'");
  // Cloudflare Web Analytics, injected on the live site.
  expect(directive(policy, "script-src")).toContain(
    "https://static.cloudflareinsights.com",
  );
  expect(directive(policy, "connect-src")).toContain(
    "https://cloudflareinsights.com",
  );
  expect(policy).not.toContain("unsafe-eval");
  expect(policy).not.toContain("unsafe-inline");
}

test("generated _headers carries the policy and omits Umami unless both variables are set", () => {
  const dir = mkdtempSync(join(tmpdir(), "docent-headers-"));
  try {
    writeFixture(dir);
    const plain = generate(dir, {});
    expect(plain).toContain("X-Content-Type-Options: nosniff");
    expect(plain).toContain("Referrer-Policy: strict-origin-when-cross-origin");
    expect(plain).toContain(
      "Permissions-Policy: camera=(), microphone=(), geolocation=()",
    );
    expect(plain).toContain(
      "Cache-Control: public, max-age=0, must-revalidate",
    );
    expect(plain).toContain("/_next/static/*");
    expect(plain).toContain("! Cache-Control");
    expect(plain).toContain(
      "Cache-Control: public, max-age=31536000, immutable",
    );
    expect(plain).not.toContain("unsafe-eval");
    expect(plain).not.toContain("umami.docent.test");
    for (const policy of policies(plain)) expectBasePolicy(policy);

    const srcOnly = generate(dir, {
      DOCENT_UMAMI_SRC: "https://umami.docent.test/script.js",
    });
    expect(srcOnly).not.toContain("umami.docent.test");

    const idOnly = generate(dir, {
      DOCENT_UMAMI_WEBSITE_ID: "site-id",
    });
    expect(idOnly).not.toContain("umami.docent.test");

    const both = generate(dir, {
      DOCENT_UMAMI_SRC: "https://umami.docent.test/script.js",
      DOCENT_UMAMI_WEBSITE_ID: "site-id",
    });
    for (const policy of policies(both)) {
      expect(directive(policy, "script-src")).toContain(
        "https://umami.docent.test",
      );
      expect(directive(policy, "connect-src")).toContain(
        "https://umami.docent.test",
      );
      expect(directive(policy, "default-src")).not.toContain(
        "umami.docent.test",
      );
      expect(policy).not.toContain("unsafe-eval");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function listen(
  port: number,
  dir: string,
  headers: string,
): Promise<ChildProcess> {
  const child = spawn(
    process.execPath,
    [server, dir, String(port), "--headers", headers],
    { cwd: repoRoot, stdio: ["ignore", "pipe", "pipe"] },
  );
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("static server did not start"));
    }, 5_000);
    child.stdout?.on("data", (chunk: Buffer) => {
      if (!chunk.toString().includes("serving")) return;
      clearTimeout(timer);
      resolve(child);
    });
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`static server exited ${code ?? "null"}`));
    });
  });
}

test("the home page has no rule of its own; /* covers it and the 404 page", () => {
  // Cloudflare does not let a "/" rule replace the /* policy, so a home page
  // rule would leave it with two policies, both enforced.
  const dir = mkdtempSync(join(tmpdir(), "docent-headers-"));
  const homeScript = "window.__home = 1;";
  const missingScript = "window.__missing = 1;";
  const pageScript = "window.__page = 1;";
  try {
    writeFileSync(
      join(dir, "index.html"),
      `<!doctype html><script>${homeScript}</script>`,
    );
    writeFileSync(
      join(dir, "404.html"),
      `<!doctype html><script>${missingScript}</script>`,
    );
    writeFileSync(
      join(dir, "page.html"),
      `<!doctype html><script>${pageScript}</script>`,
    );
    const text = generate(dir, {});
    const rules = text.split("\n").filter((line) => line.startsWith("/"));
    // /404 (the page at its own address) keeps a narrower policy; unknown
    // addresses get 404.html under /*.
    expect(rules).toEqual(["/*", "/_next/static/*", "/404", "/page"]);
    const [star] = policies(text);
    if (!star) throw new Error("no policy written");
    expect(directive(star, "script-src")).toContain(sha256(homeScript));
    expect(directive(star, "script-src")).toContain(sha256(missingScript));
    expect(directive(star, "script-src")).not.toContain(sha256(pageScript));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a JSON-LD block adds no script hash", () => {
  const dir = mkdtempSync(join(tmpdir(), "docent-headers-"));
  const data = '{"@context":"https://schema.org","@type":"WebSite"}';
  try {
    writeFileSync(
      join(dir, "index.html"),
      `<!doctype html><script>${SCRIPT}</script><script type="application/ld+json">${data}</script><div style="${STYLE}"></div>`,
    );
    const [policy] = policies(generate(dir, {}));
    if (!policy) throw new Error("no policy written");
    expectBasePolicy(policy);
    expect(directive(policy, "script-src")).not.toContain(sha256(data));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("serve-static applies the /* policy from --headers", async () => {
  const dir = mkdtempSync(join(tmpdir(), "docent-serve-"));
  const port = 4591;
  let child: ChildProcess | undefined;
  try {
    writeFixture(dir);
    const headers = join(dir, "_headers");
    generate(dir, {});
    child = await listen(port, dir, headers);
    const page = await fetch(`http://127.0.0.1:${port}/`);
    expect(page.status).toBe(200);
    const csp = page.headers.get("content-security-policy");
    expect(csp).toBeTruthy();
    expect(csp).toContain(sha256(SCRIPT));
    expect(csp).not.toContain("unsafe-eval");
    expect(page.headers.get("x-content-type-options")).toBe("nosniff");
    const asset = await fetch(`http://127.0.0.1:${port}/_next/static/app.js`);
    expect(asset.status).toBe(404);
    expect(asset.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
  } finally {
    child?.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
