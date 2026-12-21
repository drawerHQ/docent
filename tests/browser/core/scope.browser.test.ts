import { afterEach, beforeEach, expect, test } from "vitest";
import {
  createHostManager,
  createScopeTracker,
  installGuard,
  scanControls,
} from "../../../packages/core/src/index.ts";
import { clearFixture, mount } from "./helpers.ts";

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.margin = "0";
});

afterEach(() => {
  clearFixture();
  document.body.innerHTML = "";
  document.body.style.pointerEvents = "";
  document.body.removeAttribute("data-inert");
});

function track() {
  const tracker = createScopeTracker();
  return {
    update: () => tracker.update(document),
    dispose: () => tracker.dispose(),
  };
}

test("display none dialogs are not scope candidates", () => {
  mount(`
    <dialog id="hidden-dialog" open style="display:none"><p>H</p></dialog>
    <div role="dialog" id="hidden-role" style="display:none">H</div>
    <div aria-modal="true" id="hidden-aria" style="display:none">H</div>
    <div data-help-scope="modal" id="hidden-explicit" style="display:none">H</div>
    <div role="dialog" id="shown">S</div>
  `);
  const { update, dispose } = track();
  const ids = update().scopes.map((scope) => scope.element.id);
  expect(ids).not.toContain("hidden-dialog");
  expect(ids).not.toContain("hidden-role");
  expect(ids).not.toContain("hidden-aria");
  expect(ids).not.toContain("hidden-explicit");
  expect(ids).toContain("shown");
  dispose();
});

test("explicit modal and non-modal data-help-scope", () => {
  mount(`
    <div data-help-scope="modal" id="m"></div>
    <div data-help-scope="non-modal" id="n"></div>
  `);
  const { update, dispose } = track();
  const state = update();
  const modal = state.scopes.find((s) => s.element.id === "m");
  const non = state.scopes.find((s) => s.element.id === "n");
  expect(modal?.modal).toBe(true);
  expect(modal?.reason).toBe("explicit");
  expect(non?.modal).toBe(false);
  expect(non?.reason).toBe("explicit");
  dispose();
});

test("native showModal versus show", () => {
  mount(`<dialog id="d"><button type="button">x</button></dialog>`);
  const dlg = document.getElementById("d") as HTMLDialogElement;
  dlg.showModal();
  const { update, dispose } = track();
  const openModal = update();
  expect(openModal.active.reason).toBe("native");
  expect(openModal.active.topLayer).toBe(true);
  dlg.close();
  dlg.show();
  const openNon = update();
  expect(openNon.scopes.some((s) => s.reason === "native" && s.modal)).toBe(
    false,
  );
  dispose();
});

test("aria-modal on dialog role", () => {
  mount(`<div role="dialog" aria-modal="true" id="a"></div>`);
  const { update, dispose } = track();
  const state = update();
  expect(state.active.reason).toBe("aria-modal");
  dispose();
});

function assertSuppression(siblingAttr: string) {
  document.body.innerHTML = `
    <div id="branch" role="dialog">Dialog</div>
    <aside id="s1" ${siblingAttr}></aside>
  `;
  const { update, dispose } = track();
  expect(update().active.reason).toBe("suppression");
  dispose();
}

test("suppression via inert, aria-hidden and data-aria-hidden", () => {
  assertSuppression("inert");
  assertSuppression('aria-hidden="true"');
  assertSuppression('data-aria-hidden="true"');
  assertSuppression("data-aria-hidden");
});

test("live region and kit root siblings do not satisfy suppression alone", () => {
  mount(`<div id="branch" role="dialog">D</div>`);
  const live = document.createElement("div");
  live.setAttribute("aria-live", "polite");
  document.body.append(live);
  const kit = document.createElement("div");
  kit.setAttribute("data-docent-ui", "");
  document.body.append(kit);
  const { update, dispose } = track();
  const state = update();
  expect(state.active.reason).not.toBe("suppression");
  dispose();
});

test("stacking: two modals same update uses DOM order", () => {
  mount(`
    <div id="a" data-help-scope="modal"></div>
    <div id="b" data-help-scope="modal"></div>
  `);
  const { update, dispose } = track();
  const state = update();
  expect(state.active.element.id).toBe("b");
  expect(state.scopes.find((s) => s.element.id === "a")?.openedSeq).toBe(
    state.scopes.find((s) => s.element.id === "b")?.openedSeq,
  );
  dispose();
});

