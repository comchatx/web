import type { AccountMoney, ByKind, Coupon, Day, ExtraStop, ExtraUsage, Invitations, LotKind, MoneyLot, Payment, PayWay, RecordEntry, SavedCard, People, SpanAsk, SpanSpending, SpendBy, SpendKind, Step, Subscription, Terms } from "./backend.js";
import { addDays, daysFrom, localDay } from "./settings-words.js";

/**
 * The preview's accounts for the settings window: the prototype's example states, each answered as the platform's reads would answer it
 * (the money's warning by the platform's own rule, which a test holds against it), dated from the canned clock. Example values live here and in no product code.
 */
export const MONEY_WORLDS = ["member-topup", "member", "member-once", "member-short", "member-cancelled", "member-lots", "member-low", "member-floor", "member-debt", "trial", "trial-new", "trial-low", "free", "free-over",
  "free-lapsed", "free-failed", "balance-unread", "spending-unread", "worst-many",
  "fee", "fee-credit", "fee-low", "fee-low-on", "fee-began", "fee-near", "fee-limit", "fee-raised", "fee-off", "fee-out", "fee-failed", "fee-confirm", "fee-cancelled", "fee-topup", "fee-small", "fee-behind", "fee-behind-confirm", "fee-out-behind", "fee-renewal-failed", "fee-renewal-confirm", "fee-owed", "fee-back", "fee-back-half", "fee-org", "fee-org-off", "fee-org-out", "fee-org-limit", "fee-org-confirm", "fee-org-renewal-failed", "fee-org-owed"] as const;
export type MoneyWorld = (typeof MONEY_WORLDS)[number];

