import type { HelpModeModule } from "./types.js";

let pending: Promise<HelpModeModule> | null = null;
let loads = 0;

/** Loads the help-mode entry once. The specifier stays a static string so bundlers can split it. */
export function loadHelpMode(): Promise<HelpModeModule> {
  loads += 1;
  if (!pending) {
    pending = import("./help-mode.js") as Promise<HelpModeModule>;
  }
  return pending;
}

/** How many times this page has asked for the help-mode entry. */
export function helpModeLoadCount(): number {
  return loads;
}