test("suppressed lower modal dropped from active pick", () => {
  mount(`
    <div id="outer" data-help-scope="modal"></div>
    <div id="inner" data-help-scope="modal" inert></div>
  `);
  const { update, dispose } = track();
  const state = update();
  expect(state.active.element.id).toBe("outer");
  dispose();
});

test("native modal beats later non-native modal", () => {
  mount(`
    <dialog id="native"></dialog>
    <div id="radix" data-help-scope="modal"></div>
  `);
  (document.getElementById("native") as HTMLDialogElement).showModal();
  const { update, dispose } = track();
  const state = update();
  expect(state.active.element.id).toBe("native");
  expect(state.active.topLayer).toBe(true);
  dispose();
});

test("close and reopen renumbers openedSeq", () => {
  mount(`<div id="m" data-help-scope="modal"></div>`);
  const { update, dispose } = track();
  const a = update();
  const seq1 = a.scopes.find((s) => s.element.id === "m")?.openedSeq ?? 0;
  document.body.innerHTML = `<div id="m" data-help-scope="modal"></div>`;
  const b = update();
  const seq2 = b.scopes.find((s) => s.element.id === "m")?.openedSeq ?? 0;
  expect(seq2).toBeGreaterThan(seq1);
  dispose();
});

test("sticky modality: suppression stays modal after dialog marked aria-hidden", () => {
  document.body.innerHTML = `
    <div id="dialog-portal" role="dialog">Dialog</div>
    <aside id="s1" aria-hidden="true"></aside>
  `;
  const { update, dispose } = track();
  const beforeMenu = update();
  const dlg = beforeMenu.scopes.find((s) => s.element.id === "dialog-portal");
  expect(dlg?.modal).toBe(true);
  expect(dlg?.reason).toBe("suppression");

  const portal = document.getElementById("dialog-portal");
  expect(portal).not.toBeNull();
  portal?.setAttribute("aria-hidden", "true");
  const menuLayer = document.createElement("div");
  menuLayer.id = "menu-layer";
  menuLayer.innerHTML =
    '<ul role="menu"><li><button type="button">Item</button></li></ul>';
  document.body.append(menuLayer);

  const afterMenu = update();
  const dlgAfter = afterMenu.scopes.find(
    (s) => s.element.id === "dialog-portal",
  );
  expect(dlgAfter?.modal).toBe(true);
  expect(dlgAfter?.reason).toBe("suppression");
  expect(afterMenu.active.element.id).toBe("dialog-portal");

  portal?.remove();
  const closed = update();
  expect(
    closed.scopes.find((s) => s.element.id === "dialog-portal"),
  ).toBeUndefined();
  dispose();
});

test("explicit non-modal stays non-modal when aria-hidden beside an open menu", () => {
  document.body.innerHTML = `
    <div id="menu-layer">
      <ul role="menu"><li><button type="button">Item</button></li></ul>
    </div>
    <div id="dialog-portal" role="dialog" aria-hidden="true" data-help-scope="non-modal">Dialog</div>
  `;
  const firstSight = track();
  const opened = firstSight.update();
  const seen = opened.scopes.find(
    (scope) => scope.element.id === "dialog-portal",
  );
  expect(seen?.modal).toBe(false);
  expect(seen?.reason).toBe("explicit");
  firstSight.dispose();

  document.body.innerHTML = `
    <div id="dialog-portal" role="dialog">Dialog</div>
    <aside id="s1" aria-hidden="true"></aside>
  `;
  const sticky = track();
  const before = sticky.update();
  expect(
    before.scopes.find((scope) => scope.element.id === "dialog-portal")?.reason,
  ).toBe("suppression");
  const portal = document.getElementById("dialog-portal");
  portal?.setAttribute("data-help-scope", "non-modal");
  portal?.setAttribute("aria-hidden", "true");
  const menuLayer = document.createElement("div");
  menuLayer.innerHTML =
    '<ul role="menu"><li><button type="button">Item</button></li></ul>';
  document.body.append(menuLayer);
  const after = sticky.update();
  const dlg = after.scopes.find(
    (scope) => scope.element.id === "dialog-portal",
  );
  expect(dlg?.modal).toBe(false);
  expect(dlg?.reason).toBe("explicit");
  sticky.dispose();
});

test("first sight: suppressed dialog-role with menu already open is modal", () => {
  document.body.innerHTML = `
    <div id="menu-layer">
      <ul role="menu"><li><button type="button">Item</button></li></ul>
    </div>
    <div id="dialog-portal" role="dialog" aria-hidden="true">Dialog</div>
  `;
  const { update, dispose } = track();
  const state = update();
  const dlg = state.scopes.find((s) => s.element.id === "dialog-portal");
  expect(dlg?.modal).toBe(true);
  expect(dlg?.reason).toBe("suppression");
  expect(state.active.element.id).toBe("dialog-portal");
  dispose();
});