const DOLLAR = 1_000_000;
const cents = (n: number): number => Math.round(n * 100) * (DOLLAR / 100);
const PRICE = cents(10);
const SIGN_UP = cents(1);
/** The figures 条款 prints, as the platform serves them. */
export const TERMS: Terms = Object.freeze({
  units_per_dollar: DOLLAR, price: PRICE, top_up_from: cents(10), paid_months: 12, trial: Object.freeze({ direct: cents(1), invited: cents(5), days: 7 }),
  friends: 3, reward: cents(5), reward_window_days: 30, seat_price: cents(20), seats: Object.freeze({ least: 2, most: 20 }),
});
export const monthsOn = (day: Day, n: number): Day => {
  const [y, m, d] = [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
};

/**
 * A month of a seller on the fee with extra usage, as one of the `fee` worlds has it today: the dollars spent in this period and in the
 * one before it, the limit, the charges the card has paid this period, by the days since, and the one it has not. What the credit does
 * not hold is extra usage, so every figure the pages draw follows from these.
 */
type Fee = {
  readonly spent: number; readonly past: number; readonly on: boolean;
  /** The person's own number, none until they first turn it on. */
  readonly limit?: number;
  readonly charged?: readonly (readonly [ago: number, dollars: number])[];
  /** The bill the card has not paid: its dollars, why, and whether it is the period before's. */
  readonly unpaid?: readonly [dollars: number, why: Exclude<ExtraStop, "limit">, before?: true];
  readonly began?: true; readonly cancelling?: true;
  /** The period is over and its renewal is not paid: the card did not, two days ago, or the bank wants it confirmed today; or the seller has since cancelled. */
  readonly renewal?: "failed" | "confirm" | "given-up";
  /** What each period's fee brings: a person's ten dollars, an organization's twenty a seat. */
  readonly fee?: number; readonly more?: readonly ("top_up" | "reward")[];
};
type FeeWorld = Extract<MoneyWorld, "fee" | `fee-${string}`>;
const FEES: Readonly<Record<FeeWorld, Fee>> = {
  fee: { spent: 23.4, past: 17.85, on: true, limit: 20 },
  "fee-credit": { spent: 6.72, past: 17.85, on: true, limit: 20 },
  "fee-low": { spent: 9.36, past: 8.14, on: false },
  "fee-low-on": { spent: 9.36, past: 17.85, on: true, limit: 20 },
  "fee-began": { spent: 10.36, past: 17.85, on: true, limit: 20, began: true },
  "fee-near": { spent: 25.2, past: 17.85, on: true, limit: 20 },
  "fee-limit": { spent: 30.36, past: 17.85, on: true, limit: 20, charged: [[0, 20]] },
  "fee-raised": { spent: 43.4, past: 17.85, on: true, limit: 60, charged: [[3, 20]] },
  "fee-off": { spent: 6.72, past: 8.14, on: false },
  // The turn that used the credit up went a little past it.
  "fee-out": { spent: 10.36, past: 8.14, on: false },
  "fee-failed": { spent: 30.37, past: 17.85, on: true, limit: 60, unpaid: [20.37, "failed"] },
  "fee-confirm": { spent: 30.37, past: 17.85, on: true, limit: 60, unpaid: [20.37, "confirm"] },
  // The same two a period on, the bill still open: Pro renewed, and cx works on the new credit.
  "fee-behind": { spent: 3.28, past: 30.37, on: true, limit: 60, unpaid: [20.37, "failed", true] },
  "fee-behind-confirm": { spent: 3.28, past: 30.37, on: true, limit: 60, unpaid: [20.37, "confirm", true] },
  // The same, extra usage since turned off, and the new credit used up too.
  "fee-out-behind": { spent: 10.36, past: 23.4, on: false, unpaid: [13.4, "failed", true] },
  // The period before went past its credit by too little to charge.
  "fee-small": { spent: 3.28, past: 11.3, on: true, limit: 20 },
  "fee-cancelled": { spent: 23.4, past: 17.85, on: true, limit: 20, cancelling: true },
  "fee-topup": { spent: 4.29, past: 8.14, on: false, more: ["top_up"] },
  "fee-org": { spent: 52.8, past: 46.35, on: true, limit: 40, fee: 40 },
  "fee-org-limit": { spent: 80.41, past: 46.35, on: true, limit: 40, fee: 40, charged: [[4, 20.28]] },
  "fee-org-confirm": { spent: 60.28, past: 46.35, on: true, limit: 60, fee: 40, unpaid: [20.28, "confirm"] },
  "fee-org-off": { spent: 31.6, past: 36.2, on: false, fee: 40 },
  "fee-org-out": { spent: 40.36, past: 36.2, on: false, fee: 40 },
  // The card paid neither the last period's extra usage nor the fee; and one that paid the first, whose bank wants the second confirmed.
  "fee-renewal-failed": { spent: 23.4, past: 17.85, on: true, limit: 20, renewal: "failed", unpaid: [13.4, "failed"] },
  "fee-renewal-confirm": { spent: 23.4, past: 17.85, on: true, limit: 20, renewal: "confirm" },
  "fee-owed": { spent: 23.4, past: 17.85, on: true, limit: 20, renewal: "given-up", unpaid: [13.4, "failed"] },
  // The same person come back today with one press: the month and the bill both paid; and the month alone, the bill refused.
  "fee-back": { spent: 23.4, past: 17.85, on: true, limit: 20, renewal: "given-up", unpaid: [13.4, "failed"] },
  "fee-back-half": { spent: 23.4, past: 17.85, on: true, limit: 20, renewal: "given-up", unpaid: [13.4, "failed"] },
  "fee-org-renewal-failed": { spent: 52.8, past: 46.35, on: true, limit: 40, fee: 40, renewal: "failed", unpaid: [12.8, "failed"] },
  "fee-org-owed": { spent: 52.8, past: 46.35, on: true, limit: 40, fee: 40, renewal: "given-up", unpaid: [12.8, "failed"] },
};
export const isFee = (world: MoneyWorld): world is FeeWorld => Object.hasOwn(FEES, world);
/** What a period's dollars went over its fee's credit, to the cent. */
const overOf = (fee: Fee, spent: number): number => Math.max(0, Math.round((spent - (fee.fee ?? 10)) * 100) / 100);
/** The card is charged each time this much extra usage has gathered; on the day a period begins, for the rest of the one before, down to the least. */
const EXTRA_STEP = cents(20), EXTRA_LEAST = 2;
/** A charge for extra usage the card paid, an invoice of its own. */
const extraPaid = (on: Day, dollars: number): Payment => ({ on, kind: "extra", amount: cents(dollars), debt_repaid: 0, way: "card", pdf: `https://pay.example/invoice/extra-${on}.pdf` });
/** Extra usage as any other member with a saved card has it, never turned on. */
const NEVER: Fee = { spent: 0, past: 0, on: false };

/** A credit as a world's ledger holds it: its kind, the day it landed and its dollars; a period its fee the balance paid; a lot's own last day where it is not its kind's. */
type Credit = { readonly kind: LotKind; readonly landed: Day; readonly dollars: number; readonly fromBalance?: true; readonly ends?: Day;
  /** The rest of the period before, too small for the card: this one's credit pays it as it lands. */
  readonly owed?: number };
/** A charge: the day it was spent and its dollars, taken as the gate takes it. */
type Charge = { readonly day: Day; readonly dollars: number };
type Shape = {
  readonly state: AccountMoney["state"]; readonly credits: readonly Credit[]; readonly charges: readonly Charge[];
  readonly why?: "trial_ended" | "membership_ended";
  readonly subscription?: Subscription["status"]; readonly cards?: readonly SavedCard[]; readonly payments?: readonly Payment[]; readonly spends?: number;
  readonly unread?: "balance" | "spending"; readonly many?: true; readonly fee?: Fee;
};
/** A lot as the ledger leaves it: what it holds, the last day it pays, and, once it is gone, how and on which day. */
export type Held = {
  readonly kind: LotKind; readonly landed: Day; readonly units: number; readonly owed: number; remainder: number; readonly ends: Day; readonly fromBalance: boolean;
  done?: { readonly how: "used_up" | "ended"; readonly on: Day; readonly left: number };
};

/** A lot's last day as the platform sets it: a period's day before it renews, a sign-up lot's week, twelve months for a reward or a top-up. */
const endsOf = (one: Credit): Day =>
  one.ends ?? (one.kind === "included" ? addDays(monthsOn(one.landed, 1), -1) : one.kind === "sign_up" ? addDays(one.landed, 7) : monthsOn(one.landed, 12));

/** The periods back from `first`, a month apart: the n-th lands `n` months before it. */
const periodOf = (first: Day, n: number): Day => monthsOn(first, -n);
const spend = (day: Day, ...dollars: readonly number[]): readonly Charge[] => dollars.map((one) => ({ day, dollars: one }));

/**
 * The three periods before the one that lands on `first`: the last ended with money left, the one before it the balance paid for and
 * used up, and the one before that a card paid for. A top-up landed in that one, paid on once its period's credit was gone, and its last
 * money paid the next period's fee on the day that period landed.
 */
function before(first: Day): { readonly credits: readonly Credit[]; readonly charges: readonly Charge[] } {
  const [p1, p2, p3] = [1, 2, 3].map((n) => periodOf(first, n)) as [Day, Day, Day];
  return {
    credits: [{ kind: "included", landed: p3, dollars: 10 }, { kind: "top_up", landed: addDays(p3, 5), dollars: 20 }, { kind: "included", landed: p2, dollars: 10, fromBalance: true },
      { kind: "included", landed: p1, dollars: 10 }],
    charges: [...spend(addDays(p3, 3), 4), ...spend(addDays(p3, 12), 6), ...spend(addDays(p3, 20), 10), ...spend(addDays(p2, 10), 6), ...spend(addDays(p2, 25), 4),
      ...spend(addDays(p1, 9), 5), ...spend(addDays(p1, 20), 3.65)],
  };
}

/** A period's dollars spread over its days, more on a working day, little on a Sunday, to the cent. */
function daily(from: Day, days: number, dollars: number): readonly Charge[] {
  const all = Array.from({ length: days }, (_, n) => addDays(from, n));
  const weights = all.map((day) => { const weekday = new Date(`${day}T00:00Z`).getUTCDay(); return (weekday === 0 ? 0.25 : weekday === 6 ? 0.6 : 1) * (0.6 + 0.8 * seeded(`${day} fee`)); });
  const whole = weights.reduce((a, b) => a + b, 0), total = Math.round(dollars * 100);
  let before = 0, sum = 0;
  return all.map((day, n) => { sum += weights[n]!; const upTo = Math.round((total * sum) / whole), part = upTo - before; before = upTo; return { day, dollars: part / 100 }; });
}

const VISA: SavedCard = { id: "card-1", brand: "visa", last4: "4242", exp_month: 8, exp_year: 2028, default: true };
/** A card of each network 付款方式 draws a mark for, and one of a network it has none for (`eftpos_au`, a brand the provider names). */
const EVERY_CARD: readonly SavedCard[] = [VISA, ...([["mastercard", "4444"], ["amex", "8431"], ["discover", "9424"], ["jcb", "0505"], ["unionpay", "0005"], ["diners", "5904"], ["eftpos_au", "1001"]] as const)
  .map(([brand, last4], at): SavedCard => ({ id: `card-${at + 2}`, brand, last4, exp_month: at + 1, exp_year: 2029, default: false }))];

/** Each world's ledger: the credits as they landed and the charges as they were spent, the way the prototype's states read today. */
function shapeOf(world: MoneyWorld, today: Day): Shape {
  // A member's period landed thirteen days ago; a lapsed or failed membership's ended on the day its free reason names.
  const late = isFee(world) ? FEES[world].renewal : undefined;
  const now = late === undefined ? addDays(today, -13) : monthsOn(addDays(today, late === "confirm" ? 0 : -2), -1);
  const period = (landed: Day, ...more: readonly Credit[]): readonly Credit[] => [{ kind: "included", landed, dollars: 10 }, ...more];
  // A period a card paid is a subscription's invoice, which carries its PDF; a payment made once is a checkout's, with a receipt alone.
  const paid = (kind: Payment["kind"], on: Day, dollars: number, way: string): Payment => ({ on, kind, amount: cents(dollars), debt_repaid: 0, way, receipt: `https://pay.example/receipt/${kind}-${on}`,
    ...(kind === "membership" && way === "card" ? { pdf: `https://pay.example/invoice/${on}.pdf` } : {}) });
  // A card paid this period and the last; the top-up before them paid on, and its last money paid a period's fee.
  const memberPaid = [paid("membership", now, 10, "card"), paid("membership", periodOf(now, 1), 10, "card"), paid("top_up", addDays(periodOf(now, 3), 5), 20, "alipay")];
  const card = [VISA];
  const member = (more: readonly Credit[], charges: readonly Charge[], shape: Omit<Shape, "state" | "credits" | "charges"> = { subscription: "active", cards: card, payments: memberPaid }): Shape => {
    const past = before(now);
    return { state: "member", ...shape, credits: [...past.credits, ...period(now), ...more], charges: [...past.charges, ...charges] };
  };
  const reward: Credit = { kind: "reward", landed: addDays(today, -10), dollars: 5 };
  const topUp: Credit = { kind: "top_up", landed: addDays(today, -4), dollars: 30 };
  const thisPeriod = spend(addDays(today, -3), 4.29);
  const signUp = (ago: number, ...charges: readonly Charge[]): { credits: readonly Credit[]; charges: readonly Charge[] } => ({ credits: [{ kind: "sign_up", landed: addDays(today, -ago), dollars: 1 }], charges });
  if (isFee(world)) {
    const fee = FEES[world];
    const [p1, p2, p3] = [1, 2, 3].map((n) => periodOf(now, n)) as [Day, Day, Day], each = fee.fee ?? 10;
    const more = (fee.more ?? []).map((kind) => (kind === "top_up" ? topUp : reward));
    // The day a period begins the card pays the fee, and by itself what the period before went over and had not been charged for.
    const past = fee.unpaid?.[2] === true ? 0 : overOf(fee, fee.past), small = past < EXTRA_LEAST ? past : 0;
    return {
      ...(late === undefined ? { state: "member" as const } : { state: "free" as const, why: "membership_ended" as const }), subscription: late === "given-up" ? "none" : late !== undefined ? "retrying" : fee.cancelling === true ? "cancelling" : "active", cards: card, fee,
      credits: [...[p3, p2, p1].map((landed): Credit => ({ kind: "included", landed, dollars: each })), { kind: "included", landed: now, dollars: each, ...(small > 0 ? { owed: small } : {}) }, ...more],
      charges: [...daily(p3, daysFrom(p3, p2), each * 0.848), ...daily(p2, daysFrom(p2, p1), each * 0.912), ...daily(p1, daysFrom(p1, now), fee.past), ...daily(now, late === undefined ? daysFrom(now, today) + 1 : daysFrom(now, monthsOn(now, 1)), fee.spent)],
      payments: [...(late === "confirm" ? [extraPaid(today, overOf(fee, fee.spent))] : []), ...(fee.charged ?? []).map(([ago, dollars]) => extraPaid(addDays(today, -ago), dollars)),
        ...more.filter((one) => one.kind === "top_up").map((one) => paid("top_up", one.landed, one.dollars, "alipay")), ...(past > small ? [extraPaid(now, past)] : []), { ...paid("membership", now, each, "card"), debt_repaid: cents(small) },
        ...[p1, p2, p3].map((on) => paid("membership", on, each, "card"))],
    };
  }
  switch (world) {
    case "member-topup": return member([reward, topUp], thisPeriod, { subscription: "active", cards: card, payments: [paid("top_up", topUp.landed, 30, "alipay"), ...memberPaid] });
    case "member-once": return member([topUp], thisPeriod, { payments: [paid("top_up", topUp.landed, 30, "alipay"), paid("membership", now, 10, "alipay")] });
    case "member-short": {
      // A top-up bought in the last period, paid on once that period's credit was used up.
      const bought: Credit = { kind: "top_up", landed: addDays(today, -40), dollars: 10 };
      return member([bought], [...spend(addDays(periodOf(now, 1), 25), 1.35), ...spend(addDays(periodOf(now, 1), 27), 3.6), ...thisPeriod],
        { payments: [paid("top_up", bought.landed, 10, "alipay"), paid("membership", now, 10, "alipay")] });
    }
    case "member-cancelled": return member([reward, topUp], thisPeriod, { subscription: "cancelling", cards: card, payments: memberPaid });
    case "member": return member([], thisPeriod);
    case "member-lots": {
      // Two top-ups bought a year ago, one ending today and one in five days, and a year of periods a card paid for under them.
      const first = monthsOn(today, -12), second = monthsOn(addDays(today, 5), -12);
      const periods = Array.from({ length: 12 }, (_, n) => periodOf(now, n + 1));
      return {
        state: "member", subscription: "active", cards: card, payments: memberPaid,
        credits: [...periods.flatMap((landed) => period(landed)), { kind: "top_up", landed: first, dollars: 10 }, { kind: "top_up", landed: second, dollars: 10 }, ...period(now), reward, topUp],
        // Every other period used up; after the second's, a quarter of the oldest top-up.
        charges: [...periods.flatMap((landed, n) => [...spend(addDays(landed, 10), 8), ...(n % 2 === 1 ? spend(addDays(landed, 20), 2) : [])]), ...spend(addDays(periods[1]!, 22), 0.25)],
      };
    }
    case "member-low": return member([{ kind: "top_up", landed: addDays(today, -12), dollars: 20 }], [...spend(addDays(today, -10), 7), ...spend(addDays(today, -6), 3), ...spend(addDays(today, -4), 10), ...spend(addDays(today, -1), 9.14)]);
    case "member-floor": return member([{ kind: "top_up", landed: addDays(today, -12), dollars: 20 }], [...spend(addDays(today, -10), 7), ...spend(addDays(today, -6), 3), ...spend(addDays(today, -4), 10), ...spend(addDays(today, -1), 9.94)]);
    case "member-debt": return member([], [...spend(addDays(today, -10), 7), ...spend(addDays(today, -2), 3.42)]);
    case "trial": return { state: "trial", ...signUp(2, ...spend(addDays(today, -1), 0.38)) };
    case "trial-new": return { state: "trial", spends: 0, ...signUp(0) };
    case "trial-low": return { state: "trial", ...signUp(3, ...spend(addDays(today, -2), 0.5), ...spend(addDays(today, -1), 0.38)) };
    case "free": return { state: "free", why: "trial_ended", ...signUp(10, ...spend(addDays(today, -8), 0.6), ...spend(addDays(today, -5), 0.4)) };
    // The trial's last turn went a little past what it was given.
    case "free-over": return { state: "free", why: "trial_ended", ...signUp(5, ...spend(addDays(today, -3), 0.6), ...spend(addDays(today, -1), 0.58)) };
    case "free-lapsed": {
      // The last period ended eight days ago, its credit used up; a top-up bought in the period before, part spent after it.
      const last = monthsOn(addDays(today, -7), -1), past = before(last), bought: Credit = { kind: "top_up", landed: addDays(today, -43), dollars: 50 };
      return {
        state: "free", subscription: "none", why: "membership_ended", payments: [paid("top_up", bought.landed, 50, "alipay"), paid("membership", last, 10, "alipay")],
        credits: [...past.credits, bought, ...period(last)],
        charges: [...past.charges, ...spend(addDays(last, 5), 6), ...spend(addDays(today, -20), 4), ...spend(addDays(today, -15), 20)],
      };
    }
    case "free-failed": {
      // The renewal's charge failed three days ago; a top-up bought in the period that ended, part spent after its credit.
      const last = monthsOn(addDays(today, -2), -1), past = before(last), bought: Credit = { kind: "top_up", landed: addDays(today, -23), dollars: 10 };
      return {
        state: "free", subscription: "retrying", why: "membership_ended", cards: card,
        payments: [paid("top_up", bought.landed, 10, "card"), paid("membership", last, 10, "card"), paid("membership", periodOf(last, 1), 10, "card"), paid("top_up", addDays(periodOf(last, 3), 5), 20, "alipay")],
        credits: [...past.credits, ...period(last, bought)],
        charges: [...past.charges, ...spend(addDays(last, 4), 5), ...spend(addDays(today, -12), 5), ...spend(addDays(today, -8), 3.6)],
      };
    }
    case "balance-unread": return member([], thisPeriod, { unread: "balance" });
    case "spending-unread": return member([reward, topUp], thisPeriod, { subscription: "active", cards: card, payments: memberPaid, unread: "spending" });
    case "worst-many": {
      // A top-up of US$50 each month for a year, the first nearly spent, and the three friends' rewards. Eleven periods back, each used up
      // and the oldest top-up paying on, and one period's fee paid from the balance.
      const topUps = Array.from({ length: 12 }, (_, n): Credit => ({ kind: "top_up", landed: monthsOn(addDays(today, -4), n - 11), dollars: 50 }));
      const rewards = [69, 49, 10].map((ago): Credit => ({ kind: "reward", landed: addDays(today, -ago), dollars: 5 }));
      const periods = Array.from({ length: 11 }, (_, n) => periodOf(now, n + 1));
      return {
        state: "member", subscription: "active", cards: EVERY_CARD, payments: memberPaid, many: true,
        credits: [...periods.map((landed, n): Credit => ({ kind: "included", landed, dollars: 10, ...(n === 1 ? { fromBalance: true as const } : {}) })), ...topUps, ...rewards, ...period(now)],
        charges: [...periods.flatMap((landed, n) => [...spend(addDays(landed, 5), 6), ...spend(addDays(landed, 15), 4), ...(n < 8 ? spend(addDays(landed, 20), 4.6) : [])]), ...thisPeriod],
      };
    }
  }
}

const LINK = "https://comchatx.example/i/7K2M9QXD";
const FRIENDS = ["wang***@wangshop.example", "li***@lihome.example", "zhao***@zhaotrade.example"] as const;
const LONG_FRIEND = "wang.yoga.purchasing***@a-very-long-subdomain.wangshop-trading-and-logistics-holdings.example";

/**
 * Each world's invitations, the prototype's: a member holds the link; a lapsed account still has the sign-ups its link brought, one of them
 * waiting. `member-cancelled` holds the rows the drawing leaves out: one whose friend's address the platform could not read, one that paid
 * early and earned nothing, and one with an address too long for its row.
 */
export function invitationsOf(world: MoneyWorld, now: number, moved: Moved = {}): Invitations {
  const today = localDay(now);
  const day = (ago: number): Day => addDays(today, -ago);
  const landed = (friend: string | undefined, joined: number, ago: number): Coupon => ({ ...(friend === undefined ? {} : { friend }), signed_up_on: day(joined), reward: "landed", rewarded_on: day(ago), reward_ends_on: addDays(monthsOn(day(ago), 12), -1) });
  const signed = (friend: string, joined: number, reward: "waiting" | "none"): Coupon => ({ friend, signed_up_on: day(joined), reward_by: day(joined - TERMS.reward_window_days), reward });
  const coupons = ((): readonly Coupon[] => {
    switch (world) {
      case "member-topup": case "balance-unread": case "spending-unread": return [signed(FRIENDS[1], 6, "waiting"), landed(FRIENDS[0], 21, 10)];
      case "member-lots": return [landed(FRIENDS[0], 21, 10), signed(FRIENDS[1], 40, "none")];
      case "member-cancelled": return [signed(FRIENDS[2], 3, "none"), landed(undefined, 21, 10), signed(LONG_FRIEND, 25, "waiting")];
      case "worst-many": return [69, 49, 10].map((ago, n) => landed(FRIENDS[n], ago + 12, ago)).reverse();
      case "free-lapsed": case "free-failed": return [signed(FRIENDS[0], 14, "waiting")];
      default: return [];
    }
  })();
  // Every canned friend took a coupon, the oldest the first.
  return { ...(movedShape(world, today, moved).state === "member" ? { link: LINK } : {}), coupons: coupons.map((one, at) => ({ slot: coupons.length - at, ...one })) };
}

/** What the preview's account was moved to in the window: its renewal and its cards. */
export type Moved = {
  readonly status?: Subscription["status"]; readonly cards?: readonly SavedCard[];
  /** Payments the provider took in the preview, newest first, each in the ledger as soon as it is paid; `half` where the card paid the fee and not the bill beside it. */
  readonly landed?: readonly { readonly kind: Payment["kind"]; readonly dollars: number; readonly way: PayWay; readonly half?: true }[];
  /** Extra usage as the person last set it; what had failed or waited on the bank, since paid; the period's first use said. */
  readonly extra?: { readonly on: boolean; readonly limit?: number }; readonly settled?: true; readonly said?: true;
};

/**
 * What waited on the card, once it is paid, each a payment of its own today: a renewal, which makes its person a member again from the
 * day it was due, and then the bill for extra usage, which is all there is to pay once the renewal is given up.
 */
function paidUp(shape: Shape, today: Day, moved: Moved): Shape {
  const late = shape.subscription === "retrying";
  if (moved.settled !== true || (shape.fee === undefined && !late)) return shape;
  const { unpaid, renewal = late ? "failed" : undefined, ...kept } = shape.fee ?? NEVER;
  const bill = unpaid === undefined ? [] : [extraPaid(today, unpaid[0])];
  if (renewal === undefined) {
    // One of the period in hand counts in what the card has paid for it.
    const charged = unpaid === undefined || unpaid[2] === true ? kept.charged ?? [] : [...(kept.charged ?? []), [0, unpaid[0]] as const];
    return { ...shape, fee: { ...kept, charged }, payments: [...bill, ...(shape.payments ?? [])] };
  }
  if (renewal === "given-up" || moved.status === "none") return { ...shape, fee: { ...kept, renewal }, payments: [...bill, ...(shape.payments ?? [])] };
  const { why: _why, ...rest } = shape;
  const each = kept.fee ?? 10, last = shape.credits.filter((one) => one.kind === "included").at(-1)!.landed;
  return { ...rest, state: "member", subscription: "active", fee: kept, credits: [...shape.credits, { kind: "included", landed: monthsOn(last, 1), dollars: each }],
    payments: [...bill, { on: today, kind: "membership", amount: cents(each), debt_repaid: 0, way: "card", pdf: "https://pay.example/invoice/renewal.pdf" }, ...(shape.payments ?? [])] };
}

/**
 * The world as the window moved it, today: each payment landed, the oldest first. A membership
 * makes the account a member on a period of its own; a top-up pays what is owed as it lands.
 */
function movedShape(world: MoneyWorld, today: Day, moved: Moved): Shape {
  if (world === "fee-back" || world === "fee-back-half") {
    // Come back this morning; what was paid since is paid after it.
    const { settled: _settled, ...earlier } = moved;
    const back = { kind: "membership", dollars: 10, way: "card", ...(world === "fee-back" ? {} : { half: true as const }) } as const;
    return paidUp(movedShape("fee-owed", today, { ...earlier, landed: [...(moved.landed ?? []), back] }), today, moved);
  }
  let shape = paidUp(shapeOf(world, today), today, moved);
  // An organisation's seats land as its included credit, the sum paid for them.
  // It begins with extra usage off, whatever the last one had; a bill the card did not pay beside it stands.
  const member = (dollars: number, half: boolean): Shape => {
    const { why: _why, fee, ...rest } = shape;
    const bill = half ? fee?.unpaid : undefined;
    return { ...rest, state: "member", fee: { spent: 0, past: 0, on: false, ...(fee?.limit === undefined ? {} : { limit: fee.limit }), fee: dollars, ...(bill === undefined ? {} : { unpaid: [bill[0], bill[1], true] }) },
      credits: [...shape.credits, { kind: "included", landed: today, dollars }] };
  };
  for (const one of [...(moved.landed ?? [])].reverse()) {
    const owed = replay(shape, today).debt;
    const repaid = Math.min(cents(one.dollars), owed);
    // One who comes back pays the bill they left with the same card, a charge of its own after the fee's.
    const bill = one.kind === "top_up" || one.half === true || shape.state === "member" ? undefined : shape.fee?.unpaid?.[0];
    shape = one.kind === "top_up" ? { ...shape, credits: [...shape.credits, { kind: "top_up", landed: today, dollars: one.dollars }] } : member(one.kind === "seats" ? one.dollars : 10, one.half === true);
    shape = { ...shape, payments: [...(bill === undefined ? [] : [extraPaid(today, bill)]), { on: today, kind: one.kind, amount: cents(one.dollars), debt_repaid: repaid, way: one.way, receipt: "https://pay.example/receipt", ...(one.kind !== "top_up" && one.way === "card" ? { pdf: "https://pay.example/invoice/first.pdf" } : {}) }, ...(shape.payments ?? [])] };
  }
  return shape;
}

/**
 * The ledger replayed by the gate's rules, day by day: a lot ends after its last day, with what it holds left; a top-up pays what is owed
 * as it lands; a period whose fee the balance paid takes the price from the top-ups and rewards that end first as it lands; a charge
 * takes the lot that ends first, then the next, and what none holds is owed. A lot emptied is used up on that day.
 */
function replay(shape: Shape, today: Day): { readonly lots: readonly Held[]; readonly debt: number; readonly over: readonly { readonly on: Day; readonly units: number }[] } {
  const credits = [...shape.credits].sort((a, b) => a.landed.localeCompare(b.landed));
  const lots: Held[] = [];
  let debt = 0;
  const over: { on: Day; units: number }[] = [];
  const draw = (day: Day, units: number, pays: (lot: Held) => boolean): number => {
    let left = units;
    for (const lot of lots.filter((one) => one.done === undefined && one.remainder > 0 && pays(one)).sort((a, b) => a.ends.localeCompare(b.ends) || a.landed.localeCompare(b.landed))) {
      const taken = Math.min(left, lot.remainder);
      lot.remainder -= taken;
      left -= taken;
      if (lot.remainder === 0) lot.done = { how: "used_up", on: day, left: 0 };
      if (left === 0) break;
    }
    return left;
  };
  const first = credits[0]?.landed ?? today;
  // With extra usage on, what no lot holds is the card's; it was on in every period before this one that went past its credit.
  const periods = credits.filter((one) => one.kind === "included").map((one) => one.landed);
  const charged = (day: Day): boolean => shape.fee !== undefined && (shape.fee.on || (day >= (periods[0] ?? today) && day < (periods.at(-1) ?? today)));
  for (let day = first; day <= today; day = addDays(day, 1)) {
    for (const lot of lots) if (lot.done === undefined && lot.ends < day) lot.done = { how: "ended", on: lot.ends, left: lot.remainder };
    for (const one of credits.filter((credit) => credit.landed === day)) {
      if (one.fromBalance === true) draw(day, PRICE, (lot) => lot.kind === "top_up" || lot.kind === "reward");
      // A top-up lands as what is left of it; a period's credit is whole, and what it paid is written beside it.
      const paid = one.kind === "top_up" || one.kind === "included" ? Math.min(cents(one.dollars), debt) : 0;
      const holds = cents(one.dollars) - (one.kind === "top_up" ? paid : 0), owed = cents(one.owed ?? 0) + (one.kind === "included" ? paid : 0);
      debt -= paid;
      lots.push({ kind: one.kind, landed: one.landed, units: holds, owed, remainder: holds - owed, ends: endsOf(one), fromBalance: one.fromBalance === true });
    }
    for (const charge of shape.charges.filter((one) => one.day === day)) {
      const past = draw(day, cents(charge.dollars), () => true);
      if (past > 0 && charged(day)) over.push({ on: day, units: past }); else debt += past;
    }
  }
  return { lots, debt, over };
}

/** Every lot a world's ledger has held, as the replay leaves it: the lots the balance and the record are both cut from. */
export const lotsOf = (world: MoneyWorld, now: number, moved: Moved = {}): readonly Held[] => replay(movedShape(world, localDay(now), moved), localDay(now)).lots;

/** The last day a free account had money it could spend: its membership's last period, else its trial's. */
const endedOn = (lots: readonly Held[], why: Shape["why"]): Day | undefined =>
  why === "membership_ended" ? lots.filter((lot) => lot.kind === "included").at(-1)?.ends : why === "trial_ended" ? lots.find((lot) => lot.kind === "sign_up")?.done?.on : undefined;

export function moneyOf(world: MoneyWorld, now: number, moved: Moved = {}): AccountMoney | undefined {
  const today = localDay(now);
  const shape = movedShape(world, today, moved);
  if (shape.unread === "balance") return undefined;
  const replayed = replay(shape, today);
  const lots: MoneyLot[] = replayed.lots.filter((one) => one.done === undefined).map((one) => ({
    kind: one.kind, landed_on: one.landed, units: one.units, remainder: one.remainder, used: one.units - one.remainder, ends_on: one.ends, days_left: daysFrom(today, one.ends),
  })).sort((a, b) => a.ends_on.localeCompare(b.ends_on));
  const sum = (kinds: readonly LotKind[]): number => lots.filter((lot) => kinds.includes(lot.kind)).reduce((total, lot) => total + lot.remainder, 0);
  // Turned on by a member whose last turn went a little past the balance, extra usage takes what is owed into the period in hand.
  const member = shape.state === "member", taken = member && shape.fee !== undefined && moved.extra !== undefined ? replayed.debt : 0;
  const debt = replayed.debt - taken, bill = shape.fee?.unpaid;
  const price = shape.fee?.fee === undefined ? PRICE : cents(shape.fee.fee);
  // The fee not paid either, one card pays both; an organization without seats says how many first, so its sum is its quote's.
  const both = bill !== undefined && !member && (shape.fee?.fee === undefined || (moved.status ?? shape.subscription) === "retrying");
  // What the account owes is taken from the figure, which then reads below nothing.
  const figure = sum(["included", "reward", "sign_up", "top_up"]) - debt;
  const below = shape.state === "trial" ? SIGN_UP / 5 : 3 * DOLLAR;
  // A member's period renews a month on from the day it landed, one bought today included; an account with none would start one today.
  const renews = monthsOn(replayed.lots.filter((lot) => lot.kind === "included").at(-1)?.landed ?? today, 1);
  const since = shape.state === "member" ? renews : today;
  const ended = endedOn(replayed.lots, shape.why);
  const fee = shape.fee ?? ((moved.cards ?? shape.cards ?? []).length > 0 ? NEVER : undefined);
  const extra = fee === undefined || !member ? undefined : extraOf(fee, debt, replayed.over, renews, moved, taken, now);
  // With extra usage on, a low balance stops nothing and is no warning, unless extra usage itself is stopped.
  const low = figure < below && !(extra?.on === true && extra.stop === undefined);
  // Every lot pays a model (decision D221), so the figure a model draws on is the whole figure, as the platform serves it.
  return {
    state: shape.state, figure, model_figure: figure, debt, blocks: { given: sum(["included", "reward", "sign_up"]), paid: sum(["top_up"]) }, lots,
    ...(shape.state === "member" ? { member: { last_day: addDays(renews, -1), renews_on: renews } } : {}),
    ...(shape.why === undefined ? {} : { free: { why: shape.why, ...(ended === undefined ? {} : { ended_on: ended }) } }),
    // The platform's one rule for the warning (`warningFor`): each figure served is low under the same line.
    warning: { below, low, model_low: low },
    renewal: { price },
    next_period: { last_day: addDays(monthsOn(since, 1), -1), renews_on: monthsOn(since, 1) },
    ...(extra === undefined ? {} : { extra }),
    ...(bill === undefined ? {} : { unpaid: { amount: cents(bill[0]), why: bill[1], ...(both ? { with_fee: price + cents(bill[0]) } : {}) } }),
  };
}

/** Extra usage of the period in hand. The card has paid what `charged` says. New work begins while less than the limit is spent, and the turn in hand may pass it by under a dollar, which the card never pays. */
function extraOf(fee: Fee, owes: number, over: readonly { readonly on: Day; readonly units: number }[], renews: Day, moved: Moved, taken: number, now: number): ExtraUsage {
  const on = moved.extra?.on ?? fee.on, limit = moved.extra?.limit ?? (fee.limit === undefined ? undefined : cents(fee.limit));
  const since = monthsOn(renews, -1);
  const spent = over.filter((one) => one.on >= since).reduce((sum, one) => sum + one.units, taken);
  // A bill made is no longer to be charged, paid or not.
  const billed = (fee.charged ?? []).reduce((sum, [, dollars]) => sum + cents(dollars), fee.unpaid === undefined || fee.unpaid[2] === true ? 0 : cents(fee.unpaid[0]));
  const rest = Math.min(spent, limit ?? spent) - billed;
  const stop = on ? fee.unpaid?.[1] ?? (spent >= (limit ?? 0) ? "limit" as const : undefined) : undefined;
  const counted = spent + (on ? 0 : owes);
  return { on, ...(limit === undefined ? {} : { limit }), spent, charged: Math.min(spent, limit ?? spent), counted, least: (Math.floor(counted / cents(1)) + 1) * cents(1), due: rest < cents(EXTRA_LEAST) ? 0 : rest, step: EXTRA_STEP, since, charged_on: { renewing: renews, ending: renews }, ...(stop === undefined ? {} : { stop }),
    ...(fee.began === true && moved.said !== true ? { began: now } : {}) };
}

export function subscriptionOf(world: MoneyWorld, now: number, moved: Moved = {}): Subscription {
  const today = localDay(now);
  const shape = paidUp(shapeOf(world, today), today, moved);
  const status = moved.status ?? (world === "fee-back" || world === "fee-back-half" ? "active" : shape.subscription ?? "none");
  // A charge tried again is tried in two days, an organisation's in four, for the month after the one that ended.
  const ended = endedOn(replay(shape, today).lots, shape.why);
  if (status !== "retrying" || ended === undefined) return { status };
  const fee = shape.fee, confirm = fee?.renewal === "confirm";
  return { status, retry: { on: confirm ? today : addDays(today, fee?.fee === undefined ? 2 : 4), amount: cents(fee?.fee ?? 10), first_day: addDays(ended, 1), last_day: addDays(monthsOn(addDays(ended, 1), 1), -1),
    ...(confirm ? { confirm: true as const } : {}) } };
}
export const cardsOf = (world: MoneyWorld, now: number, moved: Moved = {}): readonly SavedCard[] => moved.cards ?? shapeOf(world, localDay(now)).cards ?? [];
/** The payments newest first, as the platform lists them. */
export const paymentsOf = (world: MoneyWorld, now: number, moved: Moved = {}): readonly Payment[] =>
  [...(movedShape(world, localDay(now), moved).payments ?? [])].sort((a, b) => b.on.localeCompare(a.on));
/**
 * 余额记录 from the same ledger, by the platform's rules: every lot that came with no payment, and a top-up once it is gone; newest first
 * by the day it was done, else the day it landed.
 */
export const recordOf = (world: MoneyWorld, now: number, moved: Moved = {}): readonly RecordEntry[] => {
  const latest = (one: Held): Day => one.done?.on ?? one.landed;
  return lotsOf(world, now, moved).filter((one) => one.kind !== "top_up" || one.done !== undefined)
    .sort((a, b) => latest(b).localeCompare(latest(a)) || b.landed.localeCompare(a.landed)).map((one) => ({
      kind: one.kind, landed_on: one.landed, units: one.units, debt_repaid: one.owed, paid_from_balance: one.fromBalance,
      ...(one.done === undefined ? {} : { done: one.done }),
    }));
};
/** The least a box opens on, one floor for every account, as the platform's `minimumBalance` is. */
export const OPEN_FLOOR = cents(0.1);
/** `/me`'s `can_open`, as the platform works it: no free account and no debt, and the floor in what the lots may pay box time with. */
export const canOpen = (money: AccountMoney): boolean => (money.debt === 0 && money.figure >= OPEN_FLOOR) || (money.extra?.on === true && money.extra.stop === undefined);

// ---- What a span spent: a seller's working week and day, the same at every opening ----
const WORKDAY: readonly number[] = [0.03, 0.02, 0, 0, 0, 0, 0, 0.1, 0.4, 0.8, 1, 1, 0.6, 0.7, 1, 1, 0.9, 0.8, 0.6, 0.5, 0.7, 0.8, 0.5, 0.2];
const WORKDAY_SUM = WORKDAY.reduce((a, b) => a + b, 0);
const seeded = (key: string): number => { let x = [...key].reduce((sum, mark) => (Math.imul(sum, 31) + mark.codePointAt(0)!) | 0, 7); x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10_000) / 10_000; };
type Line = { readonly kind: SpendKind; readonly name?: string; readonly share: number };
const LINES: readonly Line[] = [{ kind: "model", name: "anthropic", share: 0.52 }, { kind: "model", name: "moonshotai", share: 0.05 }, { kind: "model", name: "z-ai", share: 0.03 }, { kind: "source", name: "keepa", share: 0.2 }, { kind: "box_time", share: 0.13 }, { kind: "box_storage", share: 0.03 }, { kind: "source", name: "cx-review-lens", share: 0.05 }, { kind: "box_egress", share: 0.02 }];
/** An account that was never a member has used a model, the computer and one data source, and no more. */
const THIN: readonly Line[] = [LINES[0]!, LINES[3]!, LINES[4]!];
/** Every line names a plugin the preview's catalogue holds, so each opens its page. */
const MANY: readonly Line[] = [...LINES, ...([["model", "openai"], ["model", "google"], ["source", "amazon-sp-api"], ["model", "deepseek"], ["model", "x-ai"], ["model", "minimax"]] as const)
  .map(([kind, name], n): Line => ({ kind, name, share: 0.01 + (n % 4) * 0.004 }))];
