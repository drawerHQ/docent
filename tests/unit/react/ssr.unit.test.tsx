import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { defineHelp } from "../../../packages/core/src/registry.ts";
import {
  HelpButton,
  HelpOverlay,
  HelpPanel,
  HelpProvider,
} from "../../../packages/react/src/index.ts";

test("closed shells render without touching the document", () => {
  const html = renderToString(
    <HelpProvider
      content={defineHelp({
        alpha: { title: "Alpha", summary: "A control" },
      })}
    >
      <HelpButton />
      <HelpPanel />
      <HelpOverlay />
    </HelpProvider>,
  );
  expect(html).toContain("Help");
  expect(html).toContain('aria-expanded="false"');
  expect(html).not.toContain('data-docent-part="panel"');
  expect(html).not.toContain('data-docent-part="badge"');
  expect(html).not.toContain("data-docent-host");
});
