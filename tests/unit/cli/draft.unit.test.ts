import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { DRAFT_SYSTEM_PROMPT } from "../../../packages/cli/src/draft-prompt.ts";
import { type RunIO, run } from "../../../packages/cli/src/run.ts";
import { startLocalServer } from "./draft-server.ts";

const KEY = "sk-test-draft-secret";
const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function writeProject(files: Record<string, string>): string {
  const root = mkdtempSync(join(process.cwd(), "packages/cli/.draft-tmp-"));
  roots.push(root);
  for (const [file, contents] of Object.entries(files)) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  return root;
}

const config = `${JSON.stringify(
  {
    registry: "src/help/registry.ts",
    include: ["src/**/*.{ts,tsx,js,jsx,mjs,vue,svelte,html,astro}"],
    exclude: ["**/*.test.*", "**/node_modules/**"],
    idPattern: String.raw`^[a-z0-9-]+(\.[a-z0-9-]+)*$`,
  },
  null,
  2,
)}\n`;

const registryTs = `const help = {
  "app.home": {
    title: "Home",
    summary: "The home screen.",
    level: "screen",
  },
};

export default help;
`;

const defineHelpRegistry = `import { defineHelp } from "@drawerhq/docent-core";

export default defineHelp({
  "app.home": {
    title: "Home",
    summary: "The home screen.",
    level: "screen",
  },
});
`;

function saveSource(): string {
  const secret = `${"a".repeat(80)}SECRET`;
  return `export function SaveButton() {\n  const secret = "${secret}";\n\n\n\n  return <button type="submit" aria-label="Save invoice" title="Save">Save</button>;\n}\n`;
}

async function draft(
  argv: readonly string[],
  cwd: string,
  extra?: {
    tty?: boolean;
    env?: Readonly<Record<string, string | undefined>>;
  },
): Promise<{ code: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const io: RunIO = {
    cwd,
    color: false,
    tty: extra?.tty ?? false,
    env: extra?.env ?? {},
    stdout(text: string): void {
      stdout += text;
    },
    stderr(text: string): void {
      stderr += text;
    },
  };
  const code = await run([...argv], io);
  return { code, stdout, stderr };
}

function openai(content: string): { status: number; json: unknown } {
  return { status: 200, json: { choices: [{ message: { content } }] } };
}

function anthropic(content: string): { status: number; json: unknown } {
  return { status: 200, json: { content: [{ type: "text", text: content }] } };
}

test("sends only the candidate snippet to an openai-compatible server", async () => {
  const source = saveSource();
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": source,
    "src/keep.ts": "export const keep = 1;\n",
  });
  const server = await startLocalServer((request) => {
    expect(request.body).not.toContain("SECRET");
    expect(request.body).not.toContain(KEY);
    return openai(
      JSON.stringify([
        {
          ref: "1",
          id: "app.save",
          title: "Save",
          summary: "Save the invoice.",
        },
      ]),
    );
  });
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
      { env: { DOCENT_DRAFT_API_KEY: KEY, OPENAI_API_KEY: "other-key" } },
    );
    expect(result.code).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).not.toContain(KEY);
    expect(result.stdout).not.toContain("SECRET");
    expect(result.stdout).toContain(
      `docent draft: 1 file, 1 candidate, provider openai-compatible, model local-test, base URL ${server.baseUrl}, 0 literals redacted`,
    );
    expect(result.stdout).toContain("Drafted 1 entry.");
    expect(server.requests).toHaveLength(1);
    const request = server.requests[0];
    expect(request?.method).toBe("POST");
    expect(request?.url).toBe("/v1/chat/completions");
    expect(request?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(request?.headers["content-type"]).toBe("application/json");
    expect(request?.headers["x-api-key"]).toBeUndefined();
    const body = JSON.parse(request?.body ?? "{}") as {
      model: string;
      messages: { role: string; content: string }[];
    };
    expect(body).toEqual({
      model: "local-test",
      messages: [
        { role: "system", content: DRAFT_SYSTEM_PROMPT },
        { role: "user", content: body.messages[1]?.content },
      ],
    });
    const user = body.messages[1]?.content ?? "";
    expect(user).toContain("Id pattern: ^[a-z0-9-]+(\\.[a-z0-9-]+)*$");
    expect(user).toContain("app.home");
    expect(user).toContain("Existing areas: app");
    const candidateLine = user.split("\n").find((line) => line.startsWith("{"));
    expect(JSON.parse(candidateLine ?? "{}")).toEqual({
      ref: "1",
      file: "src/SaveButton.tsx",
      component: "SaveButton",
      element: "button",
      props: {
        type: "submit",
        "aria-label": "Save invoice",
        title: "Save",
      },
      text: "Save",
      context: source.replace(
        `"${"a".repeat(80)}SECRET"`,
        `"${"a".repeat(80)}…"`,
      ),
    });
    expect(result.stdout).toContain(
      '+  return <button data-help="app.save" type="submit" aria-label="Save invoice" title="Save">Save</button>;',
    );
    expect(result.stdout).toContain(
      "// drafted by docent draft, review before merging",
    );
    expect(result.stdout).toContain('title: "Save"');
    expect(result.stdout).not.toContain("since");
    expect(readFileSync(join(root, "src/SaveButton.tsx"), "utf8")).toBe(source);
    expect(readFileSync(join(root, "src/keep.ts"), "utf8")).toBe(
      "export const keep = 1;\n",
    );
  } finally {
    await server.close();
  }
});

