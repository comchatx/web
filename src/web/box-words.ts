import type { AccountMoney, Balance, ExtraStop, Organization, Subscription } from "./backend.js";
import { takesMessages } from "./box-state.js";
import { clockTime, dayKey } from "./days.js";
import { nearLimit } from "./extra-usage.js";
import { h } from "./dom.js";
import { localDay, type Writer } from "./settings-words.js";
import type { StringKey } from "./strings.js";
import { PLANS_FROM, ROAD_PATH } from "../shared/door.js";

/** A line by the message box, as the settings window words it: a sentence whose {braced} words are the one way on, a link to where they lead. */
export type BoxLine = { readonly key: StringKey; readonly values?: Readonly<Record<string, string>>; readonly href?: string;
  /** The way on is a step the chat opens over itself, `href` its address: extra usage turned on, its limit, or the bank's own. */
  readonly step?: "on" | "limit" | "confirm" };

/** What the lines read: the account's money and membership as the window reads them, and a payment the window holds. */
export type BoxReads = {
  readonly box: "provisioned" | "pending"; readonly balance: Balance | undefined; readonly checkout: boolean;
  readonly money: AccountMoney | undefined; readonly subscription: Subscription | undefined;
  /** A membership paid for and yet to start, and one asked for whose answer is not read yet. */
  readonly starting: boolean; readonly asked: boolean;
  /** The bank's own step for a charge, open over the page or left unpaid. */
  readonly bank?: "open" | "left" | undefined;
  /** The model in view is not the default one: the warning is the one that model's figure is under. */
  readonly own: boolean;
  /** Whether the platform is out of reach. */
  readonly unreachable?: boolean;
  /** A turn is in hand: it goes on, and only once it has ended is there anything to tell. */
  readonly atWork?: boolean;
  /** When the person last sent a message, as the conversation shows it. */
  readonly saidAt?: number | undefined;
  /** The organization the session has active, where it has one: its admin is shown 组织设置's way on, a member whom to ask. */
  readonly organization?: Organization;
};

const BILLING = "#/settings/billing", USAGE = "#/settings/usage";
/** 额外用量's step over 用量, a person's and an organization's. */
const LIMIT = "#/settings/usage/limit";
/** The plans page. A press on the chat page keeps where it was made, for the way back (app.ts). */
export const OFFER = `${ROAD_PATH}?${PLANS_FROM}`;
const ORGANIZATION_LIMIT = "#/organization/usage/limit";
const ORGANIZATION_BILLING = "#/organization/billing", ORGANIZATION_USAGE = "#/organization/usage", ORGANIZATION_SEATS = "#/organization/org/seats";

/** A line as drawn: its braced words, where it has a way on, are the link there, inside the one sentence. */
export const linked = (said: string, href: string | undefined, open?: () => void): readonly (string | HTMLElement)[] => {
  const [before = "", words, after = ""] = said.split(/\{([^}]+)\}/);
  return words === undefined || href === undefined ? [said] : [before, h("a", { href, ...(open === undefined ? {} : { "data-key": "line-step", onclick: (event: Event) => { event.preventDefault(); open(); } }) }, words), after];
};

/** A line in words alone, where no way on is drawn. */
export const unlinked = (said: string): string => said.replace(/[{}]/g, "");
/** Why it stopped, the sentence's first half, where the way on stands beside it to be pressed. */
export const cause = (said: string): string => unlinked(said).split(/，|\. /)[0]!;

/** The charge the bank wants confirmed: its sum, and whether it is the renewal's, which comes before a bill for extra usage. */
export const bankWaits = (money: AccountMoney | undefined, subscription: Subscription | undefined): { readonly amount: number; readonly renewal: boolean } | undefined => {
  const retry = subscription?.status === "retrying" ? subscription.retry : undefined;
  return retry?.confirm === true ? { amount: retry.amount, renewal: true } : money?.unpaid?.why === "confirm" ? { amount: money.unpaid.amount, renewal: false } : undefined;
};

