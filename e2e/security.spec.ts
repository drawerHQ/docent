import { expect, type Page, test } from "@playwright/test";
import { fixturesOrigin, svelteOrigin, vueOrigin } from "./fixture-targets.ts";

test.describe.configure({ timeout: 120_000 });

const MODALS = [
  "radix-latest",
  "radix-1-1-16",
  "radix-nested",
  "radix-menu",
  "radix-untagged",
  "radix-non-modal",
  "headless-ui",
  "mui",
  "react-aria",
  "ark",
  "mantine",
  "native-transform",
  "native-closedby",
] as const;

const ADAPTER_MODALS = ["radix-latest", "native-transform"] as const;

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
].join("; ");

const STATIC = new Set([
  "document",
  "stylesheet",
  "script",
  "image",
  "font",
  "media",
  "manifest",
  "other",
]);

interface Hit {
  url: string;
  type: string;
  rsc: string;
  prefetch: string;
  nextUrl: string;
}

interface Flow {
  name: string;
  url: string;
  origin: string;
  topic: boolean;
  dialog: "modal" | "settings" | "none";
  article?: RegExp;
  remote: boolean;
  search: string;
  sign:
    | "fixtures"
    | "plain"
    | "remote"
    | "menu"
    | "canvas"
    | "modal"
    | "one"
    | "slips";
}

function url(origin: string, path: string, ui?: string): string {
  const next = new URL(path, origin);
  if (ui) next.searchParams.set("ui", ui);
  return next.toString();
}

function pageFlow(
  origin: string,
  label: string,
  path: string,
  ui: string | undefined,
  options: Omit<Flow, "name" | "url" | "origin" | "remote"> & {
    remote?: boolean;
  },
): Flow {
  return {
    name: `${label} ${path}`,
    url: url(origin, path, ui),
    origin,
    remote: options.remote ?? false,
    topic: options.topic,
    dialog: options.dialog,
    article: options.article,
    search: options.search,
    sign: options.sign,
  };
}

function adapterFlows(origin: string, ui: string): Flow[] {
  const flows: Flow[] = [
    pageFlow(origin, ui, "/dom-matrix", ui, {
      topic: true,
      dialog: "none",
      article: /This page/,
      search: "page",
      sign: "one",
    }),
  ];
  for (const modal of ADAPTER_MODALS) {
    flows.push(
      pageFlow(origin, ui, `/modal/${modal}`, ui, {
        topic: true,
        dialog: "modal",
        article: /Dialogs/,
        search: "dialog",
        sign: "modal",
      }),
    );
  }
  return flows;
}

function fixtureFlows(
  origin: string,
  ui: string,
  modals: readonly string[],
): Flow[] {
  const flows: Flow[] = [
    pageFlow(origin, ui, "/", ui, {
      topic: true,
      dialog: "none",
      search: "demo",
      sign: "fixtures",
    }),
    pageFlow(origin, ui, "/dom-matrix", ui, {
      topic: true,
      dialog: "none",
      article: /This page/,
      search: "page",
      sign: "plain",
    }),
    pageFlow(origin, ui, "/remote", ui, {
      topic: true,
      dialog: "none",
      article: /Remote guide/,
      remote: true,
      search: "remote",
      sign: "remote",
    }),
    pageFlow(origin, ui, "/perf/500", ui, {
      topic: true,
      dialog: "none",
      search: "perf",
      sign: "menu",
    }),
    pageFlow(origin, ui, "/perf/1000", ui, {
      topic: true,
      dialog: "none",
      search: "perf",
      sign: "menu",
    }),
    pageFlow(origin, ui, "/perf/map", ui, {
      topic: true,
      dialog: "none",
      search: "map",
      sign: "canvas",
    }),
  ];
  for (const modal of modals) {
    flows.push(
      pageFlow(origin, ui, `/modal/${modal}`, ui, {
        topic: true,
        dialog: "modal",
        article: /Dialogs/,
        search: "dialog",
        sign: "modal",
      }),
    );
  }
  return flows;
}

