import type { HelpModeModule } from "./types.js";

let pending: Promise<HelpModeModule> | null = null;

/** Loads the help-mode entry once. The specifier stays a static string so bundlers can split it. */
export function loadHelpMode(): Promise<HelpModeModule> {
  if (!pending) {
    pending = import("./help-mode.js") as Promise<HelpModeModule>;
  }
  return pending;
}
