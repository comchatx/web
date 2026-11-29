/** What the page does once a stream has ended: connect again at once, after a wait, not until the person asks, or read the account at once and listen no sooner than the wait. */
export type Next = { readonly kind: "now" } | { readonly kind: "later"; readonly ms: number } | { readonly kind: "read"; readonly ms: number } | { readonly kind: "hold" };

const WAITS = [1_000, 2_000, 5_000, 10_000, 30_000] as const;
/** The status routing answers for a box with no binding or one closing, which the relay's `end` carries. */
const BOX_NOT_THERE = 409;

const wait = (failures: number): number => WAITS[Math.min(Math.max(0, failures), WAITS.length - 1)]!;

/**
 * `reason` is the platform's `end` frame, or undefined for a connection that broke without one; `status` is routing's answer the frame
 * carries; `failures` counts the connections in a row that ended before the box was heard. A stream that reached its age is the platform
 * asking for the session to be verified again, and is answered at once. A `life_conflict` is a disagreement the next connection meets
 * again at the same place, so it waits for the person. A box routing has nothing to listen to (`box_unavailable` with its 409, the box not
 * running or closing) asks the account at once, which says off, closing or on its way: the page opens nothing for it. One the account
 * still says is on is listened to again after the same wait as a broken connection's, as routing and the account have not yet agreed. A `box_ended` — the box's
 * stream stopped — and a `box_unavailable` routing could not answer for are asked again as a broken connection is, the account read first.
 * Anything else waits longer each time it repeats.
 */
export function afterEnd(reason: string | undefined, failures: number, status?: number): Next {
  if (reason === "life_conflict") return { kind: "hold" };
  if (reason === "max_age") return { kind: "now" };
  if (reason === "box_unavailable" && status === BOX_NOT_THERE) return { kind: "read", ms: wait(failures) };
  return { kind: "later", ms: wait(failures) };
}