test("anthropic requests use the official headers and message shape", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": saveSource(),
  });
  const server = await startLocalServer(() =>
    anthropic(
      JSON.stringify([
        {
          ref: "1",
          id: "app.save",
          title: "Save",
          summary: "Save the invoice.",
        },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--provider",
        "anthropic",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
      { env: { ANTHROPIC_API_KEY: KEY } },
    );
    expect(result.code).toBe(0);
    expect(result.stdout).not.toContain(KEY);
    const request = server.requests[0];
    expect(request?.url).toBe("/v1/messages");
    expect(request?.headers["x-api-key"]).toBe(KEY);
    expect(request?.headers["anthropic-version"]).toBe("2023-06-01");
    expect(request?.headers.authorization).toBeUndefined();
    const body = JSON.parse(request?.body ?? "{}") as {
      model: string;
      max_tokens: number;
      system: string;
      messages: { role: string; content: string }[];
    };
    expect(body.model).toBe("local-test");
    expect(body.max_tokens).toBe(4096);
    expect(body.system).toBe(DRAFT_SYSTEM_PROMPT);
    expect(body.messages).toEqual([
      { role: "user", content: body.messages[0]?.content },
    ]);
    expect(body.messages[0]?.content).toContain('"element":"button"');
  } finally {
    await server.close();
  }
});

