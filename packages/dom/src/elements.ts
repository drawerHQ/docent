import { runtimeFor } from "./help.js";
import { loadHelpMode } from "./load.js";
import type { DefineElementsOptions, Help, HelpRuntime } from "./types.js";

const bound = new Map<string, Help>();
const watched = ["mode", "article", "topic"];
type Kind = "button" | "panel" | "overlay" | "link";

function runtimeOf(element: HTMLElement): HelpRuntime | undefined {
  const name = element.tagName.toLowerCase();
  const help = bound.get(name.slice(0, name.lastIndexOf("-")));
  return help ? runtimeFor(help) : undefined;
}

function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

const pending = (): void => {};

function elementClass(kind: Kind): CustomElementConstructor {
  return class extends HTMLElement {
    static observedAttributes = watched;
    #button: HTMLButtonElement | null = null;
    #label: string | null = null;
    #unsub: (() => void) | null = null;
    #drop: (() => void) | null = null;
    #stop: (() => void) | null = null;
    #media: MediaQueryList | null = null;

    connectedCallback(): void {
      const runtime = runtimeOf(this);
      if (kind === "button" || kind === "link") this.#control();
      if (kind === "panel") {
        if (runtime && this.className) {
          runtime.panelClass = this.className;
          this.className = "";
        }
        this.#mode(runtime);
        this.#media = window.matchMedia("(max-width: 767px)");
        this.#media.addEventListener("change", this);
        this.#viewport(runtime);
      }
      if (runtime && this.#drop === null) {
        this.#drop = runtime.own(() => this.#teardown());
        this.#unsub = runtime.subscribe(() => this.#update());
      }
      this.#update();
    }

    disconnectedCallback(): void {
      this.#release();
      this.#drop?.();
      this.#drop = null;
    }

    attributeChangedCallback(): void {
      if (kind === "panel") this.#mode(runtimeOf(this));
      else this.#paint();
    }

    handleEvent(event: Event): void {
      if (event.type === "change") {
        this.#viewport(runtimeOf(this));
        return;
      }
      if (event.type !== "click") {
        if (runtimeOf(this)?.prefetch === "hover") void loadHelpMode();
        return;
      }
      this.#activate(event);
    }

    #control(): void {
      if (this.#label === null) {
        this.#label = (this.textContent ?? "").trim();
        this.textContent = "";
      }
      if (this.#button) return;
      const button = document.createElement("button");
      button.type = "button";
      button.addEventListener("click", this);
      if (kind === "button") {
        button.addEventListener("focus", this);
        button.addEventListener("pointerenter", this);
      }
      if (this.className) {
        button.className = this.className;
        this.className = "";
      }
      this.#button = button;
      this.append(button);
    }

    #paint(): void {
      if (kind !== "button" && kind !== "link") return;
      const runtime = runtimeOf(this);
      const button = this.#button;
      if (!runtime || !button || runtime.destroyed) return;
      button.dir = runtime.direction;
      let text = this.#label ?? "";
      if (kind === "button") {
        const open = runtime.store.getState().open;
        if (!text) text = runtime.t("panel.title");
        setAttr(button, "data-docent-part", "button");
        setAttr(button, "aria-expanded", open ? "true" : "false");
        setAttr(
          button,
          "aria-controls",
          open && runtime.panelReady ? runtime.panelId : null,
        );
        setAttr(button, "aria-label", runtime.t("panel.title"));
      } else if (!text) {
        const article = this.getAttribute("article");
        const topic = this.getAttribute("topic");
        if (article) {
          text =
            runtime.articles().find((item) => item.id === article)?.title ?? "";
        } else if (topic) text = runtime.lookupEntry(topic)?.title ?? "";
        if (!text) text = runtime.t("helpLink.default");
      }
      if (button.textContent !== text) button.textContent = text;
    }

    #activate(event: Event): void {
      const runtime = runtimeOf(this);
      if (!runtime || runtime.destroyed) return;
      if (kind === "link") {
        const article = this.getAttribute("article");
        if (article) {
          runtime.focus.heading = false;
          runtime.store.setTab("guides");
          runtime.store.openArticle(article);
          runtime.store.open();
          return;
        }
        const topic = this.getAttribute("topic");
        if (topic) runtime.selectTopicId(topic);
        return;
      }
      if (kind !== "button") return;
      if (runtime.store.getState().open) {
        runtime.close();
        return;
      }
      runtime.focus.opener = event.currentTarget as HTMLElement | null;
      runtime.focus.heading = (event as MouseEvent).detail === 0;
      runtime.store.open();
    }

    #mode(runtime: HelpRuntime | undefined): void {
      if (kind !== "panel" || !runtime || runtime.destroyed) return;
      const mode = this.getAttribute("mode");
      if (mode === "docked" || mode === "floating" || mode === "sheet") {
        runtime.focus.explicit = true;
        runtime.store.setMode(mode);
      }
    }

    #viewport(runtime: HelpRuntime | undefined): void {
      if (
        kind !== "panel" ||
        !runtime ||
        runtime.destroyed ||
        runtime.focus.explicit
      ) {
        return;
      }
      runtime.store.setMode(this.#media?.matches ? "sheet" : "docked");
    }

    #halt(): void {
      const stop = this.#stop;
      this.#stop = null;
      stop?.();
    }

    #sync(): void {
      if (kind !== "panel" && kind !== "overlay") return;
      const runtime = runtimeOf(this);
      if (
        !runtime ||
        runtime.destroyed ||
        !runtime.store.getState().open ||
        !this.isConnected
      ) {
        this.#halt();
        return;
      }
      if (this.#stop) return;
      this.#stop = pending;
      void loadHelpMode().then((mod) => {
        if (this.#stop !== pending) return;
        const current = runtimeOf(this);
        this.#stop = current ? mod.attach(this, kind, current) : null;
      });
    }

    #update(): void {
      if (kind === "button" || kind === "link") this.#paint();
      else this.#sync();
    }

    #release(): void {
      this.#halt();
      this.#unsub?.();
      this.#unsub = null;
      this.#media?.removeEventListener("change", this);
      this.#media = null;
    }

    #teardown(): void {
      this.#release();
      this.#button?.remove();
      this.#button = null;
    }
  };
}

/** Registers the four elements for one help instance. */
export function defineElements(
  help: Help,
  options?: DefineElementsOptions,
): void {
  if (typeof customElements === "undefined") return;
  const prefix = options?.prefix ?? "docent";
  bound.set(prefix, help);
  for (const kind of ["button", "panel", "overlay", "link"] as const) {
    const name = `${prefix}-${kind}`;
    if (!customElements.get(name))
      customElements.define(name, elementClass(kind));
  }
}
