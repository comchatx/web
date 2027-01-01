import { BOARD_MAX_FILES, BOARD_PART, BOARD_ROOT, fileKind, listedName, PAGE_FILE, PAGE_KINDS, readEntry, TASKS_PACKAGE, TASKS_TAB, titleShown, todoOrder, writeCursor, type BoardChange, type BoardSaid, type BoardEntry, type BoardLabel, type PageMaker } from "../shared/board.js";
import { BoardRefused, type Backend, type BoardPageRead, type OpenedFrom, type OpenRead } from "./backend.js";
import { CLOSED_PREFIX, FILE_ADDRESS, FILES_PREFIX, fileBox, fileKey, fileMark, fileName, isFileKey, kindMark, OpenFiles, type OpenFile } from "./board-files.js";
import { dragAlong, ORDER_PREFIX, OUT_PREFIX, StripPlaces, UNPINNED_PREFIX, type Half, type Places } from "./board-strip.js";
import { Pairs, PAIRS_PREFIX } from "./board-pairs.js";
import { SIDE_LEAST_REM, splitIcon, wireEdge } from "./board-split.js";
import { boardIcon } from "./board-column.js";
import { addressBox, bytesOf, copyButton, copyPicture, downloadButton, reloadButton } from "./board-address.js";
import { chevron, dialog, menu, menuRow, tip, toast } from "./forms.js";
import { sizeOf } from "./file-card.js";
import type { DraftStorage } from "./board-drafts.js";
import { iconName, PageCounts } from "./board-counts.js";
import { fall } from "./board-fall.js";
import { SeenBoards } from "./board-seen.js";
import { BoardFrame, movable, type BoardRows, type FramePorts } from "./board-frame.js";
import { BoardOff, boardShape, type Off, type OffPorts, type Place, type Under } from "./board-off.js";
import { baseCards, EMPTY_BOARD, entryKey, withRead, type BoardModel } from "./board-model.js";
import { h, keep, svg } from "./dom.js";
import type { FileNames } from "./paths.js";

const BOARD_FOLDER = /^board\/[^/]+\//;
import { renderMarkdown } from "./markdown.js";
import { quoteIcon } from "./message-rows.js";
import { QuotePick, type Locate } from "./quote-pick.js";
import { boardSource, type QuoteFrom } from "./quote.js";
import type { StringKey } from "./strings.js";
import { bar, type Twelfths } from "./waiting.js";

/** The parts of a tab read in one go at most: the whole of it is read, so a file that lands in it is seen. */
const TODO_PARTS = Math.ceil(BOARD_MAX_FILES / BOARD_PART);
/** The pictures 复制 puts on the clipboard, by their kind. */
const PICTURES: Readonly<Record<string, string>> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
/**
 * The bars of a file while it opens, as the sheet draws them at 1280 px: two groups of lines of different lengths, in twelfths of the
 * pane, since the app draws no width from an element's own style; 0 is the blank line between the groups.
 */
const FILE_WAIT: readonly (Twelfths | 0)[] = [6, 12, 11, 0, 4, 12, 10, 12, 5];

