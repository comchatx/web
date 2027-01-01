import { drawMark } from "./mark-shapes.js";
import { LentCards, type Lent } from "./lent-cards.js";
import { readDrawnMark } from "../shared/drawn-mark.js";
import { BOARD_PART, BOARD_READ_MAX_BYTES, BOARD_TAB, boardFilePath, COMMAND_NAME, COMMAND_TEXT_MAX, ENTRY_MAX_BYTES, PAGE_FILE, PERSON, treeFilePath, type BoardChange, type BoardFileRow, type PageMaker } from "../shared/board.js";
import { addressBox, addressWho } from "./board-address.js";
import { BoardRefused, type BoardPageRead, type OpenedFileBody } from "./backend.js";
import { h, svg } from "./dom.js";
import { tip } from "./forms.js";
import { pageFileBox } from "./board-files.js";
import type { FileNames } from "./paths.js";
import type { BoxFilesAsk, BoxFilesDrawn } from "./box-files.js";
import { renderMarkdown } from "./markdown.js";
import type { StringKey } from "./strings.js";

/** A page still on its way after this long says so: the prototype's moment. */
/** The npm name of a page's package, none for a page cx wrote. */
const makerPackage = (maker: PageMaker): string | undefined => (maker.kind === "cx" ? undefined : maker.kind === "ours" ? maker.package : maker.name);
export const LOADING_AFTER_MS = 400;
/** A page that has not come after this long did not load. */
export const FAILED_AFTER_MS = 15_000;
/** How long after a refused read of a page it is read again, until the page did not load: a computer just on, or a connection back, answers soon. */
export const ASK_AGAIN_MS = 2_000;
/** The longest sentence a page drafts or sends. */
export const SAID_MAX = 2_000;
/** The most a page's quote holds in UTF-8 bytes, what a card's own read holds (`ENTRY_MAX_BYTES`): a whole card's text, or an excerpt with its card's title. */
export const QUOTE_MAX_BYTES = ENTRY_MAX_BYTES;
/** The longest a page may have an answer held before it goes to cx. */
const HOLD_MAX_MS = 30_000;
/** The longest words a page gives with its number, and the longest name it gives what changed. */
export const WORDS_MAX = 80;
/** The largest number a page puts on the board's icon. */
export const COUNT_MAX = 99_999;
/** Where the second site serves the page proxy. */
export const PROXY_PATH = "/frame";
/** The theme's values cx's figure reads (`cx.js`), handed with the figure to every page: its line, its two colours and their shades, its pencil, chalk and paper. */
export const FIGURE_VALUES: readonly string[] = Object.freeze([
  "--cx-line", "--cx-forest", "--cx-forest-shade", "--cx-sand", "--cx-sand-shade", "--cx-sand-light", "--cx-chalk", "--cx-paper",
]);
/** The theme's values the film frame and a plugin's film read beside the kit's (`film/frame.css`). */
export const FILM_VALUES: readonly string[] = Object.freeze(["--radius-large", "--frame", "--frame-line", "--bad-wash", "--scrim"]);
/**
 * The theme's values a page is given: the custom properties the ready-made elements read (the board package's `kit/theme.json`), with
 * `--settled` beside `--warn` where the kit does not name it yet, the five the film frame and its films read beside those (`film/frame.css`),
 * then the figure's, each the app's own token of the same name. A page that reads none of them is drawn as it stands.
 */
export const THEME_VALUES: readonly string[] = Object.freeze([
  "--ground", "--raised", "--wash", "--held", "--hover", "--line", "--edge", "--ink", "--quiet", "--act", "--act-ink", "--act-hover", "--act-wash",
  "--bad", "--warn", "--settled", "--live", "--live-edge", "--float-edge", "--float-shadow", "--float-hover", "--font-ui", "--font-mono", "--size-caption", "--size-small",
  "--size-body", "--size-lead", "--size-title", "--size-display", "--leading-body", "--leading-small", "--leading-tight", "--leading-glyph",
  "--weight-regular", "--weight-strong", "--space-1", "--space-2", "--space-3", "--space-4", "--space-5", "--space-6", "--space-7",
  "--space-8", "--radius-small", "--radius", "--radius-round", ...FILM_VALUES, ...FIGURE_VALUES,
]);

/**
 * What a page may ask of the board around it, each for the tab whose page asks: a sentence in the message box, a
 * message sent, its own tab's files listed, read and written, one named file of another tab of the board read, a number on the board's
 * icon, its board shown, another tab shown at a card, and a file handed to the seller. The frame checks each ask's shape; what the board does with it is the app's. `pressed` is the seller taking what the page shows:
 * a press in it, or the keyboard going into it. A text drawn as cx's answers are is the frame's own to answer.
 */
/** A part of a tab's rows for a page's `rows`: each file newest first, with its whole text where the board holds it; `next` where more follow. */
export type BoardRows = { readonly rows: readonly { readonly file: string; readonly modified: number; readonly text?: string }[]; readonly next?: string };