/** A day's spending in units: a weekend is thin, and now and then a day has nothing. */
const dayUnits = (day: Day): number => {
  const weekday = new Date(`${day}T00:00Z`).getUTCDay(), roll = seeded(day);
  return roll < 0.06 ? 0 : Math.round((weekday === 0 ? 0.12 : weekday === 6 ? 0.45 : 1) * (0.6 + 0.8 * roll) * cents(0.3));
};

const STEP_MS: Readonly<Record<"minute" | "five_minutes" | "hour", number>> = { minute: 60_000, five_minutes: 300_000, hour: 3_600_000 };
const pad = (n: number): string => String(n).padStart(2, "0");
const clockOf = (at: Date): string => `${pad(at.getHours())}:${pad(at.getMinutes())}`;
const offsetOf = (at: Date): string => { const minutes = -at.getTimezoneOffset(); return `${minutes < 0 ? "-" : "+"}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`; };
const stampOf = (ms: number): string => { const at = new Date(ms); return `${localDay(ms)}T${clockOf(at)}:00${offsetOf(at)}`; };

/** The models each maker's line splits into where a span is asked by model, as the proxy names them, and the share of each. */
const MODELS: Readonly<Record<string, readonly (readonly [string, number])[]>> = {
  anthropic: [["anthropic/claude-sonnet-4.5", 0.8], ["anthropic/claude-haiku-4.5", 0.2]], moonshotai: [["moonshotai/kimi-k2", 1]], "z-ai": [["z-ai/glm-4.6", 1]],
  openai: [["openai/gpt-5.4-mini", 1]], google: [["google/gemini-3.6-flash", 1]], deepseek: [["deepseek/deepseek-v4-pro", 1]], "x-ai": [["x-ai/grok-4.7", 1]], minimax: [["minimax/minimax-m3", 1]],
};

