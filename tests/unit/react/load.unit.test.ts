import { expect, test } from "vitest";
import { loadHelpMode } from "../../../packages/react/src/load.ts";

test("help mode loads through one shared promise", async () => {
  const first = loadHelpMode();
  const second = loadHelpMode();
  expect(second).toBe(first);
  const mod = await first;
  expect(typeof mod.HelpPanelView).toBe("function");
  expect(typeof mod.HelpOverlayView).toBe("function");
  expect(typeof mod.retainSession).toBe("function");
});
