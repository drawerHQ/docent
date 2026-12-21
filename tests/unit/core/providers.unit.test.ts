import { afterEach, expect, test, vi } from "vitest";
import {
  createLocalProvider,
  createRemoteProvider,
  defineHelp,
  HelpValidationError,
} from "../../../packages/core/src/index.ts";

const text = { title: "Title", summary: "Summary" };

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function localHelp() {
  return createLocalProvider(
    [
      defineHelp(
        {
          "projects.create": { title: "Create", summary: "New project" },
          help: { title: "Help", summary: "Home" },
        },
        { locale: "en" },
      ),
      defineHelp(
        { "projects.create": { title: "Criar", summary: "Novo projeto" } },
        { locale: "pt" },
      ),
      defineHelp(
        { "projects.create": { title: "Criar projeto", summary: "No Brasil" } },
        { locale: "pt-BR" },
      ),
    ],
    { defaultLocale: "en" },
  );
}

test("locale fallback walks exact, language, then the default", () => {
  const provider = localHelp();
  expect(provider.get("projects.create", "pt-BR")?.title).toBe("Criar projeto");
  expect(provider.get("projects.create", "PT-br")?.title).toBe("Criar projeto");
  expect(provider.get("projects.create", "pt")?.title).toBe("Criar");
  expect(provider.get("projects.create", "pt-PT")?.title).toBe("Criar");
  expect(provider.get("projects.create", "de")?.title).toBe("Create");
  expect(provider.get("projects.create")?.title).toBe("Create");
  expect(provider.get("help", "pt-BR")?.title).toBe("Help");
  expect(provider.get("missing.id", "en")).toBeUndefined();
});

test("remote entries override fallback entries per id", async () => {
  const fallback = createLocalProvider([
    defineHelp(
      {
        "map.layers.toggle": { title: "Local layers", summary: "On device" },
        help: { title: "Help", summary: "Home" },
      },
      { locale: "en" },
    ),
    defineHelp(
      { "map.layers.toggle": { title: "Camadas", summary: "No aparelho" } },
      { locale: "pt" },
    ),
  ]);
  const load = vi.fn(async () => ({
    "map.layers.toggle": {
      title: "Remote layers",
      summary: "From the network",
    },
  }));
  const provider = createRemoteProvider({ load, fallback });
  expect(load).not.toHaveBeenCalled();
  expect(provider.lastError).toBeUndefined();

  expect(provider.get("map.layers.toggle", "en")?.title).toBe("Local layers");
  expect(load).toHaveBeenCalledTimes(1);
  await provider.ready();
  expect(provider.get("map.layers.toggle", "en")?.title).toBe("Remote layers");
  expect(provider.get("help", "pt")?.title).toBe("Help");
});

test("a rejected or invalid load keeps the fallback and sets lastError", async () => {
  const fallback = createLocalProvider([
    defineHelp({ help: { title: "Help", summary: "Home" } }),
  ]);
  const rejected = createRemoteProvider({
    load: async () => {
      throw new Error("offline");
    },
    fallback,
  });
  expect(rejected.get("help")?.title).toBe("Help");
  await rejected.ready();
  expect(rejected.get("help")?.title).toBe("Help");
  expect(rejected.lastError).toEqual(
    expect.objectContaining({ message: "offline" }),
  );

  const invalid = createRemoteProvider({
    load: async () => ({ "Projects.Create": { title: " ", summary: "" } }),
    fallback,
  });
  expect(invalid.get("help")?.title).toBe("Help");
  await invalid.ready();
  expect(invalid.get("help")?.title).toBe("Help");
  expect(invalid.lastError).toBeInstanceOf(HelpValidationError);

  const raw = { help: { title: "Remote help", summary: "From the network" } };
  let fail = false;
  const flaky = createRemoteProvider({
    load: async () => {
      if (fail) throw new Error("offline");
      return raw;
    },
    fallback,
  });
  expect(flaky.get("help")?.title).toBe("Help");
  await flaky.ready();
  expect(flaky.get("help")?.title).toBe("Remote help");
  fail = true;
  await flaky.refresh();
  expect(flaky.get("help")?.title).toBe("Remote help");
  expect(flaky.lastError).toEqual(
    expect.objectContaining({ message: "offline" }),
  );
});

