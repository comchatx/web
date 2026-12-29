import { priced, type AccountMoney, type Backend, type CheckoutAsk, type Features, type PayForm, type Payments, type PayWay, type Priced, type SavedCard, type Seats, type Terms } from "./backend.js";
import { h, svg, type Child } from "./dom.js";
import { Latest } from "./latest.js";
import { choice, dialog } from "./forms.js";
import { keepRows, ringed, Waits } from "./waiting.js";
import { cardForm, closeMark, confirmStep, formStep, unitsOf, type FormPlace } from "./pay-step.js";
import { cardMark, cardNumber } from "./card-marks.js";
import { planMark, tickMark } from "./plan-marks.js";
import { ANY_LIST, PRO_LIST, roadSay } from "./road-words.js";
import { MORE_MOST, WHYS, type Why } from "../shared/cancel-why.js";
import type { Paid, Paying } from "./paying.js";
import { parts, type Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { amount, around, leadsOf, ownModel, termsLink, type UsageReads } from "./usage-page.js";

export const BILLING_PAGES = ["top-up", "subscribe"] as const;
export type BillingPage = (typeof BILLING_PAGES)[number];
/** What 账单 and its pages ask of the platform. */
export type BillingBackend = Pick<Backend, "accountMoney" | "cards" | "payments" | "payIn" | "payForm" | "saveCard" | "cancelRenewal" | "resumeRenewal" | "cancelReason">;
export type BillingPorts = {
  readonly backend: BillingBackend; readonly say: Say; readonly paying: Paying; readonly features: () => Features;
  /** What this opening read of the account, shared with 用量. */
  readonly reads: () => UsageReads | undefined;
  /** Reads the account again after a move, keeping where the seller is. */
  readonly reread: () => Promise<void>;
  /** Draws the pane again, the keyboard back on the control `key` names, brought into view where `reveal` asks. */
  readonly redraw: (key?: string, reveal?: boolean) => void;
  /** Takes the window to one of its addresses, in the entry it stands in. */
  readonly go: (hash: string) => void;
  /** Where a step over the window is put. */
  readonly home: () => HTMLElement;
  /** Where the window's addresses start: a person's 设置, or 组织设置. */
  readonly base: string;
  /** 组织设置's: the organization's seats, which take Pro's place on 账单, and its name. */
  readonly organization?: () => { readonly seats: Seats | undefined; readonly name: string | undefined };
  /** 组织's seats step, opened from the control `at` names, and the sum it paid said once at the head of the page it was paid from. */
  readonly seats?: { readonly ask: (w: Writer, at: string) => void; readonly lead: (w: Writer) => readonly HTMLElement[] };
  /** A person's 账单 where the page has the plans page: 调整 on 方案's head opens it. */
  readonly plans?: () => void;
};

/** A long list shows its first rows and folds the rest. */
const SHOWN = 3;
/** The amounts a top-up offers, as multiples of the least a top-up may be. */
const PICKS = [1, 2, 5] as const;
const BRANDS: Readonly<Record<string, string>> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", jcb: "JCB", unionpay: "UnionPay", diners: "Diners Club" };

const GROUPS = { method: "sw.g.method", cancel: "sw.g.cancel", brings: "sw.planBrings" } as const;
type Said = { readonly what: "methodUpdated" | "methodAdded" | "resumed" | "cancelled" | "moveFailed"; readonly at: string };

/**
 * 账单, and the two pages before a payment, 充值 and 订阅: the membership and what happens at its period's end, the cards the provider keeps,
 * the payments, and the way to end a renewal. A card is paid in the provider's form over the window; a top-up's Alipay on its own page,
 * which comes back to the window. Every figure is a field the platform served at this opening, or the provider's total for a session.
 */
export class BillingView {
  #cards: readonly SavedCard[] | undefined;
  #payments: Payments | undefined;
  /** The cards and the payments in the order their reads set out: one older than the one standing is dropped as it lands. */
  readonly #latest = new Latest<"cards" | "payments">();
  /** The number of the read the payments drawn came from: 查看全部 extends that read, and stands only while nothing newer has landed. */
  #paymentsAt = 0;
  #said: Said | undefined;
  #paysOpen = false;
  /** The rest of the payments are being read, page after page, before the list unfolds; or the last such read failed. */
  #paysReading: "reading" | "failed" | undefined;
  #pick: number | "other" | undefined;
  #other = "";
  #otherBad = false;
  #topUpWay: PayWay | undefined;
  /** A move of the renewal is outstanding. */
  #moving = false;
  readonly #waits = new Waits(() => this.ports.home());
  constructor(readonly ports: BillingPorts) {}

  get #terms(): Terms | undefined { return this.ports.reads()?.terms; }

  /** Each opening that shows 账单 reads the cards and the payments afresh, the terms being 用量's read of the same opening. */
  async open(): Promise<void> {
    this.forget();
    await Promise.all([this.readCards(), this.#readPayments()]);
  }

  /** The saved cards alone, read as the road's payment page opens: a card on file is offered as its row; none, or a failed read, leaves the fields. */
  async readCards(): Promise<void> {
    const n = this.#latest.ask();
    const cards = await this.ports.backend.cards().catch(() => undefined);
    if (!this.#latest.take("cards", n)) return;
    this.#cards = cards === undefined ? undefined : [...cards].sort((a, b) => Number(b.default) - Number(a.default));
  }

  async #readPayments(): Promise<void> {
    const n = this.#latest.ask();
    const payments = await this.ports.backend.payments().catch(() => undefined);
    if (!this.#latest.take("payments", n)) return;
    this.#payments = payments;
    this.#paymentsAt = n;
  }

  /** The cards and payments again after a move; the terms do not move. A payment's answer is the window's to settle, for its opening. */
  async reread(): Promise<void> {
    await Promise.all([this.readCards(), this.#readPayments()]);
  }

  draw(page: BillingPage | undefined, w: Writer): readonly Child[] {
    const reads = this.ports.reads();
    if (reads === undefined) return [];
    const money = reads.money;
    // Where the platform takes no payment, 账单 is the membership and the balance, with no way to pay.
    if (!this.#offers) return this.#billing(reads, money, w);
    if (page === "top-up") return this.#topUp(reads, money, w);
    if (page === "subscribe" && money !== undefined && priced(money)) return this.#plan(reads, money, w);
    return this.#billing(reads, money, w);
  }

  /** A move to another page or section meets 账单 as an opening does, short of the reads: no answer, no pick, the record folded. */
  forget(): void {
    this.#said = undefined;
    this.#paysOpen = false;
    this.#paysReading = undefined;
    this.#pick = undefined;
    this.#other = "";
    this.#otherBad = false;
    this.#topUpWay = undefined;
  }

  /** The pages the account is offered: none where it pays nothing here, its balance is unread or a membership is starting; 充值 alone for a member or a charge being tried again. */
  offered(): readonly BillingPage[] {
    const reads = this.ports.reads(), money = reads?.money;
    if (!this.#offers || money === undefined || this.ports.paying.starting) return [];
    return money.state === "member" || reads?.subscription?.status === "retrying" ? ["top-up"] : ["top-up", "subscribe"];
  }

  // ---- what the pages share ----

  get #offers(): boolean { return this.ports.features().checkout; }

  #answered(what: Said["what"], at: string): HTMLElement | undefined {
    // A move that failed asks the seller to try again: it is said in ink, and may wrap under its control.
    return this.#said?.what === what && this.#said.at === at ? h("span", { class: what === "moveFailed" ? "sw-said asks" : "sw-said", role: "status" }, this.ports.say(`sw.${what}`)) : undefined;
  }
  /**
   * A move of the account's billing: the account is read again, and the row it was made from answers. A move that fails says so beside
   * the button pressed, which keeps the keyboard.
   */
  async #move(run: () => Promise<void>, said: Said | undefined, key: string, pressed = key): Promise<void> {
    // One move at a time: until it answers, a press of any of the renewal's controls is no second move.
    if (this.#moving) return;
    this.#moving = true;
    // A move submitted goes through after a close, and its answer is said where it arrives. The lock is the move's own.
    // The pressed control turns until the move answers, drawn so by every draw between.
    await this.#waits.run(`move ${pressed}`, async () => {
      try {
        await run();
        this.#said = said;
        await this.ports.reread();
      } catch {
        this.#moving = false;
        this.#said = { what: "moveFailed", at: pressed };
        this.ports.redraw(pressed);
        return;
      }
      this.#moving = false;
      this.ports.redraw(key);
    }, this.ports.home().querySelector<HTMLElement>(`[data-key='${pressed}']`) ?? undefined);
  }
  /**
   * A move asked in a step that waits on it, 取消订阅's: true once the platform took it and the account is read again; the
   * step's key turns until then, and a failure is said in the step.
   */
  async #moved(run: () => Promise<void>, said: Said): Promise<boolean> {
    if (this.#moving) return false;
    this.#moving = true;
    try { await run(); this.#said = said; await this.ports.reread(); return true; } catch { return false; } finally { this.#moving = false; }
  }
  #button(key: string, words: string, onclick: () => void, more: Readonly<Record<string, string>> = {}): HTMLButtonElement {
    return this.#waits.ring(`move ${key}`, h("button", { type: "button", class: "f-btn sw-btn", "data-key": key, onclick, ...more }, words));
  }
  #row({ mark, label, help, also, ctl, id, helpId, under, roomy, wide, plan }: {
    readonly mark?: HTMLElement; readonly label?: readonly Child[] | string | undefined; readonly help?: readonly Child[] | string | undefined; readonly also?: readonly Child[] | string | undefined;
    readonly ctl?: readonly Child[] | undefined; readonly id?: string; readonly helpId?: string; readonly under?: boolean; readonly roomy?: boolean; readonly wide?: readonly HTMLElement[]; readonly plan?: boolean;
  }): HTMLElement {
    const words = (value: readonly Child[] | string): readonly Child[] => (typeof value === "string" ? [value] : value);
    return h("li", { class: `sw-row${wide !== undefined && wide.length > 0 ? " stacked" : ""}${roomy === true ? " roomy" : ""}${under === true ? " under" : ""}${plan === true ? " sw-plan" : ""}` },
      h("div", { class: mark === undefined ? "sw-text" : "sw-text marked" }, mark, label !== undefined && h("p", { class: "sw-label", id }, ...words(label)), help !== undefined && h("p", { class: "sw-help quiet", id: helpId }, ...words(help)),
        also !== undefined && h("p", { class: "sw-help quiet" }, ...words(also))),
      ctl !== undefined && h("div", { class: "sw-ctl" }, ...ctl),
      wide !== undefined && wide.length > 0 && h("div", { class: "sw-wide" }, ...wide));
  }
  #group(title: keyof typeof GROUPS | undefined, rows: readonly Child[], action: readonly Child[] = [], level: "h3" | "h4" = "h3"): HTMLElement {
    const id = title === undefined ? undefined : `sw-g-${title}`;
    return h("section", { class: "sw-group", "aria-labelledby": id }, title !== undefined && h("div", { class: "sw-head" }, h(level, { id }, this.ports.say(GROUPS[title])), ...action),
      h("ul", { class: "sw-rows" }, ...rows));
  }
  #seg<T extends string>(name: string, label: string, options: readonly (readonly [T, string])[], held: T, pick: (value: T) => void): HTMLElement {
    return choice({ label, values: options.map(([value, words]) => ({ name: words, key: `${name}:${value}` })), held: options.findIndex(([value]) => value === held), take: (index) => pick(options[index]![0]) }).element;
  }
  #cardName(card: SavedCard): string { return this.ports.say("sw.methodCard", { brand: BRANDS[card.brand] ?? card.brand, last: card.last4 }); }
  #leads(reads: UsageReads, money: AccountMoney | undefined, w: Writer): readonly HTMLElement[] {
    const { say, paying } = this.ports;
    const lead = [...paying.lead(w, say), ...(money === undefined ? [] : leadsOf(reads, money, ownModel(reads) !== undefined, w, say, paying, this.ports.organization !== undefined))];
    return lead.length > 0 ? [h("div", { class: "sw-leads" }, ...lead)] : [];
  }
  #unread(): HTMLElement {
    const say = this.ports.say;
    return h("div", { class: "sw-top opens" }, h("p", { class: "quiet" }, say("sw.balance")), h("div", { class: "sw-top-line" }, h("p", { class: "sw-figure unread" }, say("sw.unread"))), h("p", { class: "sw-help quiet" }, say("sw.retry")));
  }
  /** The way to a membership, 订阅, for an account that never held one and for one whose membership has expired alike. */
  #offer(filled: boolean): HTMLElement {
    // Where the window has the plans page, 选择方案 opens it first, as Claude's Upgrade does: Pro and an organisation are still two things to
    // choose between; where it has none, 订阅 goes straight to the pay page.
    const plans = this.ports.plans;
    return this.#button("subscribe", this.ports.say(plans === undefined ? "sw.subscribe" : "sw.seePlans"), plans ?? (() => this.ports.go(`${this.ports.base}/billing/subscribe`)), { class: `f-btn sw-btn${filled ? " primary" : ""}` });
  }
  /** The one act while a failed charge is tried again: the card, in the card form, in place of the one that failed. */
  #cardButton(): readonly Child[] {
    return [this.#answered("methodUpdated", "card"), this.#button("card", this.ports.say("sw.updateCard"), () => this.#saveCard(true, "card"), { class: "f-btn primary sw-btn" })];
  }
  /** What the charge being tried again is: the sum and the month it pays for. */
  #retrySum(reads: UsageReads, w: Writer): readonly Child[] {
    const retry = reads.subscription!.retry!;
    return [this.ports.say("sw.retrySum", { price: w.money(retry.amount), span: w.daysBetween(retry.first_day, retry.last_day) })];
  }
  #pageHead(title: "sw.topUp" | "sw.subscribe", page: BillingPage, w: Writer, lead: readonly HTMLElement[] = []): readonly Child[] {
    const say = this.ports.say;
    return [h("p", { class: "sw-back" }, h("a", { href: `${this.ports.base}/billing`, "data-key": "back" }, `← ${say("sw.sec.billing")}`)),
      ...lead,
      h("div", { class: "sw-title-line" }, h("h3", { class: "sw-title", id: "sw-page-title" }, say(title)), page === "top-up" && termsLink(say, w, "sw.topUpRules", "top-ups")),
      this.ports.paying.unpaidOn(page) && h("p", { class: "sw-lead answer", role: "status" }, say("sw.backUnpaid"))];
  }
  /** The pay button, and beside it, before any money moves, the one line that says it is not refunded. */
  #payFoot(pay: HTMLElement, line: string): HTMLElement {
    return h("div", { class: "sw-foot" }, h("p", { class: "quiet sw-refund" }, line), pay);
  }

  // ---- 账单 ----

  #billing(reads: UsageReads, money: AccountMoney | undefined, w: Writer): readonly Child[] {
    const { say, paying } = this.ports;
    const offers = this.#offers;
    if (money === undefined) return [...this.#leads(reads, money, w), this.#unread(), ...(offers ? [...this.#methods(w), ...this.#pays(w)] : [])];
    const organization = this.ports.organization?.();
    if (organization !== undefined) return this.#seatsBilling(reads, money, organization.seats, organization.name, w);
    // A person's renewal is always priced; an answer without it reads as one not read.
    if (!priced(money)) return [...this.#leads(reads, money, w), this.#unread(), ...(offers ? [...this.#methods(w), ...this.#pays(w)] : [])];
    const status = reads.subscription?.status;
    const member = money.state === "member", live = member && status === "active", cancelling = member && status === "cancelling";
    const retrying = money.state === "free" && status === "retrying" && reads.subscription?.retry !== undefined;
    const price = w.money(money.renewal.price);
    // A period nothing renews prints its last day; one a card renews prints the day it renews, which is also the day a cancel ends it.
    const day = member && money.member !== undefined ? w.dayName(money.member.last_day) : "";
    const next = member && money.member !== undefined ? w.dayName(money.member.renews_on) : "";
    const warned = !paying.waiting && (money.warning.low || reads.me?.balance?.can_open === false);
    const road = roadSay(w.language);
    // Under the plan's name, what it gives where it is not held: a trial's Pro, and for an account without Pro the two things any account can do.
    const ticks = (keys: readonly Parameters<typeof road>[0][]): HTMLElement => h("ul", { class: "bl-ticks", role: "list" }, ...keys.map((key) => h("li", {}, tickMark(), h("span", {}, road(key)))));
    const said = (...at: readonly string[]): HTMLElement | undefined => at.map((one) => this.#answered("moveFailed", one) ?? this.#answered("cancelled", one) ?? this.#answered("resumed", one)).find((one) => one !== undefined);
    // A membership paid for and yet to start is not offered again, and has no key. While a charge is tried again the one act is the card.
    const top = paying.starting ? this.#top("pro", say(money.state === "trial" ? "sw.plan.trial" : "sw.plan.starting"), [money.state === "trial" ? say("sw.plan.trialStarting") : undefined])
      : money.state === "trial" ? this.#top("pro", say("sw.plan.trial"), [reads.me?.balance?.can_open === false ? say("sw.plan.trialFloor") : undefined], offers ? [this.#offer(warned)] : [])
      : retrying ? this.#top("pro", say("sw.plan.retrying"), [say("sw.retryLine", { day: w.dayName(reads.subscription!.retry!.on) }), this.#retrySum(reads, w)], offers ? this.#cardButton() : [])
      : money.state === "free" ? this.#top("pro", say("sw.plan.none"), [], offers ? [said("subscribe"), this.#offer(true)] : [])
      : this.#top("pro", say("sw.plan.on"), [live ? [say("sw.renewsOn"), "\u00a0", next] : cancelling ? undefined : say("sw.plan.ends", { day })], this.#adjust(reads, offers));
    const list = paying.starting || member || retrying ? undefined : money.state === "trial" ? ticks(PRO_LIST) : ticks(ANY_LIST);
    // Cancelled and still running: the last day, what coming back costs, and the way back.
    const strip = cancelling && offers ? this.#strip(say("sw.plan.ends", { day }), say("sw.plan.resumeHelp", { price })) : undefined;
    // 取消: the way to end a card's renewal, or the tries of a failed charge. Gone while cancelled, since the strip holds the way back.
    const cancel = offers && (live || retrying) ? this.#cancelGroup(() => this.#ask(money, w, "cancel")) : undefined;
    // A free account's plan line, 未订阅, is all r5 draws over it: the lapsed and trial-over leads are not drawn on 账单.
    return [...this.#leads(reads, money.state === "free" ? undefined : money, w), top, strip, list, this.#purse(money, w, member && offers, warned), ...(offers ? [...this.#methods(w), ...this.#pays(w)] : []), cancel];
  }

  /** The plan at 账单's head, as Claude's: its mark, its name, its lines, and its one key. */
  #top(mark: "pro" | "org", name: string | readonly Child[], lines: readonly (readonly Child[] | string | undefined)[], key: readonly Child[] = []): HTMLElement {
    const shown = lines.filter((one): one is readonly Child[] | string => one !== undefined);
    const keys = key.filter((one) => one !== undefined && one !== false);
    return h("div", { class: "bl-top" }, planMark(mark, "bl-icon"),
      h("div", { class: "bl-words" }, h("p", { class: "bl-name" }, ...(typeof name === "string" ? [name] : name)), ...shown.map((one) => h("p", { class: "bl-sub" }, ...(typeof one === "string" ? [one] : one)))),
      keys.length > 0 ? h("div", { class: "sw-ctl" }, ...keys) : h("span"));
  }
  /** 调整 is a person's, where the page has the plans page: in an organisation's session the money read is the organisation's. */
  #adjust(reads: UsageReads, offers: boolean): readonly Child[] {
    const plans = this.ports.plans;
    return plans === undefined || !offers || reads.me?.organization !== undefined ? [] : [this.#button("plans", this.ports.say("sw.plan.adjust"), plans)];
  }
  /** The strip a cancelled renewal leaves under the plan until its period ends: the last day, what coming back costs, and the way back. */
  #strip(ends: string, help: string | undefined): HTMLElement {
    const say = this.ports.say;
    return h("div", { class: "bl-strip", role: "group", "aria-label": ends },
      h("div", { class: "bl-strip-words" }, h("p", {}, ends), help !== undefined && h("p", { class: "bl-strip-help" }, help)),
      h("div", { class: "sw-ctl" }, this.#answered("moveFailed", "resume") ?? this.#answered("cancelled", "resume"),
        this.#button("resume", say("sw.resume"), () => { void this.#move(() => this.ports.backend.resumeRenewal(), { what: "resumed", at: "cancel" }, "cancel", "resume"); })));
  }
  /** 余额, a group of its own after the plan: the figure, what the account owes beside it, and 充值 on its head where a member may top up. */
  #purse(money: AccountMoney, w: Writer, topUp: boolean, warned: boolean): HTMLElement {
    const say = this.ports.say;
    return h("section", { class: "sw-group bl-balance", "aria-labelledby": "sw-g-balance" },
      h("div", { class: "sw-head" }, h("h3", { id: "sw-g-balance" }, say("sw.balance")),
        topUp && this.#button("topUp", say("sw.topUp"), () => this.ports.go(`${this.ports.base}/billing/top-up`), { class: `f-btn sw-btn${warned ? " primary" : ""}` })),
      h("ul", { class: "sw-rows" }, h("li", { class: "sw-row" }, h("div", { class: "sw-text" }, h("p", { class: "sw-figure month" }, amount(money.figure, w)),
        money.debt > 0 && h("p", { class: "sw-help quiet" }, ...around(say, "sw.debtHelp", "amount", amount(money.debt, w)))))));
  }
  /** 取消, last: one row, 取消订阅, and its key. */
  #cancelGroup(ask: () => void): HTMLElement {
    const say = this.ports.say;
    return this.#group("cancel", [this.#row({ label: say("sw.plan.cancel"), under: true,
      ctl: [this.#answered("moveFailed", "cancel") ?? this.#answered("resumed", "cancel"), this.#button("cancel", say("sw.plan.cancelKey"), ask)] })]);
  }

  /**
   * An organization's 账单, as the seats sheet draws it: its seats in Pro's place, renewed by card alone; and 取消 that names what the
   * members lose. 充值 stands while seats are held, and a failed charge's one act is the card.
   */
  #seatsBilling(reads: UsageReads, money: AccountMoney, seats: Seats | undefined, name: string | undefined, w: Writer): readonly Child[] {
    const say = this.ports.say;
    const offers = this.#offers;
    // `/me`'s seat state alone says a retry: its sum and its period are the subscription's detail where that answer is the same retry,
    // and left out where not; an earlier retry answer turns no other state into one.
    const retrying = seats?.state === "retrying";
    const detail = retrying && reads.subscription?.status === "retrying" ? reads.subscription.retry : undefined;
    const nextTry = detail?.on ?? seats?.on;
    const warned = !this.ports.paying.waiting && (money.warning.low || reads.me?.balance?.can_open === false);
    const n = seats?.thisPeriod;
    const price = money.renewal.price === undefined ? undefined : w.money(money.renewal.price);
    const renews = money.member === undefined ? undefined : w.dayName(money.member.renews_on);
    const top = retrying ? this.#top("org", say("sw.plan.retrying"), [nextTry === undefined ? undefined : say("sw.retryLine", { day: w.dayName(nextTry) }),
      detail === undefined ? undefined : [say("bill.retrySum", { price: w.money(detail.amount), span: w.daysBetween(detail.first_day, detail.last_day) })]], offers ? this.#cardButton() : [])
      // No paid seat: 购买席位 is the one key.
      : seats?.state === "none" ? this.#top("org", say("orgs.noSeats"), [say("seats.noneHelp")], offers ? [this.#button("seats", say("seats.buy"), () => this.ports.seats?.ask(w, "seats"), { class: "f-btn primary sw-btn" })] : [])
      // Seats held whose count the vendor did not give are not said to be none.
      : n === undefined ? this.#top("org", say("sw.unread"), [])
      // A cut asked for stands in the plan's name as a size change does, the count in force quiet, an arrow, the count
      // from the renewal; 续费日 under it is the day the cut takes.
      : seats?.state === "cut_pending" && seats.nextPeriod !== undefined ? this.#top("org", [h("span", { class: "unseen" }, `${say("cz.current")} `), h("span", { class: "cz-was" }, say("seats.planRow", { n: String(n) })),
        h("span", { class: "cz-arrow", "aria-hidden": "true" }, " → "), h("span", { class: "unseen" }, `${say("cz.new")} `), h("span", { class: "cz-will" }, say("seats.planRow", { n: String(seats.nextPeriod.seats) }))],
        [renews === undefined ? undefined : [say("sw.renewsOn"), "\u00a0", renews]])
      : this.#top("org", say("seats.planRow", { n: String(n) }), [seats?.state === "cancelling" || renews === undefined ? undefined : [say("sw.renewsOn"), "\u00a0", renews]]);
    const strip = offers && seats?.state === "cancelling" && seats.on !== undefined ? this.#strip(say("sw.plan.ends", { day: w.dayName(seats.on) }), price === undefined ? undefined : say("sw.plan.resumeHelp", { price })) : undefined;
    // The sentence that names the day the seats end and the organisation is not drawn with either missing.
    const last = money.member === undefined ? undefined : w.dayName(money.member.last_day);
    const ends = (): readonly Child[] => (last === undefined || name === undefined ? [] : [say("bill.endWhat", { day: last, org: name })]);
    const cancel = (): void => {
      if (this.#moving) return;
      confirmStep(this.ports.home(), say, { ask: say("sw.plan.cancel"), what: retrying ? [say("bill.cancelRetryWhat")] : ends(), mark: planMark("org", "bl-dlg-mark"),
        yes: say("sw.plan.cancel"), back: () => this.ports.redraw("cancel"),
        // 取消订阅 turns in the step until the platform answers.
        wait: () => this.#moved(() => this.ports.backend.cancelRenewal(), { what: "cancelled", at: "resume" }),
        then: () => this.ports.redraw(retrying ? "cancel" : "resume") });
    };
    const held = seats?.state !== "none" && seats?.state !== "cancelling" && (n !== undefined || retrying);
    return [...(this.ports.seats?.lead(w) ?? []), ...this.#leads(reads, money, w), top, strip,
      this.#purse(money, w, offers && seats?.state !== "none" && !retrying, warned), ...(offers ? [...this.#methods(w), ...this.#pays(w)] : []), offers && held ? this.#cancelGroup(cancel) : undefined];
  }

  /** 付款方式: the cards the provider keeps, the default first, each its network's mark, four dots and its last digits, read as its words. 更新 and 添加付款方式 open the card form; an added card becomes the default. */
  #methods(w: Writer): readonly Child[] {
    const say = this.ports.say;
    const cards = this.#cards;
    if (cards === undefined) return [];
    const row = (card: SavedCard, at: number): HTMLElement => this.#row({ mark: cardMark(card.brand), label: [...cardNumber(card.last4, this.#cardName(card)), ...(card.default ? ["\u00a0", h("span", { class: "pl-tag" }, say("sw.methodDefault"))] : [])],
      help: say("sw.methodEnds", { day: w.monthName(card.exp_year, card.exp_month) }),
      ctl: at === 0 ? [this.#answered("methodUpdated", "method-update"), this.#button("method-update", say("sw.methodUpdate"), () => this.#saveCard(true, "method-update"), { "aria-label": say("sw.methodUpdateName", { card: this.#cardName(card) }) })] : undefined });
    // No card kept, no 付款方式: a card is asked for where it pays.
    if (cards.length === 0) return [];
    return [this.#group("method", cards.map(row), [this.#answered("methodAdded", "method-add"), this.#button("method-add", say("sw.methodAdd"), () => this.#saveCard(false, "method-add"))])];
  }

  /** 付款记录: each payment the ledger was credited for, newest first, as Claude's table: the day, what it paid for, the sum, and its receipt, the one place a seller leaves our pages. */
  #pays(w: Writer): readonly Child[] {
    const say = this.ports.say;
    const paid = this.#payments?.payments ?? [];
    if (this.#payments !== undefined) keepRows("payments", Math.min(paid.length, SHOWN));
    // Payments that could not be read are not none: the group stands and says so, as the window's other unread parts do.
    if (this.#payments === undefined) return [h("section", { class: "sw-group", "aria-labelledby": "sw-g-pays" }, h("div", { class: "sw-head" }, h("h3", { id: "sw-g-pays" }, say("sw.g.pays"))),
      h("p", { class: "sw-help", role: "status" }, say("sw.unread")), h("p", { class: "quiet" }, say("sw.retry")))];
    if (paid.length === 0) return [];
    const shown = this.#paysOpen ? paid : paid.slice(0, SHOWN);
    const total = this.#payments?.total ?? paid.length;
    const what = (one: Payments["payments"][number]): readonly Child[] => [say(one.kind === "top_up" ? "sw.entry.top_up" : one.kind === "seats" ? "bill.fee" : "sw.plan.on"),
      ...(one.debt_repaid > 0 ? [" · ", say("sw.entryOwed", { owed: w.money(one.debt_repaid) })] : [])];
    // A period's invoice is a file to keep, the vendor's own address with `download`; any other payment's receipt is the vendor's page.
    // Not tried against the vendor: a browser may open a file from another site whatever `download` says, and an address past its days
    // opens the vendor's own page.
    const link = (one: Payments["payments"][number], at: number): Child => one.pdf !== undefined
      ? h("a", { class: "sw-link meta", href: one.pdf, download: "", "data-key": `receipt:${at}`, "aria-label": say("sw.invoicePdfName", { day: w.dayName(one.on) }) }, say("sw.invoicePdf"))
      : one.receipt !== undefined && h("a", { class: "sw-link meta", href: one.receipt, target: "_blank", rel: "noopener noreferrer", "data-key": `receipt:${at}`, "aria-label": `${say("sw.receiptName", { day: w.dayName(one.on) })}${say("sw.newTab")}` },
        say("sw.receipt"), h("span", { "aria-hidden": "true" }, " ↗"));
    return [h("section", { class: "sw-group", "aria-labelledby": "sw-g-pays" },
      h("div", { class: "sw-head" }, h("h3", { id: "sw-g-pays" }, say("sw.g.pays"))),
      h("div", { class: "bl-table-box" }, h("table", { class: "bl-table" },
        h("thead", {}, h("tr", {}, h("th", { scope: "col" }, say("inv.date")), h("td", {}), h("th", { scope: "col", class: "bl-num" }, say("sw.total")), h("td", {}))),
        h("tbody", {}, ...shown.map((one, at) => h("tr", {}, h("td", {}, w.dayName(one.on)), h("td", {}, ...what(one)), h("td", { class: "bl-num" }, w.money(one.amount)), h("td", { class: "bl-view" }, link(one, at))))))),
      total > SHOWN && h("p", { class: "sw-more quiet" }, this.#unfolding(h("button", { type: "button", class: "sw-link", "data-key": "pays-more", "aria-expanded": String(this.#paysOpen),
        "aria-describedby": this.#paysReading === "failed" ? "sw-pays-unread" : undefined,
        onclick: () => { void this.#unfold(); } }, this.#paysOpen ? say("sw.showLess") : say("sw.seeAll", { n: total })))),
      this.#paysReading === "failed" && h("p", { class: "sw-help", id: "sw-pays-unread", role: "status" }, say("sw.unread")))];
  }

  /** 查看全部 turns while the payments it unfolds are read. */
  #unfolding(button: HTMLElement): HTMLElement {
    ringed(button, this.#paysReading === "reading");
    return button;
  }

  /** 查看全部 unfolds every payment there is: the pages the platform has not yet served are read first, and the list says so if they cannot be. */
  async #unfold(): Promise<void> {
    if (this.#paysReading === "reading") return;
    if (this.#paysOpen) { this.#paysOpen = false; this.ports.redraw("pays-more", true); return; }
    let payments = this.#payments;
    const n = this.#paymentsAt;
    if (payments?.more === true) { this.#paysReading = "reading"; this.ports.redraw("pays-more", true); }
    while (payments?.more === true && payments.next !== undefined) {
      const page = await this.ports.backend.payments(payments.next).catch(() => undefined);
      // A move or an opening since the press reads its own payments: these are dropped.
      if (this.#paysReading !== "reading") return;
      // A first page read since, the window's own read while a payment waits among them, is newer than the one these pages follow:
      // they are dropped, a failure among them, and the unfolding starts again from it.
      if (!this.#latest.take("payments", n)) { this.#paysReading = undefined; return this.#unfold(); }
      if (page === undefined) { this.#paysReading = "failed"; this.ports.redraw("pays-more", true); return; }
      payments = { ...page, payments: [...payments.payments, ...page.payments] };
    }
    this.#payments = payments;
    this.#paysReading = undefined;
    this.#paysOpen = true;
    this.ports.redraw("pays-more", true);
  }

  /**
   * The step that asks before a card's renewal is cancelled, or the tries of a failed charge end. A renewing Pro's cancel asks why
   * first, over the page as it was: every way out of that step goes on to the cancel, and its answer is sent once the cancel is done.
   */
  #ask(money: Priced, w: Writer, from: string): void {
    if (this.#moving) return;
    const { say, backend } = this.ports;
    // A sentence that says Pro ends prints its last paid day, as the strip after the cancel does; only 续费日 prints the day it renews.
    const day = money.member === undefined ? "" : w.dayName(money.member.last_day);
    const retrying = money.state === "free";
    confirmStep(this.ports.home(), say, {
      ask: say("sw.plan.cancel"), what: retrying ? [say("sw.cancelRetryWhat")] : [say("sw.endWhat", { day })], mark: planMark("pro", "bl-dlg-mark"),
      yes: say("sw.plan.cancel"), back: () => this.ports.redraw(from),
      then: () => {
        const cancel = (after?: () => void): void => {
          void this.#move(() => backend.cancelRenewal(), { what: "cancelled", at: retrying ? "subscribe" : "resume" }, retrying ? "subscribe" : "resume", from)
            .then(() => { if (this.#said?.what === "cancelled") after?.(); });
        };
        if (retrying) cancel(); else this.#why(cancel);
      },
    });
  }

  /**
   * Why the seller cancels, asked before the cancel: one of seven reasons and a note, every part of it optional. 跳过, 提交, × and Escape
   * each go on to the cancel; 提交 has what was given sent once the cancel is done, its answer not waited on or said.
   */
  #why(cancel: (after?: () => void) => void): void {
    const { say, backend } = this.ports;
    const reasons = WHYS.map((why, at) => h("label", { class: "f-pick" }, h("input", { type: "radio", name: "bl-why", value: why, "data-key": `why:${why}` }), say(`why.r${at + 1}` as "why.r1")));
    const more = h("textarea", { rows: "3", maxlength: String(MORE_MOST), "data-key": "why-more" });
    let send = false;
    const shut = (sending: boolean): void => { send = sending; box.close(); };
    const skip = h("button", { type: "button", class: "f-btn", "data-key": "why-skip", onclick: () => shut(false) }, say("dialog.skip"));
    const box = h("dialog", { class: "f-dialog bl-dlg bl-why", "aria-labelledby": "bl-why-title" },
      h("button", { type: "button", class: "f-icon bl-dlg-x", "data-key": "why-x", "aria-label": say("sw.closeSheet"), onclick: () => shut(false) }, closeMark()),
      h("h2", { id: "bl-why-title" }, say("why.title")),
      h("fieldset", { class: "bl-why-set", "aria-labelledby": "bl-why-title" }, ...reasons),
      h("label", { class: "bl-why-more" }, say("why.more"), more),
      h("div", { class: "f-acts" }, skip, h("button", { type: "button", class: "f-btn primary", "data-key": "why-submit", onclick: () => shut(true) }, say("ask.submit"))));
    const open = dialog(box, skip);
    // Escape and the dimmed page close it as 跳过 does.
    box.addEventListener("close", () => {
      const picked = reasons.map((one) => one.querySelector("input")!).find((one) => one.checked)?.value as Why | undefined;
      const words = more.value.trim();
      // One the window took out of the document as it closed is answered by nothing, as the cancel's own step is.
      const answered = box.isConnected;
      box.remove();
      if (!answered) return;
      // A note with no reason picked is the seller's own reason.
      cancel(send && (picked !== undefined || words !== "") ? () => { void backend.cancelReason(picked ?? "other", words === "" ? undefined : words).catch(() => undefined); } : undefined);
    });
    // Closed, the keyboard is back on 取消, which turns while the cancel goes, and the cancel takes it on to 恢复订阅.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : this.ports.home();
    this.ports.home().append(box);
    open(opener);
  }

  /** 更新银行卡 pressed on another section while a failed charge is tried again: the same card form, answered where it was pressed. */
  updateCard(from: string): void { this.#saveCard(true, from); }
  /**
   * 购买席位's second step (§六): 账单's card form, paying for `seats` seats. Over the card's choice stand today's sum and the next bill's,
   * both the provider's own total, and what a seat brings where its price is read; 返回 is the count again; the button is the sheet's
   * 确认并购买. Answered, the window reads the account again and `paid` is told the sum where the provider said paid, and nothing otherwise.
   */
  buySeats(seats: number, w: Writer, ask: { readonly price: number | undefined; readonly back: () => void; readonly paid: (units: number | undefined) => void }): void {
    const { say, backend } = this.ports;
    const saved = this.#cards?.find((card) => card.default) ?? this.#cards?.[0];
    let units: number | undefined;
    const sums = (total: PayForm["total"] | undefined): readonly Child[] => {
      if (total === undefined) return [];
      units = unitsOf(total);
      const sum = w.money(units);
      return [h("dl", { class: "st-sums" }, ...[[say("seats.dueToday"), sum], [say("seats.next"), say("seats.nextSum", { amount: sum })]].map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value)))),
        ask.price !== undefined && h("p", { class: "quiet st-help" }, say("hive.seats.brings", { amount: w.money(ask.price) }))];
    };
    const form = cardForm({ kind: "step", home: this.ports.home(), title: say("seats.buy"), back: ask.back, backWord: say("seats.back") }, say, (secret) => backend.payForm(secret), {
      secret: backend.payIn({ kind: "seats", seats }, "card"), pays: true, payWord: say("seats.confirm"), head: sums, agree: this.#agree(w, "organisations"), ...(saved === undefined ? {} : { saved, savedName: this.#cardName(saved) }),
      done: (answer) => {
        if (answer === "open") { ask.back(); return; }
        // Only the provider's paid is a payment: a card saved, or one it has not confirmed, is read again and said as the read finds it.
        void this.ports.reread().then(() => { ask.paid(answer === "paid" ? units ?? 0 : undefined); });
      },
    });
    form.classList.add("st-step");
  }
  /** 已更新 beside the control a card was replaced from, where that control is drawn by another pane. */
  cardSaid(at: string): HTMLElement | undefined { return this.#answered("methodUpdated", at); }

  /** 更新 and 添加付款方式, and the retrying card's 更新银行卡: the provider's form saves a card, and the row answers where it was pressed. */
  #saveCard(replace: boolean, from: string): void {
    const { say, backend } = this.ports;
    formStep(this.ports.home(), say, (secret) => backend.payForm(secret), {
      title: say(from === "method-add" ? "sw.methodAdd" : "sw.updateCard"), secret: backend.saveCard(replace), pays: false,
      back: () => this.ports.redraw(from),
      done: (answer) => { if (answer === "open") { this.ports.redraw(from); return; } void this.#move(async () => undefined, { what: from === "method-add" ? "methodAdded" : "methodUpdated", at: from }, from); },
    });
  }

  /** A payment in the provider's form: kept before it is confirmed, then answered on 账单, or, left open, on the page it was asked from. */
  #payIn(ask: CheckoutAsk, way: PayWay, paid: Paid, title: "sw.topUp" | "sw.subscribe", w: Writer, place?: FormPlace, agree?: readonly Child[]): void {
    const { say, backend, paying } = this.ports;
    const saved = way === "card" ? this.#cards?.find((card) => card.default) ?? this.#cards?.[0] : undefined;
    cardForm(place ?? { kind: "step", home: this.ports.home(), title: say(title), back: () => this.ports.redraw("pay") }, say, (secret) => backend.payForm(secret), {
      secret: backend.payIn(ask, way), pays: true, amount: { units: paid.units, money: w.money }, ...(saved === undefined ? {} : { saved, savedName: this.#cardName(saved) }), ...(agree === undefined ? {} : { agree, payWord: say(title) }),
      asking: (secret) => paying.asked(paid, secret),
      done: (answer) => {
        paying.answered(answer === "open" ? "unpaid" : "paid");
        if (answer === "open") { this.ports.redraw("pay"); return; }
        void this.ports.reread().then(() => { this.ports.go(`${this.ports.base}/billing`); });
      },
    });
  }

  // ---- 充值 ----

  #topUp(reads: UsageReads, money: AccountMoney | undefined, w: Writer): readonly Child[] {
    const { say, paying } = this.ports;
    const terms = this.#terms;
    if (money === undefined || terms === undefined) return [...this.#pageHead("sw.topUp", "top-up", w), this.#unread()];
    // Without a membership the page shows the way to one and no more; while a failed charge is tried again that way is the card.
    if (money.state !== "member") {
      const retry = reads.subscription?.status === "retrying" ? reads.subscription.retry : undefined;
      return [...this.#pageHead("sw.topUp", "top-up", w), this.#group(undefined, [retry !== undefined
        ? this.#row({ label: say("sw.topUpNeeds"), help: say("sw.retryLine", { day: w.dayName(retry.on) }), also: this.#retrySum(reads, w), ctl: this.#cardButton(), under: true })
        : this.#row({ label: say("sw.topUpNeeds"), ctl: [this.#offer(true)] })])];
    }
    const perDollar = terms.units_per_dollar, from = terms.top_up_from;
    const picks = PICKS.map((times) => from * times);
    const held = this.#pick ?? picks[0]!;
    const way = this.#topUpWay ?? (this.#cards !== undefined && this.#cards.length > 0 ? "card" : this.#payments?.payments.find((one) => one.way === "card" || one.way === "alipay")?.way as PayWay | undefined ?? "card");
    // What the button pays is read when it is pressed and as the amount is typed, not when the page was drawn.
    const current = (): number | undefined => (held === "other" ? this.#typed(this.#other, from, perDollar) : held);
    const payWords = (): string => { const units = current(); return units === undefined ? say("sw.topUpPayNone") : say("sw.topUpPay", { amount: w.money(units) }); };
    const pay = this.#button("pay", payWords(), () => {
      const units = current();
      if (units === undefined) { this.#otherBad = true; this.ports.redraw("other"); return; }
      this.#payIn({ kind: "top_up", dollars: units / perDollar }, way, { what: "topUp", units, page: "top-up" }, "sw.topUp", w);
    }, { class: "f-btn primary sw-btn" });
    const field = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", "aria-labelledby": "sw-other", "data-key": "other", value: this.#other });
    const word = h("span", { class: "sw-said", role: "status", id: "sw-other-said" });
    const answer = (): void => {
      word.classList.toggle("asks", this.#otherBad);
      word.textContent = this.#otherBad ? say("sw.pickBad", { from: w.money(from) }) : "";
      if (this.#otherBad) { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", "sw-other-said"); } else { field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); }
    };
    // The field is as wide as what is typed in it, a wide mark counting two, and never under three places.
    const fit = (): void => { field.style.width = `${Math.max(3, [...field.value].reduce((sum, mark) => sum + (mark.codePointAt(0)! > 0xff ? 2 : 1), 0))}ch`; };
    answer();
    fit();
    field.addEventListener("input", () => { this.#other = field.value; this.#otherBad = false; paying.clearUnpaid(); answer(); fit(); pay.textContent = payWords(); });
    field.addEventListener("change", () => { this.#otherBad = field.value.trim() !== "" && this.#typed(field.value, from, perDollar) === undefined; answer(); if (!this.#otherBad) this.ports.redraw("other"); });
    return [...this.#pageHead("sw.topUp", "top-up", w),
      this.#group(undefined, [
        this.#row({ label: say("sw.pick"), under: true, ctl: [this.#seg("pick", say("sw.pick"), [...picks.map((units) => [String(units), w.money(units)] as const), ["other", say("sw.pickOther")] as const], String(held),
          (value) => { this.#pick = value === "other" ? "other" : Number(value); this.#otherBad = false; paying.clearUnpaid(); this.ports.redraw(`pick:${value}`); })] }),
        held === "other" && this.#row({ label: say("sw.pickTyped"), id: "sw-other", ctl: [word, h("span", { class: "sw-amount" }, h("span", { "aria-hidden": "true" }, "$"), field)] }),
        this.#row({ label: say("sw.payWay"), ctl: [this.#seg("way", say("sw.payWay"), (["alipay", "card"] as const).map((one) => [one, say(`sw.pay.${one}`)] as const), way,
          (value) => { this.#topUpWay = value; paying.clearUnpaid(); this.ports.redraw(`way:${value}`); })] }),
        // Money told where it moves before the button: what a debt takes of it.
        money.debt > 0 && this.#row({ label: say("sw.topUpOwed"), help: say("sw.topUpOwedHelp"), ctl: [amount(money.debt, w, "sw-amount-cell")] }),
      ]),
      this.#payFoot(pay, say("sw.topUpNoRefund"))];
  }

  /** What a typed top-up is read as: whole dollars, digits of either width, from the least a top-up may be; undefined where it is not one. */
  #typed(typed: string, from: number, perDollar: number): number | undefined {
    const clean = typed.trim().replace(/[０-９]/g, (digit) => String(digit.charCodeAt(0) - 0xFF10)).replace(/[．。]/g, ".").replace(/[$＄,，\s]/g, "");
    if (!/^\d{1,7}(\.0{1,2})?$/.test(clean)) return undefined;
    const units = Math.round(Number(clean)) * perDollar;
    return units >= from ? units : undefined;
  }

  // ---- 订阅 ----

  /**
   * 订阅's rows and what a press pays: the parts the pane draws, and the road's card draws the same. Pro is a card's monthly subscription,
   * so there is nothing to choose.
   */
  /** The agreement a card charged each month is paid under, the seller ticking it; its terms, Pro's or the organisations', the link inside it. */
  #agree(w: Writer, part: "pro" | "organisations"): readonly Child[] {
    const [before, after] = this.ports.say("sw.agree").split("{terms}");
    return [before, termsLink(this.ports.say, w, "sw.agreeTerms", part, "terms"), after];
  }

  #planForm(money: Priced, w: Writer) {
    const { say } = this.ports;
    const priceUnits = money.renewal.price, price = w.money(priceUnits);
    const value = (words: string): HTMLElement => h("span", { class: "sw-value" }, words);
    const renewsDay = parts(money.next_period.renews_on)[2];
    const rows = this.#group(undefined, [
      this.#row({ label: say("sw.payWay"), ctl: [value(say("sw.pay.card"))] }),
      this.#row({ label: say("sw.renewsOn"), ctl: [value(say("sw.renewsOnDay", { d: w.comma === "，" ? String(renewsDay) : ordinal(renewsDay) }))] }),
      this.#row({ label: say("sw.cardToday", { price }) }),
      money.debt > 0 && this.#row({ label: say("sw.topUpOwed"), help: say("sw.planOwedHelp"), ctl: [amount(money.debt, w, "sw-amount-cell")] }),
    ]);
    const paid: Paid = { what: "plan", units: priceUnits, page: "subscribe" };
    const agree = this.#agree(w, "pro");
    const payIn = (place?: FormPlace): void => this.#payIn({ kind: "subscription" }, "card", paid, "sw.subscribe", w, place, agree);
    return { price, rows, payIn } as const;
  }

  #plan(reads: UsageReads, money: Priced, w: Writer): readonly Child[] {
    const { say } = this.ports;
    const { price, rows, payIn } = this.#planForm(money, w);
    const payButton = this.#button("pay", say("sw.planPay", { amount: price }), () => payIn(), { class: "f-btn primary sw-btn" });
    // Only a free account's reason leads 订阅: lapsed, failed, trial over or turned away; no warning about the balance.
    const stop = money.state === "free" ? leadsOf(reads, money, false, w, say, this.ports.paying) : [];
    const terms = this.#terms;
    return [...this.#pageHead("sw.subscribe", "subscribe", w, stop),
      h("div", { class: "sw-top" }, h("p", { class: "quiet" }, say("sw.planEach")), h("div", { class: "sw-top-line" }, h("p", { class: "sw-figure" }, price))),
      rows,
      this.#payFoot(payButton, say("sw.planNoRefund")),
      // What the price brings stands under the way to pay it, so the button and every sentence about the charge are on the first screen.
      this.#group("brings", [
        this.#row({ label: say("sw.planUse"), help: say("sw.planUseHelp") }),
        this.#row({ label: say("sw.planCredit", { amount: price }) }),
        this.#row({ label: say("sw.planTopUp") }),
        terms !== undefined && this.#row({ label: say("sw.planInvite"), help: say("sw.planInviteHelp", { n: terms.friends, gift: w.money(terms.trial.invited), days: terms.reward_window_days, reward: w.money(terms.reward) }) }),
      ], [], "h4")];
  }

  /**
   * 订阅's form in a card of another page, the road's: the same rows, and the provider's form standing in the card where the
   * pane has the button that opens it over the window. Paid, the window is sent to 账单 as from the pane; the page that holds the card
   * reads that as its own way on.
   */
  planCard(w: Writer, pressing: (on: boolean) => void): { readonly method: HTMLElement; readonly order: HTMLElement } | undefined {
    const money = this.ports.reads()?.money;
    if (money === undefined || !priced(money)) return undefined;
    const { say, paying } = this.ports;
    const { price, payIn } = this.#planForm(money, w);
    const host = h("div", { class: "sw-card-in road-pay" });
    payIn({ kind: "card", host, pressing });
    // Claude's order card: Pro is one thing at one price, so the total is what the card is charged, and a debt, which the credit pays as it lands, is no part of it. The agreement and the press stand in it, moved
    // out of the form the same nodes; the provider's fields stay in their box, which is never moved.
    const sum = (label: string, units: string, cls = "road-sumline"): HTMLElement => h("div", { class: cls }, h("span", {}, label), h("span", { class: "road-sum" }, units));
    const info = svg("svg", { class: "cfg-info", viewBox: "0 0 16 16", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round" },
      ...["M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5Z", "M8 7.25v4", "M8 4.9v.1"].map((d) => svg("path", { d })));
    return {
      method: host,
      order: h("aside", { class: "road-box cfg-order road-pay", "aria-labelledby": "cfg-order-title" },
        h("h2", { class: "cfg-order-title", id: "cfg-order-title" }, say("sw.plan.on")),
        money.debt > 0 && sum(say("sw.topUpOwed"), w.money(money.debt)),
        sum(roadSay(w.language)("hive.order.total"), w.money(money.renewal.price), "road-sumline road-total"),
        h("div", { class: "cfg-note" }, info, h("p", {}, say("sw.plan.card", { next: w.dayName(money.next_period.renews_on), price }))),
        paying.unpaidOn("subscribe") && h("p", { class: "sw-lead answer", role: "status" }, say("sw.backUnpaid")),
        host.querySelector<HTMLElement>(".cfg-agree") ?? undefined, host.querySelector<HTMLElement>(".pl-card-acts") ?? undefined,
        h("p", { class: "road-fine sw-refund" }, say("sw.planNoRefund"))),
    };
  }
}

const ordinal = (d: number): string => `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;
