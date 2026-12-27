import { makerOf } from "../shared/model-makers.js";
import { puzzleIcon } from "./board-view.js";
import { drawnLogo } from "./plugin-marks.js";
import { plainName, shortList } from "../shared/model-series.js";
import { following, isDefault, type Account, type Handed, type MenuRow, type Model, type Models, type PendingPick, type Provider } from "./backend.js";
import { pluginName } from "./catalogue.js";
import type { CardWords } from "../shared/maker-words.js";
import { h, svg } from "./dom.js";
import { giveBack, hideTip, hideTipWithin, tip, wayMark, wayTag } from "./forms.js";
import type { Say } from "./stream-view.js";

/**
 * The chat's model menu, on cx's card: one row per installed vendor and way of paying that is on, each with its way's mark, opening that
 * vendor's list as pi gives it — its short list, then the rest under 更多模型 — with a ✓ on the model in use and on every row that holds
 * it. A list opens beside the one it came from where the window has room, else in its place. Nothing here names a vendor: the rows, their
 * order and their models are what the backend hands the page.
 */

/** Who pays for a model: the balance, the person's own key, or their subscription at the vendor. */
export type Source = "platform" | "key" | "account";
type Named = { readonly provider: string; readonly id: string };
/**
 * A vendor's row as the menu draws it: the card, how it is paid, the provider pi lists it through, and its list split by the short list's
 * rule; `short` and `rest` absent while pi has not listed it, which the row says with a spinner and by opening nothing.
 */
export type MenuVendor = { readonly key: string; readonly card: string; readonly name: string; readonly way: Source; readonly provider: string; /** Its card's mark, by the set's name for it. */ readonly logo?: string; readonly short?: readonly Model[]; readonly rest?: readonly Model[] };
/** The model in use: its name as the menu names it, how it is paid where a row says, and whether any row still offers it. */
export type Current = Named & { readonly name: string; readonly way?: Source; /** Among the models offered; one that is not stays the current one, said so. */ readonly served: boolean };
/**
 * `default` is the platform's default model by its own name: a row of its own, always there, tagged 默认 as its row in a vendor's list
 * is. `follows`: the chat is on it because the seller stored no pick, and its own row alone holds the ✓. `off`: the computer is off, so nothing can be changed: the line
 * names the model it last had, or the default where it kept none, as a new account's computer starts on it, and opens nothing.
 */
export type CardView = { readonly vendors: readonly MenuVendor[]; readonly current: Current | undefined; readonly default: (Named & { readonly name: string; readonly way?: Source }) | undefined; readonly follows?: true; /** The default's row says by its name what it is, as 跟随 cx does: it carries no 默认. */ readonly untagged?: true; readonly off?: true ; /** A pick of the person's is out: pi has not answered it, and the ring stands beside the control. */ readonly waits?: true };
/** The menu before the box has answered: no vendor, no model in use, no default. */
export const NO_VIEW: CardView = Object.freeze({ vendors: Object.freeze([]), current: undefined, default: undefined });
/** A list the menu shows: the vendors, a vendor's own, or its 更多模型. */
export type Level = "vendors" | { readonly vendor: string; readonly more?: true };

const same = (one: Named, other: Named): boolean => one.provider === other.provider && one.id === other.id;

/**
 * How a line names a model, given as `<provider>/<model>`: by the menu's name where the list still holds it, else by the name pi's
 * registry still held for it (`held`), else by the model's own id, since the provider word is the platform's route.
 */
export function droppedName(word: string, available: readonly Pick<Model, "provider" | "id" | "name">[], held?: string): string {
  const slash = word.indexOf("/");
  if (slash <= 0) return word;
  const [provider, id] = [word.slice(0, slash), word.slice(slash + 1)];
  const found = available.find((model) => model.provider === provider && model.id === id);
  return found !== undefined ? plainName(found.name) : held !== undefined ? plainName(held) : id;
}

/**
 * Who pays for a model: what the read that placed it said, else the person's key where `via` names a credential they hold one at, else
 * their account; nothing where no read said.
 */
export function sourceOf(model: Model, providers: readonly Provider[], accounts: readonly Account[]): Source | undefined {
  if (model.own !== undefined) return model.own;
  if (model.via === undefined) return undefined;
  if (providers.some((provider) => provider.id === model.provider && provider.ownKey)) return "key";
  return accounts.some((account) => account.id === model.provider && account.signedIn) ? "account" : "key";
}

/** What a model costs out, which the short list ranks by: the balance's price where it serves it, else pi's list price. */
const dearness = (model: Model): number | undefined => model.price?.output ?? model.listPrice?.output;

