// Publishes every @drawerhq/docent-* package as 1.0.0 to a throwaway local
// registry (Verdaccio), then installs, builds and type-checks every example
// from that registry, the way a user would after the real release.
//
//   pnpm release:dry-run
//
// The repo is never changed: versions, "private" and workspace: ranges are
// rewritten in staged copies only. Output goes to .release-dry-run/ (kept, so
// DOCENT_EXAMPLES_FROM=registry pnpm e2e:examples can serve the builds).
// DOCENT_REGISTRY_PORT picks the registry port (default 4873).
import { spawn, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { copyExample, parseCatalogs } from "./examples-standalone.mjs";

const VERSION = "1.0.0";
const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.join(root, ".release-dry-run");
const port = Number(process.env.DOCENT_REGISTRY_PORT ?? 4873);
const registry = `http://127.0.0.1:${port}/`;
const FORBIDDEN = /(^|\/)(src|test|tests|\.turbo|node_modules)\/|\.env/i;
// Private names that must never ship. Kept out of the repo: one per line in
// the gitignored `.release-deny`, or comma-separated in DOCENT_RELEASE_DENY.
const DENY = [
  ...(existsSync(path.join(root, ".release-deny"))
    ? readFileSync(path.join(root, ".release-deny"), "utf8").split("\n")
    : []),
  ...(process.env.DOCENT_RELEASE_DENY ?? "").split(","),
]
  .map((word) => word.trim().toLowerCase())
  .filter((word) => word.length > 0 && !word.startsWith("#"));

/** @param {string} command @param {string[]} args @param {import("node:child_process").SpawnSyncOptions} [options] */
function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    ...options,
    env: { ...process.env, ...options.env },
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed (${result.status})`);
  }
  return result;
}

/** @param {string} command @param {string[]} args @param {import("node:child_process").SpawnSyncOptions} [options] */
function capture(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    ...options,
    env: { ...process.env, ...options.env },
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed (${result.status})\n${result.stderr}`,
    );
  }
  return String(result.stdout);
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function packageDirs() {
  return readdirSync(path.join(root, "packages"))
    .map((name) => path.join(root, "packages", name))
    .filter((dir) => existsSync(path.join(dir, "package.json")));
}

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Copies what npm would publish into a staging dir and rewrites its manifest. */
function stage(dir, catalogs) {
  const manifest = readJson(path.join(dir, "package.json"));
  const target = path.join(out, "stage", path.basename(dir));
  mkdirSync(target, { recursive: true });
  const files = Array.isArray(manifest.files) ? manifest.files : [];
  for (const entry of [...files, "README.md", "LICENSE"]) {
    const from = path.join(dir, entry);
    if (existsSync(from))
      cpSync(from, path.join(target, entry), { recursive: true });
  }
  const next = structuredClone(manifest);
  next.version = VERSION;
  next.private = false;
  delete next.scripts;
  delete next.devDependencies;
  for (const field of [
    "dependencies",
    "peerDependencies",
    "optionalDependencies",
  ]) {
    const deps = next[field];
    if (!isRecord(deps)) continue;
    for (const [name, spec] of Object.entries(deps)) {
      if (typeof spec !== "string") continue;
      if (spec.startsWith("workspace:")) deps[name] = `^${VERSION}`;
      else if (spec.startsWith("catalog:")) {
        const table =
          spec === "catalog:"
            ? catalogs.defaultCatalog
            : catalogs.named[spec.slice("catalog:".length)];
        const version = table?.[name];
        if (!version)
          throw new Error(`No catalog version for ${name} (${spec})`);
        deps[name] = version;
      }
    }
  }
  writeFileSync(
    path.join(target, "package.json"),
    `${JSON.stringify(next, null, 2)}\n`,
  );
  return { name: String(manifest.name), target };
}

/** Fails on files that must never ship, and on source maps whose sources aren't embedded. */
function checkTarball(name, tgz) {
  const listing = capture("tar", ["-tzf", tgz]).split("\n").filter(Boolean);
  const files = listing.map((entry) => entry.replace(/^package\//, ""));
  const problems = [];
  for (const required of ["package.json", "README.md", "LICENSE"]) {
    if (!files.includes(required)) problems.push(`missing ${required}`);
  }
  const hasCode = name.endsWith("-theme")
    ? files.includes("theme.css")
    : files.some((file) => file.startsWith("dist/"));
  if (!hasCode) problems.push("no built code");
  for (const file of files) {
    if (FORBIDDEN.test(file)) problems.push(`forbidden file ${file}`);
  }
  const unpacked = path.join(out, "unpacked", path.basename(tgz, ".tgz"));
  mkdirSync(unpacked, { recursive: true });
  run("tar", ["-xzf", tgz, "-C", unpacked]);
  for (const file of files.filter((entry) => entry.endsWith(".map"))) {
    const map = readJson(path.join(unpacked, "package", file));
    const sources = Array.isArray(map.sources) ? map.sources : [];
    const contents = Array.isArray(map.sourcesContent)
      ? map.sourcesContent
      : [];
    sources.forEach((source, index) => {
      const inside = !path
        .normalize(path.join(path.dirname(file), String(source)))
        .startsWith("..");
      if (!inside && typeof contents[index] !== "string") {
        problems.push(`${file} points at ${source} without embedded source`);
      }
    });
  }
  if (DENY.length > 0) {
    for (const file of files) {
      const lower = file.toLowerCase();
      if (DENY.some((word) => lower.includes(word))) {
        problems.push(`denied name in path: ${file}`);
      }
    }
    const grep = spawnSync(
      "grep",
      ["-rIil", "-F", ...DENY.flatMap((word) => ["-e", word]), unpacked],
      { encoding: "utf8" },
    );
    if (grep.status === 0)
      problems.push(`denied name in: ${grep.stdout.trim()}`);
    else if (grep.status !== 1) throw new Error(`grep failed: ${grep.stderr}`);
  }
  return { files: files.length, problems };
}

async function waitForRegistry() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${registry}-/ping`);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Verdaccio did not start on ${registry}`);
}

