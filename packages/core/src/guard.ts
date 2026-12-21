const PRESS_EVENTS = [
  "pointerdown",
  "mousedown",
  "touchstart",
  "auxclick",
  "contextmenu",
] as const;
const STOP_EVENTS = [
  "pointerup",
  "mouseup",
  "touchend",
  "click",
  "auxclick",
  "contextmenu",
  "dblclick",
] as const;

const NOFOCUS = "[data-docent-nofocus]";
const DOCENT_UI = "[data-docent-ui]";

type PressHandler = (event: Event) => void;

const pressHandlers = new WeakMap<Element, Set<PressHandler>>();

interface LiveGuard {
  count: number;
  onPress: DocentGuard["onPress"];
  teardown: () => void;
}

const liveGuards = new WeakMap<Document, LiveGuard>();

function pathHas(path: EventTarget[], selector: string): boolean {
  for (const node of path) {
    if (node instanceof Element && node.matches(selector)) {
      return true;
    }
  }
  return false;
}

/** @internal Not covered by semver. */
export interface DocentGuard {
  uninstall(): void;
  onPress(element: Element, handler: PressHandler): () => void;
}

function createLiveGuard(doc: Document, win: Window): LiveGuard {
  const onWindowCapture = (event: Event) => {
    if (!PRESS_EVENTS.includes(event.type as (typeof PRESS_EVENTS)[number])) {
      return;
    }
    const path = event.composedPath();
    if (!pathHas(path, DOCENT_UI)) {
      return;
    }
    event.stopPropagation();
    for (const node of path) {
      if (node instanceof Element) {
        const set = pressHandlers.get(node);
        if (set) {
          for (const fn of set) {
            fn(event);
          }
        }
      }
    }
    const preventType =
      event.type === "mousedown" || event.type === "pointerdown";
    if (preventType && pathHas(path, NOFOCUS)) {
      event.preventDefault();
    }
  };

  const onKitBubble = (event: Event) => {
    event.stopPropagation();
  };

  const wired = new WeakSet<Element>();

  const attachRoot = (root: Element) => {
    if (wired.has(root)) {
      return;
    }
    wired.add(root);
    for (const type of STOP_EVENTS) {
      root.addEventListener(type, onKitBubble, false);
    }
  };

  const scanRoots = () => {
    for (const el of doc.querySelectorAll(DOCENT_UI)) {
      attachRoot(el);
    }
  };

  const observer = new MutationObserver(() => {
    scanRoots();
  });
  observer.observe(doc.documentElement, { childList: true, subtree: true });
  scanRoots();

  for (const type of PRESS_EVENTS) {
    win.addEventListener(type, onWindowCapture, true);
  }

  const onPress = (element: Element, handler: PressHandler): (() => void) => {
    let set = pressHandlers.get(element);
    if (!set) {
      set = new Set();
      pressHandlers.set(element, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  };

  const teardown = () => {
    observer.disconnect();
    for (const type of PRESS_EVENTS) {
      win.removeEventListener(type, onWindowCapture, true);
    }
    for (const el of doc.querySelectorAll(DOCENT_UI)) {
      for (const type of STOP_EVENTS) {
        el.removeEventListener(type, onKitBubble, false);
      }
    }
  };

  return { count: 0, onPress, teardown };
}

/** @internal Not covered by semver. */
export function installGuard(doc: Document): DocentGuard {
  const win = doc.defaultView;
  if (!win) {
    return {
      uninstall() {},
      onPress() {
        return () => {};
      },
    };
  }

  let live = liveGuards.get(doc);
  if (!live) {
    live = createLiveGuard(doc, win);
    liveGuards.set(doc, live);
  }
  live.count += 1;
  const current = live;
  let released = false;
  return {
    uninstall() {
      if (released) return;
      released = true;
      current.count -= 1;
      if (current.count > 0) return;
      current.teardown();
      if (liveGuards.get(doc) === current) liveGuards.delete(doc);
    },
    onPress: current.onPress,
  };
}
