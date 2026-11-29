import type { CardChoices } from "./card-choices.js";
import { PROVIDERS } from "./model-makers.js";
import type { Held } from "./next-ways.js";
import { paidCard, PLUGIN_PROVIDERS } from "./provider-packages.js";

/**
 * What an account's record allows of the models: the one function the box's list (`/providers`), the makers' packages it holds, and the
 * proxy's check on each call read. A card is used by a way only where it is installed, on, and keeps that way; the
 * platform's default model, the Default row, is the platform's and not a card's, and is offered unless its card is installed and keeps
 * the balance out.
 */
export type OfferInputs = { readonly record: CardChoices | undefined; readonly held: Held };

/** Why a call is not offered, in the two codes the page already words: the balance kept out of a card, and anything else. */
export type Refusal = "balance_off" | "model_not_served";

/** The model the platform names its default, on the platform's key: offered without its card. */
export type Fixed = { readonly provider: string; readonly model: string };

/**
 * Why a call on the platform's key for `model` at `provider` is not offered, or nothing where it is. A model no card governs is not the
 * record's to refuse.
 */
export function balanceRefusal(inputs: OfferInputs, provider: string | undefined, model: string, fixed: Fixed): Refusal | undefined {
  const card = paidCard(provider, model);
  if (card === undefined) return undefined;
  const plugin = inputs.record?.plugins?.[card];
  if (plugin === undefined || !plugin.on) return provider === fixed.provider && model === fixed.model ? undefined : "model_not_served";
  return plugin.ways.includes("platform") ? undefined : "balance_off";
}

/** Why a call on the account's own key or sign-in at `provider` is not offered, or nothing where it is. */
export function ownRefusal(inputs: OfferInputs, provider: string): Refusal | undefined {
  const way = inputs.held[provider];
  if (way === undefined) return "model_not_served";
  const card = PLUGIN_PROVIDERS[provider] ?? PROVIDERS[provider]?.card;
  if (card === undefined) return undefined;
  const plugin = inputs.record?.plugins?.[card];
  return plugin !== undefined && plugin.on && plugin.ways.includes(way) ? undefined : "model_not_served";
}

/**
 * What the box may list: of the models the platform's key serves at `provider`, by their ids, those offered; and of the providers the account
 * holds a key or a sign-in at, those offered.
 */
export function offer(inputs: OfferInputs, provider: string, served: readonly string[], fixed: Fixed): { readonly balance: readonly string[]; readonly own: readonly string[] } {
  return Object.freeze({
    balance: Object.freeze(served.filter((model) => balanceRefusal(inputs, provider, model, fixed) === undefined)),
    own: Object.freeze(Object.keys(inputs.held).filter((one) => ownRefusal(inputs, one) === undefined).sort()),
  });
}
