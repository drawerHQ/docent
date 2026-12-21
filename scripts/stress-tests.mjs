// pnpm stress:tests
// Runs the unit and browser suites, then the fixture e2e, three times each
// at full worker capacity. Prints how many tests both passed and failed.
// Retries stay off. The perf gate stays off: this run is the load.
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RUNS = 3;
// Vitest counts extra passes after the first. 2 repeats means 3 executions.
const VITEST_REPEATS = RUNS - 1;

/**
 * @typedef {object} Row
 * @property {string} name
 * @property {string[]} states
 */

/**
 * @typedef {object} VitestAttempt
 * @property {string} [state]
 */

/**
 * @typedef {object} VitestTask
 * @property {string} [type]
 * @property {string} [name]
 * @property {string} [mode]
 * @property {VitestTask[]} [tasks]
 * @property {{ state?: string, attempts?: VitestAttempt[] }} [result]
 */

/**
 * @typedef {object} Summary
 * @property {number} tests
 * @property {number} flakes
 * @property {number} failures
 * @property {string[]} flakeNames
 * @property {string[]} failureNames
 */

/**
 * @param {unknown} task
 * @param {Row[]} rows
 * @param {string[]} titles
 */
function walkTask(task, rows, titles) {
  if (!task || typeof task !== "object") return;
  const node = /** @type {VitestTask} */ (task);
  const name = node.name ?? "";
  if (node.type === "test") {
    const label = [...titles, name].filter(Boolean).join(" > ");
    if (node.mode === "skip" || node.mode === "todo") {
      rows.push({ name: label, states: ["skip"] });
      return;
    }
    const attempts = node.result?.attempts;
    const states =
      Array.isArray(attempts) && attempts.length > 0
        ? attempts.map((attempt) => attempt.state ?? "missing")
        : [node.result?.state ?? "missing"];
    rows.push({ name: label, states });
    return;
  }
  const next = name ? [...titles, name] : titles;
  for (const child of node.tasks ?? []) walkTask(child, rows, next);
}

export default class StressRepeatReporter {
  /**
   * @param {unknown[]} testModules
   */
  async onTestRunEnd(testModules) {
    const out = process.env.DOCENT_STRESS_VITEST_REPORT;
    if (!out) return;
    /** @type {Row[]} */
    const rows = [];
    const modules = Array.isArray(testModules) ? testModules : [];
    for (const mod of modules) {
      if (!mod || typeof mod !== "object") continue;
      const task = "task" in mod ? mod.task : mod;
      const project =
        "project" in mod &&
        mod.project &&
        typeof mod.project === "object" &&
        "name" in mod.project &&
        typeof mod.project.name === "string"
          ? mod.project.name
          : "";
      walkTask(task, rows, project ? [project] : []);
    }
    await writeFile(out, JSON.stringify({ rows }));
  }
}

/**
 * @param {string} command
 * @param {string[]} args
 * @param {NodeJS.ProcessEnv} env
 * @returns {Promise<number>}
 */
function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", env });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) {
        resolve(1);
        return;
      }
      resolve(code ?? 1);
    });
  });
}

/**
 * @param {Row} row
 * @returns {{ flake: boolean, failure: boolean }}
 */
function classify(row) {
  const ran = row.states.filter(
    (state) => state !== "skip" && state !== "skipped",
  );
  const passes = ran.filter(
    (state) => state === "pass" || state === "expected",
  ).length;
  const fails = ran.filter(
    (state) =>
      state === "fail" ||
      state === "failed" ||
      state === "unexpected" ||
      state === "flaky" ||
      state === "missing",
  ).length;
  return {
    flake: fails > 0 && passes > 0,
    failure: fails > 0,
  };
}

/**
 * @param {string} label
 * @param {Row[]} rows
 * @returns {Summary}
 */
function summarize(label, rows) {
  /** @type {string[]} */
  const flakeNames = [];
  /** @type {string[]} */
  const failureNames = [];
  let flakes = 0;
  let failures = 0;
  let tests = 0;
  for (const row of rows) {
    const skipped = row.states.every(
      (state) => state === "skip" || state === "skipped",
    );
    if (skipped) continue;
    if (row.states.length !== RUNS) {
      throw new Error(
        `${label} expected ${RUNS} runs for ${row.name}, saw ${row.states.length} (${row.states.join(",")})`,
      );
    }
    tests += 1;
    const result = classify(row);
    if (result.flake) {
      flakes += 1;
      flakeNames.push(`${row.name} [${row.states.join(",")}]`);
    }
    if (result.failure) {
      failures += 1;
      failureNames.push(`${row.name} [${row.states.join(",")}]`);
    }
  }
  if (tests === 0) {
    throw new Error(`${label} report contained no tests`);
  }
  const summary = {
    tests,
    flakes,
    failures,
    flakeNames,
    failureNames,
  };
  console.log(
    `${label}: tests=${summary.tests} runs=${RUNS} flakes=${summary.flakes} failures=${summary.failures}`,
  );
  for (const name of flakeNames) console.log(`  flake: ${name}`);
  for (const name of failureNames) {
    if (!flakeNames.includes(name)) console.log(`  failure: ${name}`);
  }
  return summary;
}

