import { expect, test } from "vitest";
import {
  orderControls,
  scanControls,
} from "../../../packages/core/src/index.ts";

function buildPerfFixture(count: number): void {
  const root = document.createElement("div");
  root.id = "perf-root";
  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    if (i % 20 === 0) {
      parts.push(
        '<div class="scroller" style="height:80px;overflow:auto;margin:2px"><div style="height:160px">',
      );
    }
    parts.push(`<button type="button" data-help="p${i}">B${i}</button>`);
    if (i % 20 === 19 || i === count - 1) {
      parts.push("</div></div>");
    }
  }
  root.innerHTML = parts.join("");
  document.body.append(root);
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx];
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function timeRuns(fn: () => void, runs: number): number[] {
  const times: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  return [...times].sort((x, y) => x - y);
}

function report(label: string, times: number[]): void {
  // eslint-disable-next-line no-console
  console.info(
    `[scan-perf] ${label} median=${median(times).toFixed(2)}ms p95=${percentile(times, 95).toFixed(2)}ms`,
  );
}

test("scan performance baseline", () => {
  document.body.innerHTML = "";
  for (const count of [500, 1000] as const) {
    buildPerfFixture(count);
    // Force layout before timing.
    void document.body.offsetHeight;
    for (let w = 0; w < 5; w += 1) {
      scanControls(document.body);
      orderControls(scanControls(document.body));
    }
    const scanTimes = timeRuns(() => {
      scanControls(document.body);
    }, 30);
    const orderTimes = timeRuns(() => {
      orderControls(scanControls(document.body));
    }, 30);
    report(`scanControls n=${count}`, scanTimes);
    report(`orderControls n=${count}`, orderTimes);
    expect(scanControls(document.body).instances.length).toBe(count);
    document.body.innerHTML = "";
  }
});
