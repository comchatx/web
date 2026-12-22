// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "navigation": { "disableChildFrameNavigation": true } } }
import { readFileSync } from "node:fs";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { FILM_VALUES } from "./board-frame.js";
import { FilmFrame, type FilmKit } from "./film-frame.js";

const PAGES = "https://pages.example";
const APP = "https://app.example";
const KIT: FilmKit = { css: ".film-window {}", js: "window.Film = {};" };
const WORDS = Object.freeze({ yes: "Yes", no: "No", install: "Install {name}?", "@comchatx/cx-board": "Flex Board" });
type Posted = readonly [unknown, string];
const windows = new WeakMap<HTMLIFrameElement, { readonly posted: Posted[]; readonly postMessage: (data: unknown, origin: string) => void }>();
let sights: { readonly fire: (shown: boolean) => void }[] = [];
beforeAll(() => {
  Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
    configurable: true,
    get(this: HTMLIFrameElement) {
      let one = windows.get(this);
      if (one === undefined) { const posted: Posted[] = []; one = { posted, postMessage: (data, origin) => { posted.push([data, origin]); } }; windows.set(this, one); }
      return one;
    },
  });
});
afterEach(() => { vi.unstubAllGlobals(); sights = []; document.body.replaceChildren(); document.documentElement.removeAttribute("data-theme"); document.documentElement.removeAttribute("style"); });

const settle = async (): Promise<void> => { for (let n = 0; n < 5; n++) await Promise.resolve(); };
const posted = (frame: HTMLIFrameElement): readonly unknown[] => (windows.get(frame)?.posted ?? []).map(([data, origin]) => (origin === PAGES ? data : { wrongOrigin: origin }));

function framed() {
  vi.stubGlobal("IntersectionObserver", class {
    readonly #told: (entries: readonly { readonly isIntersecting: boolean }[]) => void;
    constructor(told: (entries: readonly { readonly isIntersecting: boolean }[]) => void) { this.#told = told; sights.push({ fire: (shown) => this.#told([{ isIntersecting: shown }]) }); }
    observe(): void {}
    disconnect(): void {}
  });
  const read = vi.fn(async () => "<p>film</p>");
  const film = new FilmFrame({ origin: PAGES, appOrigin: APP, read, kit: async () => KIT, words: () => WORDS, title: "Flex Board" });
  document.body.append(film.element);
  return Object.assign(film, { read });
}

it("frames the film on the second site through the board's proxy, out of the keyboard's and a screen reader's way and taking no press", () => {
  const { element } = framed();
  expect([element.getAttribute("src"), element.getAttribute("sandbox"), element.getAttribute("tabindex"), element.getAttribute("aria-hidden"), element.hasAttribute("inert")])
    .toEqual([`${PAGES}/frame#origin=${encodeURIComponent(APP)}`, "allow-scripts allow-same-origin", "-1", "true", true]);
});

it("reads the film and hands the proxy it, the frame's files and the platform's words once the proxy is ready, and tells it when the card loses or finds it", async () => {
  document.documentElement.dataset["theme"] = "dark";
  document.documentElement.lang = "zh-CN";
  const film = framed();
  await settle();
  // Nothing is posted before the proxy says it is ready, and a word from anywhere but the frame on the second site is not heard.
  window.dispatchEvent(new MessageEvent("message", { origin: APP, source: film.element.contentWindow, data: { cx: "ready" } }));
  expect(posted(film.element)).toEqual([]);
  expect(film.read).not.toHaveBeenCalled();
  window.dispatchEvent(new MessageEvent("message", { origin: PAGES, source: film.element.contentWindow, data: { cx: "ready" } }));
  await settle();
  const [page] = posted(film.element) as [{ cx: string; html: string; kit: FilmKit; context: { theme: string; locale: string; words: unknown; shown: boolean } }];
  expect([page.cx, page.html, page.kit, page.context.theme, page.context.locale, page.context.words, page.context.shown]).toEqual(["page", "<p>film</p>", KIT, "dark", "zh", WORDS, true]);
  sights[0]!.fire(false);
  sights[0]!.fire(false);
  sights[0]!.fire(true);
  expect(posted(film.element).slice(1).map((one) => [(one as { cx: string }).cx, (one as { context: { shown: boolean } }).context.shown])).toEqual([["context", false], ["context", true]]);
  film.stop();
  window.dispatchEvent(new MessageEvent("message", { origin: PAGES, source: film.element.contentWindow, data: { cx: "ready" } }));
  expect(posted(film.element)).toHaveLength(3);
});

it("draws a frame that stands a second time once the fonts are in and tells the film to measure again, and a playing film's frames as before", async () => {
  const source = readFileSync("src/web/film/frame.js", "utf8");
  let fontsIn = (): void => undefined;
  Object.defineProperty(document, "fonts", { configurable: true, value: { ready: new Promise<void>((done) => { fontsIn = done; }) } });
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  type Run = (stage: HTMLElement, film: { length: number; still: number; render: (u: number, again?: boolean) => void; hold?: number }) => void;
  const film = (reduced: boolean, hold?: number) => {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    new Function(source)();
    const render = vi.fn();
    const stage = document.createElement("main");
    document.body.append(stage);
    (window as unknown as { Film: { run: Run } }).Film.run(stage, { length: 20, still: 18, render, ...(hold === undefined ? {} : { hold }) });
    return render;
  };
  const renders = [film(true), film(false, 3.5), film(false)];
  const drawn = () => renders.map((render) => render.mock.calls.map(([u, again]) => [u, again === true]));
  expect(drawn()).toEqual([[[18, false]], [[3.5, false]], [[0, false]]]);
  fontsIn();
  await settle();
  expect(drawn()).toEqual([[[18, false], [18, true]], [[3.5, false], [3.5, true]], [[0, false]]]);
  delete (document as { fonts?: unknown }).fonts;
});

it("hands a film only theme values its frame or the film it was built for reads", () => {
  const read = readFileSync("src/web/film/frame.css", "utf8") + readFileSync("src/web/canned/film/cx-board/film/index.html", "utf8");
  expect(FILM_VALUES.filter((name) => !read.includes(`var(${name}`))).toEqual([]);
});