export type FrameAsks = {
  /** The app's card for a place a page leaves for a card of its own tab: only one a question pi holds stands on; `rows` without its title and its ×. */
  readonly lend?: (tab: string, file: string, rows: boolean) => Lent | undefined;
  /** Answers the question that stands on a card of the page's own tab: `value` as the question's form takes it, or, without one, a decline. */
  readonly answer?: (tab: string, file: string, value: string | undefined) => Promise<void>;
  /** Puts the sentence in the message box. Absent where no message box stands beside the board, as in a window of its own. */
  readonly draft?: (tab: string, text: string) => void;
  /**
   * Sends the sentence as the seller's message; `drafted` where, at a press, it could not go now and was put in the message box instead.
   * With `stay` the board stays open where it lies over the chat.
   */
  readonly send: (tab: string, text: string, card?: string, stay?: boolean) => "sent" | "drafted";
  /** The files of a box that answers a card, `box` its name on the card: what the seller did with them, answered with how they stand, and told again at each change. Absent, a page's boxes take none. */
  readonly boxFiles?: (tab: string, card: string, box: string, asked: BoxFilesAsk, viewer: object, told: (drawn: BoxFilesDrawn) => boolean) => BoxFilesDrawn;
  /**
   * Sends the sentence as `send` does, but holds it `ms` first, by the platform's clock, in which `unsend` takes it back: `held`, or what `send`
   * answers where it could not be held. Absent, it is sent at once.
   */
  readonly hold?: (tab: string, text: string, card: string, ms: number) => Promise<"held" | "sent" | "drafted">;
  /** Takes back the answer that waits for a card: false where none does, as one that went to cx. */
  readonly unsend?: (tab: string, card: string) => Promise<boolean>;
  /** Opens the Settings of a plugin the page's package names, or its page where it is not installed; false where there is none to open. */
  readonly settings?: (by: string, plugin: string) => boolean;
  /** Opens the window of cx's computer, where 自动关机 is chosen beside the price of an hour. */
  readonly computer?: () => void;
  readonly files: (tab: string) => Promise<readonly BoardFileRow[]>;
  /** A part of the tab's rows, at most `n`, after `after` (a part's `next`), with each Markdown file's whole text where the board's read holds it. With `files`, those alone, read from the computer as they stand; one not there is left out. */
  readonly rows?: (tab: string, after: string | undefined, n: number, files?: readonly string[]) => Promise<BoardRows>;
  readonly read: (tab: string, file: string) => Promise<string>;
  readonly write: (tab: string, file: string, text: string, at?: number) => Promise<{ readonly modified: number; readonly size: number }>;
  readonly count: (tab: string, n: number, words: string | undefined) => void;
  readonly show: (tab: string, name: string) => void;
  /**
   * Saves a file to the seller's computer under `name`: words the page gives, or one of its own tab's files; throws `BoardRefused("too_large")`
   * over `BOARD_READ_MAX_BYTES`.
   */
  readonly save: (tab: string, name: string, from: { readonly text: string } | { readonly file: string }) => Promise<"saved">;
  readonly pressed: (tab: string) => void;
  /**
   * Runs a command of pi's that the package of the page's tab declares, on the person's own pi, with no message and nothing drawn: resolves
   * once pi has run it, rejects `BoardRefused` with why not; absent, a page's command is refused.
   */
  readonly command?: (tab: string, by: string, name: string, text: string, person?: string) => Promise<void>;
  /**
   * The card for choosing a model and a thinking level, opened at a face on the page (`page-card.ts`): what stands chosen once it is put
   * away, or nothing where the seller chose nothing.
   */
  readonly modelCard?: (frame: HTMLElement, facts: string) => Promise<unknown>;
  /**
   * Shows a file of the tenant tree on its own tab of the board, at a press the proxy held it to; absent, a page's open is refused.
   * `file` where the page named a file of its own tab: the row the tab's listing gave, so the board knows the card is that tab's.
   */
  readonly open?: (tab: string, path: string, file?: string) => void;
  /** Says that a page's open named no file it may show. */
  readonly refused?: (tab: string) => void;
  /** Brings up a tab of the board at one of its cards, at a press: the tab alone where it holds no such card. Absent, refused. */
  readonly card?: (tab: string, file: string) => void;
  /**
   * Puts words the page shows over the message box as a quote, with where they were: the card's file and title, or the whole card. Absent where no chat stands beside the board, as in a window of its own.
   */
  readonly quote?: (tab: string, given: Quoted) => void;
};

/** A page's quote: the words, and the card they were in, by its file on the page's tab and its title, or the whole of that card. */
export type Quoted = { readonly text: string; readonly card?: string; readonly title?: string; readonly whole: boolean };