/** The span's days and bars as the platform cuts them, on the browser's clock; days picked are one day by the hour, up to 62 a bar a day, else a bar a month. */
function cut(span: SpanAsk, now: number): { first: Day; last: Day; step: Step; since: number; until: number; under: boolean } {
  const today = localDay(now);
  const start = (day: Day): number => new Date(`${day}T00:00`).getTime();
  const days = (first: Day, last: Day, step: Step) => ({ first, last, step, since: start(first), until: Math.min(now, start(addDays(last, 1))), under: false });
  if (typeof span !== "string") return days(span.from, span.to, span.from === span.to ? "hour" : daysFrom(span.from, span.to) < 62 ? "day" : "month");
  const ago: Partial<Record<string, [number, Step]>> = { m15: [15, "minute"], m30: [30, "minute"], h1: [60, "five_minutes"], h3: [180, "five_minutes"], h24: [1440, "hour"], h48: [2880, "hour"] };
  const short = ago[span];
  if (short !== undefined) { const since = now - short[0] * 60_000; return { first: localDay(since), last: today, step: short[1], since, until: now, under: true }; }
  const monday = addDays(today, -((new Date(`${today}T00:00Z`).getUTCDay() + 6) % 7));
  const month = `${today.slice(0, 7)}-01`, lastMonth = monthsOn(month, -1), year = `${today.slice(0, 4)}-01-01`, lastYear = `${Number(today.slice(0, 4)) - 1}-01-01`;
  switch (span) {
    case "d7": return days(addDays(today, -6), today, "day");
    case "d30": return days(addDays(today, -29), today, "day");
    case "mo1": return days(addDays(monthsOn(today, -1), 1), today, "day");
    case "y1": return days(addDays(monthsOn(today, -12), 1), today, "month");
    case "today": return days(today, today, "hour");
    case "yesterday": return days(addDays(today, -1), addDays(today, -1), "hour");
    case "week": return days(monday, addDays(monday, 6), "day");
    case "lastWeek": return days(addDays(monday, -7), addDays(monday, -1), "day");
    case "month": return days(month, addDays(monthsOn(month, 1), -1), "day");
    case "lastMonth": return days(lastMonth, addDays(month, -1), "day");
    case "year": return days(year, `${today.slice(0, 4)}-12-31`, "month");
    default: return days(lastYear, addDays(year, -1), "month");
  }
}