const exampleBase = Number(process.env.DOCENT_EXAMPLES_PORT_BASE ?? 4500);
const examples = [
  "react-vite",
  "nextjs",
  "react-router",
  "vue",
  "svelte",
  "vanilla",
] as const;

const flows: Flow[] = [
  ...fixtureFlows(fixturesOrigin, "react", MODALS),
  ...fixtureFlows(fixturesOrigin, "dom", MODALS),
  ...adapterFlows(vueOrigin, "vue"),
  ...adapterFlows(svelteOrigin, "svelte"),
  ...examples.map((name, index) =>
    pageFlow(`http://127.0.0.1:${exampleBase + index}`, name, "/", undefined, {
      topic: true,
      dialog: "settings",
      article: /Writing a slip/,
      search: "slip",
      sign: "slips",
    }),
  ),
];

function isRemote(hit: Hit, origin: string): boolean {
  const requestUrl = new URL(hit.url);
  return (
    requestUrl.origin === origin &&
    requestUrl.pathname === "/remote-help.json" &&
    (hit.type === "fetch" || hit.type === "xhr")
  );
}

function isOwnAsset(hit: Hit, origin: string, nextApp: boolean): boolean {
  const requestUrl = new URL(hit.url);
  if (requestUrl.origin !== origin) return false;
  if (STATIC.has(hit.type)) return true;
  // Next's static export loads its own routes and flight files with fetch.
  if (!nextApp || (hit.type !== "fetch" && hit.type !== "xhr")) return false;
  const file = requestUrl.pathname.split("/").pop() ?? "";
  return (
    hit.rsc === "1" ||
    hit.prefetch === "1" ||
    hit.nextUrl !== "" ||
    requestUrl.pathname.includes("__next.") ||
    !file.includes(".")
  );
}

async function installProbes(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const counts = {
      setItem: 0,
      removeItem: 0,
      clear: 0,
      cookie: 0,
      indexedDB: 0,
      caches: 0,
      beacon: 0,
    };
    window.__docentStorageCounts = counts;
    const note = (message: string): void => {
      window.__docentProbeError = window.__docentProbeError
        ? `${window.__docentProbeError}; ${message}`
        : message;
    };
    try {
      const proto = Storage.prototype;
      const setItem = proto.setItem;
      const removeItem = proto.removeItem;
      const clear = proto.clear;
      proto.setItem = function setItemCounted(
        key: string,
        value: string,
      ): void {
        counts.setItem += 1;
        setItem.call(this, key, value);
      };
      proto.removeItem = function removeItemCounted(key: string): void {
        counts.removeItem += 1;
        removeItem.call(this, key);
      };
      proto.clear = function clearCounted(): void {
        counts.clear += 1;
        clear.call(this);
      };
    } catch (error) {
      note(error instanceof Error ? error.message : "storage probe failed");
    }
    try {
      const cookie = Object.getOwnPropertyDescriptor(
        Document.prototype,
        "cookie",
      );
      if (!cookie?.get || !cookie.set) {
        note("cookie descriptor missing");
      } else {
        Object.defineProperty(Document.prototype, "cookie", {
          configurable: true,
          enumerable: cookie.enumerable,
          get(this: Document) {
            return cookie.get?.call(this);
          },
          set(this: Document, value: string) {
            counts.cookie += 1;
            cookie.set?.call(this, value);
          },
        });
      }
    } catch (error) {
      note(error instanceof Error ? error.message : "cookie probe failed");
    }
    try {
      const openDb = indexedDB.open.bind(indexedDB);
      indexedDB.open = (name: string, version?: number): IDBOpenDBRequest => {
        counts.indexedDB += 1;
        return openDb(name, version);
      };
    } catch (error) {
      note(error instanceof Error ? error.message : "indexedDB probe failed");
    }
    try {
      const cachesApi = window.caches;
      if (!cachesApi) {
        note("caches missing");
      } else {
        const openCache = cachesApi.open.bind(cachesApi);
        cachesApi.open = (name: string): Promise<Cache> => {
          counts.caches += 1;
          return openCache(name);
        };
      }
    } catch (error) {
      note(error instanceof Error ? error.message : "caches probe failed");
    }
    try {
      const beacon = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = (
        target: string | URL,
        data?: BodyInit | null,
      ): boolean => {
        counts.beacon += 1;
        return beacon(target, data);
      };
    } catch (error) {
      note(error instanceof Error ? error.message : "beacon probe failed");
    }
  });
}

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    const idle = () =>
      new Promise<void>((resolve) => {
        if (typeof requestIdleCallback === "function") {
          requestIdleCallback(() => resolve(), { timeout: 2000 });
        } else {
          // Help mode prefetches on a 2s timer when idle callbacks are missing.
          setTimeout(resolve, 2100);
        }
      });
    await idle();
    await idle();
  });
  await page.waitForLoadState("networkidle");
}

