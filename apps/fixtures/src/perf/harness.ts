import {
  createHostManager,
  createScopeTracker,
  createWatcher,
  type HelpEntry,
} from "@drawerhq/docent-core";

const lookup = (id: string): HelpEntry => ({
  id,
  title: id,
  summary: id,
});

interface PerfHarness {
  open(): void;
  close(): void;
  forceRescans(n: number): Promise<void>;
  scrollMain(ms: number): Promise<void>;
  scanCount(): number;
}

function mountPerfHarness(): PerfHarness {
  const tracker = createScopeTracker();
  const hosts = createHostManager(document);
  const watcher = createWatcher({
    tracker,
    hosts,
    measure: true,
    order: { lookup },
    onChange: () => {},
  });

  const open = () => {
    watcher.start();
  };

  const close = () => {
    watcher.stop();
    hosts.dispose();
    tracker.dispose();
  };

  const forceRescans = async (n: number) => {
    for (let i = 0; i < n; i += 1) {
      watcher.refresh();
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
    }
  };

  const scrollMain = async (ms: number) => {
    const main = document.querySelector("main");
    const start = performance.now();
    while (performance.now() - start < ms) {
      if (main instanceof HTMLElement) {
        main.scrollTop = (main.scrollTop + 16) % main.scrollHeight;
      }
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
    }
  };

  return {
    open,
    close,
    forceRescans,
    scrollMain,
    scanCount: () =>
      performance.getEntriesByName("docent:scan", "measure").length,
  };
}

declare global {
  interface Window {
    __docentPerf?: PerfHarness;
  }
}

export function exposePerfHarness(): void {
  window.__docentPerf = mountPerfHarness();
}
