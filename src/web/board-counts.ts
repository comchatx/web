/** A page's number on the board's icon, and its words for what it counts where it gave any. */
export type PageCount = { readonly n: number; readonly words?: string };

/**
 * The numbers pages gave the board's icon (`parts/board-page.md` §1), by tab, kept on the account by the platform, so the icon carries a
 * page's number before that page runs again, in every browser alike. A first part of the board brings them, and a page's change is
 * written back. A zero is no number. A write the platform refuses keeps the number drawn, and the next open does not have it.
 */
export class PageCounts {
  #held = new Map<string, PageCount>();
  constructor(readonly keep: ((tab: string, n: number, words: string | undefined) => Promise<void>) | undefined) {}

  /** The numbers a first part of the board brought, in place of those held. */
  take(counts: Readonly<Record<string, PageCount>>): void { this.#held = new Map(Object.entries(counts)); }

  /** A tab's number, if its page gave one. */
  of(tab: string): PageCount | undefined { return this.#held.get(tab); }

  /** A page's number and words; true where it changed what is drawn. */
  set(tab: string, n: number, words: string | undefined): boolean {
    const was = this.#held.get(tab);
    if (n === 0) { if (was === undefined) return false; this.#held.delete(tab); }
    else { if (was?.n === n && was.words === words) return false; this.#held.set(tab, words === undefined ? { n } : { n, words }); }
    void this.keep?.(tab, n, words).catch(() => undefined);
    return true;
  }

  /** Only the tabs that still hold a page keep a number: one whose page went takes its number with it. True where one went. */
  only(tabs: ReadonlySet<string>): boolean {
    const gone = [...this.#held.keys()].filter((tab) => !tabs.has(tab));
    for (const tab of gone) this.#held.delete(tab);
    return gone.length > 0;
  }

  /** Every tab's number, the tabs in the order given. */
  all(tabs: readonly string[]): readonly (PageCount & { readonly tab: string })[] {
    return tabs.flatMap((tab) => { const one = this.#held.get(tab); return one === undefined ? [] : [{ tab, ...one }]; });
  }
}

/**
 * The board's icon's name for its number (`parts/board-page.md` §1). The number is the base's own count, as built, and the sum of the
 * numbers pages gave. With no page's number, the icon is named as built. With one, the name is 看板 or the base's count, then each page's
 * words for its number, in the tabs' order; where no page gave words, 「看板，有新内容」: the base has no word for what a page counts.
 */
export function iconName(base: number, pages: readonly PageCount[], say: (key: "board.board" | "board.boardPending" | "frame.boardNew", values?: Readonly<Record<string, number>>) => string, comma: string): string {
  if (pages.length === 0) return base > 0 ? say("board.boardPending", { n: base }) : say("board.board");
  const words = pages.flatMap((one) => (one.words === undefined ? [] : [one.words]));
  if (words.length === 0) return base > 0 ? say("board.boardPending", { n: base }) : say("frame.boardNew");
  return [base > 0 ? say("board.boardPending", { n: base }) : say("board.board"), ...words].join(comma);
}
