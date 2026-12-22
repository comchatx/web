import type { DraftStorage } from "./board-drafts.js";

export const PAIRS_PREFIX = "cmx-board-pairs:";
const PAIRS_MAX = 100;

type Store = Pick<DraftStorage, "read" | "write" | "remove"> | undefined;

/** Two tabs joined side by side: `a` on the left, `b` on the right, `share` the left's part of the room. */
export interface Pair { readonly a: string; readonly b: string; readonly share: number }

/**
 * The tabs the seller set side by side, kept in the browser for the account (`cmx-board-pairs:`), so every window of it shows the same
 * pairs. A tab is in one pair at most. A pair whose tab went off the strip stays kept and harmless: it is drawn only while both stand there.
 */
export class Pairs {
  #account: string | undefined;
  #held: Pair[] = [];
  #read = false;
  constructor(readonly storage: Store, readonly account: () => string | undefined) {}

  get all(): readonly Pair[] {
    const account = this.account();
    if (this.#read && account === this.#account) return this.#held;
    this.#account = account;
    this.#read = true;
    this.#held = [];
    if (account === undefined) return this.#held;
    try {
      const kept = JSON.parse(this.storage?.read(`${PAIRS_PREFIX}${account}`) ?? "[]") as unknown;
      if (Array.isArray(kept)) {
        for (const one of kept as unknown[]) {
          const pair = one as Partial<Pair> | null;
          if (typeof pair?.a !== "string" || typeof pair.b !== "string" || pair.a === pair.b) continue;
          if (this.#held.some((held) => [held.a, held.b].some((key) => key === pair.a || key === pair.b))) continue;
          this.#held.push({ a: pair.a, b: pair.b, share: typeof pair.share === "number" && pair.share > 0 && pair.share < 1 ? pair.share : 0.5 });
        }
      }
    } catch { /* none kept */ }
    return this.#held;
  }

  #keep(pairs: Pair[]): void {
    this.#held = pairs.slice(-PAIRS_MAX);
    if (this.#account === undefined) return;
    const name = `${PAIRS_PREFIX}${this.#account}`;
    try { if (this.#held.length === 0) this.storage?.remove(name); else this.storage?.write(name, JSON.stringify(this.#held)); } catch { /* the pair is not kept */ }
  }

  /** Read again at the next look, as when another window changed them. */
  forget(): void { this.#read = false; }

  of(key: string): Pair | undefined { return this.all.find((pair) => pair.a === key || pair.b === key); }
  partner(key: string): string | undefined { const pair = this.of(key); return pair === undefined ? undefined : pair.a === key ? pair.b : pair.a; }

  /** `key` set beside `with` on `side`; each leaves any pair it was in, and `with`'s old pair keeps its share. */
  join(key: string, by: string, side: "left" | "right"): void {
    const share = this.of(by)?.share ?? 0.5;
    const rest = this.all.filter((pair) => ![pair.a, pair.b].some((one) => one === key || one === by));
    this.#keep([...rest, side === "left" ? { a: key, b: by, share } : { a: by, b: key, share }]);
  }

  part(key: string): void { if (this.of(key) !== undefined) this.#keep(this.all.filter((pair) => pair.a !== key && pair.b !== key)); }

  /** The two change sides; the divider stays where it stood. */
  swap(key: string): void { this.#keep(this.all.map((pair) => (pair.a === key || pair.b === key ? { a: pair.b, b: pair.a, share: pair.share } : pair))); }

  /** The left side's part of the room; `keep` false holds it for this window alone, as an edge does while it is dragged. */
  share(key: string, share: number, keep = true): void {
    const next = this.all.map((pair) => (pair.a === key || pair.b === key ? { ...pair, share } : pair));
    if (keep) this.#keep(next); else this.#held = next;
  }

  rename(from: string, to: string): void {
    if (this.of(from) === undefined) return;
    this.#keep(this.all.map((pair) => ({ ...pair, a: pair.a === from ? to : pair.a, b: pair.b === from ? to : pair.b })));
  }
}