/**
 * What a span spent: the account's whole, or with `own` an organisation member's own, as the platform answers a member: the same days'
 * model and source lines, and none of the computer's hours or storage, which are the organisation's.
 */
/**
 * The members an organisation's charges are spread over, each by the id their pi spends under and a share; `person`,
 * the one member a read is narrowed to (a member's own, or an admin's pick).
 */
/** Whom an organisation's charges are spread over by share; a person "" is money naming nobody. */
export type Spenders = { readonly people: readonly { readonly person: string; readonly share: number }[]; readonly person?: string };
export function spendingOf(world: MoneyWorld, span: SpanAsk, now: number, own = false, by: SpendBy = "maker", who?: Spenders): SpanSpending | undefined {
  const shape = shapeOf(world, localDay(now));
  if (shape.unread === "spending" && span !== "lastMonth") return undefined;
  const today = localDay(now);
  const { lots: replayed, debt } = replay(shape, today);
  const signUp = replayed.find((lot) => lot.kind === "sign_up");
  const makers = shape.many ? MANY : shape.state === "trial" || shape.why === "trial_ended" ? THIN : LINES;
  // By model each maker's line is its models' lines, each bar's part split by the models' shares, so every total stays the same.
  const lines: readonly Line[] = by === "maker" ? makers : makers.flatMap((line) => (line.kind === "model" && line.name !== undefined && MODELS[line.name] !== undefined
    ? MODELS[line.name]!.map(([name, share]) => ({ kind: "model" as const, name, share: line.share * share })) : [line]));
  const { first, last, step, since, until, under } = cut(span, now);
  const quiet = shape.spends === 0;
  // What a free account spent ends on the day it stopped; a trial's begins the day it signed up, and is what its lot has used.
  const from = signUp?.landed, to = endedOn(replayed, shape.why);
  const days: number[] = [];
  for (let day = from ?? first; from !== undefined && day <= (to ?? today); day = addDays(day, 1)) days.push(dayUnits(day));
  const used = signUp === undefined ? undefined : signUp.units - signUp.remainder + debt;
  const whole = days.reduce((a, b) => a + b, 0);
  const dayOf = (day: Day): number => {
    if ((from !== undefined && day < from) || (to !== undefined && day > to)) return 0;
    // A month on the fee is spent as its ledger has it, so the page's total is the period's.
    if (shape.fee !== undefined) return shape.charges.filter((one) => one.day === day).reduce((sum, one) => sum + cents(one.dollars), 0);
    if (used === undefined || from === undefined || whole === 0) return dayUnits(day);
    const at = daysFrom(from, day), before = days.slice(0, at).reduce((a, b) => a + b, 0);
    return Math.round(((before + days[at]!) * used) / whole) - Math.round((before * used) / whole);
  };
  // Each bar's units, by the day's spending spread over its working hours and, under an hour, over a few of its minutes.
  const bars: { at: string; units: number }[] = [];
  if (step === "day" || step === "month") {
    for (let day = first; day <= last && new Date(`${day}T00:00`).getTime() < until; day = addDays(day, 1)) {
      const units = quiet ? 0 : dayOf(day);
      const at = step === "day" ? day : day.slice(0, 7);
      const held = bars.at(-1);
      if (held !== undefined && held.at === at) held.units += units; else bars.push({ at, units });
    }
  } else {
    const size = STEP_MS[step];
    for (let at = Math.floor(since / size) * size; at < until; at += size) {
      const hour = new Date(at).getHours(), day = localDay(at);
      const inHour = quiet ? 0 : dayOf(day) * (WORKDAY[hour]! / WORKDAY_SUM) * (0.5 + seeded(`${day}${hour}`));
      const units = step === "hour" ? inHour : seeded(stampOf(at)) < 0.3 ? inHour * (size / 3_600_000) * 3.3 : 0;
      bars.push({ at: stampOf(at), units: Math.round(units) });
    }
  }
  const spent = bars.filter((bar) => bar.units > 0);
  // Each bar split over the lines, a line now and then sitting a bar out.
  const split = spent.map((bar) => {
    const weights = makers.map((line, k) => (k > 2 && seeded(`${bar.at}${k}`) < 0.5 ? 0 : line.share * (0.6 + 0.8 * seeded(`${bar.at}:${k}`))));
    const whole = weights.reduce((a, b) => a + b, 0);
    const parts = weights.map((one) => Math.floor((bar.units * one) / whole));
    parts[0]! += bar.units - parts.reduce((a, b) => a + b, 0);
    const held = own ? parts.map((units, k) => (makers[k]!.kind === "box_time" || makers[k]!.kind === "box_storage" || makers[k]!.kind === "box_egress" ? 0 : units)) : parts;
    return by === "maker" ? held : makers.flatMap((line, k) => {
      const models = line.kind === "model" && line.name !== undefined ? MODELS[line.name] : undefined;
      if (models === undefined) return [held[k]!];
      const each = models.map(([, share]) => Math.floor(held[k]! * share));
      each[0]! += held[k]! - each.reduce((a, b) => a + b, 0);
      return each;
    });
  });
  // A bar's model and source spending is split over the members by their shares, each share a little more or less from
  // bar to bar; the computer's is no member's. A read narrowed to one member keeps that member's part of each line.
  const boxKind = (k: number): boolean => lines[k]!.kind === "box_time" || lines[k]!.kind === "box_storage" || lines[k]!.kind === "box_egress";
  const byPerson = (at: string, units: number): number[] => {
    const weights = (who?.people ?? []).map((one, p) => one.share * (0.6 + 0.8 * seeded(`${at}~${p}`))), whole = weights.reduce((a, b) => a + b, 0);
    if (whole === 0) return weights.map(() => 0);
    const each = weights.map((one) => Math.floor((units * one) / whole));
    each[0]! += units - each.reduce((a, b) => a + b, 0);
    return each;
  };
  const asked = who?.person === undefined ? -1 : who.people.findIndex((one) => one.person === who.person);
  const narrowed = asked < 0 ? split : split.map((parts, b) => {
    const spentBy = parts.reduce((sum, units, k) => sum + (boxKind(k) ? 0 : units), 0);
    const mine = byPerson(spent[b]!.at, spentBy)[asked] ?? 0;
    const kept = parts.map((units, k) => (boxKind(k) || spentBy === 0 ? 0 : Math.floor((units * mine) / spentBy)));
    const first = kept.findIndex((_, k) => !boxKind(k) && parts[k]! > 0);
    if (first >= 0) kept[first]! += mine - kept.reduce((a, c) => a + c, 0);
    return kept;
  });
  const held = spent.map((bar, b) => ({ at: bar.at, units: narrowed[b]!.reduce((a, c) => a + c, 0), parts: narrowed[b]! })).filter((bar) => bar.units > 0);
  const withPeople = who !== undefined && !own;
  const peopleOf = (bar: { readonly at: string; readonly parts: readonly number[] }): People => {
    // Narrowed to one member, every part of a bar is theirs: the computer's was left out with the rest.
    const one = who?.person;
    if (asked >= 0 && one !== undefined) { const units = bar.parts.reduce((sum, part) => sum + part, 0); return units > 0 ? [{ person: one, units }] : []; }
    const spentBy = bar.parts.reduce((sum, units, k) => sum + (boxKind(k) ? 0 : units), 0), box = bar.parts.reduce((sum, units, k) => sum + (boxKind(k) ? units : 0), 0);
    const each = byPerson(bar.at, spentBy);
    // A share named "" is money naming nobody, served with the computer's under no person, as the platform serves both.
    const nobody = box + (who?.people ?? []).reduce((sum, one, p) => sum + (one.person === "" ? each[p]! : 0), 0);
    return [...(who?.people ?? []).flatMap((one, p) => (each[p]! > 0 && one.person !== "" ? [{ person: one.person, units: each[p]! }] : [])), ...(nobody > 0 ? [{ units: nobody }] : [])];
  };
  const barPeople = withPeople ? held.map(peopleOf) : [];
  const people = (): People => {
    const sums = new Map<string | undefined, number>();
    for (const one of barPeople.flat()) sums.set(one.person, (sums.get(one.person) ?? 0) + one.units);
    return [...sums.entries()].sort(([, x], [, y]) => y - x).map(([person, units]) => ({ ...(person === undefined ? {} : { person }), units }));
  };
  const totals = lines.map((_, k) => held.reduce((sum, bar) => sum + bar.parts[k]!, 0));
  const order = lines.map((_, k) => k).filter((k) => totals[k]! > 0).sort((a, b) => totals[b]! - totals[a]!);
  const kindsOf = (parts: readonly number[]): ByKind => ({ model: 0, source: 0, box_time: 0, box_storage: 0, box_egress: 0, ...Object.fromEntries((["model", "source", "box_time", "box_storage", "box_egress"] as const).map((kind) => [kind, parts.reduce((sum, units, k) => sum + (lines[k]!.kind === kind ? units : 0), 0)])) });
  const total = held.reduce((sum, bar) => sum + bar.units, 0);
  const folds = order.length > 6 ? 5 : undefined;
  return {
    span: typeof span === "string" ? span : "range", step, first_day: first, last_day: last, ...(under ? { from: clockOf(new Date(since)), to: clockOf(new Date(until)) } : {}), total, kinds: kindsOf(totals),
    lines: order.map((k) => ({ kind: lines[k]!.kind, ...(lines[k]!.name === undefined ? {} : { name: lines[k]!.name }), units: totals[k]! })),
    ...(folds === undefined ? {} : { other: { from: folds, units: order.slice(folds).reduce((sum, k) => sum + totals[k]!, 0) } }),
    bars: held.map((bar, b) => ({ at: bar.at, total: bar.units, kinds: kindsOf(bar.parts), lines: order.flatMap((k, line) => (bar.parts[k]! > 0 ? [{ line, units: bar.parts[k]! }] : [])), ...(withPeople ? { people: barPeople[b]! } : {}) })),
    ...(withPeople ? { people: people() } : {}),
  };
}
