import type { Balance, Opened } from "./backend.js";
import type { StringKey } from "./strings.js";

/**
 * What the page draws of the person's computer: the account's last answer that names it, or the seller's press between that press and
 * the next such answer; `unknown` before any answer.
 */
export type Computer = "unknown" | "off" | "starting" | "on" | "closing";

/**
 * Whether the page's connection reaches the box, which decides where a message goes and nothing that is drawn. `awake` is the box heard
 * on it; `opened` an open that answered whose box is not heard yet; `waking` an open in flight; `asleep` a connection that found the
 * box gone, or an open that did not bring it up; `unknown` a page that has not yet heard either way.
 */
export type Link = "unknown" | "asleep" | "waking" | "opened" | "awake";

/** cx's five states, as `cx.js` draws them. */
export type CxState = "sleeping" | "waking" | "ready" | "analysing" | "writing";

/**
 * Whether the composer takes a message: not while the person's computer is still being set up, nor while their balance is below the
 * floor an open needs. The conversation ends on the person's turn only while it does.
 */
export const takesMessages = (box: "provisioned" | "pending", balance: Balance | undefined): boolean => box !== "pending" && balance?.can_open !== false;

/** What an open came to when it did not open the box, in the platform's own terms: a refusal with its reason, or a step that failed. */
export type Blocked = Exclude<Opened, { readonly kind: "open" } | { readonly kind: "opening" }>;

/**
 * The status line's colour is what it says: brick (`held`) for what the person may have to act on, and quiet for a line that says nothing.
 */
export function lineTone(said: StringKey | undefined): "status" | "status held" {
  return said === undefined ? "status" : "status held";
}
