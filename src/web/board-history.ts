/** Where the board stands: whose it is, by the key its browser-stored state is kept under, and the tab shown; null while the column is closed. */
export type BoardPlace = { readonly whose: string; readonly tab: string } | null;
/** What the browser's own entry holds of the board, beside what else it holds: where it stood, and where the entry before it did. */
type BoardEntry = { readonly board?: BoardPlace; readonly before?: BoardPlace };
/** Whether a state of the browser's says what the board showed. */
export const holdsBoard = (state: unknown): boolean => (state as BoardEntry | null)?.board !== undefined;

export interface BoardHistoryPorts {
  /** Where the board stands now; undefined while that is not to be noted: it is not read yet, or a window lies over the page. */
  place(): BoardPlace | undefined;
  /** Whether a place can be shown now, or never will be: false only while its board is still being read. */
  ready(place: BoardPlace): boolean;
  /** Whether a place's tab still stands on its board. */
  stands(place: BoardPlace): boolean;
  /** Shows a place again, a file closed since opened again; does nothing where it is not this person's or is gone. */
  show(place: BoardPlace): void;
  /** The address the entry of a place has, in a window whose address names what it shows; undefined leaves the address as it is. */
  address?(place: BoardPlace): string | undefined;
}

const same = (one: BoardPlace | undefined, other: BoardPlace | undefined): boolean => one === other || (!!one && !!other && one.whose === other.whose && one.tab === other.tab);

/**
 * The browser's own back, forward and reload on the board, by its keys, a mouse's or a swipe: another tab shown, the board opened or closed
 * is an entry of the browser's, as a page of a site is. What an entry shows is what it holds; its address counts only where it holds nothing.
 */
export class BoardHistory {
  /** What the current entry holds; until the first is made, nothing. */
  #entry: BoardPlace | undefined;
  /** An entry is being walked to: what is drawn on the way makes no other. */
  #walking = false;
  constructor(readonly ports: BoardHistoryPorts, readonly browser: Pick<History, "state" | "pushState" | "replaceState" | "back"> = history) {}

  get #held(): BoardEntry { return (this.browser.state ?? {}) as BoardEntry; }

  /**
   * The board was drawn. A tab closed while it was shown, or the board's own way back (`back`), leaves no entry: where the entry before shows
   * what stands now, that one is gone back to. After a reload the entry still says what was shown, and it is shown again.
   */
  drawn(back = false): void {
    const now = this.ports.place(), was = this.#entry, held = this.#held;
    if (this.#walking || now === undefined || (was !== undefined && same(was, now) && held.board !== undefined)) return;
    if (was === undefined && held.board !== undefined && !same(held.board, now)) {
      if (!this.ports.ready(held.board)) return;
      this.#entry = now;
      this.#walk(held.board);
      return;
    }
    this.#entry = now;
    const left = back || (!!was && !this.ports.stands(was));
    // An entry that holds nothing yet is one the browser made itself, by an address or a link: it takes what stands now, after what stood before.
    if (was !== undefined && held.board === undefined && !same(was, now)) this.#rewrite({ ...held, before: was }, now);
    else if (was === undefined || same(was, now) || (left && !same(held.before, now))) this.#rewrite(held, now);
    else if (left) this.browser.back();
    else this.browser.pushState({ board: now, before: was } satisfies BoardEntry, "", this.ports.address?.(now));
  }

  /** The browser went to another of its entries. */
  walked(): void {
    const { board } = this.#held;
    if (board !== undefined && !same(board, this.#entry) && this.ports.place() !== undefined) this.#walk(board);
  }

  /** What an entry holds is shown again; where that is gone, the entry takes what stands instead. */
  #walk(to: BoardPlace): void {
    this.#walking = true;
    try { this.ports.show(to); } finally { this.#walking = false; }
    const now = this.ports.place();
    if (now === undefined) return;
    this.#entry = now;
    if (!same(now, to)) this.#rewrite(this.#held, now);
  }

  #rewrite(held: BoardEntry, board: BoardPlace): void { this.browser.replaceState({ ...held, board }, "", this.ports.address?.(board)); }
}
