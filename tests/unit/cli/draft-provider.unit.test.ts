import { expect, test } from "vitest";
import {
  DRAFT_TIMEOUT_MS,
  defaultBaseUrl,
  draftApiKey,
  providerEndpoint,
  requestDraftText,
} from "../../../packages/cli/src/draft-provider.ts";
import { startLocalServer } from "./draft-server.ts";

const KEY = "sk-test-draft-secret";

test("defaults name the official endpoints and a 60 second timeout", () => {
  expect(DRAFT_TIMEOUT_MS).toBe(60_000);
  expect(defaultBaseUrl("openai-compatible")).toBe("https://api.openai.com/v1");
  expect(defaultBaseUrl("anthropic")).toBe("https://api.anthropic.com/v1");
  expect(providerEndpoint("openai-compatible", "http://127.0.0.1:9/v1/")).toBe(
    "http://127.0.0.1:9/v1/chat/completions",
  );
  expect(providerEndpoint("anthropic", "http://127.0.0.1:9/v1")).toBe(
    "http://127.0.0.1:9/v1/messages",
  );
});

test("DOCENT_DRAFT_API_KEY wins, and an empty key is omitted", () => {
  expect(
    draftApiKey("openai-compatible", {
      DOCENT_DRAFT_API_KEY: "dedicated",
      OPENAI_API_KEY: "openai",
    }),
  ).toBe("dedicated");
  expect(
    draftApiKey("anthropic", {
      DOCENT_DRAFT_API_KEY: "dedicated",
      ANTHROPIC_API_KEY: "anthropic",
    }),
  ).toBe("dedicated");
  expect(draftApiKey("openai-compatible", { OPENAI_API_KEY: "openai" })).toBe(
    "openai",
  );
  expect(draftApiKey("anthropic", { ANTHROPIC_API_KEY: "anthropic" })).toBe(
    "anthropic",
  );
  expect(draftApiKey("openai-compatible", { OPENAI_API_KEY: "" })).toBe(
    undefined,
  );
  expect(draftApiKey("anthropic", {})).toBeUndefined();
});

test("retries 429 and 5xx twice, and does not retry other errors", async () => {
  let attempt = 0;
  const server = await startLocalServer(() => {
    attempt += 1;
    if (attempt < 3) return { status: attempt === 1 ? 429 : 500, json: {} };
    return {
      status: 200,
      json: { choices: [{ message: { content: "[]" } }] },
    };
  });
  try {
    const text = await requestDraftText({
      provider: "openai-compatible",
      model: "local-test",
      baseUrl: server.baseUrl,
      system: "system",
      user: "user",
      apiKey: KEY,
      timeoutMs: 1000,
    });
    expect(text).toBe("[]");
    expect(server.requests).toHaveLength(3);
    expect(server.requests[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
  } finally {
    await server.close();
  }

  const denied = await startLocalServer(() => ({
    status: 400,
    json: { error: KEY },
  }));
  try {
    await expect(
      requestDraftText({
        provider: "openai-compatible",
        model: "local-test",
        baseUrl: denied.baseUrl,
        system: "system",
        user: "user",
        apiKey: KEY,
        timeoutMs: 1000,
      }),
    ).rejects.toThrow("Draft request failed (HTTP 400).");
    expect(denied.requests).toHaveLength(1);
  } finally {
    await denied.close();
  }
});

test("a hanging local server times out without retrying", async () => {
  const server = await startLocalServer(() => "hang");
  try {
    await expect(
      requestDraftText({
        provider: "anthropic",
        model: "local-test",
        baseUrl: server.baseUrl,
        system: "system",
        user: "user",
        apiKey: undefined,
        // Long enough for the request to reach the server on a loaded machine.
        timeoutMs: 500,
      }),
    ).rejects.toThrow("Draft request timed out after 500 ms.");
    // The server may log the request just after the client gives up.
    await expect.poll(() => server.requests.length).toBe(1);
    expect(server.requests[0]?.url).toBe("/v1/messages");
    expect(server.requests[0]?.headers["x-api-key"]).toBeUndefined();
    expect(server.requests[0]?.headers["anthropic-version"]).toBe("2023-06-01");
  } finally {
    await server.close();
  }
});

test("three 429 responses stop after two retries", async () => {
  const server = await startLocalServer(() => ({
    status: 429,
    json: { error: KEY },
  }));
  try {
    await expect(
      requestDraftText({
        provider: "anthropic",
        model: "local-test",
        baseUrl: server.baseUrl,
        system: "system",
        user: "user",
        apiKey: KEY,
        timeoutMs: 1000,
      }),
    ).rejects.toThrow("Draft request failed (HTTP 429).");
    expect(server.requests).toHaveLength(3);
    expect(server.requests[0]?.headers["x-api-key"]).toBe(KEY);
    const body = server.requests[0]?.body ?? "";
    expect(body).not.toContain(KEY);
  } finally {
    await server.close();
  }
});