export type FramePorts = {
  /** The second site's origin, the only one the frame is drawn from and spoken with. */
  readonly origin: string;
  readonly read: (tab: string) => Promise<BoardPageRead>;
  readonly say: (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;
  /** The files the board lists: a file a page's words name, drawn by `markdown`, is the file box only where it is one of them. */
  readonly names?: () => FileNames;
  /** What words wait for before those names are read: a reading is due as a file comes. */
  readonly namesWait?: () => Promise<void>;
  /** The app's own origin, which the proxy answers to; the page's unless a test names one. */
  readonly appOrigin?: string;
  /** What a page's asks reach; without them a page is drawn and asks nothing that is answered. */
  readonly asks?: FrameAsks;
  /** A tab's name as the board draws it, the frame's title; its folder's without it. */
  readonly name?: (tab: string) => string;
  /** A package of ours by its card's name in the page's language, where the page holds its record. */
  readonly plugin?: (npm: string) => string | undefined;
  /** Who looks at the page, and the people who share its board, as far as the app has read them. */
  readonly who?: () => Who;
  /** Whether the chat would offer Retry now, by its own rule: a page offers its own only then. */
  readonly again?: () => boolean;
  /** The plugins a page's package names whose source is connected in their Settings, each by its npm name and whether it is. */
  readonly connected?: (by: string) => Readonly<Record<string, boolean>>;
  /** The board's root in the tree, as its first part named it (`board/<owner>`): a file of a page's tab opens under it. */
  readonly root?: () => string | undefined;
};

/** A person a page may name: the id their board and pi are keyed by, their name, and the letter their mark shows. */
/** A person who shares a board: `name` absent where they have no display name, so no address reaches a page. */
export type Person = { readonly person: string; readonly name?: string; readonly letter: string };
/**
 * Who looks at a page (`person`, absent until read), and the people who share its board: the person alone on their own account, every member
 * read on an organization's; for a member, the letter of their organization's mark; and the board the page is on.
 */
export type Who = { readonly person?: string; readonly people: readonly Person[]; readonly organization?: { readonly letter: string }; readonly board?: "own" | "organization";
  /** While cx is at work, the seller's messages in it that pages of this board sent, each by its tab and the card it answers, never its words; a page is told those of its own tab and of the tabs it reaches. */
  readonly work?: readonly { readonly tab: string; readonly card?: string }[];
  /** The answers sent from pages of this board that wait before they go to cx, each until when, in this browser's time; a page is told those of its own tab and of the tabs it reaches. Absent where none can be held. */
  readonly held?: readonly { readonly tab: string; readonly card: string; readonly words: string; readonly until: number }[];
  /** 自动关机: the minutes idle after which cx's computer goes off, null for 永不, and whether this person may change it; absent until read. */
  readonly autoOff?: { readonly minutes: number | null; readonly mayChange: boolean } };

/**
 * What a page is told of where it stands: the theme and its values, the language, the width it is given, the name the chat gives its Send,
 * for the box a page asks for, who looks at it among the people who share its board, and the tabs it reaches.
 */
export type FrameContext = { readonly theme: "light" | "dark"; readonly locale: "zh" | "en"; readonly width: number; readonly values: Readonly<Record<string, string>>; readonly send: string; readonly draft: boolean; readonly quote: boolean; readonly files: boolean; readonly addFiles: string; readonly opened?: { readonly tab: string; readonly file: string }; readonly reaches: readonly string[]; readonly again?: boolean; readonly connected?: Readonly<Record<string, boolean>> } & Who;

const reloadIcon = (): SVGElement => svg("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
  ...["M19.5 12a7.5 7.5 0 1 1-2.2-5.3", "M19.5 4.5v4.5H15"].map((d) => svg("path", { d })));
/**
 * A page while it lives, shown or kept out of sight: its tab and frame, what it was read as, whether the proxy said it is ready, how far it
 * came (`shown` once the page loaded, `slow` and `failed` on the way), and how it goes.
 */
type Live = { readonly tab: string; readonly frame: HTMLIFrameElement; readonly lent: LentCards; page?: BoardPageRead; /** Whether a read of it was refused. */ refused?: boolean; ready: boolean; /** The newest read of the page drawn: an older one that answers later draws nothing. */ again?: object; state: "loading" | "slow" | "failed" | "shown"; readonly stop: () => void };
/**
 * One place a page is shown in: its caption row (whose page, 重新加载), its note, and the stage its pages stand in. The board has one, and
 * a second beside it while two tabs stand side by side; a page lives in one stage and moves to the other only to be shown there.
 */
type View = {
  readonly element: HTMLElement; readonly head: HTMLElement; readonly by: HTMLElement; readonly reload: HTMLButtonElement; readonly words: HTMLElement; readonly retry: HTMLButtonElement;
  readonly note: HTMLElement; readonly stage: HTMLElement; tab: string | undefined; width: number;
};
/** Moves a node without loading a frame in it again, where the browser can (`moveBefore`); elsewhere it cannot, and says so. */
export const movable = (box: Node): box is Node & { moveBefore: (node: Node, child: Node | null) => void } => typeof (box as { moveBefore?: unknown }).moveBefore === "function";
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const said = (value: unknown): value is string => typeof value === "string" && value.trim() !== "" && value.length <= SAID_MAX;
/** A file's own name, one part of a path as a page names one in its tab: what a saved file is called. */
const fileName = (value: unknown): value is string => boardFilePath(value) && !value.includes("/");

/** A page in sight, or kept loaded out of it: `app.css` takes one out of sight out of layout once it has drawn. */
const sighted = (frame: HTMLIFrameElement, shown: boolean): void => { frame.hidden = !shown; };
/**
 * The tabs a page reaches: those the packages its package names directly, required or optional, declare, as the box read them with the
 * page, and for a page cx wrote those of the packages whose parts it names; none for one drawn for a file opened on a tab of its own. A package removed or switched off since keeps its
 * tab here until the page is read again, so a write can land in a tab whose package is gone.
 */
const reachOf = (page: BoardPageRead | undefined): readonly string[] => (page === undefined || page.opened !== undefined ? [] : page.reaches ?? []);

/**
 * A board's pages in frames: a caption row on the wash naming who made the page shown with 重新加载 at its end,
 * and each page drawn by the proxy on the second site, as wide as the column and as tall as the page says. Every tab's page is kept
 * loaded, so a page out of sight still counts and asks; a tab that no longer holds a page lets its page go.
 * It takes a message only from that origin and a frame of its own, and posts only to that origin. A page that comes at once says nothing;
 * one on its way after a moment says 正在加载; one that does not come says it did not load, with 重试.
 */
export class BoardFrame {
  /** Where pages are shown: the board's place, and the second view beside it while two tabs stand side by side. */
  readonly #views: readonly [View, View];
  /** The first view's pane: the board's place for a tab's page. */
  readonly element: HTMLElement;
  /** The second view's pane, beside the first while two tabs stand side by side. */
  readonly beside: HTMLElement;
  /** Who made each page, by its tab, as the board last said or the page's read did. */
  readonly #makers = new Map<string, PageMaker>();
  /** Every page that lives, by its tab. */
  readonly #lives = new Map<string, Live>();
  /** The card a tab's page is to bring into view, told once its page is shown. */
  readonly #focusing = new Map<string, string>();
  /** The card a page was handed and is held in view as its frame grows, until the seller's own first move on the board, another card or another tab. */
  #holding: { readonly tab: string; readonly file: string } | undefined;
  /** Each view's width as last seen: a change of the column's width is the seller's. */
  readonly #widths = new Map<Element, number>();
  /** The seller moved on the board: the card held in view and one still to be told both go; a move elsewhere, as writing to cx, leaves them. */
  #moved(): void { this.#holding = undefined; this.#focusing.clear(); }
  constructor(readonly ports: FramePorts) {
    this.#views = [this.#view(""), this.#view("-b")];
    this.element = this.#views[0].element;
    this.beside = this.#views[1].element;
    window.addEventListener("message", (event) => this.#heard(event));
    for (const kind of ["wheel", "touchstart", "keydown", "pointerdown"] as const) window.addEventListener(kind, (event) => { if (this.element.closest(".board")?.contains(event.target as Node) === true) this.#moved(); }, { capture: true, passive: true });
    window.addEventListener("resize", () => this.#moved());
    // The keyboard going into a page is the seller taking it, as a press in it is.
    window.addEventListener("blur", () => { for (const live of this.#lives.values()) if (document.activeElement === live.frame) this.ports.asks?.pressed(live.tab); });
    const told = (): void => { for (const live of this.#lives.values()) this.#tell(live); };
    // The theme, the language and the width, told again whenever they change.
    new MutationObserver(told).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "lang"] });
    const sized = (entries: readonly ResizeObserverEntry[]): void => {
      for (const { target, contentRect: { width } } of entries) { const was = this.#widths.get(target); this.#widths.set(target, width); if (was !== undefined && was > 0 && width > 0 && was !== width) this.#moved(); }
      told();
    };
    if (typeof ResizeObserver !== "undefined") { const seen = new ResizeObserver(sized); for (const view of this.#views) seen.observe(view.element); }
  }

  #view(end: string): View {
    const by = h("div", { class: "frame-by" });
    const reload = tip(h("button", { type: "button", class: "page-icon f-icon frame-reload", onclick: () => this.#reloadIn(view) }, reloadIcon()), () => [this.ports.say("frame.reload")]);
    const words = h("p", { class: "frame-words", role: "status" });
    const retry = h("button", { type: "button", hidden: true, onclick: () => { const held = document.activeElement === retry; this.#reloadIn(view); if (held) reload.focus({ preventScroll: true }); } });
    const note = h("div", { class: "frame-note", hidden: true }, words, retry);
    const stage = h("div", { class: "frame-stage" }, note);
    const head = h("div", { class: "frame-head address-row" }, reload, by);
    const element = h("div", { class: "board-pane board-frame", id: `board-frame${end}`, role: "tabpanel", hidden: true }, head, stage);
    const view: View = { element, head, by, reload, words, retry, note, stage, tab: undefined, width: 0 };
    return view;
  }

  /** The tab whose page the board's place shows, if any. */
  get tab(): string | undefined { return this.#views[0].tab; }
  /** The tabs whose pages are shown, in the board's place and beside it. */
  get shown(): readonly (string | undefined)[] { return this.#views.map((view) => view.tab); }
  /** The view showing a tab's page, if any. */
  #showing(tab: string): View | undefined { return this.#views.find((view) => view.tab === tab); }

  /** Whether a tab's page came and has not failed: what the board can lay under the glass while cx's computer is off. */
  holds(tab: string): boolean { const live = this.#lives.get(tab); return live?.page !== undefined && live.state !== "failed"; }

  /** A key the board puts at the start of the address row of the view showing a tab, before 重新加载; given no tab, or one not shown, it stands nowhere. */
  lead(key: HTMLElement, tab: string | undefined): void {
    const head = tab === undefined ? undefined : this.#showing(tab)?.head;
    if (head === undefined) key.remove(); else if (head.firstChild !== key) head.prepend(key);
  }

  /** The tabs whose pages live now, shown or out of sight. */
  get living(): readonly string[] { return [...this.#lives.keys()]; }
  /** The tabs whose page did not load, or was refused and waits to be read again. */
  get failed(): readonly string[] { return [...this.#lives.values()].flatMap((live) => (live.state === "failed" || (live.refused === true && live.page === undefined) ? [live.tab] : [])); }

  /**
   * Shows a tab's page, captioned by its maker, in the board's place or, `at` 1, beside it; a page already living is shown as it stands,
   * one not living is loaded. A page living in the other view's stage is moved here whole where the browser moves a frame without loading
   * it (`moveBefore`), and loaded afresh here where it cannot.
   */
  show(tab: string, maker: PageMaker | undefined, at: 0 | 1 = 0): void {
    const view = this.#views[at];
    view.element.hidden = false;
    if (this.#holding !== undefined && this.#holding.tab !== tab) this.#holding = undefined;
    if (maker !== undefined) this.#makers.set(tab, maker);
    const other = this.#views[1 - at]!;
    if (other.tab === tab) this.hide(at === 0 ? 1 : 0);
    view.tab = tab;
    let live = this.#lives.get(tab);
    if (live !== undefined && live.frame.parentElement !== view.stage) {
      if (movable(view.stage)) { view.stage.moveBefore(live.frame, view.stage.firstChild); view.stage.moveBefore(live.lent.element, live.frame.nextSibling); } else live = this.#load(tab, view);
    }
    live ??= this.#load(tab, view);
    this.#hideBut(view);
    // Told its context as it comes into sight, the page measures itself there.
    this.#tell(live);
    this.#caption();
    this.#says();
  }

  /** In a view, every page but the one it shows is out of sight. */
  #hideBut(view: View): void {
    for (const one of this.#lives.values()) if (one.frame.parentElement === view.stage) sighted(one.frame, one.tab === view.tab && one.state !== "failed");
  }

  /** Hides a view, or both; the pages live on out of sight. */
  hide(at?: 0 | 1): void {
    for (const view of at === undefined ? this.#views : [this.#views[at]]) {
      view.tab = undefined;
      view.element.hidden = true;
      for (const one of this.#lives.values()) if (one.frame.parentElement === view.stage) sighted(one.frame, false);
    }
  }

  /**
   * The tabs that hold a page, as the board read them: a page that lives and is no longer among them goes, and each one not living is
   * loaded out of sight. A page that did not load stays so until Try
   * again, or the computer comes back on.
   */
  keep(pages: ReadonlyMap<string, PageMaker>): void {
    for (const [tab, maker] of pages) this.#makers.set(tab, maker);
    // A tab another maker draws now is loaded again; until then its page asks as the maker it was read as.
    for (const [tab, maker] of pages) { const loaded = this.#lives.get(tab)?.page?.by; if (loaded !== undefined && makerPackage(loaded) !== makerPackage(maker)) this.#load(tab); }
    for (const [tab, live] of [...this.#lives]) if (!pages.has(tab)) { live.stop(); this.#lives.delete(tab); }
    for (const tab of pages.keys()) if (!this.#lives.has(tab)) sighted(this.#load(tab).frame, false);
    this.#views.forEach((view, at) => { if (view.tab !== undefined && !pages.has(view.tab)) this.hide(at as 0 | 1); });
  }

  /** Lets every page go, as when the board is no longer shown. */
  clear(): void { for (const live of this.#lives.values()) live.stop(); this.#lives.clear(); this.hide(); }

  /** Loads the page the board's place shows again, read afresh. */
  reload(): void { this.#reloadIn(this.#views[0]); }

  #reloadIn(view: View): void {
    const tab = view.tab;
    if (tab === undefined) return;
    this.#load(tab, view);
    this.#hideBut(view);
    this.#caption();
    this.#says();
  }

  /** Loads again, read afresh, the page of each tab named that lives, shown or out of sight; one not living stays unloaded. What a page held unsent goes once its new page is read; a read that fails leaves the page as it was. */
  renew(tabs: readonly string[]): void {
    for (const tab of tabs) if (this.#lives.has(tab)) { const view = this.#showing(tab); if (view !== undefined) this.#reloadIn(view); else this.#load(tab); }
  }

  /** How often the board has said that its files changed, and the count under which the platform last refused a page's ask as cx's computer is not on. */
  #said = 0;
  #refused = -1;

  /**
   * The board's files changed. With the files named, each page that lives hears those of the tab it reads — its own, or the tab of the file
   * it was opened at — and one whose tab holds none hears nothing; with none named, every page hears that its files may have changed.
   * A tab's own page file named, its page is loaded again, shown or not: what stood half typed in it is lost, as at 重新加载.
   */
  files(changed?: readonly BoardChange[]): void {
    this.#said++;
    for (const live of this.#lives.values()) {
      if (!live.ready || live.page === undefined) continue;
      if (changed === undefined) { this.#post(live, { cx: "files" }); continue; }
      const tab = live.page.opened?.tab ?? live.tab, reached = reachOf(live.page);
      // Its own tab's as ever, each of a tab it reaches with that tab.
      const files = changed.flatMap((one) => (one.tab === tab ? [{ file: one.file, modified: one.modified }] : reached.includes(one.tab) ? [{ tab: one.tab, file: one.file, modified: one.modified }] : []));
      if (files.length > 0) this.#post(live, { cx: "files", files });
    }
    this.renew([...new Set(changed?.filter((one) => one.file === PAGE_FILE).map((one) => one.tab))]);
  }

  #sees(live: Live, tab: string): boolean { return (live.page?.opened?.tab ?? live.tab) === tab || reachOf(live.page).includes(tab); }

  refused(tab: string, card: string): void {
    for (const live of this.#lives.values()) {
      if (live.ready && live.page !== undefined && this.#sees(live, tab)) this.#post(live, { cx: "refused", tab, card });
    }
  }

  /** Who looks and who shares the board changed: every page living is told its context again. */
  told(): void { for (const live of this.#lives.values()) this.#tell(live); }

  /**
   * Whether the page living for a tab was loaded from this renderer for this owner: only then may its file be handed to it in place. What
   * a page may ask follows the page that was loaded, so one drawn by another renderer, or for another tab, is loaded anew instead.
   */
  draws(tab: string, page: BoardPageRead): boolean {
    const loaded = this.#lives.get(tab)?.page;
    return loaded !== undefined && loaded.html === page.html && JSON.stringify(loaded.by) === JSON.stringify(page.by) && loaded.opened?.tab === page.opened?.tab && loaded.opened?.file === page.opened?.file;
  }

  /** A viewer's file read anew, for the owner its page was loaded for: its page is handed it now if it is shown, else once it is. */
  file(tab: string, opened: OpenedFileBody): void {
    const live = this.#lives.get(tab);
    if (live?.page === undefined || live.page.opened?.tab !== opened.tab || live.page.opened?.file !== opened.file) return;
    live.page = { ...live.page, opened };
    this.#handed(live);
  }

  /** A viewer's page handed its file (`cxBoard.on("file")`) once it is shown: an HTML file is the page itself and is handed nothing. */
  #handed(live: Live): void {
    const opened = live.page?.opened;
    if (opened === undefined || (opened.text === undefined && opened.bytes === undefined) || !live.ready || live.state !== "shown") return;
    this.#post(live, { cx: "file", file: opened });
  }

  /**
   * Words a page's send put in the message box went from it (`cxBoard.on("sent", { card })`), the card the send named with them: told to
   * the page whose press put them there, with the tab where it is not its own, so one page writes the card; once that page is gone, to
   * the tab's own, else to the one the card is open in. A page not drawn then hears nothing.
   */
  #put: { readonly live: Live; readonly tab: string; readonly card: string | undefined } | undefined;
  sent(tab: string, card?: string): void {
    const own = (live: Live): boolean => (live.page?.opened?.tab ?? live.tab) === tab, put = this.#put;
    this.#put = undefined;
    const pressed = put?.tab === tab && put.card === card && this.#lives.get(put.live.tab) === put.live ? put.live : undefined;
    const rest = [...this.#lives.values()].filter((live) => live.ready && live.state === "shown" && own(live));
    const told = pressed ?? rest.find((live) => live.page?.opened === undefined) ?? rest.find((live) => live.page?.opened?.file === card);
    if (told?.ready === true) this.#post(told, { cx: "sent", ...(own(told) ? {} : { tab }), ...(card === undefined ? {} : { card }) });
  }

  /**
   * A tab's page told to bring one of its cards into view (`cxBoard.on("focus")`), now if it is shown, else once it is. The keyboard stays
   * where the board put it; the page brings the card into view.
   */
  focus(tab: string, file: string): void {
    this.#focusing.set(tab, file);
    const live = this.#lives.get(tab);
    if (live !== undefined) this.#focused(live);
  }

  #focused(live: Live): void {
    const file = this.#focusing.get(live.tab);
    if (file === undefined || !live.ready || live.page === undefined || live.state !== "shown") return;
    this.#focusing.delete(live.tab);
    this.#holding = { tab: live.tab, file };
    this.#post(live, { cx: "focus", file });
  }

  /** The board's own scroll put so that a card standing `top` pixels into a page's frame, `height` tall, stands where the page asked, as the browser would within the column's scroll padding, under the page's address row where it keeps to the top (it does for a whole visit with a way back, so the scroll itself never sets it): the nearest way moves nothing in view. */
  #reach(frame: HTMLElement, top: number, height: number, block: unknown): void {
    let body = frame.parentElement;
    while (body !== null && !/auto|scroll/.test(getComputedStyle(body).overflowY)) body = body.parentElement;
    if (body === null) return;
    const head = frame.closest(".board-frame")?.querySelector<HTMLElement>(":scope > .frame-head"), under = head !== null && head !== undefined && getComputedStyle(head).position === "sticky" ? head.getBoundingClientRect().height : 0;
    const view = body.getBoundingClientRect(), pad = getComputedStyle(body), start = view.top + under + (parseFloat(pad.scrollPaddingTop) || 0), end = view.bottom - (parseFloat(pad.scrollPaddingBottom) || 0), place = frame.getBoundingClientRect().top + top;
    body.scrollTop += block === "start" ? place - start : block === "end" ? place + height - end : block === "center" ? place + height / 2 - (start + end) / 2 : place < start ? place - start : place + height > end ? Math.min(place + height - end, place - start) : 0;
  }

  #caption(): void {
    for (const view of this.#views) this.#captionOf(view);
    for (const live of this.#lives.values()) live.frame.title = this.ports.name?.(live.tab) ?? live.tab;
  }

  #captionOf(view: View): void {
    const say = this.ports.say;
    const tab = view.tab;
    const maker = tab === undefined ? undefined : this.#makers.get(tab);
    // cx's page by its place in the tree where the board's list holds it, else by the tab's own address.
    const own = `${tab}/${PAGE_FILE}`;
    const box = maker === undefined || tab === undefined ? undefined
      : maker.kind === "cx" ? addressBox(addressWho(say("frame.byCx")), this.ports.names?.().tree(own) ?? own, true)
      : addressBox(addressWho(say(maker.kind === "ours" ? "frame.byPlugin" : "pl.third.mark")), (maker.kind === "ours" && maker.package !== undefined ? this.ports.plugin?.(maker.package) : undefined) ?? maker.name, false);
    const sum = box === undefined ? "" : box.textContent ?? "";
    if (view.by.dataset["sum"] !== sum) { view.by.dataset["sum"] = sum; view.by.replaceChildren(...(box === undefined ? [] : [box])); }
    view.reload.setAttribute("aria-label", say("frame.reload"));
    view.retry.textContent = say("status.retry");
  }

  /** While cx's computer is off the rows keep whose and which, and take no press. */
  pressable(on: boolean): void { for (const view of this.#views) view.reload.hidden = !on; }

  /** What each shown page's note says: nothing once it came or at once, 正在加载 when slow, and that it did not load with 重试. */
  #says(): void {
    for (const view of this.#views) {
      const state = view.tab === undefined ? undefined : this.#lives.get(view.tab)?.state;
      const kind = state === "slow" ? "loading" : state === "failed" ? "failed" : undefined;
      view.words.textContent = kind === undefined ? "" : this.ports.say(kind === "failed" ? "frame.failed" : "stream.loading");
      view.retry.hidden = kind !== "failed";
      view.note.hidden = kind === undefined;
    }
  }

  /** The view whose stage a page stands in: the board's place for one out of sight there. */
  #home(live: Live): View { return this.#views.find((view) => view.stage === live.frame.parentElement) ?? this.#views[0]; }

  #context(view: View = this.#views[0]): Omit<FrameContext, "reaches"> {
    const root = document.documentElement;
    const style = getComputedStyle(root);
    const values: Record<string, string> = {};
    for (const name of THEME_VALUES) { const value = style.getPropertyValue(name).trim(); if (value !== "") values[name] = value; }
    const width = Math.round(view.element.clientWidth);
    if (width > 0) view.width = width;
    // A page out of sight in a view not drawn is told the width the board's place last had.
    return { theme: root.dataset["theme"] === "dark" ? "dark" : "light", locale: root.lang.startsWith("zh") ? "zh" : "en", width: view.width || this.#views[0].width, values, send: this.ports.say("composer.send"), draft: this.ports.asks?.draft !== undefined, quote: this.ports.asks?.quote !== undefined, files: this.ports.asks?.boxFiles !== undefined, addFiles: this.ports.say("composer.addFiles"), ...(this.ports.again === undefined ? {} : { again: this.ports.again() }), ...(this.ports.who?.() ?? { people: [] }) };
  }

  #post(live: Live, data: Readonly<Record<string, unknown>>): void { live.frame.contentWindow?.postMessage(data, this.ports.origin); }

  #tell(live: Live): void { if (live.ready && live.page !== undefined) this.#post(live, { cx: "context", context: this.#contextOf(live) }); }

  /** The context as a page is told it, for the side it is on: a page drawn for one file of its tab is told which, from its start. */
  #contextOf(live: Live): FrameContext {
    const opened = live.page?.opened, by = live.page === undefined ? undefined : makerPackage(live.page.by);
    const reaches = reachOf(live.page), { work, held, ...told } = this.#context(this.#home(live));
    // Words sent from a tab the page neither is on nor reaches are something else to it, their tab and card not named.
    const near = (one: { readonly tab: string }): boolean => this.#sees(live, one.tab), own = work?.filter(near), waits = held?.filter(near);
    return { ...told, ...(own === undefined ? {} : { work: own }), ...(waits === undefined ? {} : { held: waits }), ...(by === undefined || this.ports.connected === undefined ? {} : { connected: this.ports.connected(by) }), ...(opened?.tab === undefined || opened.file === undefined ? {} : { opened: { tab: opened.tab, file: opened.file } }), reaches };
  }

  #send(live: Live): void {
    if (live.ready && live.page !== undefined) this.#post(live, { cx: "page", html: live.page.html, ...(live.page.kit === undefined ? {} : { kit: live.page.kit }), ...(live.page.parts === undefined ? {} : { parts: live.page.parts }), context: this.#contextOf(live) });
  }

  #state(live: Live, state: Live["state"]): void {
    live.state = state;
    live.frame.classList.toggle("drawn", state === "shown");
    const view = this.#showing(live.tab);
    if (view !== undefined && view.stage === live.frame.parentElement) { sighted(live.frame, state !== "failed"); this.#says(); }
    this.#focused(live);
    this.#handed(live);
  }

  /** A page loaded afresh for its tab, in the view named or the one showing it, out of sight unless shown; the one that lived before goes. */
  #load(tab: string, into?: View): Live {
    const drawn = this.#lives.get(tab);
    // A page drawn stays drawn while it is read again, and a read that fails leaves it: the next change or visit reads again. The failure
    // line is for a page that has not drawn.
    if (drawn?.state === "shown") {
      const again = drawn.again = {};
      void this.ports.read(tab).then((page) => { if (this.#lives.get(tab) === drawn && drawn.again === again) this.#frameFor(tab, into, page); }, () => {});
      return drawn;
    }
    return this.#frameFor(tab, into);
  }

  #frameFor(tab: string, into?: View, read?: BoardPageRead): Live {
    this.#lives.get(tab)?.stop();
    const app = this.ports.appOrigin ?? location.origin;
    const frame = h("iframe", { class: "frame-page", src: `${this.ports.origin}${PROXY_PATH}#origin=${encodeURIComponent(app)}`, sandbox: "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads", allow: "clipboard-write", referrerpolicy: "no-referrer", title: this.ports.name?.(tab) ?? tab }) as HTMLIFrameElement;
    const loading = setTimeout(() => { if (live.state === "loading") this.#state(live, "slow"); }, LOADING_AFTER_MS);
    let asking: ReturnType<typeof setTimeout> | undefined;
    const failing = setTimeout(() => { clearTimeout(asking); if (live.state === "loading" || live.state === "slow") this.#state(live, "failed"); }, FAILED_AFTER_MS);
    const lent = new LentCards(frame, (file, rows) => { const own = this.#ownTab(live); return own === undefined ? undefined : this.ports.asks?.lend?.(own, file, rows); }, (data) => this.#post(live, data));
    const live: Live = { tab, frame, lent, ready: false, state: "loading", stop: () => { clearTimeout(loading); clearTimeout(failing); clearTimeout(asking); lent.stop(); frame.remove(); } };
    this.#lives.set(tab, live);
    const view = into ?? this.#showing(tab) ?? this.#views[0];
    sighted(frame, tab === view.tab);
    view.stage.prepend(frame, lent.element);
    if (tab === view.tab) this.#says();
    const ask = (): void => void (read === undefined ? this.ports.read(tab) : Promise.resolve(read)).then((page) => {
      if (this.#lives.get(tab) !== live) return;
      live.page = page;
      this.#makers.set(tab, page.by);
      if (this.#showing(tab) !== undefined) this.#caption();
      this.#send(live);
    }, () => { live.refused = true; if (this.#lives.get(tab) === live && live.state !== "failed") asking = setTimeout(ask, ASK_AGAIN_MS); });
    ask();
    return live;
  }

  /** What is asked changed: each page's places are given their cards again. */
  lentAgain(): void { for (const live of this.#lives.values()) live.lent.again(); }

  /** The tab whose cards a page may be lent the app's card for, and may answer on: its own, for a package's page alone. One cx wrote has none. */
  #ownTab(live: Live): string | undefined {
    const page = live.page;
    return page === undefined || page.by.kind === "cx" ? undefined : page.opened === undefined ? live.tab : page.opened.tab;
  }

  #heard(event: MessageEvent): void {
    if (event.origin !== this.ports.origin || !record(event.data)) return;
    const live = [...this.#lives.values()].find((one) => one.frame.contentWindow !== null && event.source === one.frame.contentWindow);
    if (live === undefined) return;
    const data = event.data;
    if (data["cx"] === "ready") { live.ready = true; this.#send(live); }
    else if (data["cx"] === "shown") this.#state(live, "shown");
    else if (data["cx"] === "size" && typeof data["height"] === "number" && Number.isFinite(data["height"])) {
      live.frame.style.height = `${Math.max(0, Math.ceil(data["height"]))}px`;
      const at = data["at"] as { file?: unknown; top?: unknown; height?: unknown; block?: unknown } | null | undefined;
      if (at?.file === this.#holding?.file && live.tab === this.#holding?.tab && typeof at?.top === "number" && typeof at.height === "number") this.#reach(live.frame, at.top, at.height, at.block);
    }
    // The proxy checked each place's shape.
    else if (data["cx"] === "lent") live.lent.place(data["places"] as Parameters<LentCards["place"]>[0]);
    // A page hands over the keyboard only while it holds it: what the seller types elsewhere in the app is never moved onto a card's Install.
    // The browser lets a page take the keyboard only just after the seller has pressed in it.
    else if (data["cx"] === "lent-enter" || data["cx"] === "lent-out") {
      if (document.activeElement !== live.frame) return;
      if (data["cx"] === "lent-enter") live.lent.enter(String(data["file"]), data["back"] === true); else live.lent.leave(data["back"] === true);
    }
    else if (data["cx"] === "pressed") { this.#moved(); this.ports.asks?.pressed(live.tab); }
    else if (data["cx"] === "moved") this.#moved();
    else if (data["cx"] === "ask" && typeof data["id"] === "number") this.#ask(live, data["id"], data);
  }

  /** One ask of a page, its shape checked, answered to the page by its id: a value, or a refusal and why. */
  #ask(live: Live, id: number, data: Readonly<Record<string, unknown>>): void {
    const key = live.tab;
    const answer = (ok: boolean, value?: unknown, reason?: string, pressed = false): void => { if (this.#lives.get(key) === live) this.#post(live, { cx: "answer", id, ok, ...(value === undefined ? {} : { value }), ...(reason === undefined ? {} : { reason }), ...(pressed ? { pressed } : {}) }); };
    const settle = (promise: Promise<unknown>, card = false): void => { void promise.then((value) => answer(true, value, undefined, card && value !== undefined), (error: unknown) => answer(false, error instanceof BoardRefused ? error.present : undefined, error instanceof BoardRefused ? error.reason : "unreadable")); };
    const under = this.#said;
    const heard = <T>(asked: Promise<T>): Promise<T> => asked.catch((error: unknown) => { if (error instanceof BoardRefused && error.reason === "box_not_running") this.#refused = Math.max(this.#refused, under); throw error; });
    const asks = this.ports.asks;
    if (asks === undefined) { answer(false, undefined, "unavailable"); return; }
    const { verb, text, file, n, words, name, card, path, title, whole, person, after, at, files, hold } = data;
    const mark = verb === "mark" ? readDrawnMark(data["mark"]) : undefined;
    // Another tab is named only to read one of its files, or to show it at a card; and a tab the page reaches, to list, read and write it,
    // and to name one of its cards to a send or a quote, as the page names its own.
    const other = typeof data["tab"] === "string" && BOARD_TAB.test(data["tab"]) ? data["tab"] : undefined;
    const naming = verb === "send" || verb === "unsend" || verb === "quote" || verb === "files" ? boardFilePath(card) : verb === "list" || verb === "rows" || boardFilePath(file);
    if (data["tab"] !== undefined && (!["read", "show", "list", "rows", "write", "send", "unsend", "quote", "files"].includes(String(verb)) || other === undefined || !naming)) { answer(false, undefined, "malformed"); return; }
    if (other !== undefined && live.page?.opened !== undefined && live.page.opened.tab === undefined && verb !== "show") { answer(false, undefined, "no_tab"); return; }
    const reached = other !== undefined && reachOf(live.page).includes(other);
    // A read of a tab not reached is the one-file read at a press it always was; any other naming of one is refused.
    if (other !== undefined && !reached && verb !== "read" && verb !== "show") { answer(false, undefined, "no_reach"); return; }
    if (other !== undefined && !reached && verb === "read" && data["pressed"] !== true) { answer(false, undefined, "no_press"); return; }
    // A card its tab's own page draws asks for that tab, all but the tab's number and its board. A page that draws any other one file of
    // the tree has no tab of its own: it draws words as cx's answers are, opens a file, saves words it makes, and quotes its words, and nothing else.
    const own = live.page?.opened?.tab;
    const opened = live.page?.opened !== undefined && own === undefined;
    if (opened && verb !== "markdown" && verb !== "open" && verb !== "quote" && !(verb === "save" && file === undefined)) { answer(false, undefined, "no_tab"); return; }
    if (own !== undefined && (verb === "count" || verb === "show")) { answer(false, undefined, "no_tab"); return; }
    const tab = own ?? key;
    const now = (act: () => unknown): void => { try { answer(true, act()); } catch (error) { answer(false, undefined, error instanceof BoardRefused ? error.reason : "unavailable"); } };
    if (verb === "draft" && said(text)) { if (asks.draft === undefined) answer(false, undefined, "unavailable"); else now(() => { asks.draft!(tab, text); return "drafted"; }); }
    // A quote is not a draft: it holds what a card holds, a whole card's title and words among them, as far as the card's own read does.
    else if (verb === "quote" && typeof text === "string" && text.trim() !== "" && (card === undefined || (!opened && boardFilePath(card))) && (title === undefined || typeof title === "string") && (whole === undefined || typeof whole === "boolean")) {
      // A whole card's text holds its title already, and its source names the board alone: the text is counted once, the title not again.
      if (new TextEncoder().encode(whole === true ? text : text + (title ?? "")).length > QUOTE_MAX_BYTES) answer(false, undefined, "too_large");
      else if (asks.quote === undefined) answer(false, undefined, "unavailable");
      else now(() => { asks.quote!(other ?? tab, { text, ...(card === undefined ? {} : { card }), ...(typeof title === "string" && title.trim() !== "" ? { title: title.trim() } : {}), whole: whole === true }); return "quoted"; });
    }
    // Held, an answer is its card's: one a card, which is what takes it back.
    else if (verb === "send" && hold !== undefined && asks.hold !== undefined && said(text) && boardFilePath(card) && typeof hold === "number" && hold > 0 && hold <= HOLD_MAX_MS) settle(asks.hold(other ?? tab, text, card, hold).then((went) => { if (went === "drafted") this.#put = { live, tab: other ?? tab, card }; return went; }));
    else if (verb === "unsend" && boardFilePath(card)) settle(asks.unsend?.(other ?? tab, card) ?? Promise.resolve(false));
    else if (verb === "send" && (hold === undefined || (asks.hold === undefined && card !== undefined)) && said(text) && (card === undefined || boardFilePath(card))) now(() => {
      const went = data["stay"] === true ? asks.send(other ?? tab, text, card, true) : asks.send(other ?? tab, text, card);
      if (went === "drafted") this.#put = { live, tab: other ?? tab, card };
      return went;
    });
    else if (verb === "files" && boardFilePath(card) && typeof words === "string" && words.length <= WORDS_MAX) {
      const given = Array.isArray(data["files"]) ? data["files"].filter((one): one is File => one instanceof File) : [], id = typeof title === "string" ? title : "";
      const asked: BoxFilesAsk = name === "add" || name === "paste" ? { op: name, files: given } : name === "remove" || name === "retry" ? { op: name, id } : { op: "read" };
      if (asks.boxFiles === undefined) answer(false, undefined, "unavailable");
      else now(() => asks.boxFiles!(other ?? tab, card, words, asked, live, (drawn) => { const lives = this.#lives.get(key) === live; if (lives) this.#post(live, { cx: "box", ...(other === undefined ? {} : { tab: other }), card, box: words, drawn }); return lives; }));
    }
    else if (verb === "settings" && typeof name === "string") { const by = live.page === undefined ? undefined : makerPackage(live.page.by); if (by !== undefined && asks.settings?.(by, name) === true) answer(true); else answer(false, undefined, "unavailable"); }
    else if (verb === "computer") { if (asks.computer === undefined) answer(false, undefined, "unavailable"); else now(() => asks.computer!()); }
    else if (verb === "answer" && boardFilePath(card) && (text === undefined || typeof text === "string")) {
      const mine = this.#ownTab(live);
      settle(mine === undefined || asks.answer === undefined ? Promise.reject(new BoardRefused("no_question")) : asks.answer(mine, card, text));
    }
    // The seller's choice in the card is the press the page's next write to another tab goes on; put away unchanged, it is none.
    else if (verb === "modelCard" && typeof text === "string") settle(asks.modelCard?.(live.frame, text) ?? Promise.reject(new BoardRefused("unavailable")), true);
    // A plugin's mark as the Plugins page draws it, from what its package declares, for the page to put where it likes.
    else if (verb === "mark" && mark !== undefined) answer(true, drawMark(mark).outerHTML);
    // Refused once as the computer is not on, nothing more leaves the browser until the board's next word, which each start of the computer
    // brings: a page may ask again every few seconds, in each part it draws, for as long as it stays open.
    else if ((verb === "list" || verb === "read" || (verb === "rows" && files !== undefined)) && this.#refused === this.#said) answer(false, undefined, "box_not_running");
    else if (verb === "list") settle(heard(asks.files(other ?? tab)).then((rows) => rows.map((row) => ({ file: row.file, modified: row.modified, size: row.size }))));
    else if (verb === "read" && boardFilePath(file)) settle(heard(asks.read(other ?? tab, file)));
    else if (verb === "rows" && files !== undefined) {
      if (!Array.isArray(files) || files.length === 0 || !files.every(boardFilePath) || after !== undefined || n !== undefined) answer(false, undefined, "malformed");
      else if (files.length > BOARD_PART) answer(false, undefined, "too_many");
      else settle(heard(asks.rows?.(other ?? tab, undefined, BOARD_PART, files) ?? Promise.reject(new BoardRefused("unavailable"))));
    }
    else if (verb === "rows" && (after === undefined || (typeof after === "string" && /^\d{1,15}:/.test(after) && boardFilePath(after.slice(after.indexOf(":") + 1))))) settle(asks.rows?.(other ?? tab, after, Number.isSafeInteger(n) && (n as number) > 0 ? Math.min(n as number, BOARD_PART) : BOARD_PART) ?? Promise.reject(new BoardRefused("unavailable")));
    else if (verb === "write" && boardFilePath(file) && typeof text === "string" && (at === undefined || (typeof at === "number" && Number.isFinite(at) && at >= 0))) settle((at === undefined ? asks.write(other ?? tab, file, text) : asks.write(other ?? tab, file, text, at as number)).then((done) => ({ file, modified: done.modified, size: done.size })));
    else if (verb === "count" && typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= COUNT_MAX && (words === undefined || (typeof words === "string" && words.length <= WORDS_MAX))) { asks.count(tab, n, typeof words === "string" && words.trim() !== "" ? words.trim() : undefined); answer(true); }
    else if (verb === "show" && other !== undefined && boardFilePath(file)) { if (asks.card === undefined) answer(false, undefined, "unavailable"); else now(() => { asks.card!(other, file); return undefined; }); }
    else if (verb === "show" && typeof name === "string" && name.trim() !== "" && name.length <= WORDS_MAX) { asks.show(tab, name.trim()); answer(true); }
    // A card's words at most, or a viewer's own file up to a read's bound, drawn by the chat's own pipeline for the page's `.markdown` box.
    else if (verb === "markdown" && typeof text === "string") {
      if (new TextEncoder().encode(text).length > (live.page?.opened !== undefined ? BOARD_READ_MAX_BYTES : ENTRY_MAX_BYTES)) answer(false, undefined, "too_large");
      else {
        const drawn = (): string => { const names = this.ports.names?.(); return renderMarkdown(text, names === undefined ? undefined : { names, box: (path, words) => pageFileBox(path, this.ports.say, words) }).innerHTML; };
        // A file and the card that names it may come together: the words wait for the reading that knows it.
        settle((this.ports.namesWait?.() ?? Promise.resolve()).then(drawn, drawn));
      }
    }
    // A file of the page's own tab, by its path in it: opened at its path in the tree, under the board's root, with no list read for it. A
    // file gone since the page listed it opens a tab that says so.
    else if (verb === "open" && path === undefined && !opened && boardFilePath(file)) {
      const root = this.ports.root?.();
      if (asks.open === undefined || root === undefined) answer(false, undefined, "unavailable");
      else { asks.open(tab, `${root}/${tab}/${file}`, file); answer(true); }
    }
    else if (verb === "open" && treeFilePath(path)) { if (asks.open === undefined) answer(false, undefined, "unavailable"); else { asks.open(tab, path); answer(true); } }
    else if (verb === "save" && typeof text === "string" && file === undefined && fileName(name)) settle(asks.save(tab, name, { text }));
    else if (verb === "save" && text === undefined && boardFilePath(file) && (name === undefined || fileName(name))) settle(asks.save(tab, name ?? file.split("/").at(-1)!, { file }));
    else if (verb === "command" && typeof name === "string" && COMMAND_NAME.test(name) && typeof text === "string" && text.length <= COMMAND_TEXT_MAX && (person === undefined || (typeof person === "string" && PERSON.test(person)))) {
      // The page asks as the maker of the page loaded, whatever the board lists now; a page cx wrote as `cx`, for which the box reads the packages whose parts it names.
      const by = live.page === undefined ? undefined : makerPackage(live.page.by) ?? "cx";
      if (by === undefined) answer(false, undefined, "not_registered");
      else if (asks.command === undefined) answer(false, undefined, "unavailable");
      else settle((person === undefined ? asks.command(tab, by, name, text) : asks.command(tab, by, name, text, person)).then(() => "handled"));
    }
    else {
      // A file link that leads nowhere is said on the board, where the seller pressed it.
      if (verb === "open") asks.refused?.(tab);
      answer(false, undefined, "malformed");
    }
  }
}
