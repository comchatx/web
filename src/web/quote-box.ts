import { fill, h } from "./dom.js";
import { fileCard, fileSaid, uploaded } from "./file-card.js";
import { hideTipWithin, tip } from "./forms.js";
import type { FileCard } from "./file-uploads.js";
import { opening, sameQuote, type Held, type Quote } from "./quote.js";
import type { StringKey } from "./strings.js";

type Say = (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;

export type QuoteBoxPorts = {
  readonly say: Say;
  /** A moment's day and time, as a seller writes them. */
  readonly when: (time: number) => string;
  /** The message box: it takes the focus after a quote joins or leaves, and its description is what the cards draw. */
  readonly draft: HTMLTextAreaElement;
  /** The quotes changed: the message box's own height did, and what stands over it follows. */
  readonly changed: () => void;
  /** The files in the box, drawn after the quotes in the same row, and what their cards' controls do. */
  readonly files?: { readonly cards: () => readonly FileCard[]; readonly remove: (id: string) => void; readonly retry: (id: string) => void };
};

const DESCRIBED = "quoted-now";

/**
 * The quotes waiting in the message box: a card each, side by side over the writing area, with the quoted words, when they were said and
 * a way to take the card out. They are the page's until sent; the message box is described by the cards' own words and times, so a
 * screen reader hears what is drawn.
 */
export class QuoteBox {
  readonly element = h("div", { class: "quoted", hidden: true });
  #quotes: readonly Held[] = [];
  #drawn: readonly Held[] = [];
  /** What the cards standing were drawn from, how far a file has gone up aside. */
  #stamp = "";
  /** One row for as long as the box lives: a card's progress redraws its cards, not the row, so where it is scrolled stays. */
  readonly #row = h("div", { class: "cards" });
  constructor(readonly ports: QuoteBoxPorts) {}

  get held(): readonly Held[] { return this.#quotes; }
  get quotes(): readonly Quote[] { return this.#quotes.map(({ entry, at, words, from }) => ({ entry, at, words, ...(from === undefined ? {} : { from }) })); }

  /** A quote joins the cards, once, the newest in view, and the message box takes the focus. */
  add(quote: Held): void {
    if (!this.#quotes.some((held) => sameQuote(held, quote))) this.#quotes = [...this.#quotes, quote];
    this.draw();
    const cards = this.element.querySelector(".cards");
    if (cards !== null) cards.scrollLeft = cards.scrollWidth;
    this.ports.draft.focus({ preventScroll: true });
    this.ports.changed();
  }

  /** Quotes this tab kept come back ahead of any added since, and the keyboard stays where it is. */
  restore(kept: readonly Held[]): void {
    if (kept.length === 0) return;
    this.#quotes = [...kept, ...this.#quotes.filter((held) => !kept.some((quote) => sameQuote(quote, held)))];
    this.draw();
    this.ports.changed();
  }

  /** Whose words a waiting quote holds and when they were said, learned after its card was drawn. */
  know(quote: Quote, who: "you" | "cx", time: number | undefined): void {
    if (!this.#quotes.some((held) => sameQuote(held, quote) && held.who === undefined)) return;
    this.#quotes = this.#quotes.map((held) => (sameQuote(held, quote) && held.who === undefined ? { ...held, who, time } : held));
    this.draw();
  }

  /** The cards go with the message they were sent in, or with the conversation they quoted. */
  clear(): void {
    if (this.#quotes.length === 0) return;
    this.#quotes = [];
    this.draw();
    this.ports.changed();
  }

  draw(): void {
    const { say, draft } = this.ports;
    const files = this.ports.files?.cards() ?? [];
    if (this.#quotes.length === 0 && files.length === 0) { this.#stamp = ""; hideTipWithin(this.element); this.element.hidden = true; this.element.replaceChildren(); draft.removeAttribute("aria-describedby"); return; }
    const when = (quote: Held): string => (quote.time === undefined ? "" : this.ports.when(quote.time));
    // Cards that would be drawn as they stand are left: a press held across a drawing has no click on a control drawn again.
    const stamp = JSON.stringify([say("quote.remove"), this.#quotes.map((quote) => [quote, when(quote)]), files.map((card) => ({ ...card, received: 0 }))]);
    if (stamp === this.#stamp) {
      for (const card of files) { const at = document.getElementById(`${DESCRIBED}-${card.id}`)?.querySelector(".file-said"); if (at != null) at.textContent = fileSaid(card, say) ?? ""; document.querySelector(`[data-card="${card.id}"] .file-ring-far`)?.setAttribute("stroke-dasharray", `${Math.max(4, uploaded(card))} 100`); }
      return;
    }
    this.#stamp = stamp;
    this.element.hidden = false;
    // The cards are drawn again with the page; a card's control holding the focus holds it through that.
    const active = document.activeElement as HTMLElement | null;
    const heldCard = active?.closest<HTMLElement>("[data-card]")?.dataset["card"];
    const heldControl = active?.classList.contains("retry") === true ? "retry" : "remove";
    const before = this.#drawn;
    this.#drawn = this.#quotes;
    const sameQuotes = before.length === this.#quotes.length && before.every((quote, at) => sameQuote(quote, this.#quotes[at]!));
    if (this.#row.parentNode !== this.element) fill(this.element, this.#row);
    // A tip a card of the row shows goes with the row it stands on.
    hideTipWithin(this.#row);
    fill(this.#row,
        ...this.#quotes.map((quote, at) => {
          const remove = say("quote.remove", { words: opening(quote.words) });
          return h("div", { class: "quote-card", "data-card": `quote-${at}`, role: "group", "aria-label": say("quote.card", { words: opening(quote.words) }) },
            h("div", { class: "quote-body", id: `${DESCRIBED}-${at}` }, h("span", { class: "excerpt" }, quote.words),
              // Under a quote from the board, where on it the words were, in the time's place.
              quote.from !== undefined ? h("span", { class: "when from", dir: "auto" }, quote.from.label) : quote.time !== undefined && h("span", { class: "when" }, when(quote))),
            tip(h("button", { type: "button", class: "remove", "aria-label": remove, onclick: () => { this.#quotes = this.#quotes.filter((held) => held !== quote); this.draw(); draft.focus({ preventScroll: true }); this.ports.changed(); } }, "×"), remove));
        }),
        ...files.map((card) => fileCard(card, `${DESCRIBED}-${card.id}`, say, {
          remove: () => { this.ports.files!.remove(card.id); draft.focus({ preventScroll: true }); },
          retry: () => { this.ports.files!.retry(card.id); this.element.querySelector<HTMLElement>(`[data-card="${card.id}"] .remove`)?.focus({ preventScroll: true }); },
        })));
    if (heldCard !== undefined && (sameQuotes || !heldCard.startsWith("quote-"))) this.element.querySelector<HTMLElement>(`[data-card="${heldCard}"] .${heldControl}`)?.focus({ preventScroll: true });
    draft.setAttribute("aria-describedby", [...this.element.querySelectorAll(".quote-body, .file-body")].map((body) => body.id).join(" "));
  }
}