/**
 * Why the message box takes no message, said where the person would type: no computer yet, which only 跳过 on the road leaves, as a trial
 * that ended; a free account under the floor, by why it stopped; any other under it, by the
 * way on the account has; a payment on its way, with no way on. Where the money could not be read, the floor alone says it. With the
 * platform out of reach, what the page last read of the account may no longer hold, so the line says only that it cannot connect, in the
 * status line's own words.
 */
export function closedLine(reads: BoxReads, w: Writer): BoxLine | undefined {
  const { money, balance } = reads;
  if (!takesMessages(reads.box, balance) && reads.unreachable === true) return { key: "status.unreachable" };
  // The turn in hand goes on, up to a dollar past the end: a line that says how cx may continue would read as if this answer waited for it.
  if (reads.atWork === true) return undefined;
  const short = usedUp(reads.checkout ? money : undefined, LIMIT, BILLING);
  // An account without a computer reaches this page only by 跳过 on the road's plans after its trial: it reads what a free account
  // whose trial ended reads, with the way to 订阅.
  if (reads.box === "pending") return { key: "box.closedFree", href: OFFER };
  if (balance?.can_open !== false) return undefined;
  // `/me` and the money are read together: a refusal the money names is read, also where `/me` names no reason; not while the bank's step is open here.
  if (balance.stop === undefined && money?.extra?.stop === "failed" && reads.bank !== "open") return closedLine({ ...reads, balance: { ...balance, stop: "failed" } }, w);
  if (reads.organization !== undefined) return organizationLine(reads, reads.organization, w);
  // Paid, or not known not to be: never told that the plan is over, nor offered it again.
  if (reads.starting) return { key: "box.closedStarting" };
  if (reads.asked) return { key: "road.payChecking" };
  if (balance.stop !== undefined) return stopLine(reads, balance.stop, BILLING, LIMIT, w);
  if (money === undefined) return short;
  if (money.state === "free") {
    const why = money.free?.why;
    const retry = reads.subscription?.status === "retrying" ? reads.subscription.retry : undefined;
    if (why === "membership_ended" && retry !== undefined) return { key: "box.closedRetry", values: { day: w.dayName(retry.on) }, href: BILLING };
    if (why === "membership_ended") return { key: "box.closedLapsed", href: OFFER };
    if (why === "trial_ended") return { key: "box.closedFree", href: OFFER };
    // An account a sign-up turned away is any free account with nothing to draw on: every direct sign-up is given its trial, so no day's places are spoken of.
    return { key: "box.closedShut", href: OFFER };
  }
  if (money.state === "trial") return { key: "box.closedTrial", href: OFFER };
  return short;
}

/**
 * Since when cx has done nothing, for the sentence before the reason: what was asked for on a schedule says nothing of the times it was
 * not done, so a seller who comes back in the morning reads here from when. The clock alone for today, its day with it for any other.
 */
export function stoppedSince(at: number, now: number, w: Writer): string {
  if (dayKey(at) === dayKey(now)) return clockTime(at);
  const day = w.dayName(localDay(at));
  return w.language === "zh" ? `${day} ${clockTime(at)}` : `${clockTime(at)} on ${day}`;
}

/** A charge the bank wants confirmed: its sum, with the bank's own step at the press, and the same once that was left; while it is open, that the payment is being confirmed. */
export function bankLine(bank: BoxReads["bank"], waits: NonNullable<ReturnType<typeof bankWaits>>, billing: string, w: Writer): BoxLine {
  if (bank === "open") return { key: "road.payChecking" };
  return { key: waits.renewal ? "box.closedConfirmFee" : "box.closedConfirm", values: { amount: w.money(waits.amount) }, href: billing, step: "confirm" };
}

/**
 * The balance used up. Extra usage is a card's: where the account has none to turn on, the line names no way on it cannot take. Its step
 * opens over the chat; while its bill is open the platform turns nothing on, and the way leads to 账单, which settles it.
 * On already and stopped for no reason the platform names, a charge is on its way: neither paid nor refused yet.
 */
