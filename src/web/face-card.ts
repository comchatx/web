import "./cx.js";
import type { CxHandle, CxState } from "./cx.js";
import { h } from "./dom.js";
import { ModelCard, type CardPorts, type CardView } from "./model-card.js";
import type { Say } from "./stream-view.js";
import { ThinkingCard, type ThinkingView } from "./thinking-level.js";

/** The figure's size in the card's head. */
export const CX_SIZE = 30;
/** A card stands this far from the target it opened from, and from the window's edge. */
export const CARD_GAP = 6;
export const CARD_EDGE = 8;
/** The gap between the model's or the level's card and the card it rises over: the stylesheet's `--space-3`. */
const MENU_GAP = 6;

export type FaceCardPorts = {
  readonly say: Say;
  /** The card's dialog, its rows and head still to come. */
  readonly element: HTMLElement;
  readonly title: HTMLElement;
  readonly choose: CardPorts["choose"];
  readonly pick: (level: string) => void;
  readonly add?: () => void;
  /** What cx's own card alone has: its acts, what the computer answered a pick under its row, and its note. */
  readonly own?: { readonly acts: HTMLElement; readonly contextActs: HTMLElement; readonly modelSaid: HTMLElement; readonly levelSaid: HTMLElement; readonly note: HTMLElement };
};

/**
 * The card that opens at a face: the head with its title and the face, then the model, the thinking level where the model takes more than
 * one, and how full the context is. cx's own card and the one a board's page asks for are both this one; where a card stands, how it is
 * put away and what a choice does are its owner's.
 */
export class FaceCard {
  readonly element: HTMLElement;
  readonly models: ModelCard;
  readonly levels: ThinkingCard;
  readonly #face = h("span", { class: "cc-face", "aria-hidden": "true", inert: true });
  /** The figure, there only while the card is open: a shut card draws nothing and runs no motion. */
  #figure: CxHandle | undefined;
  readonly #head: HTMLElement;
  readonly #rows = h("ul", { class: "cc-rows" });
  readonly #contextWords = h("span", { class: "cc-text" });
  readonly #fill = h("span");
  readonly #context: HTMLElement;
  readonly #modelName = h("span", { class: "cc-text" });
  readonly #levelName = h("span", { class: "cc-text" });
  /** 模型 and 思考强度 are each one press, the row whole: the name at its left, what is chosen at its right, the list opening on the row. */
  readonly #model: readonly HTMLElement[];
  readonly #level = h("li", { class: "cc-row cc-pick" });
  readonly #levelRows: readonly HTMLElement[];
  /** How the card was last laid out, so it is moved only when that changes. */
  #arranged: string | undefined;

  constructor(readonly ports: FaceCardPorts) {
    const { say, own, element } = ports;
    this.element = element;
    // The card holds one menu open at a time: the model's opening closes the level's, and the level's the model's.
    this.models = new ModelCard({ say, choose: ports.choose, ...(ports.add === undefined ? {} : { add: ports.add }), opens: () => this.levels.close() });
    this.levels = new ThinkingCard({ say, choose: ports.pick, opens: () => this.models.close() });
    this.models.element.classList.add("cc-model");
    this.levels.element.classList.add("cc-model");
    this.models.lead(this.#modelName);
    this.levels.lead(this.#levelName);
    this.#head = h("div", { class: "cc-head" }, own?.acts, ports.title, this.#face);
    this.#context = h("li", { class: "cc-row cc-context" }, this.#contextWords, own?.contextActs);
    this.#model = [h("li", { class: "cc-row cc-pick" }, this.models.element), ...(own === undefined ? [] : [h("li", { class: "cc-row cc-said" }, own.modelSaid)])];
    this.#levelRows = [this.#level, ...(own === undefined ? [] : [h("li", { class: "cc-row cc-said" }, own.levelSaid)])];
    this.arrange(false);
  }

  /**
   * Laid out from the face that opened it: what is pressed nearest it, 模型 nearest of all, then 思考强度, then the context; what is read
   * beyond them. Over the face the rows run upward from the foot, the head and the note at the top; with an act to press in the head
   * (`foot`), the head is the foot. Under the face the head is at the top and the rows run downward.
   */
  arrange(under: boolean, foot = false): void {
    this.element.classList.toggle("under", under);
    const arranged = `${under} ${foot}`;
    if (arranged === this.#arranged) return;
    this.#arranged = arranged;
    const held = document.activeElement;
    this.#rows.replaceChildren(...(under ? [...this.#model, ...this.#levelRows, this.#context] : [this.#context, ...this.#levelRows, ...this.#model]));
    const note = this.ports.own === undefined ? [] : [this.ports.own.note];
    this.element.classList.toggle("head-foot", foot);
    this.element.replaceChildren(...(under ? [this.#head, this.#rows, ...note] : foot ? [...note, this.#rows, this.#head] : [this.#head, ...note, this.#rows]));
    // Moving a node takes the focus from it: it goes back where it was.
    if (held instanceof HTMLElement && held !== document.activeElement && this.element.contains(held)) held.focus({ preventScroll: true });
  }

  /** The figure in the head, in a state; none lets it go. */
  figure(state: CxState | undefined): void {
    if (state === undefined) { this.#figure?.destroy(); this.#figure = undefined; return; }
    this.#figure ??= CxCharacter.mount(this.#face, { size: CX_SIZE, state });
    if (this.#figure.state !== state) this.#figure.set(state);
  }

  /** The context's row: hidden without `shown`; its figure, summarised for `null`, and nothing where there is none: no figure is guessed. */
  context(shown: boolean, full: number | null | undefined, language: string): void {
    if (this.#context.hidden === shown) this.#context.hidden = !shown;
    const drawn = `${language} ${String(full)}`;
    if (this.#contextWords.dataset["shown"] === drawn) return;
    this.#contextWords.dataset["shown"] = drawn;
    this.#contextWords.replaceChildren(...(full === undefined ? [] : full === null ? [this.ports.say("cc.tidied")]
      : [this.ports.say("cc.context", { n: full }), h("span", { class: "bar", "aria-hidden": "true" }, this.#fill)]));
    // A property, not an attribute: the page's policy refuses inline style attributes.
    this.#fill.style.width = `${full ?? 0}%`;
  }

  /** The two rows. A model with one level has no 思考强度 row: no control chooses nothing. */
  draw(view: CardView, thinking: ThinkingView, language: string): void {
    this.models.update(view, language);
    this.levels.update(thinking, language);
    this.#modelName.textContent = this.ports.say("model.title");
    this.#levelName.textContent = this.ports.say("cc.level");
    const selector = this.levels.element;
    if (selector.hidden) selector.remove(); else if (selector.parentElement !== this.#level) this.#level.append(selector);
    if (this.#level.hidden !== selector.hidden) this.#level.hidden = selector.hidden;
  }

  /** The model's or the level's card rises over this one where the window has room above it, and covers it where it has not. */
  fit(): void {
    const menu = this.element.querySelector<HTMLElement>(".open > .mp-card");
    const above = this.element.getBoundingClientRect().top - CARD_EDGE - MENU_GAP;
    this.element.classList.toggle("low", menu !== null && menu.scrollHeight > above);
  }

  get menuOpen(): boolean { return this.models.opened || this.levels.opened; }
  closeMenus(): void { this.models.close(); this.levels.close(); }
}
