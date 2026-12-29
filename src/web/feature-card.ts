import type { Words } from "./backend.js";
import type { Bundle, Plugin } from "./catalogue.js";
import { fill, h, placed, type Child } from "./dom.js";
import type { FilmFrame } from "./film-frame.js";
import { hideTipWithin, switchButton, tip, toast } from "./forms.js";
import { href, inYours, installPlan, installed, installsWith, isThird, keyHeld, membersOf, mine, newerOf, packageOf, pressOf, usersOf, YOURS_SHELVES, type Held, type InstallRow, type Item } from "./plugins-model.js";
import { thirdMark } from "./plugins-npm.js";
import { installRow, standsWords, type QueueRow, type RowHead } from "./plugins-queue.js";
import { cardRow, iconAct, rowIcon, tiedRows } from "./plugins-row.js";
import { usedByMark } from "./plugins-cards.js";
import { icon } from "./spend-chart.js";
import type { Say } from "./stream-view.js";
import type { Language } from "./strings.js";

/** What the card reads and does, given by the Plugins page from the world it read last. */
export type FeatureWorld = {
  readonly held: Held;
  readonly rows: readonly QueueRow[];
  /** The plugins the Plugins page counts as having a new version, less those in the queue. */
  readonly updates: readonly Plugin[];
  /** An update press is still being sent: the queue may not hold each of its rows yet. */
  readonly sending: boolean;
  readonly head: (plugin: Plugin, focus: string) => RowHead;
  readonly tile: (item: Item) => HTMLElement;
  readonly name: (item: Item) => string;
  readonly list: (names: readonly string[]) => string;
  /** Answers whether the platform admitted the press. */
  readonly install: (bundle: Bundle, off: readonly string[], agreed: readonly string[]) => Promise<boolean>;
  /** Removes each plugin as the Plugins page's own removal does, with no card to press, `kept` switched on; answers false at the first not done. */
  readonly remove: (plugins: readonly Plugin[], kept: ReadonlySet<string>) => Promise<boolean>;
  /** Answers at the first update the platform admits, the rest sent behind it; false where it admits none. */
  readonly update: (plugins: readonly Plugin[]) => Promise<boolean>;
  readonly cancel: (row: QueueRow) => Promise<void>;
  /** A bundle's page was left: its members are the account's as shown, and what it dropped is no longer its own. */
  readonly shown: (bundle: Bundle) => Promise<void>;
  /** A record's words in the page's language. */
  readonly words: (words: Words) => string;
  /** A sentence goes into the message box, unsent, over any words there. */
  readonly ask: (sentence: string) => void;
};

export type FeaturePage = { readonly kind: "gain"; readonly bundle: Bundle; readonly gained: readonly Plugin[]; readonly dropped: readonly Plugin[] } | { readonly kind: "update"; readonly plugins: readonly Plugin[] }
  | { readonly kind: "try"; readonly plugin: Plugin };

const REDUCED = "(prefers-reduced-motion: reduce)";
const MOST = 3;
/** The close's ×, drawn in `icon`'s 16-unit box as the signed card draws it; the plus on the cover is a row's, in its 24-unit box. */
const CLOSE = "M4 4l8 8M12 4l-8 8";

/**
 * The members of a held bundle the account has not been shown and has not installed. A record from before the platform kept what was
 * shown has no list and gains nothing; the platform writes today's members into it at the next read.
 */
export function gainedOf(held: Held, bundle: Bundle): readonly Plugin[] {
  const shown = pressOf(held, bundle)?.shown;
  if (shown === undefined) return [];
  return membersOf(held, bundle).filter((plugin) => plugin.model === undefined && plugin.box !== undefined && !installed(held, plugin) && !shown.includes(plugin.box.package));
}

let lines = 0;

/** What keeps a plugin a bundle dropped: each installed plugin not `leaving` that requires it, and each other bundle in Yours that holds it. */
export function keepersOf(held: Held, plugin: Plugin, leaving: ReadonlySet<string>): readonly (Plugin | Bundle)[] {
  return [...usersOf(held, plugin).filter((user) => user.need === "required" && !leaving.has(user.plugin.id)).map((user) => user.plugin),
    ...held.catalogue.bundles.filter((bundle) => inYours(held, bundle) && membersOf(held, bundle).some((one) => one.id === plugin.id))];
}

/**
 * The plugins a held bundle dropped that are still installed: what its presses brought that it no longer lists, since a press takes only
 * members. One the seller had before the press, or installed by its own click, is not in what the presses brought. One something
 * staying requires, or another bundle in Yours holds, is left out, as a removal would leave it. A second tab that read the world before the
 * first left the page lists them until its next read.
 */
export function droppedOf(held: Held, bundle: Bundle): readonly Plugin[] {
  const brought = pressOf(held, bundle)?.brought ?? [];
  const members = new Set(membersOf(held, bundle).map((plugin) => plugin.id));
  let dropped = held.catalogue.plugins.filter((plugin) => plugin.model === undefined && plugin.box !== undefined && brought.includes(plugin.box.package) && !members.has(plugin.id) && installed(held, plugin));
  for (let kept = true; kept;) {
    const leaving = new Set(dropped.map((plugin) => plugin.id));
    const next = dropped.filter((plugin) => keepersOf(held, plugin, leaving).length === 0);
    kept = next.length < dropped.length;
    dropped = next;
  }
  return dropped;
}

/** A plugin whose package declares a film at the version the catalogue read, which the last page draws in the cover's place. */
export const hasFilm = (plugin: Plugin): boolean => plugin.box?.film !== undefined && plugin.version !== undefined;

/**
 * The plugins the last page goes round, a day each, those installed in the order 我的 lists them: first those with a film, where the card
 * can draw one (`films`: the platform names a second site), then those that ship sentences to try.
 */
export function lapOf(held: Held, films = false): readonly Plugin[] {
  const yours = YOURS_SHELVES.all.filter((shelf) => shelf !== "bundles").flatMap((shelf) => mine(held, shelf) as readonly Plugin[]);
  const filmed = (plugin: Plugin): boolean => films && hasFilm(plugin);
  return [...yours.filter(filmed), ...yours.filter((plugin) => !filmed(plugin) && (plugin.box?.prompts ?? []).length > 0)];
}

