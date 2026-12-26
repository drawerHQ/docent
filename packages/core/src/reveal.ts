import { composedParent } from "./discovery.js";

/** Space left between the control and what covers the foot of the screen. */
const GAP = 12;

/**
 * Scrolls `element` into view, clear of `cover`: something fixed to the foot
 * of the screen, such as the phone sheet. Every ancestor that reaches under it
 * gets scroll padding, which does nothing on one that does not scroll. The
 * browser reads the padding when the scroll starts, so it is gone again before
 * this returns.
 * @internal Not covered by semver.
 */
export function scrollClearOf(
  element: Element,
  cover: Element | null,
  behavior: ScrollBehavior,
): void {
  const edge = cover ? cover.getBoundingClientRect().top - GAP : 0;
  const undo: [CSSStyleDeclaration, string][] = [];
  for (let el = cover && composedParent(element); el; el = composedParent(el)) {
    if (!(el instanceof HTMLElement)) continue;
    const { clientHeight, style } = el;
    const covered =
      (el === document.documentElement
        ? clientHeight
        : el.getBoundingClientRect().bottom) - edge;
    // A mostly covered scroller has no room to move the control to.
    if (covered <= 0 || covered > clientHeight / 2) continue;
    const own = Number.parseFloat(getComputedStyle(el).scrollPaddingBottom);
    undo.push([style, style.cssText]);
    style.scrollPaddingBottom = `${Math.max(own || 0, covered)}px`;
  }
  element.scrollIntoView({ block: "nearest", inline: "nearest", behavior });
  for (const [style, text] of undo) style.cssText = text;
}