function startRegistry() {
  const storage = path.join(out, "storage");
  mkdirSync(storage, { recursive: true });
  const config = path.join(out, "verdaccio.yaml");
  writeFileSync(
    config,
    [
      `storage: ${storage}`,
      "uplinks: {}",
      "packages:",
      "  '@drawerhq/*':",
      "    access: $all",
      "    publish: $anonymous",
      "  '**':",
      "    access: $all",
      "log: { type: stdout, format: pretty, level: warn }",
      "",
    ].join("\n"),
  );
  return spawn(
    path.join(root, "node_modules", ".bin", "verdaccio"),
    ["--config", config, "--listen", `127.0.0.1:${port}`],
    { stdio: ["ignore", "inherit", "inherit"] },
  );
}

async function main() {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const catalogs = parseCatalogs(
    readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8"),
  );

  run("pnpm", ["turbo", "run", "build", "--filter=./packages/*"], {
    cwd: root,
  });

  const npmrc = path.join(out, "npmrc");
  writeFileSync(
    npmrc,
    `@drawerhq:registry=${registry}\n//127.0.0.1:${port}/:_authToken=dry-run\n`,
  );
  const npmEnv = { npm_config_userconfig: npmrc };
  writeFileSync(path.join(out, "empty-npmrc"), "");

  const verdaccio = startRegistry();
  const stop = () => {
    if (verdaccio.exitCode === null) verdaccio.kill();
  };
  process.on("exit", stop);
  process.on("SIGINT", () => process.exit(130));

  const packages = [];
  const examples = [];
  try {
    await waitForRegistry();
    const tarballs = path.join(out, "tarballs");
    mkdirSync(tarballs, { recursive: true });

    for (const dir of packageDirs()) {
      const { name, target } = stage(dir, catalogs);
      const packed = capture(
        "npm",
        ["pack", "--json", "--pack-destination", tarballs],
        { cwd: target, env: npmEnv },
      );
      const info = JSON.parse(packed)[0];
      const tgz = path.join(tarballs, info.filename);
      const check = checkTarball(name, tgz);
      if (check.problems.length > 0) {
        throw new Error(`${name}: ${check.problems.join("; ")}`);
      }
      capture(
        "npm",
        [
          "publish",
          tgz,
          "--dry-run",
          "--access",
          "public",
          "--provenance=false",
        ],
        { env: { npm_config_userconfig: path.join(out, "empty-npmrc") } },
      );
      run(
        "npm",
        [
          "publish",
          tgz,
          "--registry",
          registry,
          "--access",
          "public",
          "--provenance=false",
        ],
        { env: npmEnv, stdio: ["ignore", "ignore", "inherit"] },
      );
      packages.push({
        name,
        version: VERSION,
        size: `${(statSync(tgz).size / 1024).toFixed(1)} kB`,
        files: check.files,
      });
    }

    const versions = new Map(packages.map((entry) => [entry.name, VERSION]));
    for (const name of readdirSync(path.join(root, "examples"))) {
      const from = path.join(root, "examples", name);
      if (!existsSync(path.join(from, "package.json"))) continue;
      const to = path.join(out, "examples", name);
      await copyExample(from, to, { versions, catalogs, version: VERSION });
      writeFileSync(
        path.join(to, ".npmrc"),
        `@drawerhq:registry=${registry}\n`,
      );
      const scripts = readJson(path.join(to, "package.json")).scripts ?? {};
      const row = { name, install: "no", build: "no", typecheck: "no" };
      examples.push(row);
      run("npm", ["install", "--no-audit", "--no-fund"], {
        cwd: to,
        env: npmEnv,
      });
      row.install = "ok";
      run("npm", ["run", "build"], { cwd: to, env: npmEnv });
      row.build = "ok";
      if (scripts.typecheck) {
        run("npm", ["run", "typecheck"], { cwd: to, env: npmEnv });
        row.typecheck = "ok";
      } else {
        row.typecheck = "none";
      }
    }
  } finally {
    stop();
    rmSync(path.join(out, "storage"), { recursive: true, force: true });
    rmSync(path.join(out, "stage"), { recursive: true, force: true });
    rmSync(path.join(out, "unpacked"), { recursive: true, force: true });
    console.log("\nPackages published to the local registry:");
    console.table(packages);
    console.log("Examples installed from it:");
    console.table(examples);
    console.log(
      DENY.length > 0
        ? `Denied-name scan: ${DENY.length} name(s) checked in every tarball.`
        : "Denied-name scan skipped: no .release-deny file or DOCENT_RELEASE_DENY.",
    );
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