/**
 * The menu's view: each row the backend hands with its list split by the short list's rule, named by its card, and the model in use with
 * the way that pays it — the way of the row that lists it, else the way its record names.
 */
export function cardView(rows: readonly MenuRow[], models: Models, made: CardWords): CardView {
  const vendors = rows.map((row): MenuVendor => {
    // The default and the model in use are never behind 更多模型.
    const listed = row.models === undefined ? undefined : shortList(row.card, row.models, dearness, [], (model) => isDefault(model, models.default) || isDefault(model, models.current));
    const logo = made[row.card]?.mark?.logo;
    return { key: `${row.card}\u0000${row.way}\u0000${row.provider}`, card: row.card, name: pluginName(row.card, made) ?? row.card, way: row.way, provider: row.provider, ...(logo === undefined ? {} : { logo }), ...(listed === undefined ? {} : { short: listed.short, rest: listed.rest }) };
  });
  const offering = (one: Named): MenuVendor | undefined => vendors.find((vendor) => [...vendor.short ?? [], ...vendor.rest ?? []].some((model) => same(model, one)));
  const current = models.current;
  const offered = current === undefined ? undefined : offering(current);
  const known = current === undefined ? undefined : models.available.find((model) => same(model, current));
  const way = offered?.way ?? known?.own;
  const fallback = models.default;
  const listed = fallback === undefined ? undefined : models.available.find((model) => same(model, fallback));
  const fallbackWay = fallback === undefined ? undefined : offering(fallback)?.way ?? listed?.own;
  return {
    vendors,
    current: current === undefined ? undefined : { provider: current.provider, id: current.id, name: plainName(known?.name ?? current.name ?? current.id), served: offered !== undefined || known !== undefined, ...(way === undefined ? {} : { way }) },
    default: fallback === undefined ? undefined : { ...fallback, name: plainName(listed?.name ?? fallback.id.split("/").at(-1)!), ...(fallbackWay === undefined ? {} : { way: fallbackWay }) },
    ...(following(models) ? { follows: true as const } : {}),
  };
}

/** The model the line names: the one in use, else, off, the default, which a computer that kept none starts on. */
const named = (view: CardView): (Named & { readonly name: string; readonly way?: Source }) | undefined => view.current ?? (view.off === true ? view.default : undefined);

/** The one line the closed menu is: the model it names by its own name, or the press's words while there is none. */
export const label = (view: CardView, say: Say): string => named(view)?.name ?? say("model.choose");

/** A model's name inside its vendor's list, as Claude's reads "Opus 5.5": the vendor's own word goes, the row above already saying it. */
export const bareName = (vendor: string, name: string): string => {
  const plain = plainName(name);
  return plain.startsWith(`${vendor} `) && /^[A-Za-z0-9]/.test(plain.slice(vendor.length + 1)) ? plain.slice(vendor.length + 1) : plain;
};

/** Where the menu opens: on the vendor that lists the model in use where there is more than one vendor, so the eye lands on its ✓. */
export function holds(vendor: MenuVendor, current: Named | undefined, more?: true): boolean {
  if (current === undefined) return false;
  const list = more === true ? vendor.rest ?? [] : [...vendor.short ?? [], ...vendor.rest ?? []];
  return list.some((model) => same(model, current));
}

const SHAPES = Object.freeze({
  circle: (): SVGElement => svg("circle", { cx: "12", cy: "12", r: "10.5" }),
  square: (): SVGElement => svg("rect", { x: "2", y: "2", width: "20", height: "20", rx: "5.5" }),
  hexagon: (): SVGElement => svg("polygon", { points: "12,1.2 21.6,6.6 21.6,17.4 12,22.8 2.4,17.4 2.4,6.6" }),
  diamond: (): SVGElement => svg("polygon", { points: "12,1 23,12 12,23 1,12" }),
  shield: (): SVGElement => svg("path", { d: "M12 1.5 21.5 5v7.2c0 5.2-4 9.3-9.5 10.8C6.5 21.5 2.5 17.4 2.5 12.2V5z" }),
  drop: (): SVGElement => svg("path", { d: "M12 1.3c4.2 5.2 8.3 9.3 8.3 13.5a8.3 8.3 0 0 1-16.6 0c0-4.2 4.1-8.3 8.3-13.5z" }),
});
const SHAPE_NAMES = Object.keys(SHAPES) as readonly (keyof typeof SHAPES)[];

/** A vendor's glyph while no brand mark is drawn: a shape its id picks and its initial, in the text colour. */
export function glyphSpec(vendor: { readonly id: string; readonly name: string }): { readonly shape: keyof typeof SHAPES; readonly letter: string } {
  let hash = 0;
  for (const char of vendor.id) hash = (hash * 31 + char.codePointAt(0)!) % 1_000_003;
  return { shape: SHAPE_NAMES[hash % SHAPE_NAMES.length]!, letter: [...vendor.name.trim()][0]?.toUpperCase() ?? "?" };
}

