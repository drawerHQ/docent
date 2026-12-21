import type { Rect } from "../../../packages/core/src/types.ts";

export function mount(html: string, css = ""): HTMLElement {
  const host = document.createElement("div");
  host.id = "fixture-root";
  if (css) {
    const style = document.createElement("style");
    style.textContent = css;
    document.head.append(style);
  }
  host.innerHTML = html;
  document.body.append(host);
  return host;
}

export function clearFixture(): void {
  document.querySelector("#fixture-root")?.remove();
  for (const el of document.querySelectorAll("style[data-fixture]")) {
    el.remove();
  }
}

export function rectsClose(a: Rect, b: Rect, px = 1): boolean {
  return (
    Math.abs(a.top - b.top) <= px &&
    Math.abs(a.left - b.left) <= px &&
    Math.abs(a.width - b.width) <= px &&
    Math.abs(a.height - b.height) <= px
  );
}
