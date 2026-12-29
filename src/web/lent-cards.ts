import { h } from "./dom.js";
import { hideTipWithin } from "./forms.js";

/** The app's own card for a place a board page leaves: `key` tells one asking's drawing from another's, `label` is what a screen reader hears at the place, and `closes` whether the asking may be declined now. */
export type Lent = { readonly key: string; readonly label: string; readonly draw: () => HTMLElement; readonly closes: () => boolean };
/** A place as the page says it, in the page's own pixels: the card's file, its box, what the page draws over it, and whether the page draws the card's title and × itself. */
type Place = { readonly file: string; readonly top: number; readonly left: number; readonly width: number; readonly height: number; readonly cuts: readonly (readonly number[])[]; readonly rows: boolean };

const STOPS = "a[href], button, input, textarea, select, iframe, [tabindex]";
/** What the Tab key stops at, in the document's order. */
const stopsIn = (root: ParentNode): readonly HTMLElement[] => [...root.querySelectorAll<HTMLElement>(STOPS)].filter((one) => one.tabIndex >= 0 && !(one as HTMLButtonElement).disabled && one.closest("[inert]") === null && one.getClientRects().length > 0);

/**
 * The cards the app draws over one page's places: a layer after the page's frame, in the box that scrolls, so a card and its place move as
 * one. The page names a place by its card's file and is told how tall the card is; `lend` says which card stands there, if any. The
 * keyboard meets each card in its place: the page hands it over there and takes it back past either end.
 *
 * A screen reader that reads line by line meets the cards after the whole page, since they are in another document than their places and
 * no attribute reaches across. In its place it meets a group named with the question, which takes the focus and hands it to the card.
 */
export class LentCards {
  readonly element: HTMLElement;
  #places: readonly Place[] = [];
  readonly #boxes = new Map<string, { readonly box: HTMLElement; readonly key: string; readonly tell: () => void; readonly stop: () => void }>();

  constructor(readonly frame: HTMLIFrameElement, readonly lend: (file: string, rows: boolean) => Lent | undefined, readonly post: (data: Readonly<Record<string, unknown>>) => void) {
    // The browser's own Tab out of the page meets the layer next: it is passed over, since each card was met in its place in the page.
    const start = h("span", { tabindex: "0", "aria-hidden": "true" }), end = h("span", { tabindex: "0", "aria-hidden": "true" });
    start.addEventListener("focus", () => this.leave(false));
    end.addEventListener("focus", () => this.#back(null, true));
    this.element = h("div", { class: "frame-lent" }, start, end);
  }

  place(places: readonly Place[]): void { this.#places = places; this.again(); }

  /** Each place is given its card anew: as the page moved it, or as what is asked changed. */
  again(): void {
    const left = new Set(this.#boxes.keys());
    let after = this.element.firstElementChild!;
    for (const place of this.#places) {
      const given = this.lend(place.file, place.rows);
      if (given === undefined) continue;
      const key = `${given.key} ${String(place.rows)}`;
      let held = this.#boxes.get(place.file);
      // A card drawn anew in its place, as when the asking on it is answered, keeps the keyboard on the key it had.
      const on = held === undefined || held.key === key || !held.box.contains(document.activeElement) ? undefined : (document.activeElement as HTMLElement).dataset["focus"];
      if (held?.key !== key) { held?.stop(); held = this.#box(place.file, key, given); this.#boxes.set(place.file, held); }
      left.delete(place.file);
      const { box } = held;
      if (after.nextElementSibling !== box) after.after(box);
      after = box;
      Object.assign(box.style, { top: `${this.frame.offsetTop + place.top}px`, left: `${place.left}px`, width: `${place.width}px` });
      // What the page draws over the place shows through a cut in the card, and a card that is not whole takes no press.
      box.style.clipPath = place.cuts.length === 0 ? "" : `path(evenodd, "M-4 -4H${place.width + 4}V${place.height + 4}H-4Z ${place.cuts.map(([x, y, wide, tall]) => `M${x} ${y}h${wide}v${tall}h${-wide!}Z`).join(" ")}")`;
      box.inert = place.cuts.length > 0;
      held.tell();
      if (on !== undefined) box.querySelector<HTMLElement>(`[data-focus="${CSS.escape(on)}"]`)?.focus({ preventScroll: true });
    }
    for (const file of left) {
      const { box, stop } = this.#boxes.get(file)!, had = box.contains(document.activeElement);
      stop(); this.#boxes.delete(file); this.post({ cx: "lent-size", file, height: 0, label: "", closes: false });
      if (had) this.#back(file, false);
    }
  }

  #box(file: string, key: string, given: Lent): { readonly box: HTMLElement; readonly key: string; readonly tell: () => void; readonly stop: () => void } {
    const card = given.draw();
    const box = h("div", { class: "frame-lent-one" }, card);
    let told = "";
    const tell = (): void => {
      const height = Math.ceil(card.getBoundingClientRect().height);
      // Out of sight a card measures nothing, and its place keeps the height it has; one put away at × gives its place back.
      if (height === 0 && !card.hidden) return;
      const said = { cx: "lent-size", file, height, label: given.label, closes: given.closes() };
      if (JSON.stringify(said) === told) return;
      told = JSON.stringify(said);
      box.style.height = `${height}px`;
      this.post(said);
    };
    const sized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(tell);
    sized?.observe(card);
    // × goes and comes back with the install, wherever its press was: a page that draws the × is told.
    const held = new MutationObserver(tell);
    held.observe(card, { attributes: true, attributeFilter: ["data-held", "hidden"] });
    box.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
      const all = stopsIn(box), at = all.indexOf(document.activeElement as HTMLElement);
      if (event.shiftKey ? at > 0 : at < all.length - 1) return;
      event.preventDefault();
      this.#back(file, event.shiftKey);
    });
    return { box, key, tell, stop: () => { hideTipWithin(box); sized?.disconnect(); held.disconnect(); box.remove(); } };
  }

  /** The keyboard came to a place in the page: it goes into the card there, at its first stop or, coming back, its last. */
  enter(file: string, back: boolean): void {
    const held = this.#boxes.get(file);
    (held === undefined ? undefined : stopsIn(held.box).at(back ? -1 : 0))?.focus();
  }
  #back(file: string | null, back: boolean): void { this.frame.focus(); this.post({ cx: "lent-leave", file, back }); }

  /** The keyboard left the page by one of its ends, past a card there: it goes to the app's own stop beside the page. */
  leave(back: boolean): void {
    const all = stopsIn(document), beside = back ? this.frame : this.element, side = back ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    const out = all.filter((one) => (beside.compareDocumentPosition(one) & side) !== 0 && !beside.contains(one));
    (back ? out.at(-1) : out[0])?.focus();
  }

  stop(): void { for (const one of this.#boxes.values()) one.stop(); this.#boxes.clear(); this.element.remove(); }
}