/** The day's plugin of the lap: the one after the plugin the last card put away showed, else the first. */
export function dayPlugin(held: Held, last: string | undefined, films = false): Plugin | undefined {
  const lap = lapOf(held, films);
  const at = lap.findIndex((plugin) => plugin.id === last);
  return lap[(at + 1) % Math.max(lap.length, 1)];
}

/**
 * The card's pages, in its order: each held bundle that gained or dropped plugins, the update page, then the day's plugin's page. The first two
 * show whenever there are any; the last only on a day not yet used (`due`), so the card asks the seller to try one plugin at most once a day.
 */
export function pagesOf(world: Pick<FeatureWorld, "held" | "updates">, last?: string, due = true, films = false): readonly FeaturePage[] {
  const gains = world.held.catalogue.bundles.flatMap((bundle): readonly FeaturePage[] => {
    const gained = gainedOf(world.held, bundle);
    const dropped = droppedOf(world.held, bundle);
    return gained.length + dropped.length === 0 ? [] : [{ kind: "gain", bundle, gained, dropped }];
  });
  const plugin = due ? dayPlugin(world.held, last, films) : undefined;
  return [...gains, ...(world.updates.length === 0 ? [] : [{ kind: "update", plugins: world.updates } as const]), ...(plugin === undefined ? [] : [{ kind: "try", plugin } as const])];
}

const ids = (plugins: readonly Plugin[]): string => plugins.map((one) => one.id).join(" ");

/** A key in the forms' busy state while its press is out: the ring where its word stood, the word, unseen, still its name; no second press. */
function turning<T extends HTMLElement>(key: T, on: boolean): T;
function turning(key: HTMLElement | null, on: boolean): HTMLElement | null;
function turning(key: HTMLElement | null, on: boolean): HTMLElement | null {
  if (key === null || on === (key.getAttribute("aria-busy") === "true")) return key;
  key.classList.toggle("busy", on);
  if (on) {
    for (const [name, value] of [["aria-disabled", "true"], ["aria-busy", "true"], ["aria-label", key.textContent ?? ""]] as const) key.setAttribute(name, value);
    key.append(h("span", { class: "f-spin", "aria-hidden": "true" }));
  } else {
    for (const name of ["aria-disabled", "aria-busy", "aria-label"]) key.removeAttribute(name);
    key.querySelector(":scope > .f-spin")?.remove();
  }
  return key;
}

/** The day a card with the day's plugin's page on it was put away, kept in the browser: that page shows once a day. */
export const FEATURE_DAY_KEY = "cx.feature-card.day";
export const today = (now: Date = new Date()): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
/** The day's plugin's page is due: no card that held it was put away today. */
export function featureDue(storage: Pick<Storage, "getItem"> | undefined, day: string = today()): boolean {
  try { return storage?.getItem(FEATURE_DAY_KEY) !== day; } catch { return true; }
}
export function putAway(storage: Pick<Storage, "setItem"> | undefined, day: string = today()): void {
  try { storage?.setItem(FEATURE_DAY_KEY, day); } catch { /* a browser that keeps nothing shows the card at the next opening */ }
}
/** The plugin whose page the last card put away showed, kept in the browser: the next day's is the one after it. */
export const FEATURE_LAP_KEY = "cx.feature-card.lap";
export function lastShown(storage: Pick<Storage, "getItem"> | undefined): string | undefined {
  try { return storage?.getItem(FEATURE_LAP_KEY) ?? undefined; } catch { return undefined; }
}
export function keepShown(storage: Pick<Storage, "setItem"> | undefined, pages: readonly FeaturePage[]): void {
  const page = pages.at(-1);
  if (page?.kind !== "try") return;
  try { storage?.setItem(FEATURE_LAP_KEY, page.plugin.id); } catch { /* the same plugin's page comes again */ }
}

type Ports = {
  readonly say: Say;
  readonly language: () => Language;
  /** The card left: the message box takes the keyboard where the card had it. */
  readonly left: (focused: boolean) => void;
  /** A plugin's film, framed on the second site; absent where the platform names none, and the last page is its sentences'. */
  readonly film?: (plugin: Plugin) => FilmFrame;
};

/**
 * One row as the page last drew it: sent is the press the page made, so a row the queue no longer holds is done or back to its switch;
 * `removed` the dropped plugins it removed.
 */
type Sent = { readonly act: "install" | "update"; readonly plugins: ReadonlySet<string>; readonly removed?: ReadonlySet<string> };

/**
 * The card at the end of the conversation, above the message box: a cover, the pages a few dots turn, and 跳过 with the page's own act.
 * A page sent stays drawn as the queue moves, reached again by its dot.
 */
export class FeatureCard {
  readonly element: HTMLElement;
  readonly #card: HTMLElement;
  readonly #told = toast();
  #pages: readonly FeaturePage[];
  readonly #off: Map<number, Set<string>> = new Map();
  /** The dropped plugins the seller switched on, each kept as a plugin of its own. */
  readonly #keep: Map<number, Set<string>> = new Map();
  readonly #sent: Map<number, Sent> = new Map();
  readonly #left = new Set<number>();
  #world: FeatureWorld;
  #at = 0;
  /** The page in front when the card was last drawn. */
  #drawnAt: number | undefined;
  /** The pages whose press is with the platform: each one's own key waits for its answer; another page's stands at rest. */
  readonly #pressed = new Set<number>();
  /**
   * The last page of a plugin with a film: its frame, and the page it stands on, built once and never moved in the card, so the film plays
   * on as the card is drawn again round it; only its head and rows are drawn again.
   */
  #film: { readonly plugin: string; readonly frame: FilmFrame; readonly page: HTMLElement; readonly reel: HTMLElement } | undefined;
  #stretching: Animation | undefined;

