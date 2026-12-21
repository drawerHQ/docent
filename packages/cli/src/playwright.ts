import { createRequire } from "node:module";
import type { DiagnoseResult, HelpArticle } from "@drawerhq/docent-core";
import {
  DEFAULT_EXCLUDE,
  DEFAULT_ID_PATTERN,
  DEFAULT_INCLUDE,
  type DocentConfig,
} from "./config.js";
import { expectNoMissing, isDiagnoseResult } from "./diagnose-report.js";
import { loadArticles, loadRegistry } from "./load.js";
import { isRecord } from "./record.js";

export { expectNoMissing };

const require = createRequire(import.meta.url);

export interface DocentPage {
  url(): string;
  addScriptTag(options: { path: string }): Promise<unknown>;
  evaluate<R>(
    pageFunction: (payload: PagePayload) => R,
    arg: PagePayload,
  ): Promise<R>;
}

export interface DiagnoseTarget {
  readonly registry: Record<string, unknown> | string;
  readonly articles?: readonly HelpArticle[] | string;
  readonly pathname?: string;
}

interface PagePayload {
  readonly record: Record<string, unknown>;
  readonly articles: readonly HelpArticle[] | null;
}

/** Injects the core IIFE when needed and returns a read-only diagnose result. */
export async function docentDiagnose(
  page: DocentPage,
  options: DiagnoseTarget,
): Promise<DiagnoseResult> {
  if (options.pathname !== undefined) {
    const pathname = new URL(page.url()).pathname;
    if (pathname !== options.pathname) {
      throw new Error(
        `Expected pathname ${options.pathname} but the page is ${pathname}.`,
      );
    }
  }
  const record = await registryRecord(options.registry);
  const articles = await articleList(options.articles);
  const present = await page.evaluate(
    (payload) => {
      void payload;
      const host = globalThis as { DocentCore?: unknown };
      return host.DocentCore !== undefined;
    },
    { record, articles },
  );
  if (!present) {
    await page.addScriptTag({ path: iifePath() });
  }
  const result: unknown = await page.evaluate(
    (payload) => {
      const host = globalThis as {
        DocentCore?: {
          defineHelp(input: Record<string, unknown>): {
            get(id: string): unknown;
          };
          diagnose(input: {
            lookup: (id: string) => unknown;
            registry: unknown;
          }): unknown;
        };
        __docentArticles?: readonly HelpArticle[] | null;
      };
      const core = host.DocentCore;
      if (!core) {
        throw new Error(
          "DocentCore did not load. Build @drawerhq/docent-core and expose the iife bundle.",
        );
      }
      host.__docentArticles = payload.articles;
      const registry = core.defineHelp(payload.record);
      return core.diagnose({
        lookup: (id: string) => registry.get(id),
        registry,
      });
    },
    { record, articles },
  );
  if (!isDiagnoseResult(result)) {
    throw new Error("diagnose did not return a DiagnoseResult.");
  }
  return result;
}

function iifePath(): string {
  return require.resolve("@drawerhq/docent-core/iife");
}

async function registryRecord(
  registry: Record<string, unknown> | string,
): Promise<Record<string, unknown>> {
  if (typeof registry === "string") {
    const loaded = await loadRegistry(process.cwd(), configFor(registry));
    return jsonRecord(loaded.record);
  }
  if (isRegistry(registry)) {
    const record: Record<string, unknown> = {};
    for (const entry of registry.entries()) {
      if (isRecord(entry) && typeof entry.id === "string") {
        record[entry.id] = entry;
      }
    }
    return jsonRecord(record);
  }
  return jsonRecord(registry);
}

async function articleList(
  articles: DiagnoseTarget["articles"],
): Promise<readonly HelpArticle[] | null> {
  if (articles === undefined) return null;
  if (typeof articles === "string") {
    const loaded = await loadArticles(
      process.cwd(),
      configFor(articles, articles),
    );
    return loaded ?? null;
  }
  if (!articles.every(isArticle)) {
    throw new Error(
      "articles must be HelpArticle values with id, title, summary, and body.",
    );
  }
  return articles;
}

function isArticle(value: HelpArticle): value is HelpArticle {
  const record: unknown = value;
  if (!isRecord(record)) return false;
  return (
    typeof record.id === "string" &&
    typeof record.title === "string" &&
    typeof record.summary === "string" &&
    Array.isArray(record.body)
  );
}

function configFor(registry: string, articles?: string): DocentConfig {
  return {
    registry,
    articles,
    include: DEFAULT_INCLUDE,
    exclude: DEFAULT_EXCLUDE,
    idPattern: DEFAULT_ID_PATTERN,
    coverage: [],
  };
}

function jsonRecord(record: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(record)) as Record<string, unknown>;
}

function isRegistry(value: Record<string, unknown>): value is {
  entries(): unknown[];
} {
  return typeof value.entries === "function";
}