test("concurrent refreshes share one load and nothing loads before first use", async () => {
  const fallback = createLocalProvider([defineHelp({ help: text })]);
  let release: (value: unknown) => void = () => {};
  const load = vi.fn(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const provider = createRemoteProvider({ load, fallback });
  await Promise.resolve();
  expect(load).not.toHaveBeenCalled();

  provider.get("help");
  const pendingRefresh = provider.refresh();
  const secondRefresh = provider.refresh();
  expect(load).toHaveBeenCalledTimes(1);
  expect(provider.get("help")?.title).toBe("Title");
  release({ help: text });
  await Promise.all([pendingRefresh, secondRefresh, provider.ready()]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(provider.get("help")?.title).toBe("Title");
});

test("loads respect ttlMs unless refresh is called", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const start = new Date("2026-06-01T00:00:00.000Z");
  vi.setSystemTime(start);
  const fallback = createLocalProvider([defineHelp({ help: text })]);
  let generation = 0;
  const load = vi.fn(async () => {
    generation += 1;
    return {
      help: { title: `Remote ${generation}`, summary: "Network" },
    };
  });
  const provider = createRemoteProvider({ load, fallback });

  provider.get("help");
  await provider.ready();
  vi.setSystemTime(new Date(start.getTime() + 299_999));
  provider.get("help");
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(1);
  vi.setSystemTime(new Date(start.getTime() + 300_000));
  provider.get("help");
  await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(provider.get("help")?.title).toBe("Remote 2"));
  await provider.refresh();
  expect(load).toHaveBeenCalledTimes(3);
});

test("a failed load is not retried until the ttl, and refresh bypasses it", async () => {
  const fallback = createLocalProvider([defineHelp({ help: text })]);
  const load = vi.fn(async () => {
    throw new Error("offline");
  });
  const provider = createRemoteProvider({ load, fallback, ttlMs: 60_000 });
  provider.get("help");
  await provider.ready();
  provider.get("help");
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(1);
  await provider.refresh();
  expect(load).toHaveBeenCalledTimes(2);
});

test("cache is served before the first load finishes and replaced when the load succeeds", async () => {
  const fallback = createLocalProvider([
    defineHelp({ help: { title: "Local help", summary: "Home" } }),
  ]);
  const cached = { help: { title: "Cached help", summary: "Disk" } };
  const fresh = { help: { title: "Fresh help", summary: "Network" } };
  let releaseLoad: (value: unknown) => void = () => {};
  const load = vi.fn(
    () =>
      new Promise((resolve) => {
        releaseLoad = resolve;
      }),
  );
  const cache = {
    read: vi.fn(async () => cached),
    write: vi.fn(async () => {}),
  };
  const provider = createRemoteProvider({ load, fallback, cache });

  expect(provider.get("help")?.title).toBe("Local help");
  expect(cache.read).toHaveBeenCalledTimes(1);
  await vi.waitFor(() =>
    expect(provider.get("help")?.title).toBe("Cached help"),
  );

  releaseLoad(fresh);
  await provider.ready();
  expect(provider.get("help")?.title).toBe("Fresh help");
  expect(cache.write).toHaveBeenCalledWith(fresh);
});

test("writes the cache after a successful load and restores it when a later load fails", async () => {
  const fallback = createLocalProvider([
    defineHelp({ help: { title: "Local help", summary: "Home" } }),
  ]);
  const raw = {
    "map.layers.toggle": { title: "Remote layers", summary: "Network" },
  };
  const cache = {
    read: vi.fn(async () => undefined as unknown),
    write: vi.fn(async () => {}),
  };
  const load = vi.fn(async () => raw);
  const provider = createRemoteProvider({ load, fallback, cache });
  provider.get("map.layers.toggle");
  await provider.ready();
  expect(provider.get("map.layers.toggle")?.title).toBe("Remote layers");
  expect(cache.write).toHaveBeenCalledWith(raw);
  expect(cache.read).toHaveBeenCalledTimes(1);

  cache.read.mockResolvedValue(raw);
  const cold = createRemoteProvider({
    load: async () => {
      throw new Error("offline");
    },
    fallback,
    cache,
  });
  expect(cold.get("map.layers.toggle")).toBeUndefined();
  await vi.waitFor(() =>
    expect(cold.get("map.layers.toggle")?.title).toBe("Remote layers"),
  );
  expect(cold.get("help")?.title).toBe("Local help");
  await cold.ready();
  expect(cold.lastError).toEqual(
    expect.objectContaining({ message: "offline" }),
  );
});