/** A vendor's mark in its row: its card's own, else its initial. */
function markOf(vendor: MenuVendor): SVGSVGElement {
  const logo = vendor.logo === undefined ? undefined : drawnLogo(vendor.logo);
  if (logo === undefined) return glyph({ id: vendor.card, name: vendor.name });
  logo.setAttribute("class", "mp-glyph");
  logo.setAttribute("aria-hidden", "true");
  return logo;
}

function glyph(vendor: { readonly id: string; readonly name: string }): SVGSVGElement {
  const spec = glyphSpec(vendor);
  const shape = SHAPES[spec.shape]();
  shape.setAttribute("fill", "currentColor");
  shape.setAttribute("opacity", "0.14");
  const letter = svg("text", { x: "12", y: "12.5", "text-anchor": "middle", "dominant-baseline": "central", "font-size": "11.5", "font-weight": "700", fill: "currentColor" }, spec.letter);
  return svg("svg", { viewBox: "0 0 24 24", class: "mp-glyph", "aria-hidden": "true" }, shape, letter);
}

export type CardPorts = {
  readonly say: Say;
  /** `follow`: the default's own row, which clears the stored pick. */
  readonly choose: (provider: string, modelId: string, follow?: true) => void;
  /** The last row: the Plugins page's models; without it there is no such row. */
  readonly add?: () => void;
  /** It opens: the one menu open beside it closes, its owner says which. */
  readonly opens?: () => void;
};

/** A list beside the menu is this wide, and stands this far from the list it came from; a float keeps `EDGE` from the window. */
const FLY_REM = 17;
const FLY_GAP = 4;
const EDGE = 8;

/**
 * The menu's element: the trigger line, and the menu that opens upward from it, with the lists it opens beside it. With no vendor on
 * offer and no default known — the box unreachable — a control that chooses nothing is not drawn: the line is the model in use in plain words, or nothing. A
 * stream event redraws the composer many times a second, so the rows are drawn again only when what they show has changed.
 */
