import { cardDoors, wayAt, waysOn, type CardChoices, type PluginChoice, type WayOn } from "./card-choices.js";
import { PROVIDERS } from "./model-makers.js";
import { paidCard, PLUGIN_PROVIDERS } from "./provider-packages.js";

/** The pi provider the box reaches the platform's balance by: the balance way's one door. */
export const BALANCE_PROVIDER = "balance";

/** How the seller holds a provider: an API key there, or a sign-in. */
export type Held = Readonly<Record<string, "key" | "account">>;

/** The ways on for a card: what the person kept, or, where they kept none, the balance and every door of the card. */
export const waysOf = (choices: CardChoices | undefined, card: string): readonly WayOn[] =>
  (choices?.plugins?.[card] === undefined ? undefined : waysOn(choices.plugins[card], card)) ?? ["platform", ...cardDoors(card, "key").map((provider) => wayAt("key", provider)), ...cardDoors(card, "account").map((provider) => wayAt("account", provider))];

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

/** The card a provider the account holds a credential at is on: a plugin card's own provider, or a maker's. */
export const ownCard = (provider: string): string | undefined => PLUGIN_PROVIDERS[provider] ?? PROVIDERS[provider]?.card;

/** Whether an installed card that is on has no way on: no balance, and no door the account holds a credential at. */
const noWayOn = (plugin: PluginChoice, card: string, held: Held): boolean =>
  plugin.on && !plugin.ways.includes("platform") && !Object.entries(held).some(([provider, way]) => waysOn(plugin, card).includes(wayAt(way, provider)));

/**
 * Why a call on the account's own key or sign-in at `provider` is not offered, or nothing where it is. A card that is on with no way on
 * refuses it as the balance kept out, so the chat says the card's sentence: nothing falls to the balance.
 */
export function ownRefusal(inputs: OfferInputs, provider: string): Refusal | undefined {
  const way = inputs.held[provider];
  const card = ownCard(provider);
  if (card === undefined) return way === undefined ? "model_not_served" : undefined;
  const plugin = inputs.record?.plugins?.[card];
  if (plugin === undefined) return "model_not_served";
  if (noWayOn(plugin, card, inputs.held)) return "balance_off";
  return way !== undefined && plugin.on && waysOn(plugin, card).includes(wayAt(way, provider)) ? undefined : "model_not_served";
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
