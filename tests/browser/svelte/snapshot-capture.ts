import type { DocentApi } from "../../../packages/svelte/src/help.svelte.ts";

export let snapshotApi: DocentApi | undefined;

export let snapshotEvents: {
  name: string;
  props: Readonly<Record<string, string | number>>;
}[] = [];

export function captureSnapshot(
  api: DocentApi,
  events: typeof snapshotEvents,
): void {
  snapshotApi = api;
  snapshotEvents = events;
}
