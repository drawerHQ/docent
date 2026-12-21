import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const firefoxHome = join(tmpdir(), "docent-firefox-home");

// macOS 27 protects ~/Library/Application Support/Firefox. Playwright's
// Firefox reads that directory at startup and exits unless it has its own home.
export function firefoxLaunchEnv(): Record<string, string> | undefined {
  if (process.platform !== "darwin") {
    return undefined;
  }

  mkdirSync(firefoxHome, { recursive: true });
  const env: Record<string, string> = { CFFIXED_USER_HOME: firefoxHome };
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value;
    }
  }
  return env;
}
