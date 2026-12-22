import { expect, type Page, test } from "@playwright/test";

const RUNS = 3;
// Only the dedicated CI step (and a quiet local run) sets this. The full
// parallel e2e run is itself load, so it measures without gating.
const gate = process.env.DOCENT_PERF_GATE === "1";
// The budget (cold scan 16 ms, rescan p95 8 ms at 500 tags) holds on a quiet
// developer machine, which is where a release checks it. A shared CI runner
// is several times slower, so CI sets a scale and gates only on a large
// regression. Long frames keep their 50 ms limit everywhere.
const scale = Number(process.env.DOCENT_PERF_SCALE ?? "1");
if (!Number.isFinite(scale) || scale < 1) {
  throw new Error("DOCENT_PERF_SCALE must be a number of at least 1");
}

interface Sample {
  median: number;
  p95: number;
}

interface ColdRun {
  cold: number;
  rescan: Sample;
  reposition: Sample;
}

interface MapRun {
  rescans: number;
  longestGap: number;
  loafMax: number;
}

interface Gate {
  label: string;
  value: number;
  limit: number;
}

function median(values: number[]): number {
  if (values.length === 0) throw new Error("no samples");
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__docentPerf !== undefined);
}

async function measureCold(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const harness = window.__docentPerf;
    if (!harness) throw new Error("missing perf harness");
    performance.clearMeasures();
    performance.clearMarks();
    harness.open();
    const started = performance.now();
    while (
      performance.getEntriesByName("docent:scan", "measure").length === 0
    ) {
      if (performance.now() - started > 5000) {
        throw new Error("cold scan did not run");
      }
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
    }
    return (
      performance.getEntriesByName("docent:scan", "measure")[0]?.duration ?? 0
    );
  });
}

async function measureRescan(page: Page): Promise<Sample> {
  return page.evaluate(async () => {
    const harness = window.__docentPerf;
    if (!harness) throw new Error("missing perf harness");
    performance.clearMeasures();
    performance.clearMarks();
    await harness.forceRescans(50);
    const times = performance
      .getEntriesByName("docent:scan", "measure")
      .map((entry) => entry.duration);
    if (times.length === 0) throw new Error("no rescan samples");
    const sorted = [...times].sort((a, b) => a - b);
    return {
      median: sorted[Math.floor(sorted.length / 2)] ?? 0,
      p95:
        sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ??
        0,
    };
  });
}

async function measureReposition(page: Page): Promise<Sample> {
  return page.evaluate(async () => {
    const harness = window.__docentPerf;
    if (!harness) throw new Error("missing perf harness");
    performance.clearMeasures();
    await harness.scrollMain(2000);
    const times = performance
      .getEntriesByName("docent:position", "measure")
      .map((entry) => entry.duration);
    if (times.length === 0) throw new Error("no reposition samples");
    const sorted = [...times].sort((a, b) => a - b);
    return {
      median: sorted[Math.floor(sorted.length / 2)] ?? 0,
      p95:
        sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ??
        0,
    };
  });
}

async function measureMap(page: Page): Promise<MapRun> {
  return page.evaluate(async () => {
    const harness = window.__docentPerf;
    if (!harness) throw new Error("missing perf harness");
    performance.clearMeasures();
    const loaf: number[] = [];
    let observer: PerformanceObserver | undefined;
    const supported =
      "PerformanceObserver" in window &&
      PerformanceObserver.supportedEntryTypes?.includes("long-animation-frame");
    if (supported) {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) loaf.push(entry.duration);
      });
      observer.observe({ type: "long-animation-frame", buffered: true });
    }
    harness.open();
    const before = performance.getEntriesByName(
      "docent:scan",
      "measure",
    ).length;
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const rescans =
      performance.getEntriesByName("docent:scan", "measure").length - before;
    const gaps: number[] = [];
    let last = performance.now();
    await new Promise<void>((resolve) => {
      const end = last + 5000;
      const tick = (now: number) => {
        gaps.push(now - last);
        last = now;
        if (now < end) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    observer?.disconnect();
    gaps.sort((a, b) => a - b);
    const longest = gaps[gaps.length - 1] ?? 0;
    const loafMax = supported ? Math.max(0, ...loaf) : -1;
    return { rescans, longestGap: longest, loafMax };
  });
}

