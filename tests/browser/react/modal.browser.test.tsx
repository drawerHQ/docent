import { expect, test } from "vitest";
import { render } from "vitest-browser-react";
import { css, registry, Shell } from "./helpers.tsx";

const content = registry({
  "modal.primary": { title: "Primary", summary: "In the dialog" },
  "page.behind": { title: "Behind", summary: "On the page" },
});

test("an empty page and an empty dialog use different copy", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <p>No tagged controls</p>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(
      () => document.querySelector("[data-docent-part='empty']")?.textContent,
    )
    .toBe("No help for this page yet.");
  await screen.unmount();

  const dialog = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="page.behind">
        Behind
      </button>
      <div role="dialog" aria-modal="true" aria-label="Empty dialog">
        <p>Nothing tagged</p>
      </div>
    </Shell>,
  );
  await dialog.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(
      () => document.querySelector("[data-docent-part='empty']")?.textContent,
    )
    .toBe("No help for this dialog.");
  expect(document.querySelector("[data-docent-id='page.behind']")).toBeNull();
});

test("a modal makes the panel read-only and mounts the scope index in the dialog host", async () => {
  const screen = await render(
    <Shell content={content} prefetch="none">
      <button type="button" data-help="page.behind">
        Behind
      </button>
      <div role="dialog" aria-modal="true" aria-label="Example">
        <button type="button" id="primary" data-help="modal.primary">
          Primary control
        </button>
      </div>
    </Shell>,
  );
  await screen.getByRole("button", { name: "Help" }).click();
  await expect
    .poll(() => document.querySelector("[data-docent-host='scope']"))
    .toBeTruthy();
  const host = document.querySelector("[data-docent-host='scope']");
  const dialog = document.querySelector("[role='dialog']");
  const indexHost = document.querySelector("[data-docent-host='scope-index']");
  expect(dialog?.contains(host ?? null)).toBe(true);
  expect(indexHost).toBeTruthy();
  expect(indexHost?.hasAttribute("popover")).toBe(false);
  expect(dialog?.contains(indexHost)).toBe(true);
  expect(dialog?.lastElementChild).toBe(indexHost);
  expect(host?.contains(indexHost)).toBe(false);
  expect(
    indexHost?.querySelector("[data-docent-part='scope-index']"),
  ).toBeTruthy();
  expect(document.body.textContent).toContain("Use the list inside the dialog");
  const panelRow = document.querySelector(
    "[data-docent-part='panel'] [data-docent-id='modal.primary']",
  );
  expect(panelRow?.getAttribute("aria-disabled")).toBe("true");
  expect(panelRow instanceof HTMLButtonElement && panelRow.disabled).toBe(true);
  expect(
    [
      ...document.querySelectorAll(
        "[data-docent-part='panel'] [data-docent-id]",
      ),
    ].map((el) => el.getAttribute("data-docent-id")),
  ).toEqual(["modal.primary"]);
  expect(
    document.querySelector(
      "[data-docent-part='scope-index'] [data-docent-part='row']",
    ),
  ).toBeNull();
  await css("[data-docent-action='disclose']").click();
  await expect
    .poll(() =>
      document.querySelector(
        "[data-docent-part='scope-index'] [data-docent-id='modal.primary']",
      ),
    )
    .toBeTruthy();
  const scopeRow = css(
    "[data-docent-part='scope-index'] [data-docent-id='modal.primary']",
  );
  await scopeRow.click();
  await expect
    .poll(() => document.querySelector("[data-docent-part='outline']"))
    .toBeTruthy();
});
