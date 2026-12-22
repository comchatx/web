/**
 * A message pi holds for the person while cx works, as every tab draws it: the id the page that sent it gave it, the words as they were
 * typed, and the box's moment for it, which pi's record of it is stamped at or after.
 */
export type WaitingRow = { readonly id: string; readonly words: string; readonly at: number };

/** The field of a message's command that carries the page's id for it: the box keeps it beside the message and never hands it to pi. */
export const MESSAGE_ID = "messageId";

/**
 * The most bytes one command to the box carries, its whole body as JSON in UTF-8: the routing listener refuses more, since the edge cannot
 * replay it, and the page reads the same number to know what a message can hold.
 */
export const MAX_COMMAND_BYTES = 900_000;

/**
 * A Stop, done by the box in one step no other message falls into: pi's queue cleared, the run aborted, and every message the clear took
 * sent on behind it, in its order, but the ones named by `back`, whose words come back to the page that names them.
 */
export const QUEUE_STOP = "cx_stop";

/** A take-back of one message pi holds, by its id, done by the box in one step: the queue cleared, and every other message sent on. */
export const QUEUE_TAKE_BACK = "cx_take_back";

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The rows of a `queue` frame, in pi's order; undefined where the frame is not one. */
export function readWaiting(value: unknown): readonly WaitingRow[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const rows = value.filter((row): row is WaitingRow => record(row) && typeof row["id"] === "string" && typeof row["words"] === "string" && typeof row["at"] === "number" && Number.isFinite(row["at"]));
  return rows.length === value.length ? rows : undefined;
}