test("a local endpoint may omit the key", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": saveSource(),
  });
  const server = await startLocalServer(() =>
    openai(
      JSON.stringify([
        { ref: "1", id: "app.save", title: "Save", summary: "Save it." },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(server.requests[0]?.headers.authorization).toBeUndefined();
  } finally {
    await server.close();
  }
});

test("refuses to send without --yes when stdout is not a terminal", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": saveSource(),
  });
  const server = await startLocalServer(() => openai("[]"));
  try {
    const denied = await draft(
      [
        "draft",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(denied.code).toBe(2);
    expect(denied.stderr).toContain("--yes");
    expect(denied.stdout).toContain("docent draft: 1 file, 1 candidate");
    expect(server.requests).toHaveLength(0);

    const allowed = await draft(
      [
        "draft",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
      { tty: true },
    );
    expect(allowed.code).toBe(0);
    expect(server.requests).toHaveLength(1);
  } finally {
    await server.close();
  }
});

test("--write applies the diff and leaves files outside the edit untouched", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": saveSource(),
    "src/keep.ts": "export const keep = 1;\n",
    "src/Widget.vue": "<template><button>Vue</button></template>\n",
    "src/Widget.svelte": "<button>Svelte</button>\n",
    "src/page.html": "<button>HTML</button>\n",
    "src/page.astro": "<button>Astro</button>\n",
  });
  const server = await startLocalServer(() =>
    openai(
      [
        "```json",
        JSON.stringify([
          {
            ref: "1",
            id: "app.save",
            title: "Save",
            summary: "Save the invoice.",
          },
        ]),
        "```",
      ].join("\n"),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--write",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      "Drafted 1 entry. Skipped 4 template files. Wrote 2 files.",
    );
    expect(result.stdout).toContain("Skipped src/Widget.vue:");
    expect(result.stdout).toContain("Skipped src/Widget.svelte:");
    expect(result.stdout).toContain("Skipped src/page.html:");
    expect(result.stdout).toContain("Skipped src/page.astro:");
    const page = readFileSync(join(root, "src/SaveButton.tsx"), "utf8");
    expect(page).toContain('data-help="app.save"');
    expect(page).toContain('aria-label="Save invoice"');
    const registry = readFileSync(join(root, "src/help/registry.ts"), "utf8");
    expect(registry).toContain(
      "// drafted by docent draft, review before merging",
    );
    expect(registry).toContain('"app.save"');
    expect(registry).toContain('title: "Save"');
    expect(registry).toContain('summary: "Save the invoice."');
    expect(registry).not.toContain("since");
    expect(readFileSync(join(root, "src/keep.ts"), "utf8")).toBe(
      "export const keep = 1;\n",
    );
    expect(readFileSync(join(root, "src/Widget.vue"), "utf8")).toContain("Vue");
  } finally {
    await server.close();
  }
});