  constructor(readonly ports: Ports, world: FeatureWorld, pages: readonly FeaturePage[] = pagesOf(world)) {
    this.#world = world;
    this.#pages = pages;
    this.#card = h("form", { class: "dialog oc fd", "data-zone": "", "aria-labelledby": "fd-title-0", onsubmit: (event: Event) => event.preventDefault() });
    this.element = h("div", { class: "fd-slot" }, this.#card, this.#told.element);
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => this.#placeDots()).observe(this.#card);
    this.#draw();
  }

  get pages(): readonly FeaturePage[] { return this.#pages; }

  /**
   * The world moved: each page sent redraws its rows' ends from the queue, and while the card is open the update page not yet pressed
   * offers the updates the world has, none where every one is done, which leaves the card where it was its only page, and one again
   * where an update comes back. A page pressed is its press's: its rows stay what it sent.
   */
  update(world: FeatureWorld): void {
    const before = this.#moved(this.#world);
    const source = this.#world.held.kept !== world.held.kept;
    this.#world = world;
    const at = this.#pages.findIndex((page) => page.kind === "update");
    const offered = this.#pages[at];
    const own = offered !== undefined && (this.#sent.has(at) || this.#pressed.has(at));
    // Before any press, a bundle's page offers what the world still lacks: a member installed by another road leaves it, and a page left
    // with nothing goes, as the update page follows the updates.
    const was = this.#pages.filter((page) => page.kind === "gain");
    const gains = this.#sent.size + this.#pressed.size > 0 ? was : was.flatMap((page): FeaturePage[] => {
      const gained = page.gained.filter((plugin) => !installed(world.held, plugin));
      return gained.length + page.dropped.length === 0 ? [] : [{ ...page, gained }];
    });
    const fewer = gains.map((page) => ids(page.kind === "gain" ? page.gained : [])).join("|") !== was.map((page) => ids(page.kind === "gain" ? page.gained : [])).join("|");
    if (fewer || (!own && ids(offered?.kind === "update" ? offered.plugins : []) !== ids(world.updates))) {
      // The update page stands between the bundles' pages and the last page; the page in view stays in view where it is still drawn,
      // and a dot holding the keyboard keeps it at its page's new place, or gives it to the dot of the page in view where its page went.
      const shown = this.#pages[this.#at];
      const dot = /^fd dot (\d+)$/.exec(this.#held() ?? "");
      const focused = dot === null ? undefined : this.#pages[Number(dot[1])];
      const last = this.#pages.filter((page) => page.kind === "try");
      this.#pages = [...gains, ...(world.updates.length === 0 ? [] : [{ kind: "update", plugins: world.updates } as const]), ...last];
      if (this.#pages.length === 0) { this.#leave(""); return; }
      this.#at = shown?.kind === "try" ? this.#pages.length - 1 : Math.min(this.#at, this.#pages.length - 1);
      // The update page is made anew from each offer: there is one at most, so it is the same page by its kind.
      const kept = focused?.kind === "update" ? this.#pages.findIndex((page) => page.kind === "update") : focused === undefined ? -1 : this.#pages.indexOf(focused);
      this.#draw(true, dot === null ? undefined : `fd dot ${kept >= 0 ? kept : this.#at}`);
      return;
    }
    // The list turning to or from the one the platform kept changes the update page's title: a count, or none.
    if ((this.#sent.size > 0 && this.#moved(world) !== before) || (source && !own && offered !== undefined)) this.#draw(true);
  }

  /** Where the queue stands cannot be read: no row says it waits or runs, and each is what the card last knew it to be without. */
  still(): void { this.update({ ...this.#world, rows: [], sending: false }); }

  /** What a sent row's end reads: the queue's rows, and what is installed at which version. */
  #moved(world: FeatureWorld): string {
    return JSON.stringify([world.sending, world.rows.map((row) => [row.act, row.plugin.id, row.stands]), world.held.packages.map((one) => [one.source, one.version])]);
  }

  #say(key: Parameters<Say>[0], values?: Parameters<Say>[1]): string { return this.ports.say(key, values); }

  /** The address of the card's control that holds the keyboard; none where the keyboard is outside the card. */
  #held(): string | undefined {
    const active = document.activeElement;
    return active !== null && this.#card.contains(active) ? active.closest("[data-focus]")?.getAttribute("data-focus") ?? undefined : undefined;
  }

  /**
   * `keep`: the keyboard stays on the control it was on, or on `to`; where the drawing has no such control, on the close. A keyboard
   * outside the card stays where it is.
   */
  #draw(keep = false, to?: string): void {
    const held = keep ? this.#held() : undefined;
    const focus = held === undefined ? undefined : to ?? held;
    hideTipWithin(this.#card);
    const total = this.#pages.length;
    const close = tip(h("button", { type: "button", class: "sw-close fd-close", "data-focus": "fd close", "aria-label": this.#say("sw.closeSheet"), onclick: () => this.#leave("") }, icon(CLOSE)), this.#say("sw.closeSheet"), { at: "above" });
    const dots = total < 2 ? undefined : h("div", { class: "fd-dots" }, ...this.#pages.map((_, n) =>
      h("button", { type: "button", class: "fd-dot", "data-focus": `fd dot ${n}`, "aria-label": this.#say("fd.goTo", { n: n + 1 }), "aria-current": n === this.#at ? "page" : undefined, onclick: () => this.#turn(n, `fd dot ${n}`) },
        n === this.#at ? h("span", { class: "fd-fill", "aria-hidden": "true" }) : undefined)));
    const film = this.#filmPage();
    const front = film !== undefined && film.n === this.#at;
    const pages = [...this.#pages.flatMap((page, n) => (n === film?.n ? [] : [this.#page(page, n)])), ...(film === undefined ? [] : [this.#standIn()])];
    this.#card.setAttribute("aria-labelledby", `fd-title-${this.#at}`);
    this.#card.dataset["front"] = front ? "film" : "page";
    const said = h("span", { class: "ir-said oc-said", role: "status" });
    // The film's page stands beside the pages' one-size stack, so the card stretches to its height while it is in front, and it is never
    // moved.
    // The page in front drawn again keeps its list where the seller scrolled it; the browser holds it to what is left of a shorter one.
    const scrolled = this.#drawnAt === this.#at ? this.#frontBox()?.scrollTop : undefined;
    for (const child of [...this.#card.children]) if (child !== film?.page) child.remove();
    this.#card.prepend(...[h("div", { class: "fd-top" }, close), dots, h("div", { class: "fd-pages", hidden: front }, ...pages)].filter((one): one is HTMLDivElement => one !== undefined));
    if (film !== undefined && !film.page.isConnected) this.#card.append(film.page);
    this.#card.append(this.#foot(said));
    const box = this.#frontBox();
    if (scrolled !== undefined && box !== undefined) box.scrollTop = scrolled;
    this.#drawnAt = this.#at;
    this.#placeDots();
    if (focus !== undefined) (placed(this.#card, focus) ?? placed(this.#card, "fd close"))?.focus({ preventScroll: true });
    setTimeout(() => this.#fit());
  }

  #frontBox(): HTMLElement | undefined {
    return this.#card.querySelector<HTMLElement>('.fd-pages > .fd-page:not([aria-hidden="true"]) .ir-box') ?? undefined;
  }

  /**
   * The last page where its plugin has a film and the card can draw one: the film in the cover's place at the card's width and the frame's
   * ratio, the plugin's name and its sentences under it, as the stack's page draws them; drawn again round the film, which plays on.
   */
  #filmPage(): { readonly n: number; readonly page: HTMLElement } | undefined {
    const n = this.#pages.findIndex((page) => page.kind === "try");
    const page = this.#pages[n];
    if (page?.kind !== "try" || this.ports.film === undefined || !hasFilm(page.plugin)) return undefined;
    if (this.#film?.plugin !== page.plugin.id) {
      this.#film?.frame.stop();
      const frame = this.ports.film(page.plugin);
      const reel = h("div", { class: "fd-cover fd-reel", "aria-hidden": "true" }, frame.element);
      // A press on the film lands on its box, which keeps the keyboard where it was, as a press on a picture leaves the caret in the box.
      reel.addEventListener("mousedown", (event) => event.preventDefault());
      this.#film?.page.remove();
      this.#film = { plugin: page.plugin.id, frame, reel, page: h("section", { class: "fd-page fd-film-page" }, reel) };
    }
    const current = n === this.#at;
    const shell = this.#film.page;
    shell.hidden = !current;
    shell.inert = !current;
    if (current) shell.removeAttribute("aria-hidden"); else shell.setAttribute("aria-hidden", "true");
    const drawn = this.#page(page, n);
    // The reel stays where it stands: a frame taken out of the document, even for a moment, loads its film again from the start.
    for (const child of [...shell.children]) if (child !== this.#film.reel) child.remove();
    shell.append(...[...drawn.children].filter((child) => !child.classList.contains("fd-cover")));
    return { n, page: shell };
  }

  /**
   * Where the film's page leaves the stack, a page of sentences in the row form, at the most a card shows, stands in it unseen: the
   * pages keep the one size they had with that page among them.
   */
  #standIn(): HTMLElement {
    const row = (): HTMLElement => h("li", {}, h("span", { class: "fd-try" }, h("span", { class: "fd-try-mark" }, "›"), h("span", { class: "fd-try-words" }, "\u00a0")));
    return h("section", { class: "fd-stand", inert: true, "aria-hidden": "true" },
      h("div", { class: "fd-cover" }),
      h("div", { class: "fd-phead" }, h("p", { class: "dialog-title fd-title" }, h("span", { class: "fd-nameline" }, h("strong", { class: "fd-bundle" }, "\u00a0")))),
      h("div", { class: "fd-body" }, h("div", { class: "ir-box" }, h("ul", { class: "pl-list pl-rows ir-rows" }, ...Array.from({ length: MOST }, row)))));
  }

  /** Over a film the dots stand in the band under it, their middle as far over the band's foot as on every other page. */
  #placeDots(): void {
    const dots = this.#card.querySelector<HTMLElement>(":scope > .fd-dots");
    if (dots === null) return;
    const reel = this.#card.dataset["front"] === "film" ? this.#film?.reel : undefined;
    dots.style.top = reel === undefined ? "" : `${reel.offsetTop + reel.offsetHeight - Number.parseFloat(getComputedStyle(reel).paddingBottom || "0") / 2}px`;
  }

  /** A list that scrolls is a stop of its own, named by its page's title, so the keyboard can scroll it. */
  #fit(): void {
    this.#card.querySelectorAll<HTMLElement>(".fd-page").forEach((page, n) => {
      const box = page.querySelector<HTMLElement>(".ir-box");
      if (box === null) return;
      if (n === this.#at && box.scrollHeight > box.clientHeight + 1) {
        box.tabIndex = 0; box.setAttribute("role", "group"); box.setAttribute("aria-label", page.querySelector(".fd-title")?.textContent?.trim() ?? "");
      } else { box.removeAttribute("tabindex"); box.removeAttribute("role"); box.removeAttribute("aria-label"); }
    });
  }

  #page(page: FeaturePage, n: number): HTMLElement {
    const current = n === this.#at;
    const position = this.#pages.length > 1 ? h("span", { class: "oc-said" }, `${this.#say("fd.page", { n: n + 1, total: this.#pages.length })} `) : undefined;
    const title = page.kind === "try"
      ? h("p", { class: "dialog-title fd-title", id: `fd-title-${n}` }, position, h("span", { class: "fd-nameline" }, h("a", { class: "fd-bundle", href: href.item(page.plugin), "data-focus": "fd name", tabindex: current ? undefined : "-1" }, h("strong", {}, this.#world.name(page.plugin))), isThird(page.plugin) && thirdMark(this.ports.say)))
      : page.kind === "gain"
      ? h("p", { class: "dialog-title fd-title", id: `fd-title-${n}` }, position, h("a", { class: "fd-bundle", href: href.item(page.bundle), tabindex: current ? undefined : "-1" }, h("strong", {}, this.#world.name(page.bundle))), page.dropped.length === 0 && h("small", { class: "quiet fd-fresh" }, this.#say("fd.fresh")))
      : h("p", { class: "dialog-title fd-title", id: `fd-title-${n}` }, position, h("span", { class: "fd-bundle" }, h("strong", {}, page.plugins.length > 1 && this.#world.held.kept !== true ? this.#say("pl.updatesLine", { count: page.plugins.length }) : this.#say("pl.updateHere"))));
    const cover = page.kind === "try" ? [this.#world.tile(page.plugin)]
      : page.kind === "gain"
      ? [this.#world.tile(page.bundle),
        ...(page.gained.length === 0 ? [] : [h("span", { class: "fd-plus" }, rowIcon("plus")), ...page.gained.slice(0, page.dropped.length === 0 ? MOST - 1 : 1).map((plugin) => this.#world.tile(plugin))]),
        ...(page.dropped.length === 0 ? [] : [h("span", { class: "fd-plus" }, rowIcon("minus")), ...page.dropped.slice(0, page.gained.length === 0 ? MOST - 1 : 1).map((plugin) => this.#world.tile(plugin))])]
      : page.plugins.slice(0, MOST).map((plugin) => this.#world.tile(plugin));
    const rows = tiedRows(page.kind === "gain" ? [...this.#gainRows(page, n), ...this.#dropRows(page, n).map((row) => [row] as const)] : (page.kind === "try" ? this.#tryRows(page, current) : this.#updateRows(page, n)).map((row) => [row] as const), " ir-rows");
    // A plugin with a film and no sentence has no box under its film.
    const box = page.kind === "try" && (page.plugin.box?.prompts ?? []).length === 0 ? undefined : h("div", { class: "ir-box" }, rows);
    return h("section", { class: "fd-page", inert: !current, "aria-hidden": current ? undefined : "true" },
      h("div", { class: "fd-cover", "aria-hidden": "true" }, ...cover),
      h("div", { class: "fd-phead" }, title),
      h("div", { class: "fd-body" }, box));
  }

  #offOf(n: number): Set<string> {
    let off = this.#off.get(n);
    if (off === undefined) { off = new Set(); this.#off.set(n, off); }
    return off;
  }

  #keepOf(n: number): Set<string> {
    let keep = this.#keep.get(n);
    if (keep === undefined) { keep = new Set(); this.#keep.set(n, keep); }
    return keep;
  }

  /** What the press removes: each dropped plugin left off that nothing staying requires. */
  #leaving(page: Extract<FeaturePage, { kind: "gain" }>, n: number): ReadonlySet<string> {
    const keep = this.#keepOf(n);
    const leaving = new Set(page.dropped.filter((plugin) => !keep.has(plugin.id)).map((plugin) => plugin.id));
    for (let again = true; again;) {
      again = false;
      for (const plugin of page.dropped) if (leaving.has(plugin.id) && keepersOf(this.#world.held, plugin, leaving).length > 0) { leaving.delete(plugin.id); again = true; }
    }
    return leaving;
  }

  /** What a bundle's page removes: nothing once sent. */
  #drops(n: number): readonly Plugin[] {
    const page = this.#pages[n]!;
    if (this.#sent.has(n) || page.kind !== "gain") return [];
    const leaving = this.#leaving(page, n);
    return page.dropped.filter((plugin) => leaving.has(plugin.id));
  }

  /**
   * The plan the Plugins page sends for a bundle's page, drawn as it is sent: its roots are the offered members left on, every other
   * plugin the bundle would bring switched off, so what one of those needs comes only where a member left on needs it too.
   */
  #planOf(page: Extract<FeaturePage, { kind: "gain" }>, n: number) {
    const off = this.#offOf(n);
    const roots = new Set(page.gained.filter((plugin) => !off.has(plugin.id)).map((plugin) => plugin.id));
    const flips = installsWith(this.#world.held, membersOf(this.#world.held, page.bundle)).filter((plugin) => !roots.has(plugin.id) && !installed(this.#world.held, plugin)).map((plugin) => plugin.id);
    return { off: flips, plan: installPlan(this.#world.held, page.bundle, new Set(flips)) };
  }

  /**
   * The rows the plan selects, every one in its order: each offered member, and what a member left on brings that the seller lacks, held
   * on. Once sent, the page draws what its press sent.
   */
  #gainRows(page: Extract<FeaturePage, { kind: "gain" }>, n: number): readonly (readonly [HTMLElement, (Plugin | undefined)?])[] {
    const { plan } = this.#planOf(page, n);
    const gained = new Set(page.gained.map((plugin) => plugin.id));
    const sent = this.#sent.get(n)?.plugins;
    // A member installed already has no row on this card, so nothing it brings is drawn under it.
    const drawn = (row: InstallRow): boolean => (sent === undefined ? gained.has(row.plugin.id) || (row.on && row.role !== "held") : sent.has(row.plugin.id));
    const heads = new Set(plan.rows.filter((row) => row.head === undefined && drawn(row)).map((row) => row.plugin.id));
    const rows = plan.rows.filter((row) => drawn(row) && (row.head === undefined || heads.has(row.head.id)));
    // The plan's own walk, the install card's: each offered member, and straight under it, tied, what it needs, under each that does.
    const before = new Set<string>();
    return rows.map((row) => {
      const again = before.has(row.plugin.id);
      before.add(row.plugin.id);
      return [this.#row(n, row.plugin, "install", row.role === "locked" ? row.users.map((user) => this.#world.name(user)) : [], row.head, again), row.head];
    });
  }

  /**
   * The dropped plugins, after what the bundle gained, each its row with its switch off, so the press removes it; on, it stays as a plugin
   * of the seller's own. One a plugin kept on requires is held on, marked and said by what keeps it. Once sent, the page draws what it removed.
   */
  #dropRows(page: Extract<FeaturePage, { kind: "gain" }>, n: number): readonly HTMLElement[] {
    const sent = this.#sent.get(n);
    if (sent !== undefined) return page.dropped.filter((plugin) => sent.removed?.has(plugin.id) === true).map((plugin) => this.#dropRow(n, plugin, []));
    const leaving = this.#leaving(page, n);
    const keep = this.#keepOf(n);
    return page.dropped.map((plugin) => this.#dropRow(n, plugin, leaving.has(plugin.id) || keep.has(plugin.id) ? [] : keepersOf(this.#world.held, plugin, leaving).map((one) => this.#world.name(one))));
  }

  /**
   * A dropped row, its switch named as the remove card names the same one. Left off, a source's saved key goes with it, so its line says
   * so, as the remove card does; removed, it says so in words, as a removal has no queue to wait in.
   */
  #dropRow(n: number, plugin: Plugin, keepers: readonly string[]): HTMLElement {
    const focus = `fd ${n} ${plugin.id}`;
    const held = keepers.length > 0;
    const head = this.#world.head(plugin, `${focus} link`);
    if (n !== this.#at) head.name.querySelectorAll("a").forEach((link) => link.setAttribute("tabindex", "-1"));
    const removed = this.#sent.get(n)?.removed?.has(plugin.id) === true;
    if (held) head.name.append(usedByMark({ say: this.ports.say, language: this.ports.language() }, keepers, "above"));
    const keep = this.#keepOf(n);
    let end: HTMLElement;
    if (removed) end = h("span", { class: "pl-q-state fd-removed" }, this.#say("pl.mp.removed"));
    else {
      const control = switchButton({ label: this.#say("pl.c.keep", { name: this.#world.name(plugin) }), on: held || keep.has(plugin.id),
        turn: (on) => { if (on) keep.add(plugin.id); else keep.delete(plugin.id); this.#draw(true); }, ...(held ? { refuse: () => this.#refuse(focus) } : {}) });
      control.element.setAttribute("data-focus", focus);
      end = control.element;
    }
    const out = !held && (removed || !keep.has(plugin.id));
    const key = !held && !removed && !keep.has(plugin.id) && keyHeld(this.#world.held, plugin);
    return cardRow({ ...head, line: held ? this.#say("pl.c.stillUsed", { names: this.#world.list(keepers) }) : key ? this.#say("pl.c.stopKey") : head.line ?? "" }, [], end, out ? ["fd-out"] : []);
  }

  /**
   * The plugin's first three sentences, main's Try it presses: one goes into the message box, unsent, and the card stays with the others
   * until the next message goes or its close is pressed. The rest are on the plugin's own page, which 查看详情 opens.
   */
  #tryRows(page: Extract<FeaturePage, { kind: "try" }>, current: boolean): readonly HTMLElement[] {
    return (page.plugin.box?.prompts ?? []).slice(0, MOST).map((prompt, which) => {
      const sentence = this.#world.words(prompt.about);
      return h("li", {}, h("button", { type: "button", class: "fd-try", "data-focus": `fd try ${which}`, tabindex: current ? undefined : "-1",
        onclick: () => { this.#world.ask(sentence); this.#tried = true; } }, h("span", { class: "fd-try-mark", "aria-hidden": "true" }, "›"), h("span", { class: "fd-try-words" }, sentence)));
    });
  }

  #updateRows(page: Extract<FeaturePage, { kind: "update" }>, n: number): readonly HTMLElement[] {
    return page.plugins.map((plugin) => this.#row(n, plugin, "update", []));
  }

  /** A row: `users` are the plugins left on that cannot work without it, so it is held on, marked and said by them. */
  /** `under`: the plugin a needed row is drawn beneath, which names its place; `again`: a second drawing, whose state is not said aloud. */
  #row(n: number, plugin: Plugin, act: "install" | "update", users: readonly string[], under?: Plugin, again = false): HTMLElement {
    const focus = under === undefined ? `fd ${n} ${plugin.id}` : `fd ${n} ${plugin.id} under ${under.id}`;
    const held = users.length > 0;
    const head = this.#world.head(plugin, `${focus} link`);
    if (n !== this.#at) head.name.querySelectorAll("a").forEach((link) => link.setAttribute("tabindex", "-1"));
    const sent = this.#sent.get(n)?.plugins.has(plugin.id) === true;
    if (held && !sent) head.name.append(usedByMark({ say: this.ports.say, language: this.ports.language() }, users, "above"));
    const line = held ? this.#say("pl.c.comesWith", { names: this.#world.list(users) }) : act === "update" ? undefined : head.line;
    const versions = act === "update" ? this.#versions(plugin) : undefined;
    const end = document.createDocumentFragment();
    end.append(...this.#end(n, plugin, act, held, focus, again).filter((one): one is Node | string => one !== undefined && one !== false));
    const out = !held && !sent && this.#offOf(n).has(plugin.id);
    const row = cardRow({ ...head, line: line ?? "" }, [], end, [...(out ? ["fd-out"] : []), ...(held ? ["pl-why"] : [])]);
    const versionLine = row.querySelector<HTMLElement>(".pl-row-line");
    if (versions !== undefined && versionLine !== null) fill(versionLine, ...versions);
    // A needed row's switch bears its plugin's name, as each of its drawings does: its line, who needs it, tells a reader which one.
    const control = row.querySelector<HTMLElement>('[role="switch"]');
    if (held && versionLine !== null && control !== null) { versionLine.id = `fd-why-${(lines += 1)}`; control.setAttribute("aria-describedby", versionLine.id); }
    return row;
  }

  #versions(plugin: Plugin): readonly Child[] {
    const from = packageOf(this.#world.held, plugin)?.version ?? "";
    const to = newerOf(this.#world.held, plugin) ?? "";
    return [h("bdi", {}, from), h("span", { "aria-hidden": "true" }, " → "), h("span", { class: "oc-said" }, this.#say("sw.to")), h("bdi", {}, to)];
  }

  #end(n: number, plugin: Plugin, act: "install" | "update", held: boolean, focus: string, again = false): readonly Child[] {
    const sent = this.#sent.get(n);
    if (sent?.plugins.has(plugin.id) === true) {
      const row = this.#world.rows.find((one) => one.act === act && one.plugin.id === plugin.id) ?? (act === "install" ? installRow(this.#world.rows, plugin) : undefined);
      if (row !== undefined && row.stands !== "failed") {
        const running = row.stands === "running";
        const cancel = iconAct("close", this.#say(act === "install" ? "pl.q.cancelInstall" : "pl.q.cancelUpdate", { name: this.#world.name(plugin) }), () => void this.#world.cancel(row), { off: running, focus: `${focus} cancel`, at: "beside" });
        return [h("span", { class: "pl-q-state", role: running && !again ? "status" : undefined }, h("span", { class: running ? "pl-spin" : "pl-spin pl-still", "aria-hidden": "true" }), h("span", { class: "pl-q-state-word" }, standsWords(this.ports.say, row))), cancel];
      }
      const done = act === "install" ? installed(this.#world.held, plugin) : newerOf(this.#world.held, plugin) === undefined;
      if (done) return [tip(h("span", { class: "pl-done-mark", role: "img", "aria-label": this.#say("pl.installedName", { name: this.#world.name(plugin) }) }, "✓"), this.#say("pl.installedName", { name: this.#world.name(plugin) }))];
      if (row === undefined && act === "update" && this.#world.sending) return [h("span", { class: "pl-q-state" }, h("span", { class: "pl-spin pl-still", "aria-hidden": "true" }), h("span", { class: "pl-q-state-word" }, this.#say("pl.q.turnUpdate")))];
    }
    const off = this.#offOf(n);
    const control = switchButton({
      label: this.#world.name(plugin), on: held || !off.has(plugin.id),
      turn: (on) => { if (on) off.delete(plugin.id); else off.add(plugin.id); this.#draw(true); },
      ...(held ? { refuse: () => this.#refuse(focus) } : {}),
    });
    control.element.setAttribute("data-focus", focus);
    return [control.element];
  }

  /** A row a switched-on plugin needs holds: its line already says why, and the card says it again to a screen reader. */
  #refuse(focus: string): void {
    const line = placed(this.#card, focus)?.closest("li")?.querySelector(".pl-row-line")?.textContent ?? "";
    const said = this.#card.querySelector<HTMLElement>(".ir-said");
    if (said !== null) { said.textContent = ""; setTimeout(() => { said.textContent = line; }, 50); }
  }

  /** What a page's act sends: a bundle's plan, or each update row on; nothing once sent. */
  #todo(n: number): readonly Plugin[] {
    const page = this.#pages[n]!;
    if (this.#sent.has(n) || page.kind === "try") return [];
    if (page.kind === "gain") return this.#planOf(page, n).plan.todo;
    const off = this.#offOf(n);
    return page.plugins.filter((plugin) => !off.has(plugin.id));
  }

  #foot(said: HTMLElement): HTMLElement {
    const page = this.#pages[this.#at]!;
    const todo = this.#todo(this.#at);
    const drops = this.#drops(this.#at);
    // The key says what the press does: 安装 where it only installs, 移除 where it only removes, 确认 where it does both.
    const act = page.kind === "update" ? "pl.update" : drops.length === 0 ? "pl.install" : todo.length === 0 ? "pl.c.remove" : "seats.confirmDrop";
    const main = page.kind === "try"
      ? h("a", { class: "f-btn primary fd-details", href: href.item(page.plugin), "data-focus": "fd main", onclick: () => this.#leave("", false) }, this.#say("fd.details"))
      : todo.length + drops.length === 0 ? undefined : turning(h("button", { type: "button", class: "f-btn primary", "data-focus": "fd main",
      onclick: (event: Event) => { if ((event.currentTarget as HTMLElement).getAttribute("aria-disabled") !== "true") void this.#act(); } }, h("span", { class: "f-word" }, this.#say(act))), this.#pressed.has(this.#at));
    return h("div", { class: "dialog-acts oc-foot fd-foot" }, said,
      h("button", { type: "button", class: "f-btn", "data-focus": "fd skip", onclick: () => this.#onward(this.#say("form.skipped"), "") }, this.#say("dialog.skip")), main);
  }

  /**
   * 安装 or 更新 sends the page's plan and waits for the platform's answer; a bundle's page removes what it drops first, then installs.
   * Admitted, the page is sent and the card goes on, saying what the queue does with it, or what was removed where nothing waits; refused, the page is the latest offer's again, kept as it was where that offer has not changed, says it
   * was not installed or updated, and marks nothing shown.
   */
  async #act(): Promise<void> {
    const n = this.#at;
    const page = this.#pages[n]!;
    if (page.kind === "try") return;
    const primary = (): HTMLButtonElement | null => this.#card.querySelector<HTMLButtonElement>(".fd-foot .f-btn.primary");
    this.#pressed.add(n);
    turning(primary(), true);
    const plugins = this.#todo(n);
    const removing = this.#drops(n);
    // The dropped plugins the press leaves are kept in each removal's plan, so none goes as what only a removed one needed.
    const removed = removing.length === 0 || await this.#world.remove(removing, new Set(page.kind === "gain" ? page.dropped.filter((plugin) => !removing.includes(plugin)).map((plugin) => plugin.id) : []));
    const admitted = !removed ? false : page.kind === "gain"
      ? plugins.length === 0 || await (({ off, plan }) => this.#world.install(page.bundle, off, plan.buying.map((plugin) => plugin.id)))(this.#planOf(page, n))
      : await this.#world.update(plugins);
    const names = this.#world.list(removing.map((plugin) => this.#world.name(plugin)));
    this.#pressed.delete(n);
    // Refused, the page is the offer's again, the one last read; where that offer is the page's still, the primary drawn now is let go,
    // the one pressed where it still stands, so the focus stays on it.
    if (!admitted) {
      const pages = this.#pages;
      this.update(this.#world);
      if (this.#pages === pages && this.#at === n) turning(primary(), false);
      this.#told.tell(!removed ? this.#say("pl.fail.remove", { name: names }) : page.kind === "gain" ? this.#say("pl.fail.install", { name: this.#world.name(page.bundle) }) : this.#say("pl.fail.updateHere"));
      return;
    }
    this.#sent.set(n, { act: page.kind === "gain" ? "install" : "update", plugins: new Set(plugins.map((plugin) => plugin.id)), removed: new Set(removing.map((plugin) => plugin.id)) });
    // The world here was read before the press: until the next one, the rows sent wait for their turn.
    if (page.kind === "update") this.#world = { ...this.#world, sending: true };
    const said = plugins.length > 0 ? this.#say("pl.q.added") : this.#say("pl.toastRemoved", { name: names });
    if (n === this.#at) { this.#onward(said, said); return; }
    // The seller turned to another page while the write was out: the answer marks the page pressed and draws its rows, and the page in view stays.
    this.#mark(n);
    this.#told.tell(said);
    this.#draw(true);
  }

  /** 安装, 更新 and 跳过 go on to the next page; on the last one the card leaves, saying what the last press did. */
  #onward(last: string, between: string): void {
    this.#mark(this.#at);
    if (this.#at + 1 >= this.#pages.length) { this.#leave(last); return; }
    if (between !== "") this.#told.tell(between);
    const next = this.#pages[this.#at + 1]!;
    this.#turn(this.#at + 1, between === "" || (next.kind !== "try" && this.#todo(this.#at + 1).length + this.#drops(this.#at + 1).length === 0) ? "fd skip" : "fd main");
  }

  /**
   * The page turns and the chat stays where it was scrolled: the keyboard lands where it was meant to if that is wholly in view, else on
   * the page's dot, else on the close.
   */
  #turn(n: number, focus: string): void {
    const from = this.#fill()?.getBoundingClientRect().left;
    const tall = this.#card.getBoundingClientRect().height;
    const running = this.#stretching;
    this.#stretching = undefined;
    running?.cancel();
    // Held at the height it had while it is drawn again, so a chat at its foot is not cut short before the stretch begins.
    this.#card.style.height = `${tall}px`;
    this.#at = n;
    this.#draw();
    this.#stretch(tall);
    const lands = [placed(this.#card, focus), this.#dot() ?? undefined].find((one) => one !== undefined && this.#seen(one)) ?? placed(this.#card, "fd close");
    lands?.focus({ preventScroll: true });
    this.#slide(from);
  }

  /** Wholly inside the chat's view and above the fade at its foot, which is as tall as the stream's own foot; outside a chat, the window's. */
  #seen(one: HTMLElement): boolean {
    const view = this.element.closest(".scroller")?.getBoundingClientRect();
    const fade = view === undefined ? 0 : Number.parseFloat(getComputedStyle(this.element.closest(".stream") ?? this.element).paddingBottom) || 0;
    const at = one.getBoundingClientRect();
    return at.top >= Math.max(view?.top ?? 0, 0) && at.bottom <= Math.min(view?.bottom ?? innerHeight, innerHeight) - fade;
  }

  #dot(): HTMLElement | null { return this.#card.querySelector<HTMLElement>('.fd-dot[aria-current="page"]'); }
  #fill(): HTMLElement | null { return this.#card.querySelector<HTMLElement>(".fd-fill"); }

  /**
   * The fill slides from the page left to the page turned to, past the dots between, in the theme's travel and its curve; every ring
   * stays where it is, the one turned to empty until the fill reaches it. Under reduced motion the fill is simply there.
   */
  #slide(from: number | undefined): void {
    const fill = this.#fill();
    if (from === undefined || fill === null || typeof fill.animate !== "function" || globalThis.matchMedia?.(REDUCED).matches === true) return;
    const by = from - fill.getBoundingClientRect().left;
    if (by === 0) return;
    const style = getComputedStyle(this.#card);
    fill.animate([{ transform: `translateX(${by}px)` }, { transform: "none" }],
      { duration: Number.parseFloat(style.getPropertyValue("--motion-travel")), easing: style.getPropertyValue("--ease").trim() });
  }

  /**
   * The card stretches from the height it had to the page turned to, in the travel and curve of the fill, its foot keeping to the card's
   * lower edge; between the pages of the stack the height is one and nothing moves. Under reduced motion it is simply there.
   */
  #stretch(from: number): void {
    const card = this.#card;
    const top = card.getBoundingClientRect().top;
    const to = Math.max(...[...card.children].map((one) => (one instanceof HTMLElement && getComputedStyle(one).position !== "absolute" ? one.getBoundingClientRect().bottom + Number.parseFloat(getComputedStyle(one).marginBottom) : top)))
      - top + card.offsetHeight - card.clientHeight - card.clientTop;
    const release = (): void => { this.#stretching = undefined; card.classList.remove("fd-stretching"); card.style.removeProperty("height"); };
    if (!(Math.abs(to - from) >= 0.5) || typeof card.animate !== "function" || globalThis.matchMedia?.(REDUCED).matches === true) { release(); return; }
    const style = getComputedStyle(card);
    card.classList.add("fd-stretching");
    const stretching = card.animate([{ height: `${from}px` }, { height: `${to}px` }],
      { duration: Number.parseFloat(style.getPropertyValue("--motion-travel")), easing: style.getPropertyValue("--ease").trim(), fill: "forwards" });
    const done = (): void => { if (this.#stretching !== stretching) return; release(); stretching.cancel(); };
    stretching.onfinish = done;
    stretching.oncancel = done;
    this.#stretching = stretching;
  }

  /** A bundle's page left by its press, 跳过 or the close marks its members shown and what it dropped no longer its own. */
  #mark(n: number): void {
    const page = this.#pages[n];
    if (page?.kind !== "gain" || this.#left.has(n)) return;
    this.#left.add(n);
    void this.#world.shown(page.bundle);
  }

  /** `toBox` false: the press that ends the card puts the keyboard where it goes itself, the message box or the plugin's page. */
  #leave(words: string, toBox = true): void {
    this.#mark(this.#at);
    const focused = toBox && this.#card.contains(document.activeElement);
    this.#aside();
    if (words !== "") this.#told.tell(words);
    this.ports.left(focused);
  }

  get open(): boolean { return this.#card.parentElement !== null; }

  /** Escape closes the card as its close does. */
  close(): void { if (this.open) this.#leave(""); }

  #aside(): void {
    this.#film?.frame.stop();
    hideTipWithin(this.#card);
    this.#card.remove();
  }

  /** A sentence pressed into the message box: the message that goes next puts the card away, as its close does. */
  #tried = false;
  /** A message went: the card leaves the chat to it. With no sentence of its own pressed nothing is kept, and the next load shows it as before. */
  sent(): void { if (this.#tried) this.close(); else this.#aside(); }
}
