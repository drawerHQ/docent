import { mountOverlay } from "./help-mode/overlay.js";
import { mountPanel } from "./help-mode/panel.js";
import { retainSession } from "./help-mode/session.js";
import type { HelpRuntime } from "./types.js";

/** Mounts one open panel or overlay and keeps its watcher alive. */
export function attach(
  host: HTMLElement,
  kind: "panel" | "overlay",
  runtime: HelpRuntime,
): (() => void) | null {
  if (
    runtime.destroyed ||
    !runtime.store.getState().open ||
    !host.isConnected
  ) {
    return null;
  }
  const input = runtime.session.current;
  input.doc = document;
  const epoch = `${input.direction}:${input.orderOptions?.rowPx ?? ""}:${input.orderOptions?.globalPrefix ?? ""}`;
  const release = retainSession(runtime.session, epoch);
  const unmount =
    kind === "panel" ? mountPanel(host, runtime) : mountOverlay(host, runtime);
  return () => {
    unmount();
    release();
  };
}
