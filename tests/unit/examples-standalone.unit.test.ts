import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import {
  copyExample,
  parseCatalogs,
  rewriteManifest,
} from "../../scripts/examples-standalone.mjs";

const sample = `
packages:
  - "."

catalog:
  react: 19.3.1
  "@types/react": 19.3.3

catalogs:
  typescript6:
    typescript: 6.0.3

minimumReleaseAgeExclude:
  - svelte@5.61.0
`;

test("parseCatalogs reads the default catalog and named catalogs", () => {
  const catalogs = parseCatalogs(sample);
  expect(catalogs.defaultCatalog.react).toBe("19.3.1");
  expect(catalogs.defaultCatalog["@types/react"]).toBe("19.3.3");
  expect(catalogs.named.typescript6?.typescript).toBe("6.0.3");
});

test("parseCatalogs reads the repo catalog", async () => {
  const source = await readFile(
    path.join(process.cwd(), "pnpm-workspace.yaml"),
    "utf8",
  );
  const catalogs = parseCatalogs(source);
  expect(catalogs.defaultCatalog.react).toBe("19.3.1");
  expect(catalogs.defaultCatalog["@sveltejs/kit"]).toBe("3.5.2");
  expect(catalogs.named.typescript6?.typescript).toBe("6.0.3");
});

test("rewriteManifest pins workspace and catalog specs", () => {
  const catalogs = parseCatalogs(sample);
  const versions = new Map([["@drawerhq/docent-react", "0.0.0"]]);
  const manifest = {
    dependencies: {
      "@drawerhq/docent-react": "workspace:*",
      react: "catalog:",
    },
    devDependencies: {
      typescript: "catalog:typescript6",
    },
  };
  const rewritten = rewriteManifest(manifest, {
    versions,
    catalogs,
    version: undefined,
  });
  expect(rewritten).toEqual({
    dependencies: {
      "@drawerhq/docent-react": "0.0.0",
      react: "19.3.1",
    },
    devDependencies: {
      typescript: "6.0.3",
    },
  });
  expect(manifest.dependencies.react).toBe("catalog:");

  const overridden = rewriteManifest(manifest, {
    versions,
    catalogs,
    version: "1.2.3",
  });
  const deps = overridden.dependencies;
  expect(deps).toMatchObject({ "@drawerhq/docent-react": "1.2.3" });
});

test("copyExample rewrites package.json and skips installed files", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "docent-example-"));
  const from = path.join(root, "example");
  const hidden = path.join(from, "node_modules", "left-behind.txt");
  await mkdir(path.dirname(hidden), { recursive: true });
  await writeFile(hidden, "nope");
  await mkdir(path.join(from, "src"));
  await writeFile(path.join(from, "src", "main.ts"), "export {};\n");
  await writeFile(
    path.join(from, "package.json"),
    `${JSON.stringify(
      {
        name: "example-sample",
        dependencies: { react: "catalog:" },
      },
      null,
      2,
    )}\n`,
  );

  const to = path.join(root, "out");
  await copyExample(from, to, {
    versions: new Map(),
    catalogs: parseCatalogs(sample),
    version: undefined,
  });

  const copied = JSON.parse(
    await readFile(path.join(to, "package.json"), "utf8"),
  ) as {
    dependencies: { react: string };
  };
  expect(copied.dependencies.react).toBe("19.3.1");
  expect(await readFile(path.join(to, "src", "main.ts"), "utf8")).toBe(
    "export {};\n",
  );
  await expect(
    readFile(path.join(to, "node_modules", "left-behind.txt")),
  ).rejects.toThrow();
});

test("every copied example builds without the monorepo around it", async () => {
  const repo = path.resolve(import.meta.dirname, "../..");
  const catalogs = parseCatalogs(
    await readFile(path.join(repo, "pnpm-workspace.yaml"), "utf8"),
  );
  const names = [
    "nextjs",
    "react-router",
    "react-vite",
    "svelte",
    "vanilla",
    "vue",
  ];
  for (const name of names) {
    const to = await mkdtemp(path.join(tmpdir(), `docent-${name}-`));
    await copyExample(path.join(repo, "examples", name), to, {
      versions: new Map(),
      catalogs,
      version: "1.0.0",
    });
    const manifest = await readFile(path.join(to, "package.json"), "utf8");
    expect(manifest, name).not.toContain("../../");
    expect(manifest, name).not.toContain("workspace:");
    expect(manifest, name).not.toContain("catalog:");
    const tsconfig = await readFile(path.join(to, "tsconfig.json"), "utf8");
    const parsed = JSON.parse(tsconfig) as {
      extends?: string;
      compilerOptions?: { strict?: boolean };
    };
    expect(parsed.extends ?? "", name).not.toContain("..");
    expect(parsed.compilerOptions?.strict, name).toBe(true);
    if (manifest.includes("scripts/serve-static.mjs")) {
      await expect(
        readFile(path.join(to, "scripts", "serve-static.mjs"), "utf8"),
      ).resolves.toContain("serve-static");
    }
  }
});