test("appends to a defineHelp registry and a JSON registry in their own styles", async () => {
  const jsonConfig = `${JSON.stringify(
    {
      registry: "src/help/help.json",
      include: ["src/**/*.{ts,tsx,js,jsx}"],
      exclude: ["**/*.test.*"],
      idPattern: String.raw`^[a-z0-9-]+(\.[a-z0-9-]+)*$`,
    },
    null,
    2,
  )}\n`;
  const jsonRegistry = `{
  "app.home": {
    "title": "Home",
    "summary": "The home screen."
  }
}
`;
  const root = writeProject({
    "docent.config.json": jsonConfig,
    "src/help/help.json": jsonRegistry,
    "src/SaveButton.tsx": saveSource(),
  });
  const server = await startLocalServer(() =>
    openai(
      JSON.stringify([
        {
          ref: "1",
          id: "app.save",
          title: "Save",
          summary: "Save the invoice.",
        },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--write",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    const json = readFileSync(join(root, "src/help/help.json"), "utf8");
    expect(json).not.toContain("drafted by docent");
    const parsed = JSON.parse(json) as Record<
      string,
      { title: string; summary: string; since?: string }
    >;
    expect(parsed["app.save"]).toEqual({
      title: "Save",
      summary: "Save the invoice.",
    });
    expect(parsed["app.home"]?.title).toBe("Home");
  } finally {
    await server.close();
  }

  const tsRoot = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": defineHelpRegistry,
    "src/SaveButton.tsx": saveSource(),
  });
  const tsServer = await startLocalServer(() =>
    openai(
      JSON.stringify([
        {
          ref: "1",
          id: "app.save",
          title: "Save",
          summary: "Save the invoice.",
        },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--write",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        tsServer.baseUrl,
      ],
      tsRoot,
    );
    expect(result.code).toBe(0);
    const registry = readFileSync(join(tsRoot, "src/help/registry.ts"), "utf8");
    expect(registry).toContain("defineHelp");
    expect(registry).toContain(
      "// drafted by docent draft, review before merging",
    );
    expect(registry).toContain('"app.save"');
    expect(registry).not.toContain("since");
  } finally {
    await tsServer.close();
  }
});

test("renames colliding ids and skips invalid items", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": `const help = {
  "app.home": {
    title: "Home",
    summary: "The home screen.",
    level: "screen",
  },
  "app.save": {
    title: "Save",
    summary: "Already here.",
  },
};

export default help;
`,
    "src/Actions.tsx": `export function Actions() {
  return (
    <div>
      <button>Save</button>
      <button>Export</button>
      <button>Archive</button>
      <button>Share</button>
    </div>
  );
}
`,
  });
  const server = await startLocalServer(() =>
    openai(
      JSON.stringify([
        { ref: "1", id: "app.save", title: "Save", summary: "Save the page." },
        { ref: "2", id: "Not An Id", title: "Export", summary: "Export it." },
        { ref: "3", id: "app.archive", title: " ", summary: "Archive it." },
        {
          ref: "4",
          id: "app.share",
          title: "Share",
          summary: "x".repeat(161),
        },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--write",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      'Renamed "app.save" to "app.save-2" because the id already exists.',
    );
    expect(result.stdout).toContain(
      'id "Not An Id" does not match the id pattern',
    );
    expect(result.stdout).toContain("title is empty");
    expect(result.stdout).toContain("summary is longer than 160 characters");
    expect(result.stdout).toContain(
      "Drafted 1 entry. Skipped 3 invalid items. Wrote 2 files.",
    );
    const page = readFileSync(join(root, "src/Actions.tsx"), "utf8");
    expect(page).toContain('data-help="app.save-2"');
    expect(page).not.toContain('data-help="app.archive"');
    expect(page).not.toContain('data-help="app.share"');
    expect(page.match(/data-help=/g)).toHaveLength(1);
  } finally {
    await server.close();
  }
});

test("a reply that is not a JSON array fails without writing", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": saveSource(),
  });
  const before = readFileSync(join(root, "src/SaveButton.tsx"), "utf8");
  const server = await startLocalServer(() => openai("not json"));
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--write",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
      { env: { OPENAI_API_KEY: KEY } },
    );
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(
      "Invalid model reply: expected a JSON array.",
    );
    expect(result.stderr).not.toContain(KEY);
    expect(result.stdout).not.toContain(KEY);
    expect(readFileSync(join(root, "src/SaveButton.tsx"), "utf8")).toBe(before);
  } finally {
    await server.close();
  }
});

test("a failed request does not echo the key or the response body", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/SaveButton.tsx": saveSource(),
  });
  const server = await startLocalServer(() => ({
    status: 401,
    json: { error: `leaked ${KEY}` },
  }));
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
      { env: { DOCENT_DRAFT_API_KEY: KEY } },
    );
    expect(result.code).toBe(1);
    expect(result.stderr).toBe("Draft request failed (HTTP 401).\n");
    expect(result.stdout).not.toContain(KEY);
    expect(result.stderr).not.toContain(KEY);
    expect(`${result.stdout}${result.stderr}`).not.toContain("leaked");
    expect(server.requests).toHaveLength(1);
  } finally {
    await server.close();
  }
});

test("--limit and --area reduce what is sent", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/billing/Pay.tsx":
      "export function Pay() {\n  return <button>Charge</button>;\n}\n",
    "src/other/Other.tsx":
      "export function Other() {\n  return <button>Other</button>;\n}\n",
  });
  const server = await startLocalServer((request) => {
    const body = JSON.parse(request.body) as {
      messages: { content: string }[];
    };
    const user = body.messages[1]?.content ?? "";
    expect(user).toContain("Required area: billing");
    expect(user).toContain("src/billing/Pay.tsx");
    expect(user).not.toContain("src/other/Other.tsx");
    return openai(
      JSON.stringify([
        {
          ref: "1",
          id: "billing.charge",
          title: "Charge",
          summary: "Charge the card.",
        },
      ]),
    );
  });
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--limit",
        "1",
        "--area",
        "billing",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain("1 file, 1 candidate");
  } finally {
    await server.close();
  }
});

test("batches at most 20 candidates per request", async () => {
  const buttons = Array.from(
    { length: 21 },
    (_, index) => `<button>Action ${String(index + 1)}</button>`,
  ).join("\n");
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/List.tsx": `export function List() {\n  return (\n    <div>\n      ${buttons}\n    </div>\n  );\n}\n`,
  });
  const seen: number[] = [];
  const server = await startLocalServer((request) => {
    const body = JSON.parse(request.body) as {
      messages: { content: string }[];
    };
    const user = body.messages[1]?.content ?? "";
    const lines = user.split("\n").filter((line) => line.startsWith("{"));
    seen.push(lines.length);
    const items = lines.map((line) => {
      const candidate = JSON.parse(line) as { ref: string; text: string };
      return {
        ref: candidate.ref,
        id: `app.action-${candidate.ref}`,
        title: candidate.text,
        summary: "Drafted summary.",
      };
    });
    return openai(JSON.stringify(items));
  });
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(seen).toEqual([20, 1]);
    expect(result.stdout).toContain("Drafted 21 entries.");
  } finally {
    await server.close();
  }
});

test("usage errors exit 2 before any request", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
  });
  const missing = await draft(["draft"], root);
  const provider = await draft(
    ["draft", "--provider", "openai-compatible"],
    root,
  );
  const unknown = await draft(
    ["draft", "--provider", "gemini", "--model", "x"],
    root,
  );
  const limit = await draft(
    [
      "draft",
      "--provider",
      "openai-compatible",
      "--model",
      "x",
      "--limit",
      "no",
    ],
    root,
  );
  expect(missing.code).toBe(2);
  expect(missing.stderr).toContain("--provider");
  expect(provider.code).toBe(2);
  expect(provider.stderr).toContain("--model");
  expect(unknown.code).toBe(2);
  expect(unknown.stderr).toContain("Unknown provider");
  expect(limit.code).toBe(2);
  expect(limit.stderr).toContain("--limit");
});

test("no untagged controls exits 0 without a request", async () => {
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/Quiet.tsx": "export const quiet = 1;\n",
  });
  const server = await startLocalServer(() => openai("[]"));
  try {
    const result = await draft(
      [
        "draft",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toBe("No untagged controls to draft.\n");
    expect(server.requests).toHaveLength(0);
  } finally {
    await server.close();
  }
});

const leaked = {
  openai: "sk-test-fake-key",
  stripe: "pk_test_fake_key",
  github: "ghp_testfakeTOKEN1",
  oauth: "gho_testfakeTOKEN1",
  slack: "xoxb-test-fake-token",
  aws: "AKIAtestfakekey0001",
  google: "AIzaTestFakeKey0001",
  jwt: "eyJhbGciOiJub25lIn0.payload.sig",
  db: "postgres://app:s3cret@db.internal/billing",
  entropy: "Qm9uam91ci1mYWtlLXRv",
  chunk: "sk-chunk-secret-",
  apiKey: "not-a-prefix",
  token: "visible-note",
  password: "hunter2",
};

function leakedSource(): string {
  return `export function PayButton() {
  const openai = "${leaked.openai}";
  const stripe = "${leaked.stripe}";
  const github = "${leaked.github}";
  const oauth = "${leaked.oauth}";
  const slack = "${leaked.slack}";
  const aws = "${leaked.aws}";
  const google = "${leaked.google}";
  const jwt = "${leaked.jwt}";
  const db = "${leaked.db}";
  const docs = "https://example.com/invoices";
  const entropy = "${leaked.entropy}";
  const low = "abababababababababab";
  const short = "q7Kx9Lm2Np4Qr8St1Uv";
  const label = "Save invoice";
  const chunked = \`${leaked.chunk}\${"x"}\`;
  return <button type="button" apiKey="${leaked.apiKey}" token="${leaked.token}" secret="${leaked.token}" password="${leaked.password}" aria-label="Save invoice" href="https://example.com/invoices">Save invoice</button>;
}
`;
}

interface SentCandidate {
  ref: string;
  file: string;
  component: string;
  element: string;
  props: Record<string, string | number | boolean>;
  text: string;
  context?: string;
}

function candidateOf(body: string): SentCandidate {
  const parsed = JSON.parse(body) as {
    messages: { content: string }[];
  };
  const user = parsed.messages[1]?.content ?? "";
  const line = user.split("\n").find((item) => item.startsWith("{"));
  return JSON.parse(line ?? "{}") as SentCandidate;
}

test("redacts secrets in the payload and reports how many literals were redacted", async () => {
  const source = leakedSource();
  expect(source.split("\n").length).toBeLessThanOrEqual(20);
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/PayButton.tsx": source,
  });
  const server = await startLocalServer(() =>
    openai(
      JSON.stringify([
        {
          ref: "1",
          id: "app.pay",
          title: "Pay",
          summary: "Pay the invoice.",
        },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      `docent draft: 1 file, 1 candidate, provider openai-compatible, model local-test, base URL ${server.baseUrl}, 19 literals redacted`,
    );
    const request = server.requests[0];
    const payload = candidateOf(request?.body ?? "");
    for (const secret of Object.values(leaked)) {
      expect(request?.body).not.toContain(secret);
    }
    expect(payload).toMatchObject({
      ref: "1",
      file: "src/PayButton.tsx",
      component: "PayButton",
      element: "button",
      text: "Save invoice",
      props: {
        type: "button",
        apiKey: "[redacted]",
        token: "[redacted]",
        secret: "[redacted]",
        password: "[redacted]",
        "aria-label": "Save invoice",
        href: "https://example.com/invoices",
      },
    });
    const context = payload.context ?? "";
    expect(context).toContain('const openai = "[redacted]";');
    expect(context).toContain('const db = "[redacted]";');
    expect(context).toContain('const entropy = "[redacted]";');
    expect(context).toContain(`\`"[redacted]"$${""}{"x"}\``);
    expect(context).toContain('apiKey="[redacted]"');
    expect(context).toContain('password="[redacted]"');
    expect(context).toContain('const docs = "https://example.com/invoices";');
    expect(context).toContain('const label = "Save invoice";');
    expect(context).toContain('const low = "abababababababababab";');
    expect(context).toContain('const short = "q7Kx9Lm2Np4Qr8St1Uv";');
  } finally {
    await server.close();
  }
});

test("--no-context sends element facts only", async () => {
  const hidden = "sk-context-only-secret";
  const source = `export function PayButton() {
  const hidden = "${hidden}";
  return <button type="button" password="hunter2" aria-label="Save invoice" href="https://example.com/invoices">Save invoice</button>;
}
`;
  const root = writeProject({
    "docent.config.json": config,
    "src/help/registry.ts": registryTs,
    "src/PayButton.tsx": source,
  });
  const server = await startLocalServer(() =>
    openai(
      JSON.stringify([
        {
          ref: "1",
          id: "app.pay",
          title: "Pay",
          summary: "Pay the invoice.",
        },
      ]),
    ),
  );
  try {
    const result = await draft(
      [
        "draft",
        "--yes",
        "--no-context",
        "--provider",
        "openai-compatible",
        "--model",
        "local-test",
        "--base-url",
        server.baseUrl,
      ],
      root,
    );
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(
      `docent draft: 1 file, 1 candidate, provider openai-compatible, model local-test, base URL ${server.baseUrl}, 1 literal redacted`,
    );
    const request = server.requests[0];
    expect(request?.body).not.toContain(hidden);
    expect(request?.body).not.toContain("hunter2");
    expect(request?.body).not.toContain("const hidden");
    const payload = candidateOf(request?.body ?? "");
    expect(payload).toEqual({
      ref: "1",
      file: "src/PayButton.tsx",
      component: "PayButton",
      element: "button",
      props: {
        type: "button",
        password: "[redacted]",
        "aria-label": "Save invoice",
        href: "https://example.com/invoices",
      },
      text: "Save invoice",
    });
    expect(Object.hasOwn(payload, "context")).toBe(false);
  } finally {
    await server.close();
  }
});