test("status and ready() settle after the first load attempt", async () => {
  const fallback = createLocalProvider([defineHelp({ help: text })]);
  let release: (value: unknown) => void = () => {};
  const load = vi.fn(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const ok = createRemoteProvider({ load, fallback });
  expect(ok.status).toBe("idle");
  ok.get("help");
  expect(ok.status).toBe("loading");
  const ready = ok.ready();
  release({ help: text });
  await ready;
  expect(ok.status).toBe("ready");

  const fail = createRemoteProvider({
    load: async () => {
      throw new Error("offline");
    },
    fallback,
  });
  fail.get("help");
  await fail.ready();
  expect(fail.status).toBe("error");
});

test("subscribe hears content changes and unsubscribe stops them", async () => {
  const fallback = createLocalProvider([defineHelp({ help: text })]);
  const load = vi.fn(async () => ({
    help: { title: "Remote", summary: "Network" },
  }));
  const provider = createRemoteProvider({ load, fallback });
  const listener = vi.fn();
  const unsubscribe = provider.subscribe(listener);
  const pending = provider.refresh();
  expect(listener).not.toHaveBeenCalled();
  await pending;
  expect(listener).toHaveBeenCalledTimes(1);

  load.mockRejectedValueOnce(new Error("offline"));
  await provider.refresh();
  expect(listener).toHaveBeenCalledTimes(1);

  unsubscribe();
  await provider.refresh();
  expect(listener).toHaveBeenCalledTimes(1);
});

test("providers do not call fetch or browser storage", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const getItem = vi.spyOn(window.localStorage, "getItem");
  const setItem = vi.spyOn(window.localStorage, "setItem");
  const removeItem = vi.spyOn(window.localStorage, "removeItem");
  const clear = vi.spyOn(window.localStorage, "clear");
  const sessionGet = vi.spyOn(window.sessionStorage, "getItem");
  const sessionSet = vi.spyOn(window.sessionStorage, "setItem");

  const fallback = localHelp();
  const provider = createRemoteProvider({
    load: async () => ({ help: { title: "Remote", summary: "Network" } }),
    fallback,
    cache: {
      read: async () => undefined,
      write: async () => {},
    },
  });
  provider.get("projects.create", "pt-BR");
  await provider.ready();
  await provider.refresh();

  expect(fetchSpy).not.toHaveBeenCalled();
  expect(getItem).not.toHaveBeenCalled();
  expect(setItem).not.toHaveBeenCalled();
  expect(removeItem).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
  expect(sessionGet).not.toHaveBeenCalled();
  expect(sessionSet).not.toHaveBeenCalled();
});

test("local and remote providers list entries like a registry", async () => {
  const local = localHelp();
  expect(
    local
      .entries?.()
      .map((entry) => entry.id)
      .sort(),
  ).toEqual(["help", "projects.create"]);

  const fallback = createLocalProvider([
    defineHelp({
      keep: { title: "Keep", summary: "Local" },
      override: { title: "Local title", summary: "Local" },
    }),
  ]);
  const remote = createRemoteProvider({
    fallback,
    load: async () => ({
      override: { title: "Remote title", summary: "Remote" },
      extra: { title: "Extra", summary: "Remote" },
    }),
  });
  expect(
    remote
      .entries()
      .map((entry) => entry.id)
      .sort(),
  ).toEqual(["keep", "override"]);
  await remote.ready();
  const listed = remote.entries();
  expect(listed.map((entry) => entry.id).sort()).toEqual([
    "extra",
    "keep",
    "override",
  ]);
  expect(listed.find((entry) => entry.id === "override")?.title).toBe(
    "Remote title",
  );
  expect(listed.find((entry) => entry.id === "keep")?.title).toBe("Keep");
});