async function onePass(page: Page, path: string): Promise<ColdRun> {
  await page.goto(path);
  await ready(page);
  const cold = await measureCold(page);
  const rescan = await measureRescan(page);
  const reposition = await measureReposition(page);
  return { cold, rescan, reposition };
}

test("perf table", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const engine = testInfo.project.name;
  const routes = [
    { path: "/perf/500", tag: "500" },
    { path: "/perf/1000", tag: "1000" },
  ] as const;
  const rows: string[] = [];
  const gates: Gate[] = [];
  rows.push(
    `| ${engine} | route | cold median | rescan median | rescan p95 | reposition median | reposition p95 |`,
  );
  rows.push("|---|---|---:|---:|---:|---:|---:|");

  for (const route of routes) {
    const runs: ColdRun[] = [];
    for (let index = 0; index < RUNS; index += 1) {
      runs.push(await onePass(page, route.path));
    }
    const cold = median(runs.map((run) => run.cold));
    const rescanMedian = median(runs.map((run) => run.rescan.median));
    const rescanP95 = median(runs.map((run) => run.rescan.p95));
    const repositionMedian = median(runs.map((run) => run.reposition.median));
    const repositionP95 = median(runs.map((run) => run.reposition.p95));
    rows.push(
      `| ${engine} | ${route.tag} | ${cold.toFixed(2)} ms | ${rescanMedian.toFixed(2)} ms | ${rescanP95.toFixed(2)} ms | ${repositionMedian.toFixed(2)} ms | ${repositionP95.toFixed(2)} ms |`,
    );
    for (const [index, run] of runs.entries()) {
      rows.push(
        `run ${index + 1} ${route.tag}: cold ${run.cold.toFixed(2)} ms, rescan p95 ${run.rescan.p95.toFixed(2)} ms`,
      );
    }
    if (gate && engine === "chromium" && route.tag === "500") {
      gates.push(
        {
          label: "cold scan median at 500 tags",
          value: cold,
          limit: 16 * scale,
        },
        {
          label: "incremental rescan p95 at 500 tags",
          value: rescanP95,
          limit: 8 * scale,
        },
      );
    }
  }

  const maps: MapRun[] = [];
  for (let index = 0; index < RUNS; index += 1) {
    await page.goto("/perf/map");
    await ready(page);
    maps.push(await measureMap(page));
  }
  const gap = median(maps.map((run) => run.longestGap));
  rows.push("");
  rows.push(
    `Map (${engine}): rescans in 5s ≈ ${median(maps.map((run) => run.rescans))}, longest rAF gap ${gap.toFixed(2)} ms`,
  );
  for (const [index, run] of maps.entries()) {
    rows.push(
      `map run ${index + 1}: rescans ${run.rescans}, rAF gap ${run.longestGap.toFixed(2)} ms, LoAF max ${run.loafMax.toFixed(2)} ms`,
    );
  }
  let loafMissing = 0;
  if (engine === "chromium") {
    loafMissing = maps.filter((run) => run.loafMax < 0).length;
    if (loafMissing > 0) {
      rows.push(
        `LoAF missing on Chromium (${loafMissing} of ${maps.length} runs)`,
      );
    } else {
      const loafMax = Math.max(...maps.map((run) => run.loafMax));
      rows.push(`LoAF max (Chromium): ${loafMax.toFixed(2)} ms`);
      if (gate) {
        gates.push({
          label: "LoAF entry on the map page",
          value: loafMax,
          limit: 50,
        });
      }
    }
  }

  console.log(rows.join("\n"));
  if (loafMissing > 0) {
    throw new Error(
      `Chromium did not record long-animation-frame timing (${loafMissing} of ${maps.length} runs)`,
    );
  }
  for (const item of gates) {
    expect(item.value, item.label).toBeLessThanOrEqual(item.limit);
  }
  expect(rows.length).toBeGreaterThan(2);
});
