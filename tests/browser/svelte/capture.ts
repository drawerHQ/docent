import type { DocentApi } from "../../../packages/svelte/src/help.svelte.ts";

export let childState: DocentApi["state"] | undefined;

export function captureChild(state: DocentApi["state"]): void {
  childState = state;
}
