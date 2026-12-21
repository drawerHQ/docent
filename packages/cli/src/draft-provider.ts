import { isRecord } from "./record.js";

export type DraftProviderName = "openai-compatible" | "anthropic";

/** Per-request limit. Two retries on 429 and 5xx stay under a minute each. */
export const DRAFT_TIMEOUT_MS = 60_000;

const MAX_RETRIES = 2;
const ANTHROPIC_VERSION = "2023-06-01";

export class DraftRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DraftRequestError";
  }
}

export function parseProvider(value: string): DraftProviderName | undefined {
  if (value === "openai-compatible" || value === "anthropic") return value;
  return undefined;
}

export function defaultBaseUrl(provider: DraftProviderName): string {
  if (provider === "anthropic") return "https://api.anthropic.com/v1";
  return "https://api.openai.com/v1";
}

export function providerEndpoint(
  provider: DraftProviderName,
  baseUrl: string,
): string {
  const base = baseUrl.replace(/\/+$/, "");
  if (provider === "anthropic") return `${base}/messages`;
  return `${base}/chat/completions`;
}

export function draftApiKey(
  provider: DraftProviderName,
  env: Readonly<Record<string, string | undefined>>,
): string | undefined {
  const dedicated = env.DOCENT_DRAFT_API_KEY;
  if (dedicated) return dedicated;
  if (provider === "anthropic") {
    return env.ANTHROPIC_API_KEY ? env.ANTHROPIC_API_KEY : undefined;
  }
  return env.OPENAI_API_KEY ? env.OPENAI_API_KEY : undefined;
}

export async function requestDraftText(options: {
  readonly provider: DraftProviderName;
  readonly model: string;
  readonly baseUrl: string;
  readonly system: string;
  readonly user: string;
  readonly apiKey: string | undefined;
  readonly timeoutMs?: number;
}): Promise<string> {
  const timeoutMs = options.timeoutMs ?? DRAFT_TIMEOUT_MS;
  const url = providerEndpoint(options.provider, options.baseUrl);
  let lastStatus = 0;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (attempt > 0) await delay(50 * 2 ** (attempt - 1));
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: requestHeaders(options.provider, options.apiKey),
        body: JSON.stringify(requestBody(options)),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (isTimeout(error)) {
        throw new DraftRequestError(
          `Draft request timed out after ${timeoutLabel(timeoutMs)}.`,
        );
      }
      throw new DraftRequestError("Draft request failed.");
    }
    if (response.status === 429 || response.status >= 500) {
      lastStatus = response.status;
      await response.text().catch(() => "");
      if (attempt < MAX_RETRIES) continue;
      throw new DraftRequestError(
        `Draft request failed (HTTP ${String(lastStatus)}).`,
      );
    }
    if (!response.ok) {
      await response.text().catch(() => "");
      throw new DraftRequestError(
        `Draft request failed (HTTP ${String(response.status)}).`,
      );
    }
    const raw = await response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      throw new DraftRequestError("Draft request failed.");
    }
    const content =
      options.provider === "anthropic"
        ? readAnthropic(parsed)
        : readOpenAI(parsed);
    if (content === undefined) {
      throw new DraftRequestError("Invalid model reply: missing message text.");
    }
    return content;
  }
  throw new DraftRequestError(
    `Draft request failed (HTTP ${String(lastStatus || 500)}).`,
  );
}

function requestHeaders(
  provider: DraftProviderName,
  apiKey: string | undefined,
): Record<string, string> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (provider === "anthropic") {
    headers["anthropic-version"] = ANTHROPIC_VERSION;
    if (apiKey) headers["x-api-key"] = apiKey;
    return headers;
  }
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;
  return headers;
}

function requestBody(options: {
  readonly provider: DraftProviderName;
  readonly model: string;
  readonly system: string;
  readonly user: string;
}): unknown {
  if (options.provider === "anthropic") {
    return {
      model: options.model,
      max_tokens: 4096,
      system: options.system,
      messages: [{ role: "user", content: options.user }],
    };
  }
  return {
    model: options.model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
  };
}

function readOpenAI(body: unknown): string | undefined {
  if (!isRecord(body) || !Array.isArray(body.choices)) return undefined;
  const choice = body.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message)) return undefined;
  return typeof choice.message.content === "string"
    ? choice.message.content
    : undefined;
}

function readAnthropic(body: unknown): string | undefined {
  if (!isRecord(body) || !Array.isArray(body.content)) return undefined;
  const parts: string[] = [];
  for (const block of body.content) {
    if (!isRecord(block)) continue;
    if (block.type === "text" && typeof block.text === "string") {
      parts.push(block.text);
    }
  }
  return parts.length === 0 ? undefined : parts.join("");
}

function isTimeout(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

function timeoutLabel(timeoutMs: number): string {
  if (timeoutMs % 1000 === 0) return `${String(timeoutMs / 1000)} seconds`;
  return `${String(timeoutMs)} ms`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
