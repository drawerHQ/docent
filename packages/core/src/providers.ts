import { type HelpRegistry, parseHelpJSON } from "./registry.js";
import type { HelpEntry } from "./types.js";

/** Remote load lifecycle exposed to hosts. */
export type HelpProviderStatus = "idle" | "loading" | "ready" | "error";

/** Reads one help entry, following the locale fallback chain. */
export interface HelpContentProvider {
  get(id: string, locale?: string): HelpEntry | undefined;
  /** Entries this provider can serve right now. Same shape as a registry. */
  entries?(): HelpEntry[];
}

/** Host storage for the last good remote payload. Core never touches browser storage. */
export interface HelpCache {
  read(): Promise<unknown | undefined>;
  write(value: unknown): Promise<void>;
}

/** Remote help layered on a local provider, with refresh and change listeners. */
export interface RemoteHelpProvider extends HelpContentProvider {
  entries(): HelpEntry[];
  readonly status: HelpProviderStatus;
  readonly lastError: Error | undefined;
  ready(): Promise<void>;
  refresh(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

/** Serves one registry per locale, falling back by language then default locale. */
export function createLocalProvider(
  registries: readonly HelpRegistry[],
  options?: { readonly defaultLocale?: string },
): HelpContentProvider {
  const defaultLocale = options?.defaultLocale ?? "en";
  return {
    get(id: string, locale?: string): HelpEntry | undefined {
      for (const candidate of localeChain(locale, defaultLocale)) {
        const registry = registries.find(
          (item) => item.locale.toLowerCase() === candidate,
        );
        const entry = registry?.get(id);
        if (entry) return entry;
      }
      return undefined;
    },
    entries(): HelpEntry[] {
      return (
        registries
          .find(
            (item) => item.locale.toLowerCase() === defaultLocale.toLowerCase(),
          )
          ?.entries() ?? []
      );
    },
  };
}

/** Loads remote help through the host, overriding fallback entries per id. */
export function createRemoteProvider(options: {
  readonly load: () => Promise<unknown>;
  readonly fallback: HelpContentProvider;
  readonly ttlMs?: number;
  readonly cache?: HelpCache;
}): RemoteHelpProvider {
  const ttlMs = options.ttlMs ?? 300_000;
  const listeners = new Set<() => void>();
  let memory: HelpRegistry | undefined;
  let loadedAt: number | undefined;
  let lastError: Error | undefined;
  let inflight: Promise<void> | undefined;
  let status: HelpProviderStatus = "idle";
  let cacheReadStarted = false;
  let readyPromise: Promise<void> | undefined;
  let settleReady: (() => void) | undefined;
  let firstLoadSettled = false;

  function touchReady(): void {
    if (readyPromise) return;
    readyPromise = new Promise<void>((resolve) => {
      settleReady = resolve;
    });
  }

  function ready(): Promise<void> {
    touchReady();
    if (firstLoadSettled) return Promise.resolve();
    return readyPromise as Promise<void>;
  }

  function markFirstLoadSettled(): void {
    if (firstLoadSettled) return;
    firstLoadSettled = true;
    settleReady?.();
    settleReady = undefined;
  }

  function ensureWork(force: boolean): void {
    touchReady();
    if (options.cache && !cacheReadStarted) {
      cacheReadStarted = true;
      void readCacheBackground();
    }
    void startLoad(force);
  }

  async function startLoad(force: boolean): Promise<void> {
    if (!force && isFresh()) return;
    if (inflight) {
      await inflight;
      return;
    }
    status = "loading";
    inflight = perform().finally(() => {
      inflight = undefined;
      markFirstLoadSettled();
    });
    await inflight;
  }

  async function perform(): Promise<void> {
    try {
      const raw = await options.load();
      const registry = parseHelpJSON(raw);
      await writeCache(raw);
      memory = registry;
      lastError = undefined;
      loadedAt = Date.now();
      status = "ready";
      notify();
    } catch (error) {
      lastError = toError(error);
      loadedAt = Date.now();
      status = "error";
    }
  }

  async function readCacheBackground(): Promise<void> {
    if (!options.cache) return;
    try {
      const cached = await options.cache.read();
      if (cached === undefined) return;
      const registry = parseHelpJSON(cached);
      if (memory === undefined) {
        memory = registry;
        notify();
      }
    } catch {
      // Invalid or unreadable cache keeps whatever is already being served.
    }
  }

  async function writeCache(value: unknown): Promise<void> {
    if (!options.cache) return;
    try {
      await options.cache.write(value);
    } catch {
      // A broken host cache does not discard help that already loaded.
    }
  }

  function isFresh(): boolean {
    return loadedAt !== undefined && Date.now() - loadedAt < ttlMs;
  }

  function notify(): void {
    for (const listener of [...listeners]) listener();
  }

  function resolveEntry(id: string, locale?: string): HelpEntry | undefined {
    const remote = memory?.get(id);
    if (remote) return remote;
    return options.fallback.get(id, locale);
  }

  function knownEntries(): HelpEntry[] {
    const fallback = options.fallback.entries?.() ?? [];
    if (!memory) return fallback.slice();
    const remote = memory.entries();
    const seen = new Set(remote.map((entry) => entry.id));
    return [...remote, ...fallback.filter((entry) => !seen.has(entry.id))];
  }

  return {
    get(id: string, locale?: string): HelpEntry | undefined {
      ensureWork(false);
      return resolveEntry(id, locale);
    },
    entries(): HelpEntry[] {
      ensureWork(false);
      return knownEntries();
    },
    ready,
    async refresh(): Promise<void> {
      touchReady();
      if (options.cache && !cacheReadStarted) {
        cacheReadStarted = true;
        void readCacheBackground();
      }
      await startLoad(true);
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    get status(): HelpProviderStatus {
      return status;
    },
    get lastError(): Error | undefined {
      return lastError;
    },
  };
}

function localeChain(
  locale: string | undefined,
  defaultLocale: string,
): string[] {
  const chain: string[] = [];
  const add = (value: string): void => {
    const key = value.toLowerCase();
    if (!chain.includes(key)) chain.push(key);
  };
  if (locale) {
    add(locale);
    const language = locale.toLowerCase().split("-")[0];
    if (language) add(language);
  }
  add(defaultLocale);
  return chain;
}

function toError(reason: unknown): Error {
  if (reason instanceof Error) return reason;
  if (typeof reason === "string") return new Error(reason);
  return new Error("Remote help failed to load.");
}