async function expectSign(page: Page, flow: Flow): Promise<void> {
  if (flow.sign === "fixtures") {
    await expect(
      page.getByRole("heading", { name: "Fixtures", level: 1 }),
    ).toBeVisible();
    return;
  }
  if (flow.sign === "plain") {
    await expect(
      page.getByRole("button", { name: "Plain", exact: true }),
    ).toBeVisible();
    return;
  }
  if (flow.sign === "remote") {
    await expect(
      page.getByRole("heading", { name: "Remote help", level: 1 }),
    ).toBeVisible();
    return;
  }
  if (flow.sign === "menu") {
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
    return;
  }
  if (flow.sign === "canvas") {
    await expect(page.locator("canvas")).toBeVisible();
    return;
  }
  if (flow.sign === "modal") {
    await expect(page.getByTestId("open-modal")).toBeVisible();
    return;
  }
  if (flow.sign === "one") {
    await expect(
      page.getByRole("button", { name: "One", exact: true }),
    ).toBeVisible();
    return;
  }
  await expect(
    page.getByRole("heading", { name: "Slips", level: 1 }),
  ).toBeVisible();
}

async function park(page: Page): Promise<void> {
  const panel = page.locator(".docent-fixture-panel");
  if ((await panel.count()) === 0) return;
  await panel.evaluate((el) => {
    if (!(el instanceof HTMLElement)) return;
    el.style.insetBlockStart = "0px";
    el.style.insetInlineStart = "auto";
    el.style.insetInlineEnd = "0px";
    el.style.maxBlockSize = "100vh";
    el.style.overflow = "auto";
    el.style.zIndex = "1";
  });
}

async function exercise(page: Page, flow: Flow): Promise<void> {
  const help = page.getByRole("button", { name: "Help", exact: true });
  await expect(help).toBeVisible();
  await help.click();
  await page
    .locator("[data-docent-part='panel']")
    .waitFor({ state: "attached" });
  if (flow.url.includes("/perf/map")) {
    // Badges move and are recreated every frame, so a locator click never lands.
    const selected = await page.evaluate(() => {
      const row = document.querySelector("[data-docent-part='row']");
      if (!(row instanceof HTMLElement)) return false;
      row.click();
      return true;
    });
    expect(selected, flow.name).toBe(true);
  } else if (flow.topic) {
    const badge = page.locator("[data-docent-part='badge']").first();
    await expect(badge).toBeVisible();
    await badge.click();
  }
  await park(page);
  await page.getByRole("tab", { name: "Guides" }).click();
  const search = page.getByRole("searchbox", { name: "Search help" });
  await expect(search).toBeVisible();
  await search.fill(flow.search);
  if (flow.article) {
    const article = page.getByRole("button", { name: flow.article });
    await expect(article).toBeVisible();
    await article.click();
    await expect(
      page.getByRole("heading", { name: flow.article, level: 3 }),
    ).toBeVisible();
  }
  if (flow.dialog === "modal") {
    await page.getByTestId("open-modal").click();
    await expect(
      page.locator('[role="dialog"], dialog[open]').first(),
    ).toBeVisible();
  }
  if (flow.dialog === "settings") {
    await page.locator("button[data-help='slips.settings']").click();
    await expect(page.locator("dialog[open]")).toBeVisible();
  }
}

