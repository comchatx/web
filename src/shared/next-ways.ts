import { cardDoors, wayAt, waysOn, type CardChoices, type WayOn } from "./card-choices.js";

/** The pi provider the box reaches the platform's balance by: the balance way's one door. */
export const BALANCE_PROVIDER = "balance";

/** How the seller holds a provider: an API key there, or a sign-in. */
export type Held = Readonly<Record<string, "key" | "account">>;

/** The ways on for a card: what the person kept, or, where they kept none, the balance and every door of the card. */
export const waysOf = (choices: CardChoices | undefined, card: string): readonly WayOn[] =>
  (choices?.plugins?.[card] === undefined ? undefined : waysOn(choices.plugins[card], card)) ?? ["platform", ...cardDoors(card, "key").map((provider) => wayAt("key", provider)), ...cardDoors(card, "account").map((provider) => wayAt("account", provider))];