test("implicit popup menu in dialog keeps dialog active and adds roots", () => {
  document.body.innerHTML = `
    <div id="dialog-portal" role="dialog" data-help-scope="modal" aria-hidden="true">
      <button type="button" data-help="d.btn">In</button>
    </div>
    <div id="menu-layer">
      <ul role="menu">
        <li><button type="button" data-help="menu.item">Item</button></li>
      </ul>
    </div>
  `;
  const { update, dispose } = track();
  const state = update();
  expect(state.active.kind).toBe("dialog");
  expect(state.roots.some((r) => r.id === "menu-layer")).toBe(true);
  dispose();
});

test("untagged active modal roots only dialog", () => {
  mount(`
    <div id="dlg" role="dialog" data-help-scope="modal">
      <button type="button">untagged</button>
    </div>
    <button type="button" data-help="page.btn">page</button>
  `);
  const { update, dispose } = track();
  const state = update();
  expect(state.active.modal).toBe(true);
  expect(state.roots).toEqual([state.active.element]);
  const listed = scanControls(document.body).instances.map((i) => i.id);
  expect(listed).toContain("page.btn");
  const rootsOnly = scanControls(state.active.element).instances.map(
    (i) => i.id,
  );
  expect(rootsOnly).not.toContain("page.btn");
  dispose();
});

test("host placement page and modal, popover styles via CSSOM", () => {
  mount(`<dialog id="dlg"><span id="inner">x</span></dialog>`);
  const dlg = document.getElementById("dlg") as HTMLDialogElement;
  dlg.showModal();
  const tracker = createScopeTracker();
  const hosts = createHostManager(document);
  const state = tracker.update(document);
  hosts.sync(state);
  const page = document.querySelector('[data-docent-host="page"]');
  const scope = document.querySelector('[data-docent-host="scope"]');
  expect(page?.parentElement).toBe(document.body);
  expect(scope?.parentElement).toBe(dlg);
  const host = scope as HTMLElement;
  expect(host.style.position).toBe("fixed");
  expect(host.style.pointerEvents).toBe("none");
  if (typeof host.showPopover === "function") {
    expect(host.getAttribute("popover")).toBe("manual");
    expect(host.matches(":popover-open")).toBe(true);
  }
  scope?.remove();
  hosts.sync(tracker.update(document));
  expect(dlg.querySelector('[data-docent-host="scope"]')).not.toBeNull();
  tracker.dispose();
  hosts.dispose();
});

test("sync moves a host back to last when focus is outside it", () => {
  mount(`<p id="page">Page</p>`);
  const tracker = createScopeTracker();
  const hosts = createHostManager(document);
  hosts.sync(tracker.update(document));
  const page = document.querySelector('[data-docent-host="page"]');
  expect(page).toBe(document.body.lastElementChild);
  const later = document.createElement("span");
  later.id = "later";
  document.body.append(later);
  expect(document.body.lastElementChild).toBe(later);
  hosts.sync(tracker.update(document));
  expect(document.body.lastElementChild).toBe(page);

  document.body.append(later);
  const inner = document.createElement("button");
  inner.type = "button";
  page?.append(inner);
  inner.focus();
  hosts.sync(tracker.update(document));
  expect(document.activeElement).toBe(inner);
  expect(document.body.lastElementChild).toBe(later);
  tracker.dispose();
  hosts.dispose();
});

test("closing a dialog removes its scope host", () => {
  mount(`<dialog id="dlg"><p>Hi</p></dialog>`);
  const dlg = document.getElementById("dlg") as HTMLDialogElement;
  dlg.showModal();
  const tracker = createScopeTracker();
  const hosts = createHostManager(document);
  hosts.sync(tracker.update(document));
  expect(dlg.querySelector('[data-docent-host="scope"]')).not.toBeNull();
  dlg.close();
  hosts.sync(tracker.update(document));
  expect(document.querySelector('[data-docent-host="scope"]')).toBeNull();
  tracker.dispose();
  hosts.dispose();
});