export class ModelCard {
  readonly element = h("div", { class: "mp" });
  #view: CardView = NO_VIEW;
  #drawn = "";
  /** The lists open in the menu's own place, deepest last; none while it shows the vendors. */
  #levels: Exclude<Level, "vendors">[] = [];
  /** The lists open beside the menu, each by the row that opened it. */
  #flies: { readonly element: HTMLElement; readonly level: Exclude<Level, "vendors"> }[] = [];
  #opened = false;
  /** Whether the element holds the plain words rather than the trigger and the menu; it holds nothing until a view is drawn. */
  #plain = true;
  /** What the model's button does, or why its model is not served: the button's tip. */
  #hint = "";
  readonly #label = tip(h("span", { class: "model-label" }), () => [this.ports.say("model.title")]);
  readonly #rows = h("div", { class: "mp-rows" });
  readonly #card: HTMLElement;
  readonly #trigger: HTMLButtonElement;
  /** The line while the computer is off: a press or a pointer on it says why nothing opens, and the words go with the pointer. */
  readonly #offLine = tip(h("button", { type: "button", class: "mp-trigger mp-off", "aria-disabled": "true", "aria-describedby": "mp-off-why" }), () => [this.ports.say("model.offChange")], { says: true, pressed: true });
  readonly #offWhy = h("span", { id: "mp-off-why", hidden: true });
  /** The row's name, where the control is a row whole: it stands at the press's left, the model at its right. */
  #lead: HTMLElement | undefined;
  readonly #outside = (event: Event): void => { if (!(event.target instanceof Node && this.element.contains(event.target))) this.close(); };
  /** Escape closes the open menu wherever the keyboard is, before anything under it hears it, and hands the keyboard back to its trigger. */
  readonly #escape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.isComposing || event.keyCode === 229 || !this.#opened) return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
    giveBack(this.#trigger);
  };
  readonly #keys = (event: KeyboardEvent): void => {
    const target = event.target instanceof HTMLElement ? event.target : undefined;
    const list = target?.closest<HTMLElement>(".mp-card");
    if (list === null || list === undefined) return;
    const items = [...list.querySelectorAll<HTMLElement>(".mp-row[data-row]")];
    const at = items.indexOf(target!);
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      // From outside the rows, down is the first row and up the last; Home and End are the first and the last, as the set's menu has them.
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : at < 0 ? (event.key === "ArrowDown" ? 0 : items.length - 1) : (at + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
      items[next]?.focus();
    } else if (event.key === "ArrowRight" && target?.getAttribute("aria-haspopup") === "menu" && target.getAttribute("aria-disabled") !== "true") {
      event.preventDefault();
      target.click();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.#back(list);
    } else if (event.key === "Tab") this.close();
  };

  constructor(readonly ports: CardPorts) {
    this.#trigger = tip(h("button", { type: "button", class: "mp-trigger", "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => (this.#opened ? this.close() : this.open()) }), () => [this.#opened ? "" : this.#hint]);
    this.#card = h("div", { class: "mp-card", role: "menu", "aria-hidden": "true" }, this.#rows);
    this.#card.inert = true;
  }

  get opened(): boolean { return this.#opened; }
  /** The list the menu shows in its own place: the deepest one open there, else the vendors. */
  get level(): Level { return this.#levels.at(-1) ?? "vendors"; }

  /** Makes the control its row whole, the row's name at its left: drawn from the next drawing on. */
  lead(name: HTMLElement): void { this.#lead = name; this.redraw(); }
  get view(): CardView { return this.#view; }

  /** Draws the menu for a view in a language; nothing is drawn again while both are what they were. */
  update(view: CardView, language: string): void {
    const drawn = `${language}\u0000${JSON.stringify(view)}`;
    if (drawn === this.#drawn) return;
    this.#view = view;
    this.#drawn = drawn;
    this.redraw();
  }

  /** The line's words: the way's mark that pays the model in use, then the model. */
  #line(): readonly Node[] {
    const words = label(this.#view, this.ports.say);
    const way = named(this.#view)?.way;
    return [...(way === undefined ? [] : [wayMark(way)]), h("span", { class: "mp-model" }, words)];
  }

  /** How the line is spoken: the model and the way that pays it. */
  #spoken(): string {
    const say = this.ports.say;
    const shown = named(this.#view);
    if (shown === undefined) return say("model.choose");
    return say("model.spoken", { model: shown.way === undefined ? shown.name : `${shown.name} · ${say(`card.${shown.way}`)}` });
  }

  /** Draws again in the language of the moment. */
  redraw(): void {
    const say = this.ports.say;
    if (this.#view.off === true) {
      this.close();
      hideTipWithin(this.element);
      this.#offLine.replaceChildren(...(this.#lead === undefined ? this.#line() : [this.#lead, h("span", { class: "cc-chosen" }, ...this.#line())]));
      this.#offLine.setAttribute("aria-label", this.#spoken());
      this.#offWhy.textContent = say("model.offChange");
      this.element.replaceChildren(this.#offLine, this.#offWhy);
      this.#plain = true;
      return;
    }
    if (this.#view.vendors.length === 0 && this.#view.default === undefined) {
      this.close();
      const current = this.#view.current;
      // The model goes by one name whether or not there is anything to choose: the line the menu's button would read.
      this.#label.replaceChildren(...(current === undefined ? [] : this.#line()));
      // The button leaves for the plain name: its tip leaves first.
      hideTipWithin(this.element);
      this.element.replaceChildren(...(current === undefined ? [] : [...(this.#lead === undefined ? [] : [this.#lead]), this.#label]));
      this.#plain = true;
      return;
    }
    if (this.#plain) {
      this.element.replaceChildren(this.#trigger, this.#card);
      this.#plain = false;
    }
    // A pick still out: the ring beside the control, until pi answers it, however long cx keeps pi busy.
    const ring = this.#view.waits === true ? [h("span", { class: "f-spin", "aria-hidden": "true" })] : [];
    this.#trigger.replaceChildren(...(this.#lead === undefined ? this.#line() : [this.#lead, h("span", { class: "cc-chosen" }, ...this.#line())]), ...ring);
    this.#trigger.setAttribute("aria-label", this.#spoken());
    if (this.#view.waits === true) this.#trigger.setAttribute("aria-busy", "true"); else this.#trigger.removeAttribute("aria-busy");
    this.#hint = this.#view.current?.served === false ? say("card.notServed") : say("model.choose");
    this.#trigger.classList.toggle("mp-unserved", this.#view.current?.served === false);
    this.#card.setAttribute("aria-label", say("model.choose"));
    // A level whose vendor is no longer offered goes, and the lists after it.
    const gone = this.#levels.findIndex((level) => this.#vendor(level.vendor) === undefined);
    if (gone >= 0) this.#levels.splice(gone);
    this.#fill(this.#rows, this.level);
    for (const [at, fly] of this.#flies.entries()) {
      if (this.#vendor(fly.level.vendor) === undefined) { this.#shut(at); break; }
      this.#fill(fly.element.firstElementChild as HTMLElement, fly.level);
    }
    if (this.#opened) this.#fit();
  }

  #vendor(key: string): MenuVendor | undefined { return this.#view.vendors.find((vendor) => vendor.key === key); }

  /** Draws a list's rows; the row in the person's hand keeps the focus, or the first row takes it when that one is gone. */
  #fill(rows: HTMLElement, level: Level): void {
    const focused = document.activeElement;
    const held = focused instanceof Element && rows.contains(focused) ? focused.getAttribute("data-row") ?? undefined : undefined;
    rows.replaceChildren(...this.#rowsOf(level, rows === this.#rows));
    if (held === undefined) return;
    const items = [...rows.querySelectorAll<HTMLElement>(".mp-row[data-row]")];
    (items.find((item) => item.getAttribute("data-row") === held) ?? items[0])?.focus({ preventScroll: true });
  }

  /** The rows of a list. A list in the menu's own place leads with its way back; a list beside it needs none. */
  #rowsOf(level: Level, inPlace: boolean): readonly HTMLElement[] {
    const say = this.ports.say;
    if (level === "vendors") return [...this.#vendorRows(), ...this.#lastRows()];
    const vendor = this.#vendor(level.vendor)!;
    const back = (title: string, way?: Source): HTMLElement => h("button", { type: "button", class: "mp-row mp-title", role: "menuitem", "data-row": "back", "aria-label": say("card.backTo", { vendor: title }), onclick: () => this.#back(this.#card) },
      h("span", { class: "mp-slot", "aria-hidden": "true" }, "‹"), h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, title), ...(way === undefined ? [] : [wayTag(way, say(`card.${way}`))])));
    if (level.more === true) return [...(inPlace ? [back(say("card.others"))] : []), ...(vendor.rest ?? []).map((model) => this.#modelRow(vendor, model))];
    return [...(inPlace ? [back(vendor.name, vendor.way)] : []), ...this.#list(vendor)];
  }

  /** The vendors' rows, or one vendor's own list. */
  #vendorRows(): readonly HTMLElement[] {
    const say = this.ports.say;
    const vendors = this.#view.vendors;
    // One vendor whose list is read: the menu is its list, under its name and its way's mark, named and tipped as a row's is. Not read
    // yet, it is its row being read.
    if (vendors.length !== 1 || vendors[0]!.short === undefined) return vendors.map((vendor) => this.#vendorRow(vendor));
    const [vendor] = vendors as [MenuVendor];
    return [h("div", { class: "mp-row mp-head" }, h("span", { class: "mp-slot", "aria-hidden": "true" }, markOf(vendor)), h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, vendor.name), wayTag(vendor.way, say(`card.${vendor.way}`)))), ...this.#list(vendor)];
  }

  /** The default's own row, in every menu, then the way to the Plugins page's models. */
  #lastRows(): readonly HTMLElement[] {
    const say = this.ports.say;
    const fallback = this.#view.default;
    const rule = (): HTMLElement => h("div", { class: "mp-sep", role: "separator" });
    const inUse = this.#view.follows === true, add = this.ports.add;
    return [
      ...(fallback === undefined ? [] : [...(this.#view.vendors.length === 0 ? [] : [rule()]), h("button", { type: "button", class: `mp-row${inUse ? " mp-in-use" : ""}`, role: "menuitemradio", "aria-checked": String(inUse), "data-row": "default", onclick: () => { this.ports.choose(fallback.provider, fallback.id, true); this.close(); } },
        h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, fallback.name), ...(this.#view.untagged === true ? [] : [h("span", { class: "f-tag" }, say("card.default"))])), this.#end(inUse))]),
      ...(add === undefined ? [] : [rule(), h("button", { type: "button", class: "mp-row", role: "menuitem", "data-row": "plugins:models", onclick: () => { this.close(); add(); } }, h("span", { class: "mp-slot", "aria-hidden": "true" }, puzzleIcon()), h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, say("card.toModels"))))]),
    ];
  }

  /** The model the vendors' rows tick: none while the chat follows the default, whose own row holds the ✓. */
  get #picked(): Current | undefined { return this.#view.follows === true ? undefined : this.#view.current; }

  /** A vendor's own list: its short list, then, where pi lists more, 更多模型. */
  #list(vendor: MenuVendor): readonly HTMLElement[] {
    const rest = vendor.rest ?? [];
    if (rest.length === 0) return (vendor.short ?? []).map((model) => this.#modelRow(vendor, model));
    const more = h("button", { type: "button", class: "mp-row", role: "menuitem", "aria-haspopup": "menu", "aria-expanded": String(this.#beside(vendor.key, true)), "data-row": `more:${vendor.key}`, onclick: (event: Event) => this.#open(event.currentTarget as HTMLElement, { vendor: vendor.key, more: true }) },
      h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, this.ports.say("card.others"))), this.#end(holds(vendor, this.#picked, true), "›"));
    return [...(vendor.short ?? []).map((model) => this.#modelRow(vendor, model)), h("div", { class: "mp-sep", role: "separator" }), more];
  }

  /** A row's end: the list's ✓ where the row holds the model in use, then its chevron or its spinner. */
  #end(ticked: boolean, after?: "›" | "spin"): HTMLElement {
    return h("span", { class: "mp-end" }, h("span", { class: "mp-tick", "aria-hidden": "true" }, ticked ? "✓" : ""),
      ...(after === "›" ? [h("span", { class: "mp-more", "aria-hidden": "true" }, "›")] : after === "spin" ? [h("span", { class: "f-spin", "aria-hidden": "true" })] : []));
  }

  /** Whether a list beside the menu is open from this row: a row drawn again keeps saying so. */
  #beside(vendor: string, more: boolean): boolean { return this.#flies.some((fly) => fly.level.vendor === vendor && (fly.level.more === true) === more); }

  #vendorRow(vendor: MenuVendor): HTMLElement {
    const say = this.ports.say;
    const named = [h("span", { class: "mp-slot" }, markOf(vendor)), h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, vendor.name), wayTag(vendor.way, say(`card.${vendor.way}`)))];
    // A list still being read: the set's spinner where › stands, and the row opens nothing until the list comes.
    if (vendor.short === undefined) return h("div", { class: "mp-row", role: "menuitem", tabindex: "-1", "aria-disabled": "true", "aria-busy": "true", "data-row": `vendor:${vendor.key}` }, ...named, this.#end(false, "spin"));
    return h("button", { type: "button", class: "mp-row", role: "menuitem", "aria-haspopup": "menu", "aria-expanded": String(this.#beside(vendor.key, false)), "data-row": `vendor:${vendor.key}`, onclick: (event: Event) => this.#open(event.currentTarget as HTMLElement, { vendor: vendor.key }) },
      ...named, this.#end(holds(vendor, this.#picked), "›"));
  }

  #modelRow(vendor: MenuVendor, model: Model): HTMLElement {
    const current = this.#picked;
    const inUse = current !== undefined && same(current, model);
    const fallback = isDefault(model, this.#view.default);
    return h("button", { type: "button", class: `mp-row${inUse ? " mp-in-use" : ""}`, role: "menuitemradio", "aria-checked": String(inUse), "data-row": `model:${model.provider}/${model.id}`, onclick: () => { this.ports.choose(model.provider, model.id); this.close(); } },
      h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, bareName(vendor.name, model.name)), ...(fallback ? [h("span", { class: "f-tag" }, this.ports.say("card.default"))] : [])), this.#end(inUse));
  }

  /** Whether a list can stand beside `from`: its right edge, the gap, a list's width and the edge every float keeps from the room's. */
  #roomRight(from: HTMLElement): boolean {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return from.getBoundingClientRect().right + FLY_GAP + FLY_REM * rem + EDGE <= this.#roomEnd();
  }

  /** Where the menu's room ends on the right: the chat page's edge, since an open board stands over what lies past it, else the window's. */
  #roomEnd(): number {
    const page = this.element.closest(".page");
    return page === null ? innerWidth : Math.min(innerWidth, page.getBoundingClientRect().right);
  }

  /** Opens a vendor's list or its 更多模型: beside the list its row is in where the window has room, else in that list's place. */
  #open(row: HTMLElement, level: Exclude<Level, "vendors">): void {
    const from = row.closest<HTMLElement>(".mp-card")!;
    const depth = from === this.#card ? 0 : this.#flies.findIndex((fly) => fly.element === from) + 1;
    if (this.#levels.length > 0 || (depth === 0 && !this.#roomRight(from))) {
      this.#levels.push(level);
      this.#fill(this.#rows, this.level);
      this.#first(this.#card);
      this.#fit();
      return;
    }
    if (depth > 0 && !this.#roomRight(from)) {
      // A list beside a list with no room on its right turns its own page, its ‹ going back to the list it was.
      const fly = this.#flies[depth - 1]!;
      this.#flies[depth - 1] = { element: fly.element, level: { ...level } };
      const rows = fly.element.firstElementChild as HTMLElement;
      const say = this.ports.say;
      const back = h("button", { type: "button", class: "mp-row mp-title", role: "menuitem", "data-row": "back", "aria-label": say("card.backTo", { vendor: this.#vendor(level.vendor)!.name }), onclick: () => {
        this.#flies[depth - 1] = fly;
        this.#fill(rows, fly.level);
        this.#place(fly.element, this.#opener(depth - 1));
        (rows.querySelector<HTMLElement>(`[data-row="more:${level.vendor}"]`) ?? rows.querySelector<HTMLElement>(".mp-row[data-row]"))?.focus({ preventScroll: true });
      } }, h("span", { class: "mp-slot", "aria-hidden": "true" }, "‹"), h("span", { class: "mp-name" }, h("span", { class: "mp-text" }, say("card.others"))));
      rows.replaceChildren(back, ...this.#rowsOf(level, false));
      this.#place(fly.element, this.#opener(depth - 1));
      this.#first(fly.element);
      return;
    }
    this.#shut(depth);
    for (const other of from.querySelectorAll('[aria-expanded="true"]')) other.setAttribute("aria-expanded", "false");
    row.setAttribute("aria-expanded", "true");
    const vendor = this.#vendor(level.vendor)!;
    const element = h("div", { class: "mp-card mp-fly", role: "menu", "aria-label": level.more === true ? this.ports.say("card.others") : vendor.name }, h("div", { class: "mp-rows" }));
    this.#flies.push({ element, level });
    this.#fill(element.firstElementChild as HTMLElement, level);
    element.addEventListener("keydown", this.#keys);
    this.element.append(element);
    this.#place(element, row);
    this.#first(element);
  }

  /** The row that opened the list beside the menu at `at`. */
  #opener(at: number): HTMLElement | null { return (at === 0 ? this.#card : this.#flies[at - 1]!.element).querySelector<HTMLElement>('[aria-expanded="true"]'); }

  /** Closes the lists beside the menu from `at` on. */
  #shut(at: number): void {
    for (const fly of this.#flies.splice(at)) fly.element.remove();
    (at === 0 ? this.#card : this.#flies[at - 1]?.element)?.querySelector('[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
  }

  /** One list back: the menu's own place turns back a page, a list beside it closes, its row taking the keyboard. */
  #back(list: HTMLElement): void {
    if (list === this.#card) {
      const left = this.#levels.pop();
      if (left === undefined) return;
      this.#fill(this.#rows, this.level);
      const key = left.more === true ? `more:${left.vendor}` : `vendor:${left.vendor}`;
      // The key carries NULs no selector matches: the row is found by its attribute's value.
      const rows = [...this.#rows.querySelectorAll<HTMLElement>(".mp-row[data-row]")];
      (rows.find((row) => row.getAttribute("data-row") === key) ?? rows[0])?.focus({ preventScroll: true });
      this.#fit();
      return;
    }
    const back = list.querySelector<HTMLElement>('.mp-row[data-row="back"]');
    if (back !== null) { back.click(); return; }
    const at = this.#flies.findIndex((fly) => fly.element === list);
    const opener = this.#opener(at);
    this.#shut(at);
    opener?.focus({ preventScroll: true });
  }

  /** A list beside its row, Claude's way: its foot at the row's foot, growing upward, kept inside the window. */
  #place(fly: HTMLElement, row: HTMLElement | null): void {
    if (row === null) return;
    const host = this.element.getBoundingClientRect();
    const from = row.closest(".mp-card")!.getBoundingClientRect();
    const at = row.getBoundingClientRect();
    let left = from.right + FLY_GAP - host.left;
    if (host.left + left + fly.offsetWidth > this.#roomEnd() - EDGE) left = from.left - FLY_GAP - fly.offsetWidth - host.left;
    fly.style.left = `${left}px`;
    let bottom = host.bottom - at.bottom - FLY_GAP;
    const top = host.bottom - bottom - fly.offsetHeight;
    if (top < EDGE) bottom -= EDGE - top;
    fly.style.bottom = `${bottom}px`;
  }

  /** The menu grows up from its trigger: one taller than the room above keeps the window's edge and scrolls inside. */
  #fit(): void {
    this.#card.style.maxHeight = "";
    this.#card.style.maxHeight = `${Math.max(160, this.#card.getBoundingClientRect().bottom - EDGE)}px`;
  }

  #first(list: HTMLElement): void { list.querySelector<HTMLElement>(".mp-row[data-row]:not([aria-disabled])")?.focus({ preventScroll: true }); }

  open(): void {
    hideTip(this.#trigger);
    if (this.#opened || this.#plain) return;
    this.ports.opens?.();
    this.#opened = true;
    this.#levels = [];
    this.redraw();
    this.element.classList.add("open");
    this.#card.setAttribute("aria-hidden", "false");
    this.#card.inert = false;
    this.#trigger.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", this.#outside);
    document.addEventListener("keydown", this.#escape, true);
    this.#card.addEventListener("keydown", this.#keys);
    this.#fit();
    // The keyboard lands on the row that holds the model in use, or the first row.
    (this.#rows.querySelector<HTMLElement>(".mp-row.mp-in-use") ?? [...this.#rows.querySelectorAll<HTMLElement>(".mp-row[data-row]")].find((row) => row.querySelector(".mp-tick")?.textContent === "✓")
      ?? this.#rows.querySelector<HTMLElement>(".mp-row[data-row]:not([aria-disabled])"))?.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.#opened) return;
    // Read before the lists go: a list beside the menu that held the keyboard takes it with it.
    const held = this.element.contains(document.activeElement) && document.activeElement !== this.#trigger;
    this.#opened = false;
    this.#shut(0);
    this.element.classList.remove("open");
    this.#card.setAttribute("aria-hidden", "true");
    this.#card.inert = true;
    this.#trigger.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", this.#outside);
    document.removeEventListener("keydown", this.#escape, true);
    this.#card.removeEventListener("keydown", this.#keys);
    this.#levels = [];
    // Focus never stays in the closed menu, whichever way it closed.
    if (held) giveBack(this.#trigger);
  }

  /** Opens the menu with a vendor's list, or its 更多模型, open: the preview names one in its address so each state is one screenshot. */
  show(level: Level): void {
    this.open();
    if (!this.#opened || level === "vendors") return;
    const row = this.#rows.querySelector<HTMLElement>(`[data-row="vendor:${level.vendor}"]`) ?? (this.#view.vendors.length === 1 ? null : undefined);
    if (row === undefined) return;
    if (row !== null) row.click();
    if (level.more !== true) return;
    const list = this.#flies.at(-1)?.element ?? this.#card;
    list.querySelector<HTMLElement>(`[data-row="more:${level.vendor}"]`)?.click();
  }

  /** Opens the menu where 重新选择 sends the person: the vendors, the keyboard on the first. */
  reopen(): void {
    this.close();
    this.open();
  }
}

/** A pick as it goes to the running computer: the model, by its provider, which names the way that pays it. */
export type Choice = { readonly provider: string; readonly modelId: string };

/** What the line under the model says of the person's last pick: pi refused it, the model kept. */
export type PickWords = "model.pickRefused";

/**
 * Hands the person's pick to the running computer, one call each, and keeps nothing of it: pi's answer is the word on it, and a pick it
 * took is read again from pi, where the model in use lives.
 */
export class Picks {
  #failed: PickWords | undefined;
  #out = 0;
  #detail: string | undefined;
  /** `answered`: pi took or holds the pick (`known`), or its outcome is unknown, which the account and pi are read again for. */
  constructor(readonly send: (pick: PendingPick) => Promise<Handed>, readonly answered: (pick: Choice, known: boolean) => void) {}
  /** The last word on the person's choice, until the next pick or a reload. */
  get failed(): PickWords | undefined { return this.#failed; }
  /** Whether a pick is out, not yet answered: the platform waits for pi as long as pi lives. */
  get waiting(): boolean { return this.#out > 0; }
  /** What pi said as it refused the last pick, as given; none where it said nothing or took the pick. */
  get detail(): string | undefined { return this.#detail; }
  async choose(provider: string, modelId: string, follow?: true): Promise<void> {
    this.#failed = undefined;
    this.#detail = undefined;
    const pick: Choice = { provider, modelId };
    this.#out++;
    let detail: unknown;
    const code = await this.send(follow === true ? { ...pick, follow } : pick).then(() => undefined, (error: unknown) => { detail = (error as { detail?: unknown } | undefined)?.detail; return error instanceof Error ? error.message : ""; }).finally(() => { this.#out--; });
    // pi's refusal is said, the model kept; a computer gone off says nothing, the row turning to its off line at the visit's next read.
    // Any other failure leaves the outcome unknown: the account and pi are read again, and nothing is said of what was kept.
    this.#failed = code === "model_refused" ? "model.pickRefused" : undefined;
    if (code === "model_refused" && typeof detail === "string") this.#detail = detail;
    if (code !== "model_refused" && code !== "computer_off") this.answered(pick, code === undefined);
  }
}

/** The line under the model line: a refused pick said where the person looks, naming the model the computer kept; nothing otherwise. */
export const pickLine = (failed: PickWords | undefined, view: CardView, say: Say): string | undefined =>
  failed === undefined ? undefined : say(failed, { model: label(view, say) });

/** The vendor a model is on, by its card, where a card holds it. */
export const cardOf = (model: Named): string | undefined => makerOf(model.provider, model.id);