export type BoardPorts = {
  readonly backend: Pick<Backend, "board"> & Partial<Pick<Backend, "boardTab" | "boardOpen" | "boardViewer" | "boardOpened" | "boardCount" | "boardNamed">>;
  readonly say: (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;
  readonly now: () => number;
  /** A time as a row's time says it: the clock alone today, the day before it on any other. */
  readonly time: (time: number) => string;
  /** The clock alone, for a row under the day it was done. */
  readonly clock: (time: number) => string;
  /** A day as the sidebar names it. */
  readonly day: (time: number) => string;
  /** Whether the board is shown, or its count moved: the app draws the frame again. */
  readonly changed: () => void;
  /** Where the board keeps what it holds in the browser, one key each, for the account signed in: the pages' numbers, the files open, the cards seen. */
  readonly store?: DraftStorage;
  readonly account?: () => string | undefined;
  /** Whose files closed last are listed, where one account has several people: the account's where it is not given. */
  readonly person?: () => string | undefined;
  /** Where a tab's page is drawn and read, where the platform names the second site; without it a tab that holds a page is drawn as its cards. */
  readonly frame?: Omit<FramePorts, "say">;
  /** The seller showed a tab by their own press, on the strip: a board by its name, a file by its key. */
  readonly chose?: (tab: string) => void;
  /** The board was drawn: what it shows may be another tab than before, `back` where its own key went back to it. */
  readonly drew?: (back: boolean) => void;
  /** A press on the board shown, or a key in it: the seller took what it shows. */
  readonly pressed?: (tab: string) => void;
  /** Whether the board is in sight, the column open: the board shown is then seen, and its dot goes. */
  readonly inSight?: () => boolean;
  /** The board's name in its head, where it is not 看板: the organization's board's. */
  readonly title?: () => string;
  /** What the ids of this board's parts start with, where a second board stands in the page. */
  readonly ids?: string;
  /** A file cx named on a card pressed: the app shows it on its own tab and says so. Absent, a path on a card is its words. */
  readonly openFile?: (path: string, from: OpenedFrom) => void;
  /** Words of a card the board draws, quoted over the message box with where they were; absent where no chat stands beside the board. */
  readonly quote?: (words: string, from: QuoteFrom) => void;
  /** The files the board lists, a new value each time the list changes: a file a card names is the file box only where it is one of them. */
  readonly names?: () => FileNames;
  /** Where cx's computer stands, while it is not on to be read, and what the board's place offers then (`BoardOff`). */
  readonly computer?: Omit<OffPorts, "say" | "again"> & { readonly off: () => Off | undefined };
};

const crossIcon = (): SVGElement => svg("svg", { viewBox: "0 0 24 24", width: "14", height: "14", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "aria-hidden": "true", class: "icon" }, svg("path", { d: "M7 7l10 10M17 7L7 17" }));
const plusIcon = (): SVGElement => svg("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "aria-hidden": "true" }, svg("path", { d: "M12 5v14M5 12h14" }));
/** Chrome's mark for its extensions, a piece of a puzzle, in main's pen: the 插件看板 button. */
export const puzzleIcon = (): SVGElement => svg("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linejoin": "round", "aria-hidden": "true", class: "icon" }, svg("path", { d: "M3.3 8.7h4.2a3 3 0 1 1 3.6 0h4.2v4.2a3 3 0 1 1 0 3.6v4.2H3.3z" }));
/** A name for a board as the seller types it: one space for every run of them, none at either end. */
/** Where the box moves a card dealt with, under the same name; any other path, as it is. */
const doneOf = (path: string): string => path.replace(/^(board\/[^/]+\/[^/]+\/)todo\//, "$1done/");
const plainName = (typed: string): string => typed.replace(/\s+/g, " ").trim();
/** Whether the seller's system asks for less transparency: then the board's place while the computer is off has no glass. */
const clearView = (): boolean => typeof matchMedia === "function" && matchMedia("(prefers-reduced-transparency: reduce)").matches;

/** A tab of the strip: its press, the field its name is changed in, the mark that asks to delete it, and the dot of something unseen. */
type TabParts = { readonly wrap: HTMLElement; readonly button: HTMLButtonElement; readonly field: HTMLInputElement; readonly close: HTMLButtonElement; readonly dot: HTMLElement };
type FileTabParts = { readonly wrap: HTMLElement; readonly button: HTMLButtonElement; readonly close: HTMLButtonElement; readonly dot: HTMLElement };
/**
 * An open file as last read: opening, drawn by a page (a viewer, or the file itself where it is HTML), the platform's plain row, too large,
 * gone, cx's computer off, or not read; `stale` where it changed since, to be read when its tab is next shown.
 */
type FileRead = {
  readonly from: OpenedFrom;
  readonly state: "opening" | "page" | "plain" | "large" | "gone" | "off" | "unreadable";
  readonly size?: number;
  readonly modified?: number;
  readonly page?: BoardPageRead;
  /** A card's title from its head, where its tab's own page draws it: its tab is named so. */
  readonly title?: string;
  readonly stale?: true;
};
/** The line a file's tab draws where it shows no file. */
const FILE_LINES = { large: "board.tooLarge", gone: "board.gone", off: "cx.computer.off", unreadable: "board.unreadable" } as const satisfies Readonly<Record<string, StringKey>>;
/** One of the strip's places: a tab, or two joined, the left one first. */
type Unit = readonly [string] | readonly [string, string];

/**
 * Where the strip goes when the tab it shows leaves it, in this window or another (sheet 3's one rule): the next tab of the strip as it
 * stood that is still on it, else the one before, else none.
 */
export const successor = (order: readonly string[], gone: string, stays: (key: string) => boolean): string | undefined => {
  const at = order.indexOf(gone);
  return order.slice(at + 1).find(stays) ?? order.slice(0, Math.max(at, 0)).reverse().find(stays);
};
/** A read that drew no file, as the platform said why. */
const notShown = (from: OpenedFrom, open: OpenRead): FileRead =>
  open.kind === "large" ? { from, state: "large", size: open.size, modified: open.modified } : { from, state: open.kind === "gone" ? "gone" : open.kind === "off" ? "off" : "unreadable" };

/** A card, drawn once per file: `update` takes the row again under the same key, its time, title and words set in place. */
type Card = HTMLElement & { update?: (data: unknown) => void };
/** The tab a file is a card of, and its path there, as that tab's listing gave them. */
export type FileOwner = { readonly tab: string; readonly file: string };

/** The tab one of our packages draws its page on, among a read's pages; none where it draws none. */
const pageTab = (pages: ReadonlyMap<string, PageMaker>, name: string): string | undefined => [...pages].find(([, by]) => by.kind === "ours" && by.package === name)?.[0];
/**
 * The board's one id builder: its kind, then a key with every character outside `[A-Za-z0-9-]` written as `_` and four hex digits, `_`
 * itself first among them, so two keys are never one id, and every `id` and each reference to one is made here.
 */
const idOf = (kind: "u" | "tab" | "file", key: string): string =>
  `board-${kind}-${key.replace(/[^A-Za-z0-9-]/g, (char) => `_${char.charCodeAt(0).toString(16).padStart(4, "0")}`)}`;

/**
 * One side of the board's place: a board's cards, a file's facts and the file, and the page's view where the frame draws one; the key of
 * the tab it shows. The board has one; a second stands beside it while two tabs are shown side by side.
 */
type Side = {
  readonly body: HTMLElement; readonly pendingPane: HTMLElement; readonly lookSection: HTMLElement; readonly lookList: HTMLElement;
  readonly emptyTitle: HTMLElement; readonly emptyWords: HTMLElement; readonly emptyLine: HTMLElement;
  /** A file's tab: one row of its facts on the wash, then the file, drawn by a page in the frame or here. */
  readonly fileHead: HTMLElement; readonly filePane: HTMLElement;
  /** The board's shape on a side that holds nothing while the side beside it holds what it drew: under one glass, or breathing while its board is read. */
  readonly shape: HTMLElement;
  /** The frame's view this side shows a page in. */
  readonly at: 0 | 1;
  key: string | undefined;
};
function makeSide(at: 0 | 1): Side {
  const end = at === 0 ? "" : "-b";
  const lookList = h("div", { class: "board-list board-cols" });
  const lookSection = h("section", { class: "board-section", hidden: true }, lookList);
  // A board with nothing on it, and the board's place with no tab on the strip: a mark, a title and one line, in the middle.
  const emptyTitle = h("h3", { class: "board-empty-title", id: `board-empty-title${end}` });
  const emptyWords = h("p", {});
  const emptyLine = h("div", { class: "board-empty" }, boardIcon(), emptyTitle, emptyWords);
  const pendingPane = h("div", { class: "board-pane", id: `board-pending${end}`, role: "tabpanel" }, lookSection, emptyLine);
  const fileHead = h("div", { class: "file-head address-row", hidden: true });
  const filePane = h("div", { class: "board-pane file-pane", id: `board-file${end}`, role: "tabpanel", hidden: true });
  const shape = boardShape();
  shape.hidden = true;
  const body = h("div", { class: "board-body" }, pendingPane, fileHead, filePane, shape);
  return { body, pendingPane, lookSection, lookList, emptyTitle, emptyWords, emptyLine, fileHead, filePane, shape, at, key: undefined };
}

/** The page's rem in pixels. */
const remOf = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/** How long a spoken line stands, as the app's (`app.ts`). */
const HEARD_MS = 1500;

/**
 * The board, the column's one page: a strip of tabs, one per directory of the board, each drawn as its files' cards
 * or as the page its folder holds, and the files cx named open on tabs of their own. Each card is kept from draw to draw, so the focus
 * stays on it.
 */
export class BoardView {
  #model: BoardModel = EMPTY_BOARD;
  #reading: Promise<void> | undefined;
  /** The board's first read has ended, answered or not: the wait it drew is over. */
  #settled = false;
  /** The tab shown is a board of the base's own the board's first read has not reached yet. */
  #unread(): boolean { return this.#shownFile() === undefined && this.#unreadKey(this.tab); }
  /** A tab that is a board of the base's own the board's first read has not reached yet. */
  #unreadKey(key: string): boolean { return !this.#settled && !isFileKey(key) && key !== this.tasksTab && !this.#framed().has(key) && !this.#model.others.has(key); }
  #again = false;
  /** Boards this page made, renamed, deleted or brought back: a read under way across one holds the tabs from before it. */
  #moved = 0;
  /** Reads asked, and the one whose answer the model holds: a page's `rows` names the read its parts come from. */
  #asked = 0;
  #held = 0;
  /** The tabs the last read read whole: a tab it could not read holds its rows from before. */
  #readWhole: ReadonlySet<string> = new Set();
  /** Of those, the tabs a package's page draws, the module's aside: read by their first part, which holds their newest for the dot. */
  #firstPart: ReadonlySet<string> = new Set();
  /** The time of each part's last row a page's `rows` was handed from the box, by tab and `next`: where the part after it starts. */
  #partEnds = new Map<string, number>();
  /** The tab the seller chose, while the board holds it; none chosen, 待办, else the first. */
  #tab: string | undefined;
  /** The base's strip: one tab per directory of the board, by name. */
  readonly #strip = h("div", { class: "board-tabs", role: "tablist" });
  /** The two scroll chevrons, one at each edge of the strip, shown where tabs lie past it (`#cut`). */
  readonly #more = { start: this.#moreMark("start"), end: this.#moreMark("end") };
  readonly #stripButtons = new Map<string, HTMLButtonElement>();
  readonly #tabParts = new Map<string, TabParts>();
  /** The plus, after the strip: a board of the base's own made at once. */
  readonly #add: HTMLButtonElement;
  /** 插件看板, after the plus: a row for each board a plugin's page draws, on the strip or taken off it; none where no plugin gives one. */
  readonly #plugins: HTMLButtonElement;
  readonly #pluginList = h("div", { class: "f-menu board-plugin-menu", role: "menu" });
  readonly #pluginRows = new Map<string, HTMLElement>();
  /** 最近关闭, below what is open. */
  readonly #closedRule = h("div", { class: "f-menu-rule", role: "separator" });
  readonly #closedHead = h("div", { class: "closed-head", id: "board-closed" });
  readonly #closedRows = h("div", { class: "closed-rows", role: "group", "aria-labelledby": "board-closed" }, this.#closedHead);
  /** The strip's order as the seller set it, and the plugins' boards taken off it. */
  readonly #places: StripPlaces;
  /** A read named the board's tabs: an empty list then means no board, not a read that did not say. */
  #tabsSaid = false;
  /** What the name field says of a name it cannot take, under the field. */
  readonly #note = h("p", { class: "cx-tip tab-note", id: "board-rename-note", role: "status", hidden: true });
  /** The board whose name is a field, and the board a press is making, renaming or deleting on the box. */
  #renaming: string | undefined;
  #changing = false;
  /** The boards whose delete the box has not answered yet: another confirm of one sends nothing. */
  readonly #deleting = new Set<string>();
  /** The question before a delete, while it is asked. */
  #asking: { readonly shut: () => void } | undefined;
  /** Whether the last read was the box's own, not what was kept while it sleeps: a board is made, renamed or deleted only then. */
  #live = false;
  /** The newest card the seller saw on each board of the base's own, for the dot. */
  readonly #seen: SeenBoards;
  /** The boards a page's ask marked, the door having kept it waiting or refused it. */
  readonly #doorMarked = new Set<string>();
  readonly #title = h("h2", { class: "board-title unseen", id: "board-title" });
  /** The tab a page's show left, while one key in the head goes back to it: one step, never a history. */
  #back: { readonly tab: string; readonly at: string } | undefined;
  /** Where each tab's side stood when it was last shown, by its key: shown again, it stands there. */
  readonly #stood = new Map<string, number>();
  /** The key is going back now. */
  #returned = false;
  /** The way back's key: the arrow alone, as the create-organisation page's 返回 draws it, in the landing tab's address row; no tip. */
  readonly #backKey = h("button", { type: "button", class: "page-icon f-icon frame-back", "data-key": "board-back", onclick: () => this.#goBack() },
    svg("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, svg("path", { d: "M19 12H5M11 18l-6-6 6-6" })));
  readonly head: HTMLElement;
  /** The board's place, and the side beside it while two tabs stand side by side. */
  readonly #sides: readonly [Side, Side] = [makeSide(0), makeSide(1)];
  /** Between the two sides, the edge that sets their widths, as the column's divider sets the column's. */
  readonly #edge = h("div", { class: "board-edge", role: "separator", tabindex: "0", "aria-orientation": "vertical", hidden: true });
  /** The half of the board a tab dragged down from the strip would take. */
  readonly #drop = h("div", { class: "board-drop", "aria-hidden": "true", hidden: true });
  readonly #views = h("div", { class: "board-place" }, this.#sides[0].body, this.#edge, this.#sides[1].body, this.#drop);
  /** The tabs the seller set side by side, kept in the browser for the account. */
  readonly #pairs: Pairs;
  /** Whether the board was wide enough for two sides at the last draw. */
  #wide = false;
  /** The two tabs shown side by side at the last draw, the left one first; none while one is shown. */
  #both: readonly [string, string] | undefined;
  /** 分屏, after 插件看板: the tabs to set beside the one in use, or, two shown, 左右互换 and 退出分屏. */
  readonly #split: HTMLButtonElement;
  readonly #splitList = h("div", { class: "f-menu board-split-menu", role: "menu" });
  /**
   * The place for the computer's state, or none. As the computer goes off under a seller in the board, the keyboard goes to the place,
   * never to the press that starts it; as it comes on, from the place to the tab shown.
   */
  #drawOff(off: Place | undefined, held: boolean, under: Under | undefined): void {
    if (this.#off === undefined) return;
    const was = this.#off.off;
    const shown = this.#sides.filter((side) => !side.body.hidden);
    const glassed = this.#sides.some((side) => side.body.classList.contains("under-glass")) || this.#views.classList.contains("under-glass") || this.#off.element.classList.contains("glass");
    const placed = document.activeElement !== null && this.#off.element.contains(document.activeElement);
    // One place over both sides while two are shown, its glass over both; else in the one side shown. Moving it loads no page.
    const home = this.#both !== undefined ? this.#views : shown[0]?.body ?? this.#sides[0].body;
    if (this.#off.element.parentElement !== home) home.append(this.#off.element);
    this.#off.draw(off, under);
    // What lies under the glass is drawn and out of reach: no press, no key, nothing a screen reader reads.
    const last = under === "last";
    const two = this.#both !== undefined;
    this.#views.classList.toggle("under-glass", two && off !== undefined);
    this.#edge.inert = off !== undefined;
    for (const side of this.#sides) {
      const glass = last && shown.includes(side);
      side.body.classList.toggle("under-glass", glass);
      side.body.classList.toggle("starting", glass && off === "starting");
      for (const pane of side.body.children) {
        if (pane === this.#off.element || !(pane instanceof HTMLElement)) continue;
        pane.inert = glass;
        if (glass) pane.setAttribute("aria-hidden", "true"); else pane.removeAttribute("aria-hidden");
      }
      // The glass clears over the board as it comes, once; under reduced motion it is clear at once.
      if (was !== undefined && off === undefined && glassed && shown.includes(side)) side.body.classList.add("unglass");
      if (off !== undefined) side.body.classList.remove("unglass");
    }
    this.#off.element.style.top = last && !two ? `${(home as HTMLElement).scrollTop}px` : "";
    // A page that did not load while the computer was off is read once more as it comes on; one that loaded is left as it is.
    if (was !== undefined && off === undefined && this.#frame !== undefined) this.#frame.renew(this.#frame.failed);
    if (was === undefined && off !== undefined && held) this.#off.focus();
    if (was !== undefined && off === undefined && placed) this.#shownButton()?.focus({ preventScroll: true });
    // The computer that came on is said once, in place of the start's sentence the place said.
    if (was === "starting" && off === undefined) this.#tell(this.ports.say("cx.computer.on"));
  }

  /** 引用 over words selected in a card the board draws, where a chat stands to take them. */
  readonly #pick: QuotePick | undefined;
  /** Whether this press of Escape hid 引用: the key is then spent on it. */
  pickTook(event: Event): boolean { return this.#pick?.took(event) === true; }

  /** A tab's page in a frame, where the platform names the second site. */
  readonly #frame: BoardFrame | undefined;
  /** The tabs that hold a page, as the last read said, and who made each. */
  #pages: ReadonlyMap<string, PageMaker> = new Map();
  /** Whether a read has said the board's pages yet: a box asleep answers what was kept, which says nothing of them. */
  #pagesSaid = false;
  /** The names packages give their tabs, by folder. */
  #names: ReadonlyMap<string, BoardLabel> = new Map();
  /** The living pages the last read did not name, kept for it: a second read in a row that does not name one lets it go. */
  #missed: ReadonlySet<string> = new Set();
  /** The numbers the pages gave the board's icon, by tab, kept in the browser for the account. */
  readonly #counts: PageCounts;
  /** The board's root in the tree, as its first part named it. */
  #root: string | undefined;
  /** The files open as tabs, kept in the browser for the account, and the one shown in its folder's stead. */
  readonly #openFiles: OpenFiles;
  #file: string | undefined;
  /** Each open file as last read this visit, and the newest read asked for each. */
  readonly #fileReads = new Map<string, FileRead>();
  readonly #owners = new Map<string, FileOwner>();
  readonly #fileTurns = new Map<string, number>();
  /** The files that changed while another tab was shown: each tab carries the dot until it is shown. */
  readonly #fileFresh = new Set<string>();
  readonly #fileTabs = new Map<string, FileTabParts>();
  /** The board's place while cx's computer is off, in every tab's stead. */
  readonly #off: BoardOff | undefined;
  readonly #announce = h("span", { class: "unseen", role: "status" });
  readonly #notice = toast();
  /** The board deleted last, as it stood, while its notice offers to bring it back. */
  #deleted: { readonly tab: string; readonly at: number; readonly place: number; readonly entries: readonly BoardEntry[] | undefined; readonly page: PageMaker | undefined } | undefined;
  readonly page: HTMLElement;
  /** Each card, by its tab and its file's key (`entryKey`), so two versions of one name are two cards, and each tab's its own. */
  readonly #cards = new Map<string, Card>();

  constructor(readonly ports: BoardPorts, readonly language: () => "en" | "zh") {
    this.#counts = new PageCounts(ports.backend.boardCount === undefined ? undefined : (tab, n, words) => ports.backend.boardCount!(tab, n, words));
    this.#seen = new SeenBoards(ports.store, () => ports.account?.());
    this.#add = tip(h("button", { type: "button", class: "page-icon f-icon board-add", hidden: true, onclick: () => { void this.#make(); } }, plusIcon()) as HTMLButtonElement, () => [ports.say("base.newBoard")]);
    this.#places = new StripPlaces(ports.store, () => ports.account?.(), () => (this.#model.shown === true ? this.#allOrder() : undefined));
    this.#plugins = tip(h("button", { type: "button", class: "page-icon f-icon board-plugins", hidden: true }, chevron(), h("span", { class: "page-dot", "aria-hidden": "true", hidden: true })) as HTMLButtonElement, () => [ports.say("board.plugins")]);
    menu(this.#plugins, this.#pluginList);
    const asks = ports.frame?.asks;
    // A page's number is the board's to keep and draw; every other ask is the app's.
    this.#openFiles = new OpenFiles(ports.store, () => ports.account?.(), () => (ports.person ?? ports.account)?.());
    // Two windows of the browser keep one strip: the files open, their order and the boards taken off; each keeps the tab it shows.
    addEventListener("storage", (event) => {
      if (event.key !== null && ![FILES_PREFIX, CLOSED_PREFIX, ORDER_PREFIX, UNPINNED_PREFIX, OUT_PREFIX, PAIRS_PREFIX].some((prefix) => event.key!.startsWith(prefix))) return;
      const order = this.#stripOrder();
      const shown = this.#shownKey();
      this.#openFiles.forget();
      this.#places.reread();
      // The pairs and their edges are the strip's too: two windows show the same two side by side, each the tab it chose in use.
      this.#pairs.forget();
      for (const held of [...this.#fileReads.keys()]) if (!this.#openFiles.has(held)) this.#forget(held);
      // The tab shown here stays chosen; taken off or closed there, it gives way as a tab closed here does; put back there, it stays where
      // this window went.
      const now = this.#stripOrder();
      this.#select(now.includes(shown) ? shown : successor(order, shown, (key) => now.includes(key)));
      this.#reloadPages();
      this.draw();
      this.ports.changed();
    });
    const pages = ports.frame;
    // A file's tab is drawn by the page its read gave, kept here; any other tab's page is read by the frame.
    this.#frame = pages === undefined ? undefined : new BoardFrame({ ...pages, root: () => this.#root, read: (tab) => (isFileKey(tab) ? this.#filePage(tab) : pages.read(tab)), say: ports.say, name: (tab) => (isFileKey(tab) ? this.#fileTitle(tab.slice(1)) : this.label(tab)), ...(asks === undefined ? {} : { asks: { ...asks, count: (tab, n, words) => { if (this.#framed().has(tab) && this.#counts.set(tab, n, words)) { this.draw(); this.ports.changed(); } },
      // A press in the page beside the one in use takes it into use, as Chrome's split view and Claude's panes do.
      // A page put away lives on out of sight: its own ask to be shown neither brings it back nor marks the board.
      pressed: (tab) => { this.#took(tab); asks.pressed(tab); }, show: (tab, name) => { if (!this.#offStrip(tab)) asks.show(tab, name); }, refused: () => this.#notice.tell(ports.say("sw.moveFailed")) } }) });
    const [left, right] = this.#sides;
    if (this.#frame !== undefined) { left.body.append(this.#frame.element); right.body.append(this.#frame.beside); }
    // A second board in the page names its parts apart, so each board's labels and controls name its own.
    for (const one of [this.#note, this.#title, ...this.#sides.flatMap((side) => [side.emptyTitle, side.pendingPane, side.filePane]), ...(this.#frame === undefined ? [] : [this.#frame.element, this.#frame.beside])]) one.id = this.#ids(one.id);
    this.#off = ports.computer === undefined ? undefined : new BoardOff({ ...ports.computer, again: () => { this.#settled = false; void this.read(); this.draw(); }, say: ports.say, ...(ports.ids === undefined ? {} : { ids: ports.ids }) });
    if (this.#off !== undefined) left.body.append(this.#off.element);
    right.body.hidden = true;
    for (const side of this.#sides) {
      side.body.addEventListener("animationend", (event) => { if (event.animationName === "off-unglass") side.body.classList.remove("unglass"); });
      // A press in a side, or the keyboard going into it, takes its tab into use while two are shown.
      side.body.addEventListener("pointerdown", () => { if (side.key !== undefined) this.#took(side.key); }, true);
      side.body.addEventListener("focusin", () => { if (side.key !== undefined) this.#took(side.key); });
    }
    this.#pairs = new Pairs(ports.store, () => ports.account?.());
    this.#split = tip(h("button", { type: "button", class: "page-icon f-icon board-split", hidden: true }, splitIcon()) as HTMLButtonElement,
      () => [ports.say(this.#split.getAttribute("aria-disabled") === "true" ? "board.splitNarrow" : "board.split")]);
    // Off, 分屏 opens nothing: its press and its keys stop before the menu hears them.
    const refused = (event: Event): void => { if (this.#split.getAttribute("aria-disabled") === "true" && (event.type === "click" || ["Enter", " ", "ArrowDown", "ArrowUp"].includes((event as KeyboardEvent).key))) { event.preventDefault(); event.stopImmediatePropagation(); } };
    this.#split.addEventListener("click", refused);
    this.#split.addEventListener("keydown", refused);
    this.#split.addEventListener("click", () => this.#drawSplitMenu(), true);
    this.#split.addEventListener("keydown", (event) => { if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) this.#drawSplitMenu(); }, true);
    menu(this.#split, this.#splitList);
    wireEdge(this.#edge, {
      say: ports.say, views: this.#views,
      share: () => (this.#both === undefined ? undefined : this.#pairs.of(this.#both[0])?.share),
      set: (share, keep) => { if (this.#both !== undefined) { this.#pairs.share(this.#both[0], share, keep); this.#placeEdge(); } },
    });
    // The strip's tabs, as the views are: the arrows go to the one before or after, Home to the first, End to the last.
    this.#strip.addEventListener("keydown", (event) => {
      if (!(event.target instanceof HTMLElement) || event.target.getAttribute("role") !== "tab") return;
      // A file's tab closes at Delete with no question: the file stays on the computer.
      const file = this.#shownFile();
      // Control+Shift with ← or →, as Claude's strip: the tab moves one place, the keyboard staying on it.
      if (event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        const held = event.target.closest<HTMLElement>(".board-tab-wrap")?.dataset["key"];
        if (held !== undefined) this.#move(held, event.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (event.key === "Delete" && file !== undefined) { event.preventDefault(); this.#closeFile(file); return; }
      // A plugin's board leaves the strip at Delete with no question, as at its ×: nothing is deleted.
      if (event.key === "Delete" && this.#plugin(this.tab)) { event.preventDefault(); this.#takeOff(this.tab); return; }
      // On a board of the base's own: Delete asks to delete it; F2, as a spreadsheet's sheets have it, or Enter, as a file's name, changes its name.
      if (event.key === "Delete" && file === undefined && this.#own(this.tab) && this.#off?.off === undefined) { event.preventDefault(); this.#askDelete(this.tab); return; }
      if ((event.key === "F2" || event.key === "Enter") && !event.repeat && file === undefined && this.#own(this.tab) && this.#off?.off === undefined) { event.preventDefault(); this.#startRename(this.tab); return; }
      // Only an arrow, Home or End alone chooses another tab.
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      const names = this.#stripOrder();
      const at = names.indexOf(this.#shownKey());
      const to = ({ ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: names.length - 1 } as Readonly<Record<string, number>>)[event.key];
      if (to === undefined || names.length === 0) return;
      event.preventDefault();
      const name = names[(to + names.length) % names.length]!;
      if (isFileKey(name)) this.#chooseFile(name.slice(1)); else this.#setTab(name);
      this.#shownButton()?.focus();
    });
    this.head = h("div", { class: "board-head" }, this.#title, h("div", { class: "board-strip" }, h("div", { class: "board-tabs-room" }, this.#more.start, this.#strip, this.#more.end), this.#add, this.#plugins, this.#split), this.#note);
    this.page = h("div", { class: "board-page" }, this.#views, this.#notice.element, this.#announce);
    for (const part of [this.page, this.#strip]) part.addEventListener("keydown", (event) => {
      if (this.#notice.element.hidden || event.key.toLowerCase() !== "z" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]") !== null) return;
      event.preventDefault();
      void this.#undoDelete();
    });
    const quoting = ports.quote;
    if (quoting !== undefined) {
      // Words selected in a card the board draws float the chat's own 引用, quoted with the card's title and the board's name.
      this.#pick = new QuotePick({
        main: this.page, scroller: left.body, soon: (then) => setTimeout(then, 0),
        words: () => ({ quote: ports.say("quote.quote"), selection: ports.say("quote.selection") }),
        locate: cardText,
        quote: (picked) => {
          const card = [...this.#views.querySelectorAll<HTMLElement>(".board-generic")].find((one) => one.dataset["file"] === picked.key);
          const tab = card?.dataset["tab"] ?? this.tab;
          const title = card?.querySelector(".board-entry-title")?.textContent ?? "";
          quoting(picked.words, { board: tab, card: picked.key, label: boardSource(this.label(tab), { card: picked.key, title }) });
        },
      });
      this.page.append(this.#pick.element);
    }
    // A press on the board shown, or a key in it but Escape and Tab: the seller took what it shows.
    this.page.addEventListener("pointerdown", () => this.ports.pressed?.(this.tab), true);
    this.page.addEventListener("keydown", (event) => { if (event.key !== "Escape" && event.key !== "Tab") this.ports.pressed?.(this.tab); }, true);
    // The cards fall again as the board's width or a card's height changes.
    if (typeof ResizeObserver === "function") { const falls = new ResizeObserver(() => this.#fall()); for (const side of this.#sides) falls.observe(side.body); }
    // Two side by side need the room of two; narrowed past it only the one in use stays, and widened both come back.
    if (typeof ResizeObserver === "function") new ResizeObserver(() => { if (this.#wide !== this.#isWide()) this.draw(); else this.#placeEdge(); }).observe(this.#views);
    // A row of tabs cut by the board's width fades where tabs lie past its edge, and keeps the chosen one in sight as the board narrows.
    this.#strip.addEventListener("scroll", () => this.#cut(), { passive: true });
    // Narrowed, the strip brings the chosen tab back into sight; any other change of its width keeps where the seller scrolled it.
    if (typeof ResizeObserver === "function") new ResizeObserver(() => {
      const width = this.#strip.clientWidth;
      if (width < this.#stripWidth || (this.#stripWidth === 0 && width > 0)) this.#chosenInSight(); else this.#cut();
      this.#stripWidth = width;
    }).observe(this.#strip);
    // The keyboard reaching the chosen tab finds it clear of the fade, its ring in sight: after the browser's own scroll to the focus. A pointer's
    // press focuses too, before its click: the strip stays still then, so the click lands on the tab pressed, and the draw of the tab chosen
    // brings it into sight.
    this.#strip.addEventListener("focusin", (event) => { if (event.target instanceof Element && event.target.matches(":focus-visible")) queueMicrotask(() => this.#chosenInSight()); });
    // A drag chooses nothing: once it ends, the keyboard is on the tab shown, so a key moves the tab it is on.
    dragAlong(this.#strip, { fade: () => this.#fade(), cut: () => this.#cut(), places: (held) => this.#around(held), moved: (places, to, inside) => this.#placed(places, to, inside),
      // A drag begun on a × drawn under the pointer leaves the keyboard on the page once the × goes: it comes to the tab shown too.
      ended: () => { if (this.#strip.contains(document.activeElement) || document.activeElement === document.body) this.#shownButton()?.focus({ preventScroll: true }); },
      // Down into the board, a tab not shown there is set beside what is: the half under the pointer is marked, and taken where it is let go.
      out: { half: (key, x, y) => this.#halfAt(key, x, y), mark: (half) => this.#markDrop(half), drop: (key, half) => this.#join(key, this.#shownKey(), half, true) } });
  }

  get model(): BoardModel { return this.#model; }

  /**
   * The tab the strip last brought into sight, and whether its name was a field then, so a draw that keeps both leaves where the seller
   * scrolled the strip; a name field closing redraws the tab at its own width, which is brought into sight again. Its place on the row too:
   * a tab before it that grows, by a count that comes, would push it under the fade.
   */
  #inSight: string | undefined;
  #stripWidth = 0;
  #sight(): string { const file = this.#shownFile(); const wrap = file === undefined ? this.#tabParts.get(this.tab)?.wrap : this.#fileTabs.get(file)?.wrap; return `${this.#shownKey()}\n${this.#renaming === this.tab ? "editing" : ""}\n${wrap?.offsetWidth ?? 0}\n${wrap?.offsetLeft ?? 0}`; }
  /** The strip fades at an edge where tabs lie past it (`cut-start`, `cut-end`). */
  #cut(): void {
    const strip = this.#strip;
    const room = strip.getBoundingClientRect();
    const first = strip.firstElementChild?.getBoundingClientRect(), last = strip.lastElementChild?.getBoundingClientRect();
    strip.classList.toggle("cut-start", first !== undefined && first.left < room.left - 0.5);
    strip.classList.toggle("cut-end", last !== undefined && last.right > room.right + 0.5);
    this.#more.start.hidden = strip.hidden || !strip.classList.contains("cut-start");
    this.#more.end.hidden = strip.hidden || !strip.classList.contains("cut-end");
  }

  /** A scroll chevron: pressed, the strip scrolls a page that way, at once under reduced motion; the pointer's alone, hidden from a screen reader. */
  #moreMark(side: "start" | "end"): HTMLElement {
    const mark = h("span", { class: `board-tabs-more ${side}`, "aria-hidden": "true" }, chevron());
    mark.hidden = true;
    // The keyboard stays where it was: the press scrolls the strip and takes no focus.
    for (const kind of ["pointerdown", "mousedown"] as const) mark.addEventListener(kind, (event) => event.preventDefault());
    mark.addEventListener("click", () => {
      const strip = this.#strip, fade = this.#fade();
      const page = Math.max(strip.clientWidth - 2 * fade, strip.clientWidth / 2);
      // What a page would leave that way, if less than the edge, goes too: no press leaves a sliver behind the chevron.
      const left = side === "start" ? strip.scrollLeft : strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
      const by = left - page < fade ? left : page;
      strip.scrollBy({ left: side === "start" ? -by : by, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    return mark;
  }
  /** A cut edge is the chevron over --space-7 and the fade on past it over --space-6: the chosen tab, a drag and a page keep clear of it all. */
  #fade(): number {
    const px = (name: string): number => {
      const said = getComputedStyle(this.#strip).getPropertyValue(name).trim();
      return (parseFloat(said) || 0) * (said.endsWith("rem") ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 : 1);
    };
    return px("--space-7") + px("--space-6");
  }
  /** The chosen tab scrolled into the strip's sight, clear of the fade where it fits, and the strip alone scrolled. */
  #chosenInSight(): void {
    const file = this.#shownFile();
    const wrap = file === undefined ? this.#tabParts.get(this.tab)?.wrap : this.#fileTabs.get(file)?.wrap;
    const strip = this.#strip;
    if (wrap !== undefined && wrap.isConnected && !strip.hidden) {
      const room = strip.getBoundingClientRect();
      const at = wrap.getBoundingClientRect();
      const fade = this.#fade();
      // In the row's own reckoning: clear of the fade at an end the row is scrolled from, and its start first, so a tab wider than the
      // row less its fades shows where its name begins.
      const most = strip.scrollWidth - strip.clientWidth;
      const start = at.left - room.left + strip.scrollLeft, end = at.right - room.left + strip.scrollLeft;
      let to = strip.scrollLeft;
      if (end - to > strip.clientWidth - fade) to = Math.min(most, end - strip.clientWidth + fade);
      if (start - to < fade) to = Math.max(0, start - fade);
      // Past the last tab lies only its own end; a chevron over it would point at no more tabs, so the strip goes to its end where the tab
      // then stands whole. One wider than the row keeps its start first: a name the seller reads, its × cut at the end.
      if (wrap.nextElementSibling === null && end - to > strip.clientWidth - fade && start >= most) to = most;
      strip.scrollLeft = to;
      this.#inSight = this.#sight();
    }
    this.#cut();
  }
  /** Whether the account's packages show the board, as the last read said; unknown before one answered. */
  get shown(): boolean | undefined { return this.#model.shown; }

  /**
   * What the board's place draws, none where the board is drawn. Until the first read ends, and the one 重试 asks after it, and on
   * a tab of the base's own not read yet while the rest of the board comes, the board's shape breathes, with no glass and no word of the
   * computer; a first read that ended unanswered leaves the computer's own state, and over a computer that is on, that it did not load.
   */
  get place(): Place | undefined {
    const shown = this.#model.shown;
    if (shown === false) return undefined;
    if (shown === undefined && !this.#settled) return "reading";
    return this.ports.computer?.off() ?? (shown === undefined ? "lost" : shown === true && this.#unread() ? "reading" : undefined);
  }
  /** The count beside the board's icon: the sum of the numbers pages gave; the base counts nothing (round 9). */
  get count(): number {
    if (this.#model.shown !== true) return 0;
    return this.#counts.all([...this.#framed().keys()]).reduce((sum, one) => sum + one.n, 0);
  }

  /**
   * The board's icon's name for its count: the pages' words for their numbers; with no number, 「看板，有新内容」 where a board of the
   * base's own holds something unseen.
   */
  get countName(): string {
    const pages = this.#model.shown === true ? this.#counts.all(this.#model.tabs.filter((tab) => this.#framed().has(tab))) : [];
    if (this.count === 0 && this.fresh) return this.ports.say("frame.boardNew");
    return iconName(0, pages, this.ports.say, this.language() === "zh" ? "，" : ", ");
  }

  /**
   * Whether a board of the base's own holds something the seller has not seen, or a page's ask the door kept waiting or refused marks its
   * board: the icon's dot, while it carries no number.
   */
  get fresh(): boolean { return this.#model.shown === true && [...[...this.#fileFresh].map(fileKey), ...this.#model.tabs.filter((tab) => this.#fresh(tab) || this.#doorMarked.has(tab))].some((key) => !this.#offStrip(key)); }

  /**
   * A page asked for its board and the door kept it waiting or refused it (round 9, "The door, and what bounds it"): its tab carries the
   * dot, and the icon its number or the dot, until the seller opens that board.
   */
  doorMarked(tab: string): void {
    if (this.#doorMarked.has(tab) || !this.#model.tabs.includes(tab)) return;
    this.#doorMarked.add(tab);
    this.draw();
    this.ports.changed();
  }

  /** A board of the base's own, not drawn as a page, whose newest card is newer than the seller saw. */
  #fresh(tab: string): boolean {
    if (this.#framed().has(tab)) return false;
    return this.#seen.fresh(tab, this.#newest(tab));
  }

  /**
   * The board deleted last, brought back while its notice shows: the box moves it back, and it stands in its place again, shown, with the
   * keyboard on its tab. One the box does not bring back stays deleted, and the notice stays for its time.
   */
  async #undoDelete(): Promise<void> {
    const gone = this.#deleted;
    if (gone === undefined || this.ports.backend.boardTab === undefined) return;
    this.#deleted = undefined;
    try { await this.ports.backend.boardTab({ op: "restore", tab: gone.tab }); } catch { this.#deleted ??= gone; return; }
    this.#moved++;
    // A second board deleted meanwhile has the notice now, and it stays.
    if (this.#deleted === undefined) this.#notice.hide();
    this.#model = { ...this.#model, tabs: this.#model.tabs.includes(gone.tab) ? this.#model.tabs : this.#model.tabs.toSpliced(gone.at, 0, gone.tab), others: gone.entries === undefined ? this.#model.others : new Map([...this.#model.others, [gone.tab, gone.entries]]) };
    if (gone.page !== undefined) this.#pages = new Map([...this.#pages, [gone.tab, gone.page]]);
    this.#places.restore(gone.tab, gone.place);
    this.showTab(gone.tab);
    this.ports.changed();
    this.#shownButton()?.focus({ preventScroll: true });
    this.#tell(this.ports.say("base.restored", { name: gone.tab }));
    void this.read();
  }

  /** A board's cards as the base draws them. */
  #entriesOf(tab: string): readonly BoardEntry[] { return tab === this.tasksTab ? this.#model.todo : this.#model.others.get(tab) ?? []; }

  /** The tab a package draws its page on, as the last read with pages said; none where it draws none. */
  tabOf(name: string): string | undefined { return pageTab(this.#pages, name); }
  /** The module's tab, the one a read naming no tab reads: the tab its package draws its page on, else 待办, where it stands at 0.2.x. */
  get tasksTab(): string { return this.tabOf(TASKS_PACKAGE) ?? TASKS_TAB; }
  /** Whether the board's read names a tab's files by their path from it: all but 待办 drawn by no page, whose list names its cards in its own way. */
  pathNamed(tab: string): boolean { return tab !== TASKS_TAB || this.#pages.has(tab) || this.tabOf(TASKS_PACKAGE) !== undefined; }
  #newest(tab: string): number { return this.#entriesOf(tab).reduce((most, one) => Math.max(most, one.modified), 0); }

  /** A board of the base's own the seller may make, rename and delete: on a box that answered itself, not one a package's page is drawn on. */
  #own(tab: string): boolean {
    if (this.ports.backend.boardTab === undefined || !this.#live || this.#model.shown !== true) return false;
    const by = this.#pages.get(tab);
    return by === undefined || by.kind === "cx";
  }

  /** The tabs drawn as their page, and who made each: those that hold one, where the second site is named. */
  #framed(): ReadonlyMap<string, PageMaker> {
    if (this.#frame === undefined || this.#model.shown !== true) return new Map();
    return this.#pages;
  }

  /** Whether a tab is drawn as its page, as the last read with pages said; none until a read has said them. */
  drawsPage(tab: string): boolean | undefined { return this.#pagesSaid ? this.#framed().has(tab) : undefined; }

  /** Whether a tab's page can hold a card the app draws there: a package's page that has not failed to load; none until a read has said. */
  lends(tab: string): boolean | undefined { const drawn = this.drawsPage(tab); return drawn === true ? this.#pages.get(tab)?.kind !== "cx" && !this.#frame!.failed.includes(tab) : drawn; }

  /** What is asked changed: each page's places are given their cards again. */
  lentAgain(): void { this.#frame?.lentAgain(); }

  /** The names packages give their tabs, as the last read with pages said: a new map at each such read. */
  get names(): ReadonlyMap<string, BoardLabel> { return this.#names; }

  /** A tab's name as the board draws it: the one its package gives it in the page's language, else its folder's. */
  label(tab: string): string { return this.#names.get(tab)?.[this.language()] ?? tab; }

  #ids(id: string): string { return `${this.ports.ids ?? ""}${id}`; }
  #idOf(kind: "u" | "tab" | "file", key: string): string { return this.#ids(idOf(kind, key)); }

  /** The board's files changed: every page that lives hears it, with the files of its tab that changed where the event named them. */
  filesChanged(changed?: readonly BoardChange[]): void { this.#frame?.files(changed); }
  /** What its pages are told changed, who looks at the board or shares it, or whether the chat would retry: they are told again. */
  whoChanged(): void { this.#frame?.told(); }
  /** Where the keyboard lands as the column opens over the chat: the tab shown, else the plus. */
  get landing(): HTMLElement { return this.#shownButton() ?? this.#add; }

  /** The board's tabs, as the last read said. */
  get tabs(): readonly string[] { return this.#model.tabs; }

  /** The tab drawn: the one the seller chose while the board holds it, else the module's, else the first by name. */
  get tab(): string {
    const tabs = this.#model.tabs.filter((one) => !this.#offStrip(one));
    if (this.#tab !== undefined && tabs.includes(this.#tab)) return this.#tab;
    const module = this.tasksTab;
    return tabs.length === 0 || tabs.includes(module) ? module : this.#stripOrder().find((one) => !isFileKey(one))!;
  }

  /**
   * The board the seller can see: the tab shown, where it stands on the strip and no file's tab is shown; none where no board stands
   * there. What the door opens and what is seen go by it.
   */
  get visible(): string | undefined {
    if (this.#shownFile() !== undefined) return undefined;
    const tab = this.tab;
    return this.#model.tabs.includes(tab) && !this.#offStrip(tab) ? tab : undefined;
  }

  /** The open file whose mark a window's address holds (`tabAddress`); none where no file open here has it. */
  marked(address: string): string | undefined { return address.startsWith(FILE_ADDRESS) ? this.#openFiles.all.find((one) => fileMark(one) === address.slice(FILE_ADDRESS.length)) : undefined; }

  /** Shows a tab by its key on the strip, a file's among them, as a window of its own opens on the one shown where it was asked. */
  show(key: string): void {
    // A window's address names a file by its mark, found among the files open; an address from before named it by its path, as the key does.
    const marked = key.startsWith(FILE_ADDRESS) ? this.marked(key) ?? "" : undefined;
    if (marked === undefined && !isFileKey(key)) { this.showTab(key); this.ports.changed(); return; }
    const path = marked ?? key.slice(1);
    if (!this.#openFiles.has(path)) return;
    this.#showFile(path);
    this.ports.changed();
  }

  /** The key of the tab shown on the strip, a file's or a board's; none while nothing is shown. */
  get shownKey(): string | undefined { const order = this.#stripOrder(); return order.length === 0 ? undefined : this.#shownKey(); }
  /** The name of what the strip shows, a file's or a board's; none while nothing is shown. */
  get shownName(): string | undefined { const key = this.shownKey; return key === undefined ? undefined : this.#keyName(key); }

  /** Shows a tab: one the board does not hold yet is shown once a read brings it; a plugin's board taken off the strip comes back to its place. */
  showTab(tab: string): void { this.#putBack(tab); this.#tab = tab; this.#file = undefined; this.#reloadPages(); this.draw(); }

  /**
   * The pages the strip holds loaded where the computer is on; while it is off a page is read from nothing, and the read that follows its
   * start loads them.
   */
  #reloadPages(): void { if (this.#model.shown !== true || this.ports.computer?.off() === undefined) this.#frame?.keep(this.#allFramed()); }

  /** The file whose tab is shown, if one is. */
  get file(): string | undefined { return this.#shownFile(); }
  #shownFile(): string | undefined { return this.#file !== undefined && this.#openFiles.has(this.#file) ? this.#file : undefined; }
  /** The tab shown, as the strip orders it: a file's by its key, else the folder's name. */
  #shownKey(): string { const file = this.#shownFile(); return file === undefined ? this.tab : fileKey(file); }
  #shownButton(): HTMLButtonElement | undefined { const file = this.#shownFile(); return file === undefined ? this.#stripButtons.get(this.tab) : this.#fileTabs.get(file)?.button; }
  /**
   * Every tab that may stand on the strip, in the seller's order. Where the seller moved none, a tab stands right after the one it came from,
   * the newest first: a page cx made after its plugin's board, a file after the page that opened it; any other file at the end.
   */
  #allOrder(): readonly string[] {
    const pages = this.#model.tabs.filter((tab) => this.#homeOf(tab) !== undefined);
    const keys = this.#model.tabs.filter((tab) => !pages.includes(tab));
    const put = (key: string, by: string | undefined): void => { const at = by === undefined ? -1 : keys.indexOf(by); keys.splice(at === -1 ? keys.length : at + 1, 0, key); };
    for (const tab of pages.reverse()) put(tab, this.#homeOf(tab));
    for (const path of this.#openFiles.all) { const file = this.#openFiles.of(path)!; put(fileKey(path), file.page === true ? file.from : undefined); }
    return this.#places.ordered(keys);
  }
  /** The strip's tabs in order: every tab but the plugins' boards taken off it, and what stood in their groups. */
  #stripOrder(): readonly string[] { return [...this.#groups().values()].flat(2); }
  /**
   * The group a tab stands in, by its first tab: the one it came from, up through what opened what. Its own key for a tab that came from
   * none that is there, or that the seller moved out by hand (`out`); "" for what the chat opened, a group with no line that stands apart.
   */
  #group(key: string, out = this.#places.isOut(key)): string {
    const file = isFileKey(key) ? this.#openFiles.of(key.slice(1)) : undefined;
    const from = file === undefined ? this.#homeOf(key) : file.page === true ? file.from : "";
    if (out || from === undefined) return key;
    return from === "" ? "" : isFileKey(from) || this.#model.tabs.includes(from) ? this.#group(from) : key;
  }
  /**
   * The tab a place stands on the strip by. Of two joined, a group's first tab, so its group stays whole; else the one from the group they stand in,
   * told by the tab before them; else the one that is of no group. The other is a guest there, and goes back to its own group once the two part.
   */
  #lead(unit: Unit): string {
    const order = this.#allOrder(), before = order[order.findIndex((key) => unit.includes(key)) - 1] ?? "", group = (key: string): string => this.#group(key);
    if (unit.length === 1) return unit[0];
    return unit.find((key) => order.some((one) => one !== key && group(one) === key)) ?? unit.find((key) => group(key) === group(before)) ?? unit.find((key) => group(key) === key) ?? unit[0];
  }
  /** The strip's places by the group they stand in: a group where its first tab stands, that tab at its head, nothing else between; one in none by itself. */
  #groups(): ReadonlyMap<string, readonly Unit[]> {
    const units = this.#units(this.#allOrder().filter((key) => !this.#offStrip(key))), of = (unit: Unit): string => this.#group(this.#lead(unit));
    const head = (unit: Unit): Unit | undefined => units.find((one) => one.includes(of(unit)) && of(one) === of(unit));
    return new Map(units.filter((unit) => (head(unit) ?? unit) === unit).map((unit) => [head(unit) === unit ? of(unit) : unit[0], [unit, ...units.filter((one) => one !== unit && head(one) === unit)]]));
  }
  /** The group the place a tab stands in came from, whether it stands there or was moved out; none for a group's first tab, and for a tab that came from none. */
  #home(key: string): string | undefined {
    const unit = this.#units(this.#stripOrder()).find((one) => one.includes(key)), home = unit && this.#group(this.#lead(unit), false);
    return home === undefined || unit!.includes(home) ? undefined : home;
  }
  /** The strip as a tab moves along it, by the pointer or the keyboard: the group it came from stands open to it, any other is one place, and a group's first tab moves the group. */
  #around(key: string): Places {
    const groups = this.#groups(), own = groups.get(this.#home(key) ?? ""), mine = (unit: readonly string[]): boolean => unit.includes(key);
    const all = [...groups.values()].flatMap((group): Places["all"] => (group === own ? group : [group.flat()])), first = own === undefined ? -1 : all.filter((unit) => !mine(unit)).indexOf(own[0]!);
    return { all, at: all.findIndex(mine), inside: own?.some(mine) === true, home: own && [first, first + own.filter((unit) => !mine(unit)).length] };
  }
  /** A place moved by hand to `to` among the others: out of its group a tab is the seller's own, which nothing but its × closes; `inside` it, it belongs again. The strip's new order. */
  #placed({ all, at, home }: Places, to: number, inside = home !== undefined && to > home[0] && to <= home[1]): readonly string[] {
    const unit = all[at]!, from = this.#home(unit[0]!), order = all.toSpliced(at, 1).toSpliced(to, 0, unit).flat();
    for (const key of unit) if (this.#group(key, false) === from) this.#places.out(key, !inside);
    this.#places.set(this.#allOrder(), order);
    this.draw();
    return order;
  }
  /** A board a plugin's page draws, or a page cx made for one: its × takes it off the strip, and 插件看板 lists it. */
  #plugin(tab: string): boolean { const by = this.#framed().get(tab); return by !== undefined && (by.kind !== "cx" || this.#homeOf(tab) !== undefined); }
  /** The plugin's board a page cx made belongs to, as the page names it; none for any other tab, nor where no plugin draws that board now. */
  #homeOf(tab: string): string | undefined { const by = this.#framed().get(tab), of = by?.kind === "cx" ? by.of : undefined; return of !== undefined && (this.#framed().get(of)?.kind ?? "cx") !== "cx" ? of : undefined; }
  /** Of a page cx made for a plugin, that the plugin goes on without it; nothing of any other board. */
  #keeps(tab: string): string {
    const home = this.#homeOf(tab), by = this.#framed().get(home ?? tab);
    return home === undefined || by === undefined || by.kind === "cx" ? "" : this.ports.say("base.delPage", { plugin: this.ports.frame?.plugin?.(by.kind === "ours" ? by.package ?? by.name : by.name) ?? this.label(home) });
  }
  /**
   * The tab shown in place of one that leaves the strip: the other of the two shown side by side, else the one it came from, else the tab
   * after it in the strip as it stood, else the one before.
   */
  #next(key: string): string | undefined {
    const order = this.#stripOrder();
    const from = isFileKey(key) ? this.#openFiles.of(key.slice(1))?.from : this.#homeOf(key), stays = (one: string): boolean => one !== key && this.#group(one) !== key;
    return [this.#leaving(key), from, successor(order, key, stays)].find((one) => one !== undefined && order.includes(one) && stays(one));
  }
  /** A plugin's board taken off the strip takes the tabs of its group with it, and brings them back. */
  #offStrip(key: string): boolean { const group = this.#group(key); return (this.#places.isOff(key) && this.#plugin(key)) || (group !== key && group !== "" && this.#offStrip(group)); }
  #putBack(key: string): void { for (const one of [key, this.#group(key)]) this.#places.putBack(one); }
  #keyName(key: string): string { return isFileKey(key) ? fileName(key.slice(1)) : this.label(key); }

  /** What a tab hangs under in the list: a page cx made, its plugin's board, wherever it stands; a file, the tab that opened it, while it stands in that one's group. */
  #under(key: string): string | undefined {
    if (!isFileKey(key)) return this.#homeOf(key);
    const group = this.#group(key);
    return group === key || group === "" ? undefined : this.#openFiles.of(key.slice(1))?.from;
  }
  /**
   * 插件看板, after the plus: the strip written downwards, each name whole. A row for each board, its count or its dot as its tab carries
   * them, under it the pages cx made for it, each with its 删除, and under each what it opened; what the chat opened stands last. The tab
   * shown is marked, one off the strip has its name quiet. Below a line, 最近关闭: the files closed last, as Chrome's list of tabs goes on
   * below the open ones. The button carries a dot while a board off the strip has something new.
   */
  #drawPlugins(live: boolean): void {
    const say = this.ports.say;
    // In the seller's order, what is off the strip where it stood.
    const all = this.#allOrder(), from = (key?: string): readonly string[] => all.filter((one) => this.#under(one) === key).flatMap((one) => [one, ...from(one)]);
    const boards = from(), closed = this.#openFiles.closed;
    // As before, none where no plugin gives a board, unless a file is open or was.
    this.#plugins.hidden = !live || (closed.length === 0 && !boards.some((one) => isFileKey(one) || this.#plugin(one)));
    const inUse: readonly (string | undefined)[] = this.#both ?? [this.shownKey];
    const comma = this.language() === "zh" ? "，" : ", ";
    let fresh = false;
    const rows = boards.map((tab) => {
      if (isFileKey(tab)) return this.#openRow(tab, inUse.includes(tab));
      const name = this.label(tab);
      const share = this.#counts.of(tab);
      // The dot is what is unseen: a mark the door left, or a board off the strip whose newest card is newer than the seller saw. The
      // count is its last number, a thing of its own.
      const off = this.#offStrip(tab);
      // A board of the seller's own is always on the strip, and has its tab's dot.
      const dotted = this.#doorMarked.has(tab) || (off && this.#seen.fresh(tab, this.#newest(tab))) || (!this.#plugin(tab) && this.#tabParts.get(tab)?.dot.hidden === false);
      if (off && dotted) fresh = true;
      let line = this.#pluginRows.get(tab);
      if (line === undefined) {
        const made = menuRow(name, () => this.#bringBack(tab));
        made.append(h("span", { class: "page-count", "aria-hidden": "true" }), h("span", { class: "tab-dot", "aria-hidden": "true" }));
        line = this.#homeOf(tab) === undefined ? made : h("div", { class: "board-page-row", role: "none" }, made, menuRow(say("base.del"), () => this.#askDelete(tab)));
        this.#pluginRows.set(tab, line);
      }
      const row = line.matches(".f-menu-row") ? line : line.querySelector<HTMLElement>(".f-menu-row")!;
      row.classList.toggle("off-strip", off);
      this.#markRow(line, row, inUse.includes(tab));
      const del = row === line ? null : line.lastElementChild as HTMLButtonElement;
      if (del !== null) { del.hidden = !this.#own(tab) || this.#off?.off !== undefined; del.setAttribute("aria-label", say("base.delNamed", { name })); del.firstElementChild!.textContent = say("base.del"); }
      row.querySelector(".f-words")!.textContent = name;
      const count = row.querySelector<HTMLElement>(".page-count")!;
      count.hidden = share === undefined;
      count.textContent = share === undefined ? "" : String(share.n);
      row.querySelector<HTMLElement>(".tab-dot")!.hidden = !dotted;
      if (dotted) row.setAttribute("aria-label", say("frame.tabNew", { name }));
      else if (share !== undefined) row.setAttribute("aria-label", share.words === undefined ? say("frame.tabNew", { name }) : `${name}${comma}${share.words}`);
      else row.removeAttribute("aria-label");
      return line;
    });
    const gone = closed.map((one) => this.#closedRow(one));
    for (const tab of [...this.#pluginRows.keys()]) if (!boards.includes(tab) && !closed.some((one) => tab === `closed:${one.path}`)) this.#pluginRows.delete(tab);
    this.#closedHead.textContent = say("board.closed");
    place(this.#closedRows, [this.#closedHead, ...gone]);
    place(this.#pluginList, [...rows, ...(gone.length === 0 ? [] : rows.length === 0 ? [this.#closedRows] : [this.#closedRule, this.#closedRows])]);
    this.#pluginList.setAttribute("aria-label", say("board.plugins"));
    this.#plugins.setAttribute("aria-label", say(fresh ? "board.pluginsNew" : "board.plugins"));
    this.#plugins.querySelector<HTMLElement>(".page-dot")!.hidden = !fresh;
  }

  /** A file closed lately: its kind's mark and its whole name, quiet, as all that is off the strip. A press opens it again where it stood. */
  #closedRow({ path, title = fileName(path) }: OpenFile): HTMLElement {
    const key = `closed:${path}`;
    let row = this.#pluginRows.get(key);
    if (row === undefined) {
      row = menuRow(title, () => { this.ports.chose?.(fileKey(path)); this.reopen(path); setTimeout(() => this.#shownButton()?.focus({ preventScroll: true }), 0); }, kindMark(path));
      row.classList.add("off-strip");
      this.#pluginRows.set(key, row);
    }
    row.querySelector(".f-words")!.textContent = title;
    return row;
  }
  /** The row of the tab shown, as the strip marks that tab. */
  #markRow(line: HTMLElement, row: HTMLElement, shown: boolean): void {
    line.classList.toggle("shown", shown);
    if (shown) row.setAttribute("aria-current", "true"); else row.removeAttribute("aria-current");
  }
  /** An open file's row: its kind's mark and its whole name, its tab's dot, under what opened it. A press shows it, with the page it came from where that was put away. */
  #openRow(key: string, shown: boolean): HTMLElement {
    const path = key.slice(1), name = this.#fileTitle(path);
    let row = this.#pluginRows.get(key);
    if (row === undefined) {
      row = menuRow(name, () => { this.#putBack(key); this.#reloadPages(); this.#chooseFile(path); setTimeout(() => this.#shownButton()?.focus({ preventScroll: true }), 0); }, kindMark(path));
      row.append(h("span", { class: "tab-dot", "aria-hidden": "true" }));
      this.#pluginRows.set(key, row);
    }
    row.querySelector(".f-words")!.textContent = name;
    const by = this.#under(key), dotted = this.#fileTabs.get(path)?.dot.hidden === false;
    row.classList.toggle("under", by !== undefined && this.#under(by) === undefined);
    row.classList.toggle("under-page", by !== undefined && this.#under(by) !== undefined);
    row.classList.toggle("off-strip", this.#offStrip(key));
    row.querySelector<HTMLElement>(".tab-dot")!.hidden = !dotted;
    if (dotted) row.setAttribute("aria-label", this.ports.say("frame.tabNew", { name })); else row.removeAttribute("aria-label");
    this.#markRow(row, row, shown);
    return row;
  }

  /** A tab moved one place along the strip by the keyboard, which stays on it; the move is said with its place. */
  #move(key: string, by: number): void {
    // Two joined move as one place, as Chrome's strip moves a split view's two tabs.
    const places = this.#around(key), to = places.at + by;
    if (places.at === -1 || to < 0 || to >= places.all.length) return;
    const order = this.#placed(places, to);
    (isFileKey(key) ? this.#fileTabs.get(key.slice(1))?.button : this.#stripButtons.get(key))?.focus({ preventScroll: true });
    this.#tell(this.ports.say("board.moved", { name: this.#keyName(key), place: order.indexOf(key) + 1, total: order.length }));
  }

  /**
   * A plugin's board off the strip, asking nothing and deleting nothing: where it was shown, `#next` says what shows, and the keyboard
   * goes there, or with none left to 插件看板.
   */
  #takeOff(tab: string): void {
    const shown = this.#shownKey();
    const next = this.#next(tab);
    this.#places.takeOff(tab);
    if (!this.#offStrip(shown)) { this.draw(); this.ports.changed(); this.#shownButton()?.focus({ preventScroll: true }); return; }
    this.#select(next);
    this.draw();
    this.ports.changed();
    const button = this.#shownButton();
    (button?.isConnected === true ? button : this.#plugins).focus({ preventScroll: true });
  }

  /** A board from 插件看板: back on the strip where it stood, and shown, the keyboard on its tab once the menu has closed. */
  #bringBack(tab: string): void {
    this.#putBack(tab);
    this.#reloadPages();
    this.#setTab(tab);
    this.draw();
    this.ports.changed();
    // After the menu has handed the keyboard back to its button.
    setTimeout(() => this.#stripButtons.get(tab)?.focus({ preventScroll: true }), 0);
  }

  /**
   * A file of the tree shown on its own tab: made at the press, right after the page that asked, or at the end where the chat did, or the
   * tab it has shown again. A tab whose file was never read, changed, did not show, or is drawn by another page than its owner now calls for is read
   * afresh; one drawn is shown as it stands.
   */
  openFile(path: string, from: OpenedFrom, owner?: FileOwner): void {
    this.#openFiles.add(path, this.shownKey, from !== "chat", (one) => this.#group(fileKey(one)));
    this.#putBack(fileKey(path));
    if (owner !== undefined) this.#owners.set(path, owner);
    for (const held of [...this.#fileReads.keys()]) if (!this.#openFiles.has(held)) this.#forget(held);
    const read = this.#fileReads.get(path);
    this.#file = path;
    this.#fileFresh.delete(path);
    // A tab kept as drawn is kept only where its page is the one the file's owner now calls for: a card of the module's tab by its page,
    // any other file by no tab's; one kept as something else is read afresh, and the read draws it right.
    const card = this.#cardOf(path);
    const drawn = read?.state === "page" ? read.page?.opened : undefined;
    const kept = read?.state === "plain" ? card === undefined : drawn !== undefined && (card === undefined ? drawn.tab === undefined : drawn.tab === this.tasksTab && drawn.file === card);
    if (read === undefined || read.stale === true || !kept) void this.#readFile(path, from);
    this.#frame?.keep(this.#allFramed());
    this.draw();
    this.ports.changed();
    // The page that asked is out of sight now, and the keyboard was in it. No ring: a press by the pointer brings it here too, and the next key shows it.
    if (from !== "chat") this.#shownButton()?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }

  /** A file closed lately, open again where it stood, from the list or by the browser's own back; one no longer known, at the end as from the chat. */
  reopen(path: string): void {
    const page = this.#openFiles.closed.find((one) => one.path === path)?.page === true;
    this.#openFiles.again(path, (key) => this.has(key), (one) => this.#group(fileKey(one)));
    this.openFile(path, page ? "page" : "chat");
  }
  /** Whether a tab of this key can be shown now: a board there is, or a file open. */
  has(key: string): boolean { return isFileKey(key) ? this.#openFiles.has(key.slice(1)) : this.#model.tabs.includes(key); }

  /** The seller's own press on a file's tab, as `#setTab` is on a board's. */
  #chooseFile(path: string): void { this.ports.chose?.(fileKey(path)); this.#showFile(path); }

  #showFile(path: string): void {
    const read = this.#fileReads.get(path);
    this.#file = path;
    this.#fileFresh.delete(path);
    if (read === undefined || read.stale === true || read.state === "off" || read.state === "unreadable") void this.#readFile(path, read?.from ?? "page");
    this.draw();
    this.ports.changed();
  }

  /** A file this page knows went elsewhere: its tab follows it where it stands, and reads it there when shown. */
  #follow(from: string, to: string): void {
    const shown = this.#file === from;
    const read = this.#fileReads.get(from);
    this.#openFiles.rename(from, to);
    this.#places.rename(fileKey(from), fileKey(to));
    this.#forget(from);
    if (shown) { this.#file = to; void this.#readFile(to, read?.from ?? "page"); }
  }

  #forget(path: string): void { this.#owners.delete(path); this.#fileReads.delete(path); this.#fileTurns.delete(path); this.#fileFresh.delete(path); this.#fileTabs.delete(path); this.#places.forget(fileKey(path)); this.#stood.delete(fileKey(path)); }

  /**
   * The strip's tab to show in place of one that left it, a file's read where it was not: drawn by the caller. With none, nothing stays
   * chosen, so the board's own is drawn and the first tab put back is the one shown, not a choice made before the strip emptied.
   */
  #select(key: string | undefined): void {
    this.#file = key !== undefined && isFileKey(key) ? key.slice(1) : undefined;
    if (key === undefined) this.#tab = undefined; else if (!isFileKey(key)) this.#tab = key;
    if (this.#file === undefined) return;
    this.#fileFresh.delete(this.#file);
    const read = this.#fileReads.get(this.#file);
    if (read === undefined || read.stale === true || read.state === "off" || read.state === "unreadable") void this.#readFile(this.#file, read?.from ?? "page");
  }

  /** Closes a file's tab, asking nothing: where it was shown, `to`, or what `#next` says, is shown in its place. */
  #closeFile(path: string, to?: string): void {
    const shown = this.#shownFile() === path;
    const next = this.#next(fileKey(path));
    this.#openFiles.remove(path, this.#fileReads.get(path)?.state !== "gone");
    this.#forget(path);
    if (shown) this.#select(to ?? next);
    this.#frame?.keep(this.#allFramed());
    this.draw();
    this.ports.changed();
    this.#shownButton()?.focus({ preventScroll: true });
  }

  /** Every tab drawn by a page, the board's and the open files'. Off the strip none is loaded; one that lives as it is taken off stays, out of sight, so what was typed in it stands when it comes back. */
  #allFramed(): ReadonlyMap<string, PageMaker> {
    const files = [...this.#fileReads].flatMap(([path, read]) => (read.state === "page" && read.page !== undefined ? [[fileKey(path), read.page.by] as const] : []));
    return new Map([...this.#framed(), ...files].filter(([key]) => !this.#offStrip(key) || this.#frame?.living.includes(key) === true));
  }

  /** The page a file's tab is drawn by, as its last read gave it. */
  #filePage(key: string): Promise<BoardPageRead> {
    const page = this.#fileReads.get(key.slice(1))?.page;
    return page === undefined ? Promise.reject(new Error("no page for the file")) : Promise.resolve(page);
  }

  /** Reads a file for its tab; a read overtaken by a newer one for the same file, or for a tab closed meanwhile, changes nothing. */
  async #readFile(path: string, from: OpenedFrom): Promise<void> {
    const turn = (this.#fileTurns.get(path) ?? 0) + 1;
    this.#fileTurns.set(path, turn);
    const was = this.#fileReads.get(path);
    if (was === undefined || (was.state !== "page" && was.state !== "plain")) this.#fileReads.set(path, { from, state: "opening" });
    let read: FileRead;
    try {
      read = await this.#fileOf(path, from);
      // A card closed here and dealt with after stands in its tab's done/, and a browser's entry or 最近关闭 still names it in todo/.
      const done = read.state === "gone" ? doneOf(path) : path;
      if (done !== path && await this.#there(done)) {
        if (this.#fileTurns.get(path) !== turn || !this.#openFiles.has(path)) return;
        if (!this.#openFiles.has(done)) this.#follow(path, done);
        else { const shown = this.#file === path; this.#openFiles.remove(path, false); this.#forget(path); if (shown) this.#select(fileKey(done)); }
        this.draw();
        this.ports.changed();
        return;
      }
    } catch (error) { read = { from, state: error instanceof BoardRefused && error.reason === "box_not_running" ? "off" : "unreadable" }; }
    if (this.#fileTurns.get(path) !== turn || !this.#openFiles.has(path)) return;
    this.#fileReads.set(path, read);
    if (read.title !== undefined) this.#openFiles.note(path, { title: read.title });
    const key = fileKey(path);
    const opened = read.page?.opened;
    if (this.#frame !== undefined && read.page !== undefined && opened !== undefined && this.#frame.living.includes(key)) {
      // The same renderer for the same owner is handed the file anew; another renderer or owner, and an HTML file, which is its own page,
      // are loaded again.
      if ((opened.text !== undefined || opened.bytes !== undefined) && this.#frame.draws(key, read.page)) this.#frame.file(key, opened); else this.#frame.renew([key]);
    }
    this.#frame?.keep(this.#allFramed());
    this.draw();
    this.ports.changed();
  }

  /**
   * A Markdown file the module's tab lists, where a package's page draws that tab: its path in it. The card is drawn whole by that page,
   * which asks for the tab as its own tab does.
   */
  #cardOf(path: string): string | undefined {
    // The tab's own listing named the card where a page opened it, and is the one word on it; else the board's names say where it is.
    const owner = this.#owners.get(path);
    const place = owner !== undefined ? `${owner.tab}/${owner.file}` : this.ports.names?.().place(path);
    const module = this.tasksTab;
    const by = this.#pages.get(module);
    if (place === undefined || !place.startsWith(`${module}/`) || !place.endsWith(".md") || by === undefined || by.kind === "cx" || this.ports.frame === undefined) return undefined;
    return place.slice(module.length + 1);
  }

  /** A file's tab's name: a card's title, else the file's name. */
  #fileTitle(path: string): string { return this.#fileReads.get(path)?.title ?? this.#openFiles.of(path)?.title ?? fileName(path); }

  /** One read of a file: an HTML file as its own page; a kind a viewer declares, by that viewer; any other kind, its size and time. */
  async #fileOf(path: string, from: OpenedFrom): Promise<FileRead> {
    const backend = this.ports.backend;
    if (backend.boardOpen === undefined) return { from, state: "unreadable" };
    const kind = fileKind(path);
    const name = fileName(path);
    const card = this.#cardOf(path);
    if (card !== undefined) {
      const module = this.tasksTab;
      const [page, open] = await Promise.all([this.ports.frame!.read(module), backend.boardOpen(path, from, false)]);
      if (open.kind !== "file" || open.text === undefined) return notShown(from, open);
      const title = titleShown(readEntry(card, card.startsWith("done/") ? "done" : "todo", open.text, open.modified).title);
      const opened = { path, name, size: open.size, modified: open.modified, text: open.text, tab: module, file: card };
      return { from, state: "page", size: open.size, modified: open.modified, title, page: { html: page.html, by: page.by, ...(page.kit === undefined ? {} : { kit: page.kit }), ...(page.parts === undefined ? {} : { parts: page.parts }), opened } };
    }
    if (kind !== undefined && PAGE_KINDS.includes(kind)) {
      const open = await backend.boardOpen(path, from, false);
      if (open.kind !== "file" || open.text === undefined) return notShown(from, open);
      return { from, state: "page", size: open.size, modified: open.modified, page: { html: open.text, by: { kind: "cx" }, ...(open.kit === undefined ? {} : { kit: open.kit }), opened: { path: path, name, size: open.size, modified: open.modified } } };
    }
    const viewer = kind === undefined || backend.boardViewer === undefined ? undefined : await backend.boardViewer(kind);
    if (viewer === undefined) {
      const [stat] = (await backend.boardOpened?.([path])) ?? [];
      return stat === undefined || "missing" in stat ? { from, state: "gone" } : { from, state: "plain", size: stat.size, modified: stat.modified };
    }
    const open = await backend.boardOpen(path, from, viewer.bytes === true);
    if (open.kind !== "file") return notShown(from, open);
    const body = open.text !== undefined ? { text: open.text } : open.bytes !== undefined ? { bytes: open.bytes } : {};
    return { from, state: "page", size: open.size, modified: open.modified, page: { html: viewer.html, by: viewer.by, ...(viewer.kit === undefined ? {} : { kit: viewer.kit }), opened: { path: path, name, size: open.size, modified: open.modified, ...body } } };
  }

  async #there(path: string): Promise<boolean> { return (await this.ports.backend.boardOpened?.([path]).catch(() => []) ?? []).some((one) => !("missing" in one)); }

  /**
   * The open files as they are now, looked at after each read of the board: the file shown is read again where it changed; another's tab
   * takes the dot and is read when it is next shown. No file is watched between reads.
   */
  async #lookFiles(): Promise<void> {
    const paths = this.#openFiles.all.filter((path) => this.#fileReads.has(path));
    const backend = this.ports.backend;
    if (paths.length === 0 || backend.boardOpened === undefined || this.#model.shown !== true) return;
    let rows;
    try { rows = await backend.boardOpened(paths); } catch { return; }
    let marked = false;
    for (const row of rows) {
      const read = this.#fileReads.get(row.file);
      if (read === undefined || read.state === "opening") continue;
      const gone = "missing" in row;
      const moved = gone ? read.state !== "gone" : read.state === "gone" || read.state === "off" || read.state === "unreadable" || read.modified !== row.modified;
      if (!moved) continue;
      // A card dealt with is moved to its tab's done/ by the box under the same name: its tab follows it there.
      const done = gone ? doneOf(row.file) : row.file;
      if (done !== row.file && await this.#there(done)) { this.#follow(row.file, done); marked = true; continue; }
      if (row.file === this.#shownFile() && this.ports.inSight?.() === true) { void this.#readFile(row.file, read.from); continue; }
      this.#fileReads.set(row.file, { ...read, stale: true });
      if (row.file !== this.#shownFile()) { this.#fileFresh.add(row.file); marked = true; }
    }
    if (marked) { this.draw(); this.ports.changed(); }
  }

  /** The tab's pages told that words their send drafted went from the message box. */
  sent(tab: string, card?: string): void { this.#frame?.sent(tab, card); }
  refused(tab: string, card: string): void { this.#frame?.refused(tab, card); }

  /**
   * The board shown at one of a tab's cards: a tab that holds a page tells it which, the keyboard on the tab's button as after a press on
   * it; a card of the base's is scrolled to and takes the keyboard.
   */
  focusCard(tab: string, file: string, fromPage = false): void {
    const left = fromPage && this.#shownFile() === undefined ? this.tab : undefined;
    this.showTab(tab);
    if (left !== undefined && left !== this.tab) { this.#back = { tab: left, at: this.tab }; this.#drawBack(); }
    if (this.#framed().has(tab)) { this.#tabOf(tab).button.focus({ preventScroll: true }); this.#frame!.focus(tab, file); return; }
    const at = `b:${tab}/`;
    const card = [...this.#cards].find(([key]) => key.startsWith(at) && key.slice(at.length).replace(/^[^/]*\//, "") === file)?.[1];
    card?.scrollIntoView?.({ block: "nearest" });
    card?.focus({ preventScroll: true });
  }

  /** The key back to the tab a page's show left, or the page a file was opened from, whose tab it closes; the keyboard on its tab where it was on the key. */
  #goBack(): void {
    const to = this.#backTo();
    if (to === undefined) return;
    const keyboard = document.activeElement === this.#backKey;
    const file = this.#shownFile();
    this.#back = undefined;
    this.ports.chose?.(to);
    if (file !== undefined) { this.#closeFile(file, to); return; }
    this.#tab = to;
    this.#returned = true;
    this.draw();
    this.#returned = false;
    if (keyboard) this.#shownButton()?.focus({ preventScroll: true });
  }

  /** Where the key goes back to: from a file, the page that opened it; from a board, the tab the page's show left; none once that is off the strip. */
  #backTo(): string | undefined {
    const file = this.#openFiles.of(this.#shownFile() ?? "");
    const to = file === undefined ? this.#back?.tab : file.page === true && !this.#places.isOut(fileKey(file.path)) ? file.from : undefined;
    return to !== undefined && this.#stripOrder().includes(to) ? to : undefined;
  }

  /** The way back lives exactly while the board shows the tab the page's show brought forward, or a file a page opened, and its own tab is still on the strip. */
  #drawBack(): void {
    const file = this.#shownFile();
    if (this.#back !== undefined && (this.#back.at !== this.tab || file !== undefined || this.#backTo() === undefined)) this.#back = undefined;
    const to = this.#backTo();
    if (to !== undefined) this.#backKey.setAttribute("aria-label", this.ports.say("card.backTo", { vendor: isFileKey(to) ? this.#fileTitle(to.slice(1)) : this.label(to) }));
    // First in the address row, a file's own or the page's; a landing tab with none (a tab of cards, a file that fills its tab) draws no key.
    const head = file === undefined || to === undefined ? undefined : this.#sides.find((side) => side.key === fileKey(file))?.fileHead;
    if (head !== undefined) { if (head.firstChild !== this.#backKey) head.prepend(this.#backKey); }
    else if (this.#frame !== undefined) this.#frame.lead(this.#backKey, to === undefined ? undefined : this.tab); else this.#backKey.remove();
  }

  #setTab(tab: string): void {
    this.ports.chose?.(tab);
    const fromFile = this.#shownFile() !== undefined;
    this.#file = undefined;
    if (this.tab === tab && !fromFile) return;
    this.#tab = tab;
    this.draw();
  }
  /** Packages updated, by npm name: each living page of the board's that one of them made is loaded again, as its reload button does. */
  updated(packages: readonly string[]): void {
    this.#frame?.renew([...this.#pages].filter(([, by]) => { const made = by.kind === "ours" ? by.package : by.kind === "third" ? by.name : undefined; return made !== undefined && packages.includes(made); }).map(([tab]) => tab));
  }

  /**
   * Reads the board again: every file in every tab, the module's first. A read asked while one runs is made once more after it.
   * A read that fails leaves the board as it was drawn.
   */
  read(): Promise<void> {
    this.#asked += 1;
    if (this.#reading !== undefined) { this.#again = true; return this.#reading; }
    const reading = (async () => {
      do {
        this.#again = false;
        const asked = this.#asked;
        const moved = this.#moved;
        try {
          const first = await this.ports.backend.board();
          this.#live = first.shown && first.keptAt === undefined;
          const tabs = first.tabs ?? this.#model.tabs;
          if (first.tabs !== undefined) this.#tabsSaid = true;
          // A box asleep answers what was kept, which says nothing of pages: the pages and their numbers stand as they were.
          const paged = first.shown && first.pages !== undefined;
          if (paged) {
            // A living page one list leaves out stays, with its name and its number, until the next list leaves it out too: a starved box's
            // module read that runs out lists none, and the page would start again under the hand.
            const named = new Map(first.pages!.map((one) => [one.tab, one.by] as const));
            const kept = [...this.#pages].filter(([tab]) => !named.has(tab) && !this.#missed.has(tab) && this.#frame?.living.includes(tab) === true);
            this.#missed = new Set(kept.map(([tab]) => tab));
            this.#pages = new Map([...named, ...kept]);
            this.#pagesSaid = true;
            this.#names = new Map([...first.pages!.flatMap((one) => (one.name === undefined ? [] : [[one.tab, one.name] as const])), ...kept.flatMap(([tab]) => { const name = this.#names.get(tab); return name === undefined ? [] : [[tab, name] as const]; })]);
          }
          // The first part carries the board's count and its pages' root: they are taken with it, as its rows are drawn.
          if (first.shown) {
            const held = [...this.#missed].flatMap((tab) => { const one = this.#counts.of(tab); return one === undefined ? [] : [[tab, one] as const]; });
            this.#counts.take({ ...first.counts, ...Object.fromEntries(held) });
            if (first.root !== undefined) this.#root = first.root;
          }
          // A board not shown yet is drawn from its first part, its tabs and pages: the rest of its parts and tabs fill in after.
          if (first.shown && this.#model.shown !== true) {
            this.#model = withRead(this.#model, { shown: true, tabs, todo: first.entries });
            if (paged) { this.#frame?.keep(this.#allFramed()); this.#counts.only(new Set(this.#framed().keys())); }
            this.draw();
            this.ports.changed();
          }
          let todo = first.entries;
          let next = first.next;
          for (let part = 1; first.shown && next !== undefined && part < TODO_PARTS; part++) {
            const later = await this.ports.backend.board(next);
            todo = [...todo, ...later.entries];
            next = later.next;
          }
          // Every other tab is read whole too, so a file that lands in one is seen; one that cannot be read keeps what it held.
          // The first read is the module's tab, whose name the pages it brings say: its package's page's tab.
          const module = (first.shown && first.pages !== undefined ? pageTab(new Map(first.pages.map((one) => [one.tab, one.by] as const)), TASKS_PACKAGE) : this.tabOf(TASKS_PACKAGE)) ?? TASKS_TAB;
          const others = new Map<string, readonly BoardEntry[]>();
          const read = new Set<string>();
          // A tab a package's page draws in its frame is read by its first part, newest first: the page reads its own rows from the box as it
          // asks. With no frame the board draws the tab as its cards, and reads it whole.
          const drawn = paged ? new Map(first.pages!.map((one) => [one.tab, one.by] as const)) : this.#pages;
          const firstPart = new Set(this.#frame === undefined ? [] : tabs.filter((tab) => tab !== module && drawn.has(tab) && drawn.get(tab)!.kind !== "cx"));
          for (const tab of first.shown ? tabs.filter((one) => one !== module) : []) {
            try {
              const part = await this.ports.backend.board(undefined, tab);
              let entries = part.entries;
              let after = firstPart.has(tab) ? undefined : part.next;
              for (let more = 1; after !== undefined && more < TODO_PARTS; more++) { const later = await this.ports.backend.board(after, tab); entries = [...entries, ...later.entries]; after = later.next; }
              others.set(tab, entries);
              read.add(tab);
            } catch { const held = this.#model.others.get(tab); if (held !== undefined) others.set(tab, held); }
          }
          // A board this page changed while the read ran stands as the page has it, and the board is read once more.
          const stale = this.#moved !== moved;
          if (stale) this.#again = true;
          const kept = stale ? this.#model.tabs : tabs;
          this.#model = withRead(this.#model, { shown: first.shown, tabs: kept, others: new Map([...others].filter(([tab]) => kept.includes(tab))), todo });
          this.#held = asked;
          this.#readWhole = new Set([module, ...read]);
          this.#firstPart = new Set([...firstPart].filter((tab) => read.has(tab)));
          this.#partEnds = new Map();
          // The pages live as the read says, out of sight too; a tab whose page went takes its number with it.
          const framed = this.#framed();
          if (paged) { this.#frame?.keep(this.#allFramed()); this.#counts.only(new Set(framed.keys())); } else if (!first.shown) this.#frame?.clear();
          if (first.shown && first.tabs !== undefined && !stale) {
            this.#seen.only(new Set(first.tabs));
            for (const tab of this.#doorMarked) if (!first.tabs.includes(tab)) this.#doorMarked.delete(tab);
          }
          if (first.shown) this.#seen.readOf(kept, this.#live, new Map(this.#model.tabs.filter((tab) => tab === module || read.has(tab)).map((tab) => [tab, this.#newest(tab)] as const)));
        } catch { /* the board stays as it was drawn */ }
        this.#settled = true;
        this.draw();
        this.ports.changed();
      } while (this.#again);
      void this.#lookFiles();
    })().finally(() => { this.#reading = undefined; });
    return this.#reading = reading;
  }

  /**
   * The files an event named read alone, a part's length a read, each patched into the tab that holds it: a row of a file read takes its
   * place, one that left goes. A tab not yet read is left to the next whole read; an event that says the tabs changed, a read under way or
   * a backend that reads no named files reads the board whole, as does a named read that fails.
   */
  async readNamed(said: BoardSaid): Promise<void> {
    const named = this.ports.backend.boardNamed;
    if (said.tabs || named === undefined || this.#reading !== undefined || !this.#model.shown) return this.read();
    // One reader at a time: a read asked meanwhile is made whole after it, as a read asked during a read is.
    let whole = false;
    this.#again = false;
    const reading = (async () => { whole = await this.#patchNamed(said, named); })().finally(() => { this.#reading = undefined; });
    this.#reading = reading;
    await reading;
    if (whole || this.#again) return this.read();
  }

  /** Each reply laid on the board as it stands when it comes; true where the board is to be read whole. */
  async #patchNamed(said: BoardSaid, named: NonNullable<Backend["boardNamed"]>): Promise<boolean> {
    const byTime = (one: BoardEntry, other: BoardEntry): number => other.modified - one.modified || (other.file < one.file ? -1 : 1);
    const patched = new Set<string>();
    let whole = false;
    try {
      for (const tab of new Set(said.changed.map((one) => one.tab))) {
        const files = said.changed.filter((one) => one.tab === tab).map((one) => one.file);
        for (let at = 0; at < files.length; at += BOARD_PART) {
          if (tab !== this.tasksTab && !this.#model.others.has(tab)) break;
          const chunk = files.slice(at, at + BOARD_PART);
          const read = await named.call(this.ports.backend, tab === this.tasksTab ? undefined : tab, chunk);
          if (!read.shown) { whole = true; break; }
          const module = tab === this.tasksTab;
          // The module's tab drawn by the module names its cards as its list does; drawn by its own page, by their path from the tab.
          const drawn = this.tabOf(TASKS_PACKAGE) === undefined;
          const names = new Set(module && drawn ? chunk.flatMap((file) => listedName(file) ?? []) : chunk);
          const held = (entries: readonly BoardEntry[]): BoardEntry[] => [...entries.filter((one) => !names.has(one.file)), ...read.entries.filter((one) => names.has(one.file))];
          const others = new Map(this.#model.others);
          const left = others.get(tab);
          if (!module && left === undefined) break;
          if (!module) others.set(tab, held(left!).sort(byTime));
          this.#model = withRead(this.#model, { shown: true, others, todo: module ? held(this.#model.todo).sort(drawn ? todoOrder : byTime) : this.#model.todo });
          patched.add(tab);
          // A patch is a change as a read is: a page's series from before it is refused `changed`; while a whole read is to follow it, a
          // page's rows are refused until that read is laid.
          this.#asked += 1;
          if (!this.#again) this.#held = this.#asked;
        }
        if (whole) break;
      }
    } catch { whole = true; }
    if (patched.size > 0) {
      this.#seen.readOf(this.#model.tabs, this.#live, new Map([...patched].map((tab) => [tab, this.#newest(tab)] as const)));
      this.draw();
      this.ports.changed();
      void this.#lookFiles();
    }
    return whole;
  }

  /**
   * A part of a tab's rows for a page's `rows`, from one read of the board: a read asked before the page's ask is waited for, so a page
   * asking at `files` is answered the tab after that change. Where that read failed the board holds a state from before the change, and
   * `rows` refuses `changed` rather than answer it, as it does for a tab that read could not read. `next` names the read with the last file, and a part asked after a read since refuses
   * `changed` too: a series is answered from one read, each part as that read found the tab, and the read after a write's `files` word is whole.
   * A tab a package's page draws, read by its first part, is answered from the box part by part (`#rowsOfBox`).
   */
  async rows(tab: string, after: string | undefined, n: number): Promise<BoardRows> {
    const asked = this.#asked;
    await this.#reading;
    const entries = tab === this.tasksTab ? this.#model.todo : this.#model.others.get(tab);
    if (this.#model.shown !== true || entries === undefined) throw new BoardRefused("no_tab");
    if (!this.#live) throw new BoardRefused("box_not_running");
    if (this.#held < asked || !this.#readWhole.has(tab)) throw new BoardRefused("changed");
    if (this.#firstPart.has(tab)) return this.#rowsOfBox(tab, after, n);
    const at = after === undefined ? -1 : after.startsWith(`${this.#held}:`) ? entries.findIndex((one) => one.file === after.slice(after.indexOf(":") + 1)) : -1;
    if (after !== undefined && at === -1) throw new BoardRefused("changed");
    const from = at + 1;
    const part = entries.slice(from, from + n);
    return { rows: part.map(({ file, modified, text }) => ({ file, modified, ...(text === undefined ? {} : { text }) })), ...(from + n < entries.length ? { next: `${this.#held}:${part.at(-1)!.file}` } : {}) };
  }

  /**
   * A part of a tab a page draws, read from the box as the page asks: the first where none is named, else the one after the row `next`
   * named. A `next` from before a read, or one this board did not hand, refuses `changed`, as does a read laid while the part was out.
   */
  async #rowsOfBox(tab: string, after: string | undefined, n: number): Promise<BoardRows> {
    const held = this.#held;
    const end = after === undefined ? undefined : this.#partEnds.get(`${tab}\n${after}`);
    if (after !== undefined && (end === undefined || !after.startsWith(`${held}:`))) throw new BoardRefused("changed");
    const read = await this.ports.backend.board(after === undefined ? undefined : writeCursor({ modified: end!, name: after.slice(after.indexOf(":") + 1) }), tab);
    if (this.#held !== held) throw new BoardRefused("changed");
    const part = read.entries.slice(0, n);
    const last = part.at(-1);
    if (last === undefined || (read.entries.length <= n && read.next === undefined)) return { rows: part.map(({ file, modified, text }) => ({ file, modified, ...(text === undefined ? {} : { text }) })) };
    const next = `${held}:${last.file}`;
    this.#partEnds.set(`${tab}\n${next}`, last.modified);
    return { rows: part.map(({ file, modified, text }) => ({ file, modified, ...(text === undefined ? {} : { text }) })), next };
  }

  #telling: ReturnType<typeof setTimeout> | undefined;
  // Said, then gone as the app's own spoken line goes: a line left standing is read later in the language it was said in.
  #tell(words: string): void {
    this.#announce.textContent = "";
    clearTimeout(this.#telling);
    this.#telling = setTimeout(() => { this.#announce.textContent = words; this.#telling = setTimeout(() => { this.#announce.textContent = ""; }, HEARD_MS); }, 60);
  }

  /** A card: when its file was last written, its title, and cx's words. */
  #baseCard(tab: string, first: BoardEntry): Card {
    let entry = first;
    const titleId = this.#idOf("u", entryKey(entry));
    const time = h("time", {});
    const title = h("h4", { class: "board-entry-title", id: titleId, dir: "auto" });
    const words = this.#wordsOf((made) => title.after(made));
    const unshown = h("p", { class: "board-unshown", hidden: true });
    // 引用 then 复制 in the card's corner (sheet 2 §六): the card whole, its title and cx's words, quoted named by the board it is on, or copied.
    const quoting = this.ports.quote;
    const whole = (): string => [entry.title, entry.body.trim()].filter((one) => one !== "").join("\n\n");
    const quote: HTMLButtonElement | undefined = quoting === undefined ? undefined : tip(h("button", { type: "button", class: "page-icon f-icon board-quote", onclick: () => quoting(whole(), { board: tab, card: entry.file, label: boardSource(this.label(tab), { card: entry.file, whole: true }) }) }, quoteIcon()) as HTMLButtonElement, () => [quote!.getAttribute("aria-label") ?? ""]);
    // 复制 stands wherever the card does, the board's own window among them, which has no chat to quote into (sheet 2).
    const copy = copyButton(this.ports.say, async () => navigator.clipboard.writeText(whole()), (words) => this.#tell(words));
    copy.classList.add("board-copy");
    const card: Card = h("article", { class: "board-entry board-generic", "data-file": entry.file, "data-tab": tab, tabindex: "-1", "aria-labelledby": titleId }, h("p", { class: "board-meta" }, time, quote, copy), title, unshown);
    const drawn = (): void => {
      keep(time, "textContent", this.ports.time(entry.readable ? entry.at : entry.modified));
      keep(title, "textContent", titleShown(entry.title));
      quote?.setAttribute("aria-label", this.ports.say("quote.card", { words: titleShown(entry.title) }));
      words(entry.body);
      this.#drawUnshown(unshown, entry);
    };
    drawn();
    card.update = (data) => { entry = data as BoardEntry; drawn(); };
    return card;
  }

  /** A file of the tab that is no card: the file box, which opens it on its own tab by the address the steward last gave, and when it was last written. */
  #fileRow(first: BoardEntry): Card {
    const open = this.ports.openFile;
    const time = h("span", { class: "board-file-when" });
    const row: Card = h("div", { class: "board-file", "data-file": first.file }, time);
    let path: string | undefined;
    row.update = (data) => {
      const entry = data as BoardEntry;
      const now = entry.readable ? entry.file : entry.box!;
      if (now !== path) { path = now; row.querySelector(".file-ref")?.remove(); time.before(fileBox(now, this.ports.say, open === undefined ? undefined : (pressed) => open(pressed, "card"))); }
      keep(time, "textContent", this.ports.time(entry.modified));
    };
    row.update(first);
    return row;
  }

  /** In the words' place of a file the board could not draw, why, as the box said: over the board's size, or not read. */
  #drawUnshown(line: HTMLElement, entry: BoardEntry): void {
    const why = entry.readable ? undefined : entry.unshown;
    line.hidden = why === undefined;
    keep(line, "textContent", why === undefined ? "" : this.ports.say(why === "large" ? "board.tooLarge" : "board.unreadable"));
  }

  /** cx's words in a card, kept where they stand: set again only when they change, put in by `put`, taken out when there are none. */
  #wordsOf(put: (made: HTMLElement) => void): (body: string) => void {
    let shown: { readonly body: string; readonly names?: FileNames | undefined; readonly made?: HTMLElement } = { body: "" };
    return (body) => {
      const names = this.ports.names?.();
      if (body === shown.body && names === shown.names) return;
      const made = body.trim() === "" ? undefined : this.#words(body);
      if (shown.made !== undefined) { if (made === undefined) shown.made.remove(); else shown.made.replaceWith(made); } else if (made !== undefined) put(made);
      shown = { body, names, ...(made === undefined ? {} : { made }) };
    };
  }

  /** cx's words, drawn as an answer's are. */
  #words(body: string): HTMLElement {
    const open = this.ports.openFile;
    const names = this.ports.names?.();
    const words = renderMarkdown(body, open === undefined || names === undefined ? undefined : { names, box: (path, words) => fileBox(path, this.ports.say, (pressed) => open(pressed, "card"), words) });
    words.classList.add("board-words");
    words.dir = "auto";
    return words;
  }

  /** A tab's parts, made once for its name. */
  #tabOf(name: string): TabParts {
    const held = this.#tabParts.get(name);
    if (held !== undefined) return held;
    const button = h("button", { type: "button", class: "board-tab", role: "tab", id: this.#idOf("tab", name), dir: "auto", onclick: () => this.#setTab(name) },
      h("span", { class: "tab-label" }, name), h("span", { class: "page-count", "aria-hidden": "true", hidden: true }), h("span", { class: "tab-dot", "aria-hidden": "true", hidden: true })) as HTMLButtonElement;
    const field = h("input", { type: "text", class: "tab-rename", dir: "auto", maxlength: "64", autocomplete: "off", spellcheck: "false", hidden: true }) as HTMLInputElement;
    field.addEventListener("input", () => this.#drawNote(name));
    field.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Enter") { event.preventDefault(); void this.#endRename(true, true); }
      if (event.key === "Escape") { event.preventDefault(); void this.#endRename(false, true); }
    });
    field.addEventListener("blur", () => { void this.#endRename(true, false); });
    field.addEventListener("dblclick", (event) => event.stopPropagation());
    const close = h("button", { type: "button", class: "tab-close", tabindex: "-1", hidden: true, onclick: () => { if (this.#plugin(name)) this.#takeOff(name); else this.#askDelete(name); } }, crossIcon()) as HTMLButtonElement;
    const dot = button.querySelector<HTMLElement>(".tab-dot")!;
    const parts = { wrap: h("span", { class: "board-tab-wrap", role: "presentation", ondblclick: () => this.#startRename(name) }, button, field, close), button, field, close, dot };
    this.#stripButtons.set(name, button);
    this.#tabParts.set(name, parts);
    return parts;
  }

  #fileTabOf(path: string): FileTabParts {
    const held = this.#fileTabs.get(path);
    if (held !== undefined) return held;
    const button = h("button", { type: "button", class: "board-tab", role: "tab", id: this.#idOf("file", path), dir: "auto", onclick: () => this.#chooseFile(path) },
      kindMark(path), h("span", { class: "tab-label" }, fileName(path)), h("span", { class: "tab-dot", "aria-hidden": "true", hidden: true })) as HTMLButtonElement;
    const close = h("button", { type: "button", class: "tab-close", tabindex: "-1", hidden: true, onclick: () => this.#closeFile(path) }, crossIcon()) as HTMLButtonElement;
    const parts = { wrap: h("span", { class: "board-tab-wrap file-tab", role: "presentation" }, button, close), button, close, dot: button.querySelector<HTMLElement>(".tab-dot")! };
    this.#fileTabs.set(path, parts);
    return parts;
  }

  /**
   * A file's facts and, where no page draws it, the file: its path, size and the time it was written in one row on the wash; while it
   * opens, the product's bars; a kind no viewer draws, the platform's row; too large, that line over the row; gone, its line, the path
   * alone standing; not read, its line.
   */
  #drawFile(side: Side, path: string, read: FileRead | undefined, live: boolean): void {
    const { fileHead, filePane } = side;
    const say = this.ports.say;
    const state = read?.state ?? "opening";
    const known = read?.size !== undefined && read.modified !== undefined && state !== "gone" && state !== "unreadable";
    const facts = known ? [sizeOf(read.size!), this.ports.time(read.modified!)] : [];
    // 复制 where the tab draws what the file holds as words or a picture; 下载 on a file the box can hand whole.
    const opened = state === "page" ? read?.page?.opened : undefined;
    const kind = fileKind(path);
    const copies = live && opened !== undefined && kind !== undefined && !PAGE_KINDS.includes(kind) && (opened.text !== undefined || (opened.bytes !== undefined && kind in PICTURES));
    const saves = live && (state === "page" || state === "plain") && this.ports.backend.boardOpen !== undefined;
    const head = JSON.stringify([path, facts, live, copies, saves, this.language()]);
    if (fileHead.dataset["sum"] !== head) {
      fileHead.dataset["sum"] = head;
      // A file of the board is read by its path from the board, as its tab and the seller name it; the person's folder is no word of theirs.
      const from = read?.from ?? "page";
      // A press takes the tab's read as it is then: a reload that drew the same facts left these buttons and changed what they give.
      const copy = copies ? copyButton(say, () => {
        const now = this.#fileReads.get(path)?.page?.opened;
        return now?.text !== undefined ? navigator.clipboard.writeText(now.text) : now?.bytes !== undefined ? copyPicture(bytesOf(now.bytes, PICTURES[kind!])) : Promise.reject(new Error("nothing to copy"));
      }, (words) => this.#tell(words)) : undefined;
      const download = saves ? downloadButton(say, async () => ({ name: fileName(path), blob: await this.#wholeFile(path) })) : undefined;
      fileHead.replaceChildren(
        ...(live ? [reloadButton(say, () => { void this.#readFile(path, from); })] : []),
        addressBox(kindMark(path), path.replace(BOARD_FOLDER, ""), true),
        ...(facts.length === 0 ? [] : [h("span", { class: "address-facts" }, facts.join(" · "))]),
        ...(copy === undefined && download === undefined ? [] : [h("span", { class: "address-acts" }, copy, download)]),
      );
    }
    filePane.setAttribute("aria-labelledby", this.#idOf("file", path));
    const row = (): HTMLElement => h("div", { class: "file-row" }, kindMark(path),
      h("div", { class: "file-row-words" }, h("p", { class: "file-row-name", dir: "auto" }, fileName(path)), h("p", { class: "file-row-facts" }, facts.join(" · "))));
    const line = (key: StringKey): HTMLElement => h("p", { class: "file-said", role: "status" }, say(key));
    const pane = JSON.stringify([path, state, facts, this.language()]);
    if (filePane.dataset["sum"] === pane) return;
    filePane.dataset["sum"] = pane;
    if (state === "opening" || state === "page") filePane.replaceChildren(h("div", { class: "file-stage", role: "status", "aria-label": say("stream.loading") },
      h("div", { class: "file-wait", "aria-hidden": "true" }, ...FILE_WAIT.map((width) => (width === 0 ? h("span", { class: "file-wait-gap" }) : bar(width, "small"))))));
    // The box said cx's computer is not running: the tab says so, as the board's other tabs do, and reads the file when shown again.
    else if (state === "off") filePane.replaceChildren(h("div", { class: "file-stage" }, line(FILE_LINES.off)));
    else if (state === "plain") filePane.replaceChildren(h("div", { class: "file-stage" }, row()));
    else if (state === "large") filePane.replaceChildren(h("div", { class: "file-stage" }, line(FILE_LINES.large), row()));
    else filePane.replaceChildren(h("div", { class: "file-stage" }, line(FILE_LINES[state])));
  }

  /**
   * A file whole, to save, as its own bytes: those the tab holds, else read from the box as bytes; the words a viewer shows are a reading
   * of them. A file the box does not hand says why on its tab, in the line the tab draws for it, and to a screen reader.
   */
  async #wholeFile(path: string): Promise<Blob> {
    const read = this.#fileReads.get(path);
    const held = read?.page?.opened?.bytes;
    if (held !== undefined) return bytesOf(held);
    const from = read?.from ?? "page";
    let open: OpenRead;
    try { open = await this.ports.backend.boardOpen!(path, from, true); } catch (error) { open = { kind: error instanceof BoardRefused && error.reason === "box_not_running" ? "off" : "unreadable" }; }
    if (open.kind === "file" && open.bytes !== undefined) return bytesOf(open.bytes);
    const said = open.kind === "file" ? { from, state: "unreadable" as const } : notShown(from, open);
    if (this.#openFiles.has(path)) {
      this.#fileReads.set(path, said);
      this.#frame?.keep(this.#allFramed());
      this.draw();
      this.#tell(this.ports.say(FILE_LINES[said.state as keyof typeof FILE_LINES]));
    }
    throw new BoardRefused("not_saved");
  }

  /** The cards of the base's boards fall as a waterfall, as many columns as the board's width holds. */
  #fall(): void { for (const side of this.#sides) if (!side.body.hidden && !side.lookList.hidden) fall(side.lookList); }

  /**
   * The plus makes a board, named 「看板 {n}」 by the lowest number no board's name has; cx finds it by that name or by the number the
   * steward gave it, which never changes. Once the box made it, it is shown, from whatever tab was in front, and the keyboard goes to its
   * tab, unless the seller pressed another tab while the box answered: an empty board made holds
   * nothing to read. One the box does not make reads the strip anew; a name a package's board or one made meanwhile holds is said at the
   * plus, as a rename's is under its field.
   */
  async #make(): Promise<void> {
    if (this.#changing || this.ports.backend.boardTab === undefined) return;
    const taken = new Set(this.#model.tabs);
    let n = 1;
    while (taken.has(this.ports.say("base.boardNumbered", { n }))) n++;
    const name = this.ports.say("base.boardNumbered", { n });
    this.#drawNote("");
    this.#changing = true;
    const from = this.#shownKey();
    try { await this.ports.backend.boardTab({ op: "make", tab: name }); } catch (error) {
      this.#changing = false;
      if (error instanceof BoardRefused && error.reason === "name_taken") this.#drawNote("", "base.nameTaken", this.#add);
      void this.read();
      return;
    }
    this.#changing = false;
    this.#moved++;
    // A tab the seller pressed while the box answered stands; else the board made is shown, whatever was in front, a file's tab too.
    const go = this.#shownKey() === from;
    if (go) { this.ports.chose?.(name); this.#tab = name; this.#file = undefined; }
    this.#model = { ...this.#model, tabs: [...new Set([...this.#model.tabs, name])].sort(), others: new Map([...this.#model.others, [name, this.#model.others.get(name) ?? []]]) };
    this.draw();
    this.ports.changed();
    if (go) this.#stripButtons.get(name)?.focus({ preventScroll: true });
  }

  /** What stops a name: another board has it, it holds a slash, or it starts with a dot. */
  #fault(tab: string, name: string): StringKey | undefined {
    return this.#model.tabs.some((one) => one !== tab && one === name) ? "base.nameTaken" : /[\\/]/.test(name) ? "base.nameSlash" : name.startsWith(".") ? "base.nameDot" : undefined;
  }

  /** The line under the name field, said as it is typed, and read as the field's description. */
  #drawNote(tab: string, fault?: StringKey, under?: HTMLElement): StringKey | undefined {
    const field = this.#tabParts.get(tab)?.field;
    const said = fault ?? (field === undefined || this.#renaming !== tab ? undefined : this.#fault(tab, plainName(field.value)));
    this.#note.hidden = said === undefined;
    this.#note.textContent = said === undefined ? "" : this.ports.say(said);
    if (field === undefined && (under === undefined || said === undefined)) return said;
    if (field !== undefined && said === undefined) { field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); return said; }
    if (field !== undefined) { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", this.#note.id); }
    // The anchor the caller hands is the one: a field the redraw hid stands at no place.
    const at = (under ?? (field !== undefined && !field.hidden ? field : undefined))?.getBoundingClientRect();
    if (at === undefined) return said;
    this.#note.style.left = `${Math.max(8, Math.min(at.left, innerWidth - this.#note.offsetWidth - 8))}px`;
    this.#note.style.top = `${at.bottom + 6}px`;
    return said;
  }

  /** A board's name as a field in its tab's place, the name in it and selected: a double press, or F2 or Enter on the tab. */
  #startRename(tab: string): void {
    // While cx's computer is off a board's name is not opened for change: the box that would rename it is not there.
    if (!this.#own(tab) || this.#renaming !== undefined || this.#changing || this.#off?.off !== undefined) return;
    if (this.tab !== tab) this.#setTab(tab);
    this.#drawNote("");
    this.#renaming = tab;
    const field = this.#tabOf(tab).field;
    field.value = tab;
    this.draw();
    field.focus({ preventScroll: true });
    field.select();
  }

  /**
   * Enter, or leaving the field, keeps the new name; Escape puts the old one back; no name keeps the old one. A name the board cannot
   * take keeps the field open under its line while the keyboard is in it, and leaving it puts the old name back. A name another board
   * took meanwhile is said the same way when the box refuses it; refused once the field is left, or for any other reason, the old name
   * comes back with the refusal said under its tab, as the + says one.
   */
  async #endRename(keep: boolean, focus: boolean): Promise<void> {
    const tab = this.#renaming;
    if (tab === undefined || this.#changing) return;
    const parts = this.#tabOf(tab);
    const name = plainName(parts.field.value);
    let to: string | undefined, refused: StringKey | undefined;
    if (keep && name !== "" && name !== tab) {
      if (this.#fault(tab, name) !== undefined) { if (focus) { this.#drawNote(tab); return; } } else to = name;
    }
    if (to !== undefined && this.ports.backend.boardTab !== undefined) {
      this.#changing = true;
      try { await this.ports.backend.boardTab({ op: "rename", tab, to }); } catch (error) {
        this.#changing = false;
        const taken = error instanceof BoardRefused && error.reason === "name_taken";
        if (taken && focus) { this.#drawNote(tab, "base.nameTaken"); return; }
        refused = taken ? "base.nameTaken" : "sw.moveFailed";
        to = undefined;
      }
      this.#changing = false;
    }
    this.#renaming = undefined;
    this.#drawNote(tab);
    if (to !== undefined) { this.#moved++; this.#renamed(tab, to); }
    this.draw();
    if (refused !== undefined) this.#drawNote(tab, refused, this.#stripButtons.get(tab));
    if (focus) this.#stripButtons.get(to ?? tab)?.focus({ preventScroll: true });
    if (to !== undefined) { this.ports.changed(); void this.read(); }
  }

  /**
   * A board renamed on the box: its tab, its cards and what is kept of it go under the new name. Its file boxes go until the list read
   * after the rename gives their new addresses: none offers the old one meanwhile.
   */
  #renamed(from: string, to: string): void {
    const others = new Map([...this.#model.others].map(([tab, entries]) => [tab === from ? to : tab, tab === from ? entries.filter((entry) => entry.readable || entry.box === undefined) : entries] as const));
    this.#model = { ...this.#model, tabs: this.#model.tabs.map((one) => (one === from ? to : one)).sort(), others };
    this.#pages = new Map([...this.#pages].map(([tab, by]) => [tab === from ? to : tab, by] as const));
    this.#seen.moved(from, to);
    this.#places.rename(from, to);
    this.#openFiles.renamed(from, to);
    // A board renamed stays beside the tab it was joined to.
    this.#pairs.rename(from, to);
    const parts = this.#tabParts.get(from);
    this.#tabParts.delete(from);
    this.#stripButtons.delete(from);
    if (this.#tab === from) this.#tab = to;
    if (parts !== undefined) parts.wrap.remove();
    // The board's open files are under its new name: their tabs go with it.
    for (const path of this.#openFiles.all) { const [root, person, tab, ...rest] = path.split("/"); if (root === BOARD_ROOT && tab === from && rest.length > 0) this.#follow(path, [root, person, to, ...rest].join("/")); }
    this.ports.chose?.(to);
  }

  /**
   * The question before a delete: the set's dialog over the dimmed page, with the board's name, how many cards go with it, 取消 and 删除,
   * the keyboard on 取消. Escape or a press on the dimmed page is 取消, and the keyboard goes back to what opened it. A delete the box refuses
   * opens the card again and says why in its own line: the board changed since the card asked, its count now, and the next press deletes
   * that; or cx is writing into it, and the press waits.
   */
  #askDelete(tab: string, refused?: { readonly told: { readonly n: number; readonly newest: number }; readonly words: string }): void {
    if (!this.#own(tab)) return;
    this.#asking?.shut();
    const parts = this.#tabOf(tab);
    // Asked from the × of a tab not shown, the keyboard goes back to the tab shown, which stays shown.
    const inUse = this.#shownFile() === undefined && this.tab === tab;
    const from = this.#homeOf(tab) !== undefined ? this.#plugins : !inUse ? this.#shownButton() ?? parts.button : parts.wrap.contains(document.activeElement) ? document.activeElement as HTMLElement : parts.button;
    const say = this.ports.say;
    // The page cx wrote is the board itself: what is counted is what lies beside it.
    const paged = this.#entriesOf(tab).some((one) => one.file === PAGE_FILE) ? 1 : 0;
    const counted = (all: number): string => { const n = all - paged; return n < 1 ? "" : n === 1 ? say("base.delCard") : say("base.delCards", { n }); };
    const told = refused?.told ?? { n: this.#entriesOf(tab).length, newest: this.#newest(tab) };
    const line = h("p", { id: "board-del-what", role: "status" });
    const write = (words: string): void => { line.textContent = words; line.hidden = words === ""; };
    const card = h("dialog", { class: "f-dialog tab-ask", "aria-labelledby": "board-del-ask", "aria-describedby": "board-del-what" }) as HTMLDialogElement;
    const shut = (): void => { if (card.open) card.close(); card.remove(); if (this.#asking?.shut === shut) this.#asking = undefined; };
    // 删除 shuts the card and the box deletes the board; once it has, the board goes and the next is shown. One the box refuses opens
    // the card again saying why: the board changed since the card asked, its count now, and the next press deletes that; or cx is
    // writing into it, and the press waits. Any other failure leaves the board as it stands.
    const go = async (): Promise<void> => {
      if (this.#deleting.has(tab) || this.ports.backend.boardTab === undefined) return;
      this.#deleting.add(tab);
      shut();
      try { await this.ports.backend.boardTab({ op: "delete", tab, ...told }); } catch (error) {
        this.#deleting.delete(tab);
        const busy = error instanceof BoardRefused && error.reason === "busy";
        const now = error instanceof BoardRefused && error.reason === "changed" ? error.now : undefined;
        if (!busy && now === undefined) { (inUse ? this.#stripButtons.get(tab) : this.#shownButton())?.focus({ preventScroll: true }); return; }
        if (now !== undefined) void this.read();
        const rest = now === undefined ? "" : counted(now.n);
        const changed = say("base.delChanged");
        const words = busy ? say("base.delBusy") : rest === "" ? changed : this.language() === "zh" ? `${changed.replace(/。$/, "，")}${rest}` : `${changed} ${rest}`;
        this.#askDelete(tab, { told: now ?? told, words });
        return;
      }
      this.#deleting.delete(tab);
      this.#moved++;
      const next = this.#next(tab);
      const stood = { tab, at: this.#model.tabs.indexOf(tab), entries: this.#model.others.get(tab), page: this.#pages.get(tab) };
      this.#model = { ...this.#model, tabs: this.#model.tabs.filter((one) => one !== tab), others: new Map([...this.#model.others].filter(([one]) => one !== tab)) };
      this.#pages = new Map([...this.#pages].filter(([one]) => one !== tab));
      this.#doorMarked.delete(tab);
      if (!inUse) this.draw();
      else if (next !== undefined && isFileKey(next)) this.#showFile(next.slice(1));
      else { if (next !== undefined) this.#tab = next; this.draw(); }
      this.ports.changed();
      (inUse && next === undefined ? this.#add : this.#shownButton())?.focus({ preventScroll: true });
      this.#deleted = { ...stood, place: this.#places.forget(tab) };
      const framed = this.#framed();
      this.#frame?.keep(this.#allFramed());
      this.#counts.only(new Set(framed.keys()));
      this.#notice.tell(say("base.deleted", { name: tab }), false, { word: say("base.undo"), press: () => { void this.#undoDelete(); } });
    };
    const no = h("button", { type: "button", onclick: shut }, say("base.cancel"));
    const yes = h("button", { type: "button", onclick: () => { void go(); } }, say("base.del"));
    card.append(h("h2", { id: "board-del-ask", dir: "auto" }, say("base.delTitle", { name: tab })), line, h("div", { class: "f-acts tab-ask-acts" }, no, yes));
    write(refused?.words ?? [counted(told.n), this.#keeps(tab)].filter((one) => one !== "").join(this.language() === "zh" ? "" : " "));
    card.addEventListener("close", () => { if (card.isConnected) shut(); });
    this.head.ownerDocument.body.append(card);
    dialog(card, no)(from);
    this.#asking = { shut };
  }

  /**
   * A tab leaving the strip leaves its pair; where the two were shown, the other is shown alone in its place, as Chrome closes one view
   * of two. Its key, for the caller to choose; none where the two were not shown.
   */
  #leaving(key: string): string | undefined {
    const partner = this.#both?.includes(key) === true ? this.#both.find((one) => one !== key) : undefined;
    this.#pairs.part(key);
    return partner;
  }

  /** The strip's places in order: a tab alone, or two joined, the left one first, where both stand on the strip. */
  #units(order: readonly string[]): readonly Unit[] {
    const seen = new Set<string>();
    const units: Unit[] = [];
    for (const key of order) {
      if (seen.has(key)) continue;
      const pair = this.#pairs.of(key);
      if (pair !== undefined && order.includes(pair.a) && order.includes(pair.b)) { units.push([pair.a, pair.b]); seen.add(pair.a); seen.add(pair.b); }
      else { units.push([key]); seen.add(key); }
    }
    return units;
  }

  /** The block two joined tabs stand in on the strip, or a group in its first place's name, which the strip's drag moves whole. */
  readonly #blocks = new Map<string, HTMLElement>();
  #block(a: string, b?: string): HTMLElement {
    const id = `${a}\u0000${b ?? ""}`;
    let block = this.#blocks.get(id);
    if (block === undefined) { block = h("span", { class: b === undefined ? "board-group" : "board-pair", role: "presentation" }); this.#blocks.set(id, block); }
    block.dataset["key"] = a;
    return block;
  }

  /** Whether the board holds two sides of at least 20rem each and the edge between them. */
  #isWide(): boolean { return this.#views.clientWidth >= 2 * SIDE_LEAST_REM * remOf() + 1; }

  /**
   * Which side shows which key: a side that held a key keeps it, so no page moves between the two as they come and go; a key new to the
   * place takes the board's own side where it is free. A side with no key is hidden, and the frame's view in it with it.
   */
  #placeSides(keys: readonly string[]): void {
    const taken = new Map<string, Side>();
    const free = (side: Side): boolean => ![...taken.values()].includes(side);
    for (const key of keys) { const side = this.#sides.find((one) => one.key === key && free(one)); if (side !== undefined) taken.set(key, side); }
    for (const key of keys) if (!taken.has(key)) taken.set(key, this.#sides.find((one) => free(one) && (one.key === undefined || !keys.includes(one.key))) ?? this.#sides.find(free)!);
    for (const side of this.#sides) {
      const key = [...taken].find(([, one]) => one === side)?.[0];
      if (side.key !== undefined && side.key !== key) this.#stood.set(side.key, side.body.scrollTop);
      side.key = key;
      side.body.hidden = key === undefined;
      if (key === undefined) this.#frame?.hide(side.at);
    }
  }

  /** Whether a key's tab is drawn by a page in the frame: a file a page draws, or a board that holds one, where the second site is named. */
  #paged(key: string, none: boolean): boolean {
    if (this.#frame === undefined) return false;
    if (isFileKey(key)) return this.#fileReads.get(key.slice(1))?.state === "page";
    return this.#model.shown === true && !none && this.#pages.has(key);
  }

  /** Whether what a key's tab drew stays under the glass while the computer is off (way C). */
  #holds(key: string, none: boolean, off: Place | undefined): boolean {
    if (this.#paged(key, none)) return this.#frame!.holds(key) || this.#keptUnder(key, none, off);
    if (isFileKey(key)) { const read = this.#fileReads.get(key.slice(1)); return read !== undefined && read.state !== "opening" && read.state !== "off"; }
    return key === TASKS_TAB || this.#model.others.has(key);
  }

  /**
   * Off, the module's tab whose page this visit holds none of draws the cards the platform kept, as the base draws them, as a cold reopen
   * does in way C; a page held from this visit stays what it drew.
   */
  #keptUnder(key: string, none: boolean, off: Place | undefined): boolean { return off !== undefined && key === this.tasksTab && this.#paged(key, none) && !this.#frame!.holds(key); }

  /** A side drawn for its key: the board's cards, a file's facts and file, or the page the frame draws, as the board's one place was. */
  #drawSide(side: Side, off: Place | undefined, under: Under | undefined, noneOpen: boolean, card: (key: string, data: unknown, make: () => Card) => HTMLElement, shape = false): void {
    const say = this.ports.say;
    const key = side.key!;
    const file = isFileKey(key) ? key.slice(1) : undefined;
    const tab = file === undefined ? key : undefined;
    // With no tab on the strip, the side in use is named by its heading and says so.
    const none = noneOpen && key === this.#shownKey();
    side.pendingPane.setAttribute("aria-labelledby", none ? side.emptyTitle.id : this.#idOf("tab", tab ?? ""));
    const fileRead = file === undefined ? undefined : this.#fileReads.get(file);
    const framed = (off === undefined || under === "last") && this.#paged(key, none) && !this.#keptUnder(key, none, off);
    const view = this.#frame === undefined ? undefined : side.at === 0 ? this.#frame.element : this.#frame.beside;
    if (framed) {
      this.#frame!.show(key, file === undefined ? this.#pages.get(tab!) : fileRead?.page?.by, side.at);
      view!.setAttribute("aria-labelledby", file === undefined ? this.#idOf("tab", tab!) : this.#idOf("file", file));
    } else this.#frame?.hide(side.at);
    // A file's tab says its own facts over its page, so the frame's caption row is not drawn there.
    view?.classList.toggle("of-file", file !== undefined);
    side.body.classList.toggle("framed", framed || file !== undefined);
    const control = framed ? view!.id : file !== undefined ? side.filePane.id : side.pendingPane.id;
    (file === undefined ? this.#stripButtons.get(tab!) : this.#fileTabs.get(file)?.button)?.setAttribute("aria-controls", control);
    const fileHidden = file === undefined || (off !== undefined && under !== "last");
    side.fileHead.hidden = fileHidden;
    side.filePane.hidden = fileHidden || framed;
    if (file !== undefined) this.#drawFile(side, file, fileRead, off === undefined);
    side.pendingPane.hidden = (off !== undefined && under !== "last") || framed || file !== undefined;
    side.shape.hidden = !shape;
    side.body.classList.toggle("reading", shape && off === "reading");
    const look = none || tab === undefined ? [] : baseCards(this.#entriesOf(tab));
    // A card is each tab's its own, so a file in two tabs' reads is two cards.
    place(side.lookList, look.map((entry) => card(`b:${tab}/${entryKey(entry)}`, entry, () => (!entry.readable && entry.box !== undefined ? this.#fileRow(entry) : this.#baseCard(tab!, entry)))));
    side.lookSection.hidden = look.length === 0;
    side.emptyLine.hidden = look.length > 0;
    const offBoards = this.#model.tabs.some((one) => this.#offStrip(one));
    side.emptyTitle.textContent = say(none ? "board.noneOpenTitle" : "board.neverYetTitle");
    side.emptyWords.textContent = say(none && (offBoards || this.#openFiles.closed.length > 0) ? "board.noneOpen" : "board.neverYet");
  }

  /**
   * The left side first in the page, so the keyboard goes left to right, where the browser moves a side without loading its page again
   * (`moveBefore`); elsewhere the stylesheet's `order` alone draws it first.
   */
  #orderSides(): void {
    const left = this.#sides.find((side) => side.key === this.#both?.[0])?.body, right = this.#sides.find((side) => side.key === this.#both?.[1])?.body;
    const views = this.#views;
    if (left === undefined || right === undefined || !movable(views)) return;
    try {
      if (views.firstElementChild !== left) views.moveBefore(left, views.firstElementChild);
      if (left.nextElementSibling !== this.#edge) views.moveBefore(this.#edge, left.nextElementSibling);
      if (this.#edge.nextElementSibling !== right) views.moveBefore(right, this.#edge.nextElementSibling);
    } catch { /* the order of the stylesheet stands */ }
  }

  /** The edge at the pair's place, each side at least 20rem; its name names the two, and its value is the left side's width. */
  #placeEdge(): void {
    const both = this.#both;
    if (both === undefined) { for (const side of this.#sides) side.body.style.flexBasis = ""; return; }
    const room = this.#views.clientWidth - 1, least = Math.round(SIDE_LEAST_REM * remOf());
    const share = this.#pairs.of(both[0])?.share ?? 0.5;
    const left = Math.round(Math.min(room - least, Math.max(least, share * room)));
    // The left side's width written on it, as the column's is (`board-column.ts`); the right takes the rest.
    for (const side of this.#sides) side.body.style.flexBasis = side.key === both[0] ? `${left}px` : "";
    this.#edge.setAttribute("aria-label", this.ports.say("board.resizeViews", { left: this.#keyName(both[0]), right: this.#keyName(both[1]) }));
    this.#edge.setAttribute("aria-valuemin", String(least));
    this.#edge.setAttribute("aria-valuemax", String(Math.max(least, room - least)));
    this.#edge.setAttribute("aria-valuenow", String(left));
  }

  /**
   * 分屏, after 插件看板, where the strip holds two tabs or more: off, saying why, while the board is too narrow for two; its mark's half in
   * use filled while two are shown. A window too narrow ever to hold two draws none (the stylesheet).
   */
  #drawSplit(order: readonly string[]): void {
    const say = this.ports.say;
    this.#split.hidden = this.#model.shown !== true || order.length < 2;
    if (this.#wide) this.#split.removeAttribute("aria-disabled"); else this.#split.setAttribute("aria-disabled", "true");
    this.#split.setAttribute("aria-label", say("board.split"));
    if (this.#wide) this.#split.removeAttribute("aria-description"); else this.#split.setAttribute("aria-description", say("board.splitNarrow"));
    const lit = this.#both === undefined ? undefined : this.#both[0] === this.#shownKey() ? "left" : "right";
    if (this.#split.dataset["lit"] !== (lit ?? "")) { this.#split.dataset["lit"] = lit ?? ""; this.#split.replaceChildren(splitIcon(lit)); }
  }

  /**
   * 分屏's menu as it opens: with one tab shown, the strip's other tabs, a file by its kind's mark, each set on the right of the one in use
   * (VS Code opens a split on the right); with two, 左右互换 and 退出分屏.
   */
  #drawSplitMenu(): void {
    const say = this.ports.say;
    const inUse = this.#shownKey();
    const rows = this.#both !== undefined
      ? [menuRow(say("board.splitSwap"), () => this.#swap()), menuRow(say("board.splitClose"), () => this.#part())]
      : this.#stripOrder().filter((key) => key !== inUse).map((key) => menuRow(this.#keyName(key), () => this.#join(key, inUse, "right", false), isFileKey(key) ? kindMark(key.slice(1)) : undefined));
    this.#splitList.replaceChildren(...rows);
    this.#splitList.setAttribute("aria-label", say("board.split"));
  }

  /**
   * A tab set beside the one shown, on a half: with one shown, the two side by side, the tab next to it on the strip; with two, it takes
   * that half's place, the widths kept, and the tab it replaced stands alone beside the block. It is in use, the keyboard on its tab.
   */
  #join(key: string, by: string, half: Half, dragged: boolean): void {
    if (key === by) return;
    const order = this.#stripOrder().filter((one) => one !== key);
    const two = this.#both;
    let replaced: string | undefined;
    if (two !== undefined) {
      replaced = half === "left" ? two[0] : two[1];
      const stays = half === "left" ? two[1] : two[0];
      if (replaced === key) return;
      this.#pairs.join(key, stays, half);
      const rest = order.filter((one) => one !== replaced && one !== stays);
      // Where the block stood: neither of its two lies before its first place, so that place holds in what is left.
      const at = Math.min(order.indexOf(two[0]), order.indexOf(two[1]));
      const block = half === "left" ? [replaced, key, stays] : [stays, key, replaced];
      rest.splice(Math.min(at, rest.length), 0, ...block);
      this.#places.set(this.#allOrder(), rest);
    } else {
      this.#pairs.join(key, by, half);
      const at = order.indexOf(by);
      order.splice(half === "left" ? at : at + 1, 0, key);
      this.#places.set(this.#allOrder(), order);
    }
    this.#select(key);
    this.#reloadPages();
    this.draw();
    this.ports.changed();
    const focus = (): void => (isFileKey(key) ? this.#fileTabs.get(key.slice(1))?.button : this.#stripButtons.get(key))?.focus({ preventScroll: true });
    // From the menu, after it has handed the keyboard back to its button.
    if (dragged) focus(); else setTimeout(focus, 0);
    this.#tell(this.ports.say("board.splitOpened", { name: this.#keyName(key) }));
  }

  /** 左右互换: the two change sides, the edge where it was. */
  #swap(): void {
    const inUse = this.#shownKey();
    this.#pairs.swap(inUse);
    // On the strip too the left one stands first, so parting later leaves each where the seller saw it.
    const pair = this.#pairs.of(inUse);
    if (pair !== undefined) {
      const order = this.#stripOrder().filter((key) => key !== pair.a && key !== pair.b);
      const at = Math.min(this.#stripOrder().indexOf(pair.a), this.#stripOrder().indexOf(pair.b));
      order.splice(at, 0, pair.a, pair.b);
      this.#places.set(this.#allOrder(), order);
    }
    this.draw();
    this.ports.changed();
    this.#tell(this.ports.say("board.splitSwapped"));
  }

  /** 退出分屏: both stay on the strip where they stood, the one in use shown alone. */
  #part(): void {
    this.#pairs.part(this.#shownKey());
    this.draw();
    this.ports.changed();
    this.#tell(this.ports.say("board.splitClosed"));
  }

  /** A press or the keyboard in the side beside the one in use takes its tab into use; nothing else moves. */
  #took(key: string): void {
    if (this.#both === undefined || !this.#both.includes(key) || key === this.#shownKey()) return;
    this.#select(key);
    this.draw();
    this.ports.changed();
  }

  /**
   * The half of the board a tab dragged down from the strip would take, the pointer at `x`, `y`: the side under it while two are shown,
   * else the half. None where it cannot go there: the board too narrow for two, the tab shown already, or two joined dragged as one.
   */
  #halfAt(key: string, x: number, y: number): { readonly half: Half; readonly at: number; readonly wide: number } | undefined {
    if (this.#model.shown !== true || !this.#wide || this.#both?.includes(key) === true || key === this.#shownKey()) return undefined;
    const partner = this.#pairs.partner(key);
    if (partner !== undefined && this.#stripOrder().includes(partner)) return undefined;
    const room = this.#views.getBoundingClientRect();
    if (x < room.left || x > room.right || y < room.top || y > room.bottom) return undefined;
    const split = this.#both === undefined ? room.width / 2 : parseFloat(this.#sides.find((side) => side.key === this.#both![0])?.body.style.flexBasis ?? "") || room.width / 2;
    const left = x < room.left + split;
    return left ? { half: "left", at: 0, wide: split } : { half: "right", at: split + 1, wide: room.width - split - 1 };
  }

  /** The half a held tab would take marked over the board, as VS Code marks where an editor would land; none, nothing marked. */
  #markDrop(half: { readonly at: number; readonly wide: number } | undefined): void {
    this.#drop.hidden = half === undefined;
    this.#views.classList.toggle("dropping", half !== undefined);
    if (half === undefined) return;
    this.#drop.style.left = `calc(${half.at}px + var(--space-4))`;
    this.#drop.style.width = `calc(${half.wide}px - 2 * var(--space-4))`;
  }

  draw(): void {
    const say = this.ports.say;
    const used = new Set<string>();
    // While cx's computer is off, every tab's place says so: the strip stands, and nothing of a board is drawn, made, deleted or answered.
    const off = this.place;
    // The card holding the keyboard, and the cards in the order they stood, for where the keyboard goes if its file leaves.
    const cardKeys = new Map([...this.#cards].map(([key, made]) => [made, key] as const));
    const holding = [...this.#cards].find(([, made]) => made.contains(document.activeElement))?.[0];
    const stood = holding === undefined ? [] : [...this.#views.querySelectorAll<HTMLElement>(".board-pane .board-entry")].flatMap((one) => { const key = cardKeys.get(one); return key === undefined ? [] : [key]; });
    // A card moved to its new place drops the browser's focus, so the element that held it, still drawn, gets it back with its selection.
    const active = document.activeElement instanceof HTMLElement && document.activeElement !== document.body && this.page.contains(document.activeElement) ? document.activeElement : undefined;
    const selection = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? selectionOf(active) : undefined;
    // A card is kept from draw to draw for the focus it holds: a row of its key drawn again in place, and in the page's language now.
    const card = (key: string, data: unknown, make: () => Card): HTMLElement => {
      let made = this.#cards.get(key);
      const sum = JSON.stringify([data, this.language()]);
      if (made !== undefined && made.dataset["sum"] !== sum) made.update?.(data);
      if (made === undefined) { made = make(); this.#cards.set(key, made); }
      made.dataset["sum"] = sum;
      used.add(key);
      return made;
    };
    this.#title.textContent = this.ports.title?.() ?? say("board.board");
    const tab = this.tab;
    const file = this.#shownFile();
    // Two side by side: the tab in use and the other of its pair, where both stand on the strip and the board holds two.
    const inUse = this.#shownKey();
    this.#wide = this.#isWide();
    const partner = this.#model.shown === true && this.#wide ? this.#pairs.partner(inUse) : undefined;
    const pair = partner !== undefined && this.#stripOrder().includes(partner) && this.#stripOrder().includes(inUse) ? this.#pairs.of(inUse) : undefined;
    this.#both = pair === undefined ? undefined : [pair.a, pair.b];
    const beside = pair === undefined ? undefined : partner;
    // A file shown beside the tab in use, as a pair kept from before the page loaded brings it, is read the first time it is shown.
    if (beside !== undefined && isFileKey(beside) && !this.#fileReads.has(beside.slice(1))) void this.#readFile(beside.slice(1), "page");
    // The strip is the base's: every tab by name, one current, drawn with one tab as with many.
    const framedTabs = this.#framed();
    const comma = this.language() === "zh" ? "，" : ", ";
    // The board shown in the open column is seen: its dot goes, and the icon's with it.
    // Only a board the seller can see: one off the strip, or none left there, keeps its dot and the door's mark.
    const visible = this.visible;
    if (visible !== undefined && this.ports.inSight?.() === true && this.#seen.saw(visible, this.#newest(visible))) queueMicrotask(() => this.ports.changed());
    if (visible !== undefined && this.ports.inSight?.() === true && this.#doorMarked.delete(visible)) queueMicrotask(() => this.ports.changed());
    if (file !== undefined && this.ports.inSight?.() === true && this.#fileFresh.delete(file)) queueMicrotask(() => this.ports.changed());
    const folders = this.#model.tabs.filter((folder) => !this.#offStrip(folder)).map((folder) => {
      const parts = this.#tabOf(folder);
      const button = parts.button;
      const name = this.label(folder);
      const label = button.querySelector<HTMLElement>(".tab-label")!;
      if (label.textContent !== name) label.textContent = name;
      // A tab carries its share of the icon's number, the one its page gave, named by its page's words for it; a board of the base's
      // own with something unseen carries the dot, named 「{name}，有新内容」.
      const share = framedTabs.has(folder) ? this.#counts.of(folder) : undefined;
      const marked = this.#doorMarked.has(folder);
      const fresh = marked || (share === undefined && folder !== tab && this.#fresh(folder));
      const count = button.querySelector<HTMLElement>(".page-count")!;
      count.hidden = share === undefined;
      count.textContent = share === undefined ? "" : String(share.n);
      parts.dot.hidden = !fresh;
      if (marked) button.setAttribute("aria-label", say("frame.tabNew", { name }));
      else if (share !== undefined) button.setAttribute("aria-label", share.words === undefined ? say("frame.tabNew", { name }) : `${name}${comma}${share.words}`);
      else if (fresh) button.setAttribute("aria-label", say("frame.tabNew", { name }));
      else button.removeAttribute("aria-label");
      const on = folder === tab && file === undefined;
      // Both of two side by side are chosen; the one in use holds the keyboard and the ×.
      button.setAttribute("aria-selected", String(on || folder === beside));
      parts.wrap.classList.toggle("beside", folder === beside);
      button.setAttribute("aria-controls", this.#ids("board-pending"));
      button.tabIndex = on ? 0 : -1;
      parts.wrap.classList.toggle("on", on);
      // The mark that deletes a board stands on the board shown, one of the base's own, and not while its name is a field.
      const editing = this.#renaming === folder;
      parts.wrap.classList.toggle("editing", editing);
      button.hidden = editing;
      parts.field.hidden = !editing;
      // A plugin's board's mark takes it off the strip; the base's own deletes it.
      const plugin = this.#plugin(folder);
      // Off, a plugin's board still leaves the strip, which is this browser's alone; deleting the base's own waits for the computer.
      const closes = !editing && (plugin || this.#own(folder)) && (off === undefined || plugin);
      parts.close.hidden = !on || !closes;
      // A tab not shown carries its × too, drawn under a pointer that hovers (`.closes` in app.css); a touch screen keeps the one shown's alone.
      parts.wrap.classList.toggle("closes", closes && !on);
      parts.close.setAttribute("aria-label", say(plugin ? "board.closeFile" : "base.delNamed", { name }));
      parts.wrap.dataset["key"] = folder;
      button.setAttribute("aria-description", say("board.moveHint"));
      parts.field.setAttribute("aria-label", say("base.boardName"));
      return parts.wrap;
    });
    // After the board's own tabs, a tab for each file open, its kind's mark before its name; the cross on the one shown closes it.
    const files = this.#openFiles.all.map((path) => {
      const parts = this.#fileTabOf(path);
      const name = this.#fileTitle(path);
      keep(parts.button.querySelector<HTMLElement>(".tab-label")!, "textContent", name);
      // A name the strip cuts shows whole under the pointer; the tree path, which names a folder by an account's id, is never shown.
      parts.button.title = name;
      const on = path === file;
      const fresh = this.#fileFresh.has(path) && fileKey(path) !== beside;
      parts.button.setAttribute("aria-selected", String(on || fileKey(path) === beside));
      parts.wrap.classList.toggle("beside", fileKey(path) === beside);
      parts.button.tabIndex = on ? 0 : -1;
      parts.wrap.classList.toggle("on", on);
      parts.dot.hidden = !fresh;
      if (fresh) parts.button.setAttribute("aria-label", say("frame.tabNew", { name })); else parts.button.removeAttribute("aria-label");
      parts.close.hidden = !on;
      parts.wrap.classList.toggle("closes", !on);
      parts.close.setAttribute("aria-label", say("board.closeFile", { name }));
      parts.close.title = say("board.closeFile", { name });
      parts.wrap.dataset["key"] = fileKey(path);
      parts.button.setAttribute("aria-description", say("board.moveHint"));
      return parts.wrap;
    });
    const wraps = new Map([...folders, ...files].map((wrap) => [wrap.dataset["key"]!, wrap] as const));
    const order = this.#stripOrder();
    const made = (unit: Unit): readonly HTMLElement[] => {
      const [a, b] = unit;
      const one = wraps.get(a);
      if (one === undefined) return [];
      if (b === undefined) return [one];
      // Two joined stand on the strip as one block, the left one first, as Chrome's strip holds a split view's two tabs; they move as one.
      const block = this.#block(a, b);
      place(block, [one, wraps.get(b)!]);
      block.classList.toggle("both", this.#both !== undefined && this.#both[0] === a);
      return [block];
    };
    const keyboard = this.#strip.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined;
    // A tab and those that came from it stand in one block, the line under them the stylesheet's.
    place(this.#strip, [...this.#groups().values()].flatMap((units) => {
      const tabs = units.flatMap(made);
      if (tabs.length < 2) return tabs;
      const group = this.#block(units[0]![0]);
      place(group, tabs);
      return [group];
    }));
    for (const [id, block] of [...this.#blocks]) if (!this.#strip.contains(block)) this.#blocks.delete(id);
    // A tab moved into a block or out of it as it stands loses the keyboard, and gets it back.
    if (keyboard?.isConnected === true && document.activeElement !== keyboard) keyboard.focus({ preventScroll: true });
    this.#drawPlugins(this.#model.shown === true);
    for (const path of [...this.#fileTabs.keys()]) if (!this.#openFiles.has(path)) this.#fileTabs.delete(path);
    for (const name of [...this.#stripButtons.keys()]) if (!this.#model.tabs.includes(name)) { this.#stripButtons.delete(name); this.#tabParts.delete(name); }
    if (this.#inSight !== this.#sight()) this.#chosenInSight(); else this.#cut();
    this.#add.hidden = off !== undefined || !this.#live || this.ports.backend.boardTab === undefined || this.#model.shown !== true;
    this.#add.setAttribute("aria-label", say("base.newBoard"));
    this.#strip.hidden = order.length === 0;
    // No tab left on the strip: where plugins' boards were taken off, 插件看板 brings one back.
    const noneOpen = file === undefined && this.#model.shown === true && (this.#model.tabs.length > 0 || this.#tabsSaid) && !order.some((key) => !isFileKey(key));
    // What each side shows: the tab in use, and beside it the other of its pair. A side that held a tab keeps it, so no page moves.
    const keys = this.#both ?? [inUse];
    const before = this.#sides.map((side) => side.key);
    this.#placeSides(keys);
    // Under the glass (way C), each side the board the page still holds: 待办 as last read or kept, a board of the base's read this visit, a
    // page that came; else the board's shape. One glass lies over both; where neither holds, the place draws the shape over both. With less
    // transparency asked for there is no glass (way A).
    // While the rest of the first read is out with two shown, a side whose board is not read yet breathes the board's shape alone and the
    // other draws what it holds; the place draws nothing over both.
    const parted = this.#both !== undefined && this.#model.shown === true && (off === undefined || off === "reading") && keys.some((key) => this.#unreadKey(key));
    const whole = parted ? undefined : off;
    const glass = whole !== undefined && whole !== "reading" && whole !== "lost" && !clearView();
    const held = new Map(keys.map((key) => [key, this.#holds(key, noneOpen, whole)] as const));
    const under: Under | undefined = !glass ? undefined : [...held.values()].some((one) => one) ? "last" : "shape";
    for (const side of this.#sides) {
      if (side.key === undefined) continue;
      if (parted) { const reading = this.#unreadKey(side.key); this.#drawSide(side, reading ? "reading" : undefined, undefined, noneOpen, card, reading); }
      else { const cold = under === "last" && held.get(side.key) !== true; this.#drawSide(side, whole, cold ? "shape" : under, noneOpen, card, cold); }
    }
    this.#sides.forEach((side, at) => {
      if (side.key === undefined || side.key === before[at]) return;
      side.body.scrollTop = this.#stood.get(side.key) ?? 0;
      // A file counts as looked at as it comes into sight, in either half: one that stands beside a page outlasts the tabs opened from there.
      if (isFileKey(side.key)) this.#openFiles.note(side.key.slice(1), { seen: Date.now() });
    });
    this.#frame?.pressable(off === undefined);
    const two = this.#both !== undefined;
    this.#views.classList.toggle("both", two);
    this.#edge.hidden = !two;
    for (const side of this.#sides) {
      side.body.classList.toggle("left", two && side.key === this.#both?.[0]);
      side.body.classList.toggle("right", two && side.key === this.#both?.[1]);
    }
    if (two) this.#orderSides();
    this.#placeEdge();
    this.#drawSplit(order);
    for (const [key, made] of [...this.#cards]) if (!used.has(key)) { made.remove(); this.#cards.delete(key); }
    if (active?.isConnected === true && (document.activeElement === null || document.activeElement === document.body)) {
      active.focus({ preventScroll: true });
      if (selection !== undefined) (active as HTMLInputElement).setSelectionRange(...selection);
    }
    // A card that held the keyboard and left, its file gone or replaced by a new version, hands it on: the card after it as they stood, else
    // the one before, else the tab; never the page's body, and never a file by name.
    if (holding !== undefined && !used.has(holding) && !(document.activeElement instanceof HTMLElement && document.activeElement !== document.body && document.activeElement.isConnected)) {
      const next = nextAfter(stood.filter((key) => key === holding || (used.has(key) && this.#views.contains(this.#cards.get(key)!))), holding);
      const fallback = this.#stripButtons.get(this.tab);
      (next === undefined ? fallback : this.#cards.get(next)!)?.focus({ preventScroll: true });
    }
    this.#drawBack();
    this.#fall();
    this.#drawOff(whole, active !== undefined, under);
    this.ports.drew?.(this.#returned);
  }
}

/**
 * Puts a box's children in order and touches only what the order changed: a new row's element goes in, a departed one comes out, and of
 * those that stay, the longest run already in order stands while the rest are moved.
 */
function place(box: HTMLElement, elements: readonly HTMLElement[]): void {
  const wanted = new Set(elements);
  for (const child of [...box.children]) if (!wanted.has(child as HTMLElement)) child.remove();
  const stays = inOrder(elements, new Map([...box.children].map((child, at) => [child as HTMLElement, at] as const)));
  let next: Element | null = null;
  for (let at = elements.length - 1; at >= 0; at -= 1) {
    const element = elements[at]!;
    if (!stays.has(element)) box.insertBefore(element, next);
    next = element;
  }
}

/** After a card leaves the list, where the keyboard goes: the card after it, else the one before, else nowhere on the list; each by its key. */
function nextAfter(order: readonly string[], left: string): string | undefined {
  const at = order.indexOf(left);
  if (at < 0) return undefined;
  const rest = order.filter((key) => key !== left);
  return rest[at] ?? rest[at - 1];
}

const selectionOf = (field: HTMLInputElement | HTMLTextAreaElement): readonly [number, number, "forward" | "backward" | "none"] | undefined =>
  field.selectionStart === null || field.selectionEnd === null ? undefined : [field.selectionStart, field.selectionEnd, field.selectionDirection ?? "none"];

/** The elements already in the box that keep their places: the longest run of them whose places in the box rise in the order wanted. */
function inOrder(elements: readonly HTMLElement[], places: ReadonlyMap<HTMLElement, number>): ReadonlySet<HTMLElement> {
  const there = elements.filter((element) => places.has(element));
  const tails: number[] = [];
  const before: number[] = [];
  there.forEach((element, at) => {
    const spot = places.get(element)!;
    let low = 0;
    let high = tails.length;
    while (low < high) { const mid = (low + high) >> 1; if (places.get(there[tails[mid]!]!)! < spot) low = mid + 1; else high = mid; }
    before[at] = low > 0 ? tails[low - 1]! : -1;
    tails[low] = at;
  });
  const stays = new Set<HTMLElement>();
  for (let at = tails.at(-1) ?? -1; at >= 0; at = before[at]!) stays.add(there[at]!);
  return stays;
}

/** A card's words the board draws, keyed by the card's file. */
const cardText: Locate = (at) => {
  const text = at.closest<HTMLElement>(".board-generic .board-words") ?? undefined;
  const key = text?.closest<HTMLElement>(".board-generic")?.dataset["file"];
  return text === undefined || key === undefined ? undefined : { text, key };
};