test("host interactive false when inert or outside top native modal", () => {
  mount(`<dialog id="dlg"><div id="slot"></div></dialog>`);
  const dlg = document.getElementById("dlg") as HTMLDialogElement;
  dlg.showModal();
  const tracker = createScopeTracker();
  const hosts = createHostManager(document);
  const state = tracker.update(document);
  expect(state.active.topLayer).toBe(true);
  hosts.sync(state);
  expect(hosts.hostFor(state.active)?.interactive).toBe(true);
  expect(hosts.hostFor(state.scopes[0])?.interactive).toBe(false);
  const modalHost = hosts.hostFor(state.active);
  if (modalHost) {
    modalHost.element.setAttribute("inert", "");
    hosts.sync(state);
    expect(modalHost.interactive).toBe(false);
  }
  tracker.dispose();
  hosts.dispose();
});

test("guard blocks outside press detectors but allows docent click", () => {
  const guard = installGuard(document);
  const root = document.createElement("div");
  root.setAttribute("data-docent-ui", "");
  document.body.append(root);
  const badge = document.createElement("button");
  badge.type = "button";
  badge.setAttribute("data-docent-nofocus", "");
  root.append(badge);

  let docCap = 0;
  const onCap = () => {
    docCap += 1;
  };
  document.addEventListener("pointerdown", onCap, true);
  let cap = 0;
  document.addEventListener("pointerdown", () => {
    cap += 1;
  });
  let bub = 0;
  document.addEventListener(
    "pointerdown",
    () => {
      bub += 1;
    },
    false,
  );

  badge.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, composed: true }),
  );
  expect(docCap).toBe(0);
  expect(cap).toBe(0);
  expect(bub).toBe(0);

  let clicked = false;
  badge.addEventListener("click", () => {
    clicked = true;
  });
  badge.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(clicked).toBe(true);

  const outside = document.createElement("button");
  document.body.append(outside);
  outside.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true, composed: true }),
  );
  expect(docCap).toBe(1);

  const md = new MouseEvent("mousedown", {
    bubbles: true,
    composed: true,
    cancelable: true,
  });
  badge.dispatchEvent(md);
  expect(md.defaultPrevented).toBe(true);

  document.removeEventListener("pointerdown", onCap, true);
  guard.uninstall();
});

test("two guards share one press listener", () => {
  const first = installGuard(document);
  const second = installGuard(document);
  const root = document.createElement("div");
  root.setAttribute("data-docent-ui", "");
  const badge = document.createElement("button");
  badge.type = "button";
  root.append(badge);
  document.body.append(root);
  let presses = 0;
  first.onPress(badge, () => {
    presses += 1;
  });
  const press = () => {
    badge.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, composed: true }),
    );
  };
  press();
  expect(presses).toBe(1);
  first.uninstall();
  first.uninstall();
  presses = 0;
  press();
  expect(presses).toBe(1);
  second.uninstall();
  presses = 0;
  let bubbled = 0;
  const onBubble = () => {
    bubbled += 1;
  };
  document.addEventListener("pointerdown", onBubble);
  press();
  expect(presses).toBe(0);
  expect(bubbled).toBe(1);
  document.removeEventListener("pointerdown", onBubble);

  const again = installGuard(document);
  let next = 0;
  again.onPress(badge, () => {
    next += 1;
  });
  press();
  expect(next).toBe(1);
  again.uninstall();
});

test("body pointer-events and data-inert are debug only", () => {
  const tracker = createScopeTracker();
  try {
    document.body.innerHTML = `
      <div id="branch" role="dialog">Dialog</div>
      <aside id="sib" inert></aside>
    `;
    const suppressed = tracker.update(document);
    expect(suppressed.debug).toEqual({
      bodyPointerEventsNone: false,
      bodyDataInert: false,
    });
    expect(suppressed.active.reason).toBe("suppression");

    document.body.innerHTML = `
      <div id="branch" role="dialog">Dialog</div>
      <aside id="sib">Visible</aside>
    `;
    document.body.style.pointerEvents = "none";
    document.body.setAttribute("data-inert", "");
    const hinted = tracker.update(document);
    expect(hinted.debug).toEqual({
      bodyPointerEventsNone: true,
      bodyDataInert: true,
    });
    expect(hinted.active.reason).not.toBe("suppression");

    document.body.innerHTML = `
      <div id="branch" role="dialog">Dialog</div>
      <aside id="sib" inert></aside>
    `;
    const both = tracker.update(document);
    expect(both.debug.bodyPointerEventsNone).toBe(true);
    expect(both.debug.bodyDataInert).toBe(true);
    expect(both.active.reason).toBe("suppression");
  } finally {
    document.body.style.pointerEvents = "";
    document.body.removeAttribute("data-inert");
    tracker.dispose();
  }
});
