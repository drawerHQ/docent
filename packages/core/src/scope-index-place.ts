/**
 * Where the in-dialog index sits. In a positioned scope (a dialog) it takes
 * the first corner where it covers none of the dialog's own controls:
 * block-end inline-end, block-end inline-start, block-start inline-end,
 * block-start inline-start. When every corner covers one, it gets its own
 * row at the end of the dialog. In a static scope it is always that row.
 */

const CONTROLS =
  "a[href],button,input:not([type=hidden]),select,textarea,summary,iframe,[contenteditable]:not([contenteditable=false]),[tabindex]:not([tabindex='-1']),[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],[role=option],[role=slider],[role=combobox],[role=textbox]";

type Edge = "start" | "end";

const CORNERS: readonly (readonly [block: Edge, inline: Edge])[] = [
  ["end", "end"],
  ["end", "start"],
  ["start", "end"],
  ["start", "start"],
];

/**
 * A corner (absolute), or with `block` null the row: sticky and
 * shrink-wrapped, so a collapsed disclosure adds only its own box to the
 * scroll area.
 */
function put(el: HTMLElement, block: Edge | null, inline: Edge): void {
  const s = el.style;
  s.position = block ? "absolute" : "sticky";
  s.marginInlineStart = block ? "0px" : "auto";
  s.insetBlockStart = block === "start" ? "0px" : "auto";
  s.insetBlockEnd = block === "start" ? "auto" : "0px";
  s.insetInlineStart = inline === "start" ? "0px" : "auto";
  s.insetInlineEnd = inline === "start" ? "auto" : "0px";
}

/**
 * Places the scope index container `el`, a child of `scope`. Call it again
 * when the scope's layout may have changed. While the index is open it
 * stays where it is, so it does not jump under the pointer.
 * @internal Not covered by semver.
 */
export function placeScopeIndex(el: HTMLElement, scope: Element): void {
  const s = el.style;
  s.pointerEvents = "auto";
  s.zIndex = "1";
  s.marginBlock = "0px";
  s.marginInlineEnd = "0px";
  s.padding = "0";
  s.border = "0";
  s.background = "transparent";
  s.inlineSize = "fit-content";
  s.maxInlineSize = "100%";
  if (getComputedStyle(scope).position === "static") {
    put(el, null, "end");
    return;
  }
  const open = el.querySelector("[data-docent-action=disclose]");
  if (s.position && open?.getAttribute("aria-expanded") === "true") return;
  // Measure with the index out of the flow, so a row chosen last time does
  // not change the layout being measured. Restore the scroll position the
  // shorter layout may have clamped.
  const { scrollTop, scrollLeft } = scope;
  put(el, "end", "end");
  const controls: DOMRect[] = [];
  for (const control of scope.querySelectorAll(CONTROLS)) {
    const r = control.getBoundingClientRect();
    if (!control.closest("[data-docent-ui]") && r.width && r.height) {
      controls.push(r);
    }
  }
  const free = CORNERS.find(([block, inline]) => {
    put(el, block, inline);
    const b = el.getBoundingClientRect();
    return !controls.some(
      (a) =>
        a.left < b.right &&
        b.left < a.right &&
        a.top < b.bottom &&
        b.top < a.bottom,
    );
  });
  if (!free) put(el, null, "end");
  // Only when clamped: writing the same value would stop a smooth scroll.
  if (scope.scrollTop !== scrollTop) scope.scrollTop = scrollTop;
  if (scope.scrollLeft !== scrollLeft) scope.scrollLeft = scrollLeft;
}