/**
 * @param {NodeJS.ProcessEnv} base
 * @returns {NodeJS.ProcessEnv}
 */
function loadEnv(base) {
  const env = { ...base };
  // A busy stress run must not turn on the quiet-machine perf gate, and
  // Playwright's CI retries would hide the flakes this script counts.
  delete env.CI;
  delete env.DOCENT_PERF_GATE;
  return env;
}

/**
 * @param {string} reportPath
 * @returns {Promise<{ code: number, rows: Row[] }>}
 */
async function runVitest(reportPath) {
  const reporter = fileURLToPath(import.meta.url);
  const code = await run(
    "pnpm",
    [
      "exec",
      "vitest",
      "run",
      "--project=unit",
      "--project=browser",
      `--repeats=${VITEST_REPEATS}`,
      "--maxWorkers=100%",
      "--retry=0",
      "--reporter=default",
      `--reporter=${reporter}`,
    ],
    {
      ...process.env,
      DOCENT_STRESS_VITEST_REPORT: reportPath,
    },
  );
  const parsed = await readReport(reportPath, code, "unit+browser");
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.rows)) {
    throw new Error("vitest stress report is missing rows");
  }
  return { code, rows: parsed.rows };
}

/**
 * @param {unknown} spec
 * @param {string[]} titles
 * @param {Row[]} rows
 */
function walkSpec(spec, titles, rows) {
  if (!spec || typeof spec !== "object") return;
  const node =
    /** @type {{ title?: string, file?: string, line?: number, tests?: { projectName?: string, status?: string }[] }} */ (
      spec
    );
  const label = [...titles, node.title ?? ""].filter(Boolean).join(" > ");
  /** @type {Map<string, string[]>} */
  const byProject = new Map();
  for (const test of node.tests ?? []) {
    const project = test.projectName || "unknown";
    const states = byProject.get(project) ?? [];
    states.push(test.status || "missing");
    byProject.set(project, states);
  }
  for (const [project, states] of byProject) {
    rows.push({
      name: `${project} ${node.file ?? ""}:${node.line ?? 0} ${label}`,
      states,
    });
  }
}

/**
 * @param {unknown} suite
 * @param {string[]} titles
 * @param {Row[]} rows
 */
function walkSuite(suite, titles, rows) {
  if (!suite || typeof suite !== "object") return;
  const node =
    /** @type {{ title?: string, specs?: unknown[], suites?: unknown[] }} */ (
      suite
    );
  const next = node.title ? [...titles, node.title] : titles;
  for (const spec of node.specs ?? []) walkSpec(spec, next, rows);
  for (const child of node.suites ?? []) walkSuite(child, next, rows);
}

/**
 * @param {string} reportPath
 * @returns {Promise<{ code: number, rows: Row[] }>}
 */
async function runPlaywright(reportPath) {
  const code = await run(
    "pnpm",
    [
      "exec",
      "playwright",
      "test",
      `--repeat-each=${RUNS}`,
      "--workers=100%",
      "--retries=0",
      "--reporter=line,json",
    ],
    loadEnv({
      ...process.env,
      PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath,
    }),
  );
  const parsed = await readReport(reportPath, code, "fixture e2e");
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.suites)) {
    throw new Error("playwright stress report is missing suites");
  }
  /** @type {Row[]} */
  const rows = [];
  for (const suite of parsed.suites) walkSuite(suite, [], rows);
  return { code, rows };
}

/**
 * @param {string} reportPath
 * @param {number} code
 * @param {string} label
 */
async function readReport(reportPath, code, label) {
  let raw = "";
  try {
    raw = await readFile(reportPath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${label} stress report was not written (exit ${code}): ${detail}`,
    );
  }
}

async function main() {
  const dir = await mkdtemp(join(tmpdir(), "docent-stress-"));
  const vitestReport = join(dir, "vitest.json");
  const playwrightReport = join(dir, "playwright.json");
  const vitest = await runVitest(vitestReport);
  const vitestSummary = summarize("unit+browser", vitest.rows);
  const playwright = await runPlaywright(playwrightReport);
  const e2eSummary = summarize("fixture e2e", playwright.rows);
  const failed =
    vitest.code !== 0 ||
    playwright.code !== 0 ||
    vitestSummary.failures > 0 ||
    e2eSummary.failures > 0;
  process.exit(failed ? vitest.code || playwright.code || 1 : 0);
}

// Vitest loads this file as a reporter and sets the report path. The direct
// run does not, so importing the reporter cannot start another stress run.
const entry = process.argv[1] ?? "";
if (
  entry.endsWith("stress-tests.mjs") &&
  !process.env.DOCENT_STRESS_VITEST_REPORT
) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
