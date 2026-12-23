import { PROXY_PATH, THEME_VALUES } from "./board-frame.js";
import { h } from "./dom.js";

/** The film frame's two files (`film/frame.css`, `film/frame.js`), put ahead of a film as the board puts the kit ahead of a page. */
export type FilmKit = { readonly css: string; readonly js: string };

export type FilmPorts = {
  /** The second site, where the board's pages are drawn: a film runs there, never on the app's origin. */
  readonly origin: string;
  readonly appOrigin?: string;
  /** The film's page, as its package's version holds it. */
  readonly read: () => Promise<string>;
  readonly kit: () => Promise<FilmKit>;
  /** The platform's own words the film shows, by name, in the page's language. */
  readonly words: () => Readonly<Record<string, string>>;
  /** What the frame is called to a screen reader that meets it; it is hidden from one all the same. */
  readonly title: string;
};

/**
 * A plugin's film, framed as the board frames a package's page: the proxy on the second site draws it in a frame of no origin, its theme,
 * language and the platform's words handed to it, and told whether the card has it in sight, so it stops while it is not. The frame takes
 * no press and no keyboard (`inert`): a press on the film leaves the keyboard where it was, and Tab passes it by. A film that does not come
 * leaves the box as it stands. The frame's page policy lets a page reach any `https` address, so only a plugin the seller has installed
 * has its film drawn.
 */
export class FilmFrame {
  readonly element: HTMLIFrameElement;
  #ready = false;
  #page: { readonly html: string; readonly kit: FilmKit } | undefined;
  #shown = true;
  readonly #stops: (() => void)[] = [];

  constructor(readonly ports: FilmPorts) {
    const app = ports.appOrigin ?? location.origin;
    this.element = h("iframe", {
      class: "fd-film", src: `${ports.origin}${PROXY_PATH}#origin=${encodeURIComponent(app)}`, title: ports.title, tabindex: "-1", "aria-hidden": "true", inert: true,
      sandbox: "allow-scripts allow-same-origin", referrerpolicy: "no-referrer",
    }) as HTMLIFrameElement;
    const heard = (event: MessageEvent): void => {
      if (event.origin !== ports.origin || event.source !== this.element.contentWindow || typeof event.data !== "object" || event.data === null) return;
      if ((event.data as { cx?: unknown }).cx !== "ready") return;
      // The film is read once the second site answers: where none does, nothing is fetched.
      if (!this.#ready) void Promise.all([ports.read(), ports.kit()]).then(([html, kit]) => { this.#page = { html, kit }; this.#send(); }, () => undefined);
      this.#ready = true;
      this.#send();
    };
    window.addEventListener("message", heard);
    this.#stops.push(() => window.removeEventListener("message", heard));
    const told = (): void => this.#tell();
    const marks = new MutationObserver(told);
    marks.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "lang"] });
    this.#stops.push(() => marks.disconnect());
    if (typeof IntersectionObserver !== "undefined") {
      const sight = new IntersectionObserver(([entry]) => { if (entry !== undefined && entry.isIntersecting !== this.#shown) { this.#shown = entry.isIntersecting; this.#tell(); } });
      sight.observe(this.element);
      this.#stops.push(() => sight.disconnect());
    }
  }

  /** The frame is let go: it hears nothing more. */
  stop(): void { for (const one of this.#stops.splice(0)) one(); }

  #context(): Readonly<Record<string, unknown>> {
    const root = document.documentElement;
    const style = getComputedStyle(root);
    const values: Record<string, string> = {};
    for (const name of THEME_VALUES) { const value = style.getPropertyValue(name).trim(); if (value !== "") values[name] = value; }
    return { theme: root.dataset["theme"] === "dark" ? "dark" : "light", locale: root.lang.startsWith("zh") ? "zh" : "en", width: Math.round(this.element.clientWidth), values, send: "", quote: false, people: [], words: this.ports.words(), shown: this.#shown };
  }

  #post(data: Readonly<Record<string, unknown>>): void { this.element.contentWindow?.postMessage(data, this.ports.origin); }
  #send(): void { if (this.#ready && this.#page !== undefined) this.#post({ cx: "page", html: this.#page.html, kit: this.#page.kit, context: this.#context() }); }
  #tell(): void { if (this.#ready && this.#page !== undefined) this.#post({ cx: "context", context: this.#context() }); }
}

/** The film frame's two files, as the platform serves them beside the app (`film/frame.css`, `film/frame.js`). */
export async function frameKit(): Promise<FilmKit> {
  const read = async (file: string): Promise<string> => {
    const answer = await fetch(new URL(`/film/${file}`, location.origin));
    if (!answer.ok) throw new Error(`/film/${file} answered ${answer.status}`);
    return answer.text();
  };
  const [css, js] = await Promise.all([read("frame.css"), read("frame.js")]);
  return { css, js };
}
