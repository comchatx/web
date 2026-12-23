// Every read the page sends takes its number from this one counter when it sets out, whichever holder keeps it, so a number from one
// window, page or payment is comparable with any other's.
let next = 0;

/**
 * One order for the reads a holder keeps, by kind: what a read brings is written only if nothing of its kind from a read that set out
 * later has been written. An answer, a failure among them, that set out before the one standing is dropped as it lands, so nothing
 * older is written over something newer, whenever it comes back. The record outlives an opening, so a read from a closed one lands
 * nowhere once the next opening's own of its kind is in.
 *
 * Kept as it is: two payments credited out of order can leave the older figure beside the newer note until the next opening. The note is
 * right, and no second payment is asked for.
 */
export class Latest<K extends string> {
  readonly #written = new Map<K, number>();
  /** A read sets out: its number. */
  ask(): number { next += 1; return next; }
  /** Whether the read numbered `n` may write what it brought over `kind`; if it may, it is the one standing from now. */
  take(kind: K, n: number): boolean {
    if ((this.#written.get(kind) ?? 0) > n) return false;
    this.#written.set(kind, n);
    return true;
  }
}
