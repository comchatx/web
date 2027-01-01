import { loggedKind } from "../shared/board.js";
import type { DraftStorage } from "./board-drafts.js";
import { h, svg } from "./dom.js";
import type { StringKey } from "./strings.js";

/** Where the browser keeps the files open as tabs of the board, one key for each account. */
export const FILES_PREFIX = "cmx-board-files:";
/** Where it keeps the files closed last, one key for each person: nothing of it leaves the browser. */
export const CLOSED_PREFIX = "cmx-board-closed:";
/** The files of one group that stay open: a small number, since one let go is the first of those closed last. */
const FILES_KEPT = 5;
/** The files closed last that are kept, the newest first: as many as VS Code reopens. */
const CLOSED_KEPT = 20;

type Say = (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;

/** A file's own name, the last part of its tree path. */
export const fileName = (path: string): string => path.split("/").at(-1) ?? path;
/** A file's tab as the frame keeps its page: a key no folder of the board can be, since a folder's name holds no slash. */
export const fileKey = (path: string): string => `/${path}`;
export const isFileKey = (tab: string): boolean => tab.startsWith("/");
/** What a board's window address holds for a file's tab: `file/` and a mark of its tree path, which names a folder, an account's id among them. */
export const FILE_ADDRESS = "file/";
/** A short mark of a tree path, the same for the same path in every window: FNV-1a over its UTF-16 code units, in base 36. */
export const fileMark = (path: string): string => {
  let hash = 0x811c9dc5;
  for (let at = 0; at < path.length; at += 1) hash = Math.imul(hash ^ path.charCodeAt(at), 0x01000193) >>> 0;
  return hash.toString(36);
};
/** A tab as a window's address names it: a board by its name, a file by its mark, never by its path; no folder's name holds the slash. */
export const tabAddress = (key: string): string => (isFileKey(key) ? `${FILE_ADDRESS}${fileMark(key.slice(1))}` : key);

const SHEET = ["M7 3.5h7l4 4v13H7z", "M14 3.5v4h4"] as const;
/** Each kind's mark is the file's sheet with its kind drawn inside; a kind no viewer of the platform's own knows is the sheet alone. */
const MARKS: Readonly<Record<ReturnType<typeof loggedKind>, readonly string[]>> = {
  markdown: [...SHEET, "M9.5 12h5", "M9.5 15h5", "M9.5 18h3"],
  table: [...SHEET, "M9.5 11.5h6v6h-6z", "M9.5 14.5h6", "M12.5 11.5v6"],
  html: [...SHEET, "M11 12l-2 2.5 2 2.5", "M14 12l2 2.5-2 2.5"],
  picture: [...SHEET, "M9 18l2.5-3.5 2 2.5 1.5-2 1.5 3", "M10.5 11.5a.6.6 0 1 0 0 1.2a.6.6 0 1 0 0-1.2z"],
  plain: SHEET,
};
/** The board's own mark, the one on the board's icon. */
const BOARD = ["M9 5H7a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2", "M9 3.5h6v3H9z", "M9.5 11h5", "M9.5 15h3.5"] as const;
const mark = (paths: readonly string[], extra?: string): SVGElement =>
  svg("svg", { class: extra === undefined ? "icon" : `icon ${extra}`, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" }, ...paths.map((d) => svg("path", { d })));
/** A file's kind, as its mark draws it. */
export const kindMark = (path: string): SVGElement => mark(MARKS[loggedKind(path)]);

/**
 * A file cx named, as main's file box: its kind's mark, which gives way to the board's under the pointer or the keyboard, and its name, or a link's words for it; a
 * press shows it on a tab of the board. On a base card the press is `pressed`; in the chat the stream hears it by `data-cx-file`, a
 * draft's words being copies with no listener of their own, as a page's own script does in a page's words.
 */
export function fileBox(path: string, say: Say, pressed?: (path: string) => void, name = fileName(path)): HTMLButtonElement {
  return h("button", { type: "button", class: "file-ref file-open", dir: "auto", "data-cx-file": path, "aria-label": say("board.fileOpen", { name }), ...(pressed === undefined ? {} : { onclick: () => pressed(path) }) },
    h("span", { class: "mark" }, mark(MARKS[loggedKind(path)], "of-kind"), mark(BOARD, "to-board")), h("span", { class: "file-ref-name" }, name)) as HTMLButtonElement;
}

/**
 * A file named in a page's words, as the kit draws one (`Kit.file`): its one mark and its name, `data-cx-file` for the page's own script
 * to take the press.
 */
export const pageFileBox = (path: string, say: Say, name = fileName(path)): HTMLButtonElement =>
  h("button", { type: "button", class: "file-ref", dir: "auto", "data-cx-file": path, "aria-label": say("board.fileOpen", { name }) }, mark(SHEET), h("span", { class: "file-ref-name" }, name)) as HTMLButtonElement;

/**
 * A file open as a tab: its tree path; its name on the strip as last read, a card's title; the tab shown when it was opened, which closing
 * it shows again; whether a page there opened it, so that it stands beside that page's tab and has the way back; and when it was last shown.
 */
export type OpenFile = { readonly path: string; readonly title?: string; readonly from?: string; readonly page?: true; readonly seen: number;
  /** Who opened it, where several people share the account. */
  readonly by?: string };
const isOpenFile = (one: unknown): one is OpenFile => typeof (one as OpenFile | null)?.path === "string" && !(one as OpenFile).path.startsWith("/");

/**
 * The files open as tabs of the board, in the order they were opened, for the account signed in: kept in the browser, so a reload keeps
 * them and a second device does not show them. At most `FILES_KEPT` in a group; one more lets the one of it go that was not shown for the longest.
 */
export class OpenFiles {
  #account: string | undefined;
  #held: OpenFile[] = [];
  #closed: OpenFile[] = [];
  #person: string | undefined;
  constructor(readonly storage: Pick<DraftStorage, "read" | "write" | "remove"> | undefined, readonly account: () => string | undefined, readonly person: () => string | undefined = account) {}

  #files(): OpenFile[] {
    const kept = (prefix: string, whose: string | undefined): OpenFile[] => {
      if (whose === undefined) return [];
      try { const list = JSON.parse(this.storage?.read(`${prefix}${whose}`) ?? "[]") as unknown; return Array.isArray(list) ? list.filter(isOpenFile) : []; } catch { return []; }
    };
    const account = this.account(), person = this.person();
    if (account !== this.#account) { this.#account = account; this.#held = kept(FILES_PREFIX, account); }
    if (person !== this.#person) { this.#person = person; this.#closed = kept(CLOSED_PREFIX, person); }
    return this.#held;
  }

  #keep(): void {
    for (const [prefix, whose, list] of [[FILES_PREFIX, this.#account, this.#held], [CLOSED_PREFIX, this.#person, this.#closed]] as const) {
      if (whose === undefined) continue;
      try { if (list.length === 0) this.storage?.remove(`${prefix}${whose}`); else this.storage?.write(`${prefix}${whose}`, JSON.stringify(list)); } catch { /* the copy is not kept */ }
    }
  }

  /** Another window of the browser changed the list: the next look reads it again. */
  forget(): void { this.#account = undefined; this.#person = undefined; this.#held = []; this.#closed = []; }

  get all(): readonly string[] { return this.#files().map((one) => one.path); }
  has(path: string): boolean { return this.of(path) !== undefined; }
  of(path: string): OpenFile | undefined { return this.#files().find((one) => one.path === path); }
  /** The files closed last, by the seller or for want of room, the newest first. */
  get closed(): readonly OpenFile[] { this.#files(); return this.#closed; }

  /** One closed lately, open again as it was: beside the page that opened it while `stands` still says so of that page, else at the end. */
  again(path: string, stands: (key: string) => boolean, groupOf: (path: string) => string): void {
    const was = this.closed.find((one) => one.path === path);
    if (was === undefined) return;
    const from = was.from !== undefined && stands(was.from) ? was.from : undefined;
    this.add(path, from, from !== undefined && was.page === true, groupOf);
    if (was.title !== undefined) this.note(path, { title: was.title });
  }

  /** Opens a file's tab from the tab shown, `page` where a page there asked for it; the one of its group not shown for the longest goes where there is no room. */
  add(path: string, from?: string, page = false, groupOf: (path: string) => string = () => ""): void {
    if (this.has(path)) return;
    this.#closed = this.#closed.filter((one) => one.path !== path);
    this.#held = [...this.#files(), { path, ...(from === undefined ? {} : { from }), ...(page ? { page } : {}), seen: Date.now(), ...(this.#person === undefined || this.#person === this.#account ? {} : { by: this.#person }) }];
    const beside = this.#held.filter((one) => groupOf(one.path) === groupOf(path));
    if (beside.length > FILES_KEPT) this.remove(beside.reduce((least, one) => (one.seen < least.seen ? one : least)).path);
    this.#keep();
  }

  /** What is newly known of an open file: that its tab is shown now, or the title it was read under. */
  note(path: string, what: Pick<OpenFile, "seen" | "title"> | { readonly title: string }): void { this.#held = this.#files().map((one) => (one.path === path ? { ...one, ...what } : one)); this.#keep(); }

  /** A file that went elsewhere keeps its tab's place under its new path. */
  rename(from: string, to: string): void {
    if (!this.has(from) || this.has(to)) return;
    this.#held = this.#files().map((one) => (one.path === from ? { ...one, path: to } : one));
    this.renamed(fileKey(from), fileKey(to));
  }
  /** A tab under a new key: the files opened from it go with it. */
  renamed(from: string, to: string): void { this.#held = this.#files().map((one) => (one.from === from ? { ...one, from: to } : one)); this.#keep(); }

  /** Closes a file's tab; the files opened from it came from where it did. It is the first of those closed last, unless there is no such file any more. */
  remove(path: string, there = true): void {
    const gone = this.of(path);
    if (gone === undefined) return;
    // Where several people share the account, one's list takes what they opened themselves: never what another left open, nor what nobody is known to have opened.
    if (there && (this.#person === this.#account || (gone.by !== undefined && gone.by === this.#person))) this.#closed = [gone, ...this.#closed.filter((one) => one.path !== path)].slice(0, CLOSED_KEPT);
    this.#held = this.#files().filter((one) => one !== gone).map((one) => {
      if (one.from !== fileKey(path)) return one;
      const { from: _, ...rest } = one;
      return gone.from === undefined ? rest : { ...rest, from: gone.from };
    });
    this.#keep();
  }
}
