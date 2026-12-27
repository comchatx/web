import { type MenuRow, type Models } from "./backend.js";
import type { CxState } from "./cx.js";
import type { CardWords } from "../shared/maker-words.js";
import { h } from "./dom.js";
import { CARD_EDGE, CARD_GAP, FaceCard } from "./face-card.js";
import { hideTipWithin } from "./forms.js";
import { cardView, type CardView } from "./model-card.js";
import type { Say } from "./stream-view.js";
import { clamped, type ThinkingView } from "./thinking-level.js";

/** What stands chosen: a model by its line (`provider/id`) and a level by pi's word, each absent where it is the same as cx's. */
export type Chosen = { readonly model?: string; readonly thinking?: string };
/**
 * What a page tells of the face it opens the card at, any of it left out: its name and the line under it, the figure's state and two
 * colours, how full a conversation is, and what stands chosen; `at` is the face's box in the page: left, top, width and height in px.
 */
export type CardFacts = Chosen & { readonly name: string; readonly line: string; readonly figure: CxState; readonly colours: readonly string[]; readonly full?: number; readonly at: readonly [number, number, number, number]; readonly keyed: boolean };

const standing = (model: string | undefined, thinking: string | undefined): Chosen => ({ ...(model === undefined ? {} : { model }), ...(thinking === undefined ? {} : { thinking }) });
const STATES: readonly CxState[] = ["sleeping", "ready", "analysing", "writing"];
const COLOUR = /^(#[0-9a-f]{3,8}|[a-z]{3,24}|(rgb|hsl|oklch)a?\([\d\s.,%/a-z]{1,64}\))$/i;
const COLOURED = [["--cx-forest", "--cx-forest-shade"], ["--cx-sand", "--cx-sand-shade"]] as const;
/** From the card's left edge to the middle of its tail: its border, `--space-6` and half of `--space-4`. */
const TAIL = 21;
/** A click this soon after its press took the keyboard into the page is that press. */
const ONE_PRESS_MS = 700;

/** A page's facts, read as anything from a page is: a part that is not its own kind is left out. */
export function readCardFacts(text: string): CardFacts | undefined {
  let given: Readonly<Record<string, unknown>> | null;
  try { given = JSON.parse(text); } catch { return undefined; }
  if (typeof given !== "object" || given === null) return undefined;
  const { full, at } = given;
  const line = (key: string): string => { const one = given[key]; return typeof one === "string" ? one.trim().slice(0, 256) : ""; };
  const colours = Array.isArray(given["colours"]) ? given["colours"] : [];
  const [left = 0, top = 0, width = 0, height = 0] = (Array.isArray(at) ? at : []).map((one) => (Number.isFinite(one) ? Number(one) : 0));
  return {
    name: line("name"), line: line("line"), figure: STATES.find((one) => one === given["figure"]) ?? "ready", at: [left, top, width, height], keyed: given["keyed"] === true,
    colours: colours.map((one) => (typeof one === "string" && COLOUR.test(one) ? one : "")),
    ...standing(line("model").indexOf("/") > 0 ? line("model") : undefined, line("thinking") || undefined),
    ...(typeof full === "number" && Number.isFinite(full) ? { full: Math.min(100, Math.max(0, Math.round(full))) } : {}),
  };
}

/**
 * The two rows for what stands chosen: cx's own menu, its last row `same` in place of the platform's default, with the ✓ while nothing is
 * chosen; and the levels of the model chosen, or of cx's, with `same` the last of them.
 */
export function cardFor(chosen: Chosen, { menu, models, makers, levels, off, same }: { readonly menu: readonly MenuRow[]; readonly models: Models; readonly makers: CardWords; readonly levels: readonly string[] | undefined; readonly off: boolean; readonly same: string }): readonly [CardView, ThinkingView] {
  const as = { provider: "", id: "", name: same }, still = off ? { off: true as const } : {};
  const slash = chosen.model?.indexOf("/") ?? -1;
  const seen = cardView(menu, chosen.model === undefined ? models : { ...models, current: { provider: chosen.model.slice(0, slash), id: chosen.model.slice(slash + 1) } }, makers);
  const taken = chosen.model === undefined ? levels : models.available.find((one) => `${one.provider}/${one.id}` === chosen.model)?.thinkingLevels;
  const thinking = taken === undefined || taken.length < 2 ? undefined : { level: (chosen.thinking === undefined ? undefined : clamped(chosen.thinking, taken)) ?? same, levels: [...taken, same] };
  return [
    { vendors: seen.vendors, default: as, untagged: true, ...(chosen.model === undefined ? { current: { ...as, served: true }, follows: true as const } : { current: seen.current }), ...still },
    { thinking, way: seen.current?.way === "account" ? "signedIn" : "paid", untagged: true, ...still },
  ];
}

export type PageCardPorts = {
  readonly say: Say;
  readonly language: () => string;
  /** The two rows, for what stands chosen, as the app knows the models now. */
  readonly drawn: (chosen: Chosen) => readonly [CardView, ThinkingView];
  readonly add?: () => void;
};

/** cx's card at a face on a board's page, from the press that opens it until it is put away, which answers with what was chosen. */
export class PageCard {
  readonly #life = new AbortController();
  readonly #element: HTMLElement;
  readonly #card: FaceCard;
  /** The page laid out at another width has moved the face, and one out of sight or gone has none. */
  readonly #laid = new ResizeObserver(() => { if (this.frame.offsetWidth !== this.#wide) this.shut(false); });
  #chosen: Chosen;
  #wide = 0;
  /** Where the frame's top was as the card took its place. */
  #top = 0;
  /** When a press in the page took the keyboard, and the card went. */
  #left = -Infinity;
  #settle: (chosen: Chosen | undefined) => void = () => {};

  constructor(readonly frame: HTMLElement, readonly facts: CardFacts, readonly ports: PageCardPorts) {
    const { say } = ports, { name, line, model, thinking } = facts;
    this.#chosen = standing(model, thinking);
    this.#element = h("div", { class: `cc-card at-page${facts.keyed ? " keyed" : ""}`, "data-zone": "", role: "dialog", tabindex: "-1", "aria-label": name === "" ? say("model.title") : name });
    const same = say("card.sameAsCx");
    this.#card = new FaceCard({
      say, element: this.#element, title: h("div", { class: "cc-title" }, name !== "" && h("p", {}, name), line !== "" && h("p", { class: "cc-line" }, line)), ...(ports.add === undefined ? {} : { add: ports.add }),
      choose: (provider, id, follow) => this.#choose({ model: follow === true ? undefined : `${provider}/${id}` }),
      pick: (level) => this.#choose({ thinking: level === same ? undefined : level }),
    });
    for (const [at, names] of COLOURED.entries()) for (const one of names) this.#element.style.setProperty(one, facts.colours[at] ?? "");
  }

  open(): Promise<Chosen | undefined> {
    document.body.append(this.#element);
    this.#wide = this.frame.offsetWidth;
    this.#card.figure(this.facts.figure);
    this.draw();
    this.#stand();
    this.#listen();
    this.#element.focus({ preventScroll: true });
    return new Promise((settle) => { this.#settle = settle; });
  }

  /** Drawn again as the app's models, its language or the computer's state change. */
  draw(): void {
    if (this.#life.signal.aborted) return;
    this.#card.draw(...this.ports.drawn(this.#chosen), this.ports.language());
    this.#card.context(this.facts.full !== undefined, this.facts.full, this.ports.language());
  }

  /** Whether a press on the face this card stands at is the one that puts it away: the card is open, or that press has just put it away. */
  closedBy(frame: HTMLElement, facts: CardFacts): boolean { return frame === this.frame && String(facts.at) === String(this.facts.at) && (!this.#life.signal.aborted || performance.now() - this.#left < ONE_PRESS_MS); }

  #choose(one: { readonly model?: string | undefined; readonly thinking?: string | undefined }): void {
    const { model, thinking } = { ...this.#chosen, ...one };
    this.#chosen = standing(model, thinking);
    this.draw();
  }

  /** Over the face, or under it where the window has no room above, its tail at the face's middle. */
  #stand(): void {
    const frame = this.frame.getBoundingClientRect(), [left, top, width, height] = this.facts.at, style = this.#element.style;
    this.#top = frame.top;
    const over = frame.top + top - CARD_GAP, tall = this.#element.offsetHeight, under = over - tall < CARD_GAP;
    this.#card.arrange(under);
    style.left = `${Math.max(CARD_EDGE, Math.min(frame.left + left + width / 2 - TAIL, innerWidth - this.#element.offsetWidth - CARD_EDGE))}px`;
    // It stands by its edge at the face, so a row that comes or goes moves nothing under the hand.
    style.top = under ? `${Math.max(CARD_EDGE, Math.min(over + height + 2 * CARD_GAP, innerHeight - tall - CARD_EDGE))}px` : "auto";
    style.bottom = under ? "auto" : `${innerHeight - over}px`;
  }

  /** It goes as cx's card does: at Escape, at a press or a Tab anywhere else, on the page too; and as the board under it scrolls. */
  #listen(): void {
    const { signal } = this.#life, element = this.#element;
    const elsewhere = (to: EventTarget | null): boolean => to instanceof Node && !element.contains(to);
    element.addEventListener("click", () => requestAnimationFrame(() => this.#card.fit()), { signal });
    element.addEventListener("focusout", (event) => { if (elsewhere(event.relatedTarget) && event.relatedTarget !== this.frame) this.shut(false); }, { signal });
    element.addEventListener("keydown", (event) => this.#tab(event), { signal });
    document.addEventListener("pointerdown", (event) => { if (elsewhere(event.target)) this.shut(false); }, { capture: true, signal });
    document.addEventListener("keydown", (event) => this.#escape(event), { capture: true, signal });
    // A scroll is told a frame late: one that ended before the press moves nothing here, and leaves the card.
    document.addEventListener("scroll", (event) => { if (event.target instanceof Node && event.target.contains(this.frame) && this.frame.getBoundingClientRect().top !== this.#top) this.shut(false); }, { capture: true, signal });
    // A press in the page reaches this document as the keyboard leaving for its frame; a window left for another keeps the card.
    window.addEventListener("blur", () => { setTimeout(() => { if (document.activeElement === this.frame && !signal.aborted) { this.#left = performance.now(); this.shut(false); } }); }, { signal });
    window.addEventListener("resize", () => { this.#stand(); this.#card.fit(); }, { signal });
    this.#laid.observe(this.frame);
  }

  /** The card is met at its face though it is drawn in another document: the keyboard past either end of it goes back to the page. */
  #tab(event: KeyboardEvent): void {
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
    const stops = [...this.#element.querySelectorAll<HTMLElement>("button")].filter((one) => one.closest("[inert]") === null);
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey ? at > 0 : at < stops.length - 1) return;
    event.preventDefault();
    this.shut(true);
  }

  /** An open menu takes its own Escape first, as on cx's card. */
  #escape(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.isComposing || event.keyCode === 229 || this.#card.menuOpen) return;
    event.preventDefault();
    event.stopPropagation();
    this.shut(true);
  }

  /** `back`: put away by its own key, the keyboard goes back to the page it came from; by a press elsewhere, it stays where that put it. */
  shut(back: boolean): void {
    if (this.#life.signal.aborted) return;
    this.#life.abort();
    this.#laid.disconnect();
    this.#card.closeMenus();
    hideTipWithin(this.#element);
    this.#card.figure(undefined);
    this.#element.remove();
    if (back) this.frame.focus();
    const { model, thinking } = this.#chosen;
    this.#settle(model === this.facts.model && thinking === this.facts.thinking ? undefined : this.#chosen);
  }
}
