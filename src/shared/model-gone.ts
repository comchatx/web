/**
 * What the steward writes in the chat's record when the model the seller chose is one pi no longer lists at a start: the version its
 * series is on now by the same way, which the chat moved to, or none, and the chat waits for the seller to choose.
 */
export const MODEL_GONE_ENTRY = "cx-model-gone";
/** The box's refusal of a message while the chosen model is gone and nothing was switched. */
export const MODEL_GONE = "model_gone";
/** `name` is what pi's whole registry still holds for the model, where it holds one: a model pi no longer offers is in no menu. */
export type ModelRef = { readonly provider: string; readonly id: string; readonly name?: string };
export type ModelGone = { readonly from: ModelRef; readonly to?: ModelRef };

const PROVIDER = /^[a-z0-9][a-z0-9.-]{0,63}$/;
const ID = /^[\x21-\x7e]{1,256}$/;
const NAME = /^[^\p{Cc}]{1,200}$/u;
const record = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null && !Array.isArray(value);
const readRef = (value: unknown): ModelRef | undefined =>
  record(value) && typeof value["provider"] === "string" && PROVIDER.test(value["provider"]) && typeof value["id"] === "string" && ID.test(value["id"])
    ? { provider: value["provider"], id: value["id"], ...(typeof value["name"] === "string" && NAME.test(value["name"]) ? { name: value["name"] } : {}) } : undefined;

/** The entry's data, or nothing for any other shape; a move names the same provider it came from. */
export function readModelGone(value: unknown): ModelGone | undefined {
  if (!record(value)) return undefined;
  const from = readRef(value["from"]);
  if (from === undefined) return undefined;
  if (value["to"] === undefined) return { from };
  const to = readRef(value["to"]);
  return to === undefined || to.provider !== from.provider ? undefined : { from, to };
}