for (const flow of flows) {
  test(`no network and no storage: ${flow.name}`, async ({ page }) => {
    const seen: Hit[] = [];
    page.on("request", (request) => {
      const headers = request.headers();
      seen.push({
        url: request.url(),
        type: request.resourceType(),
        rsc: headers.rsc ?? "",
        prefetch: headers["next-router-prefetch"] ?? "",
        nextUrl: headers["next-url"] ?? "",
      });
    });
    await installProbes(page);
    await page.goto(flow.url);
    await settle(page);
    await expectSign(page, flow);
    await exercise(page, flow);
    const remote = seen.filter((hit) => isRemote(hit, flow.origin));
    const illegal = seen.filter(
      (hit) =>
        !isOwnAsset(hit, flow.origin, flow.name.startsWith("nextjs")) &&
        !(flow.remote && isRemote(hit, flow.origin)),
    );
    expect(
      illegal.map((hit) => `${hit.type} ${hit.url}`),
      flow.name,
    ).toEqual([]);
    if (flow.remote) {
      expect(
        remote.length,
        seen.map((hit) => `${hit.type} ${hit.url}`).join("\n"),
      ).toBeGreaterThan(0);
    } else {
      expect(remote, flow.name).toEqual([]);
    }
    const probe = await page.evaluate(() => ({
      counts: window.__docentStorageCounts,
      error: window.__docentProbeError ?? "",
    }));
    expect(probe.error, flow.name).toBe("");
    expect(probe.counts, flow.name).toEqual({
      setItem: 0,
      removeItem: 0,
      clear: 0,
      cookie: 0,
      indexedDB: 0,
      caches: 0,
      beacon: 0,
    });
  });
}

test("strict CSP: help, topics, scrolling, and a dialog", async ({ page }) => {
  const consoleHits: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (
      text.includes("Content Security Policy") ||
      text.includes("Content-Security-Policy")
    ) {
      consoleHits.push(text);
    }
  });
  await page.addInitScript(() => {
    window.__docentCsp = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__docentCsp?.push({
        directive: event.violatedDirective,
        blocked: event.blockedURI,
        sample: event.sample,
      });
    });
  });
  await page.route("**/*", async (route) => {
    const requestUrl = route.request().url();
    if (
      !requestUrl.startsWith("http://") &&
      !requestUrl.startsWith("https://")
    ) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const headers = response.headers();
    headers["content-security-policy"] = CSP;
    await route.fulfill({ response, headers });
  });
  await page.goto(url(fixturesOrigin, "/modal/native-closedby", "react"));
  await settle(page);
  await expect(page.getByTestId("open-modal")).toBeVisible();
  const help = page.getByRole("button", { name: "Help", exact: true });
  await expect(help).toBeVisible();
  await help.click();
  const pageBadge = page.locator("[data-docent-part='badge']").first();
  await expect(pageBadge).toBeVisible();
  await pageBadge.click();
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await page.getByTestId("open-modal").click();
  const dialog = page.locator("dialog[open]");
  await expect(dialog).toBeVisible();
  const primary = dialog.getByRole("button", { name: "Primary" });
  await expect(primary).toBeVisible();
  const badges = page.locator("[data-docent-part='badge']");
  await expect(badges).not.toHaveCount(0);
  const primaryBox = await primary.boundingBox();
  if (!primaryBox) throw new Error("missing primary control");
  const count = await badges.count();
  let positioned = false;
  for (let index = 0; index < count; index += 1) {
    const box = await badges.nth(index).boundingBox();
    if (!box || box.width <= 0 || box.height <= 0) continue;
    const near =
      Math.abs(box.x - primaryBox.x) < 80 &&
      Math.abs(box.y - primaryBox.y) < 80;
    if (near) {
      positioned = true;
      break;
    }
  }
  expect(positioned).toBe(true);
  const violations = await page.evaluate(() => window.__docentCsp ?? []);
  expect(violations, JSON.stringify(violations)).toEqual([]);
  expect(consoleHits, consoleHits.join("\n")).toEqual([]);
});