const usedUp = (money: AccountMoney | undefined, limit: string, billing: string): BoxLine =>
  money?.extra === undefined ? { key: "composer.closedShort" } : money.extra.on ? { key: "road.payChecking" } : money.unpaid === undefined ? { key: "box.closedPay", href: limit, step: "on" } : { key: "box.closedPay", href: billing };

/** Why extra usage goes no further, each with its way on: the limit's step, the card, or the bank's own step. */
function stopLine(reads: BoxReads, stop: ExtraStop, billing: string, limit: string, w: Writer): BoxLine {
  if (stop === "limit") return { key: "box.closedLimit", href: limit, step: "limit" };
  if (stop === "failed") return { key: "box.closedFailed", href: billing };
  const waits = bankWaits(reads.money, reads.subscription);
  return waits === undefined ? { key: "composer.closedShort" } : bankLine(reads.bank, waits, billing, w);
}

/**
 * Why an organization's message box takes no message, by what its seats are doing: a failed charge tried again, or the balance used up
 * while seats are held, or no seats at all. Its admin is given the way on in 组织设置, 购买席位's step for no seats; a member is told to ask
 * the admin.
 */
function organizationLine(reads: BoxReads, organization: Organization, w: Writer): BoxLine | undefined {
  const admin = organization.role === "admin";
  const state = organization.seats?.state;
  const stop = reads.balance?.stop;
  if (stop !== undefined) return admin ? stopLine(reads, stop, ORGANIZATION_BILLING, ORGANIZATION_LIMIT, w) : { key: stop === "limit" ? "box.closedLimitMember" : stop === "failed" ? "box.closedFailedMember" : "box.closedConfirmMember" };
  // `/me`'s seat state alone decides the line: in retry, the day of the next try is the subscription's where its answer is that same
  // retry, else the seats', and with neither read the line is said without one. An earlier retry answer turns no other state into one.
  if (state === "retrying") {
    if (!admin) return { key: "box.closedRetryMember" };
    const on = (reads.subscription?.status === "retrying" ? reads.subscription.retry?.on : undefined) ?? organization.seats?.on;
    return on === undefined ? { key: "box.closedRetryPlain", href: ORGANIZATION_BILLING } : { key: "box.closedRetry", values: { day: w.dayName(on) }, href: ORGANIZATION_BILLING };
  }
  if (state === "none") return admin ? { key: "box.closedSeats", href: ORGANIZATION_SEATS } : { key: "box.closedSeatsMember" };
  if (admin) return usedUp(reads.money, ORGANIZATION_LIMIT, ORGANIZATION_BILLING);
  return { key: "box.closedPayMember" };
}

/**
 * The line over an open message box: the warning, with the way to the balance, for any account; a trial's end is read on 用量 with its
 * lots. A warning stands down while a payment is on its way. In an organization the admin's way is 组织设置 › 账单, where its other money
 * lines lead; a member is not warned, as Claude tells a member only once the organization is out.
 */
export function balanceLine(reads: BoxReads, w: Writer): BoxLine | undefined {
  const { money } = reads;
  if (money === undefined || reads.box === "pending" || reads.balance?.can_open === false || reads.organization?.role === "member") return undefined;
  const href = reads.organization === undefined ? USAGE : ORGANIZATION_USAGE;
  const extra = money.extra;
  // With extra usage on, a low balance is no warning: the limit near is one, and the period's first use past the balance is said once. One
  // that is stopped carries nothing past the balance, whose own warning stands.
  if (extra?.on === true && extra.stop === undefined) {
    if (nearLimit(extra)) return { key: "box.nearLimit", href: reads.organization === undefined ? LIMIT : ORGANIZATION_LIMIT, step: "limit" };
    return extra.began !== undefined && reads.saidAt !== undefined && extra.began > reads.saidAt ? { key: "box.extraBegan", href } : undefined;
  }
  return !(reads.starting || reads.asked) && (reads.own ? money.warning.model_low : money.warning.low) ? { key: "box.low", values: { amount: w.money(money.warning.below) }, href } : undefined;
}
