import { priced, type AccountMoney, type Backend, type CheckoutAsk, type ExtraUsage, type Features, type PayForm, type Payments, type PayWay, type Priced, type Retry, type SavedCard, type Seats, type Terms, type UnpaidExtra } from "./backend.js";
import { h, type Child } from "./dom.js";
import { Latest } from "./latest.js";
import { dialog } from "./forms.js";
import { keepRows, ringed, Waits } from "./waiting.js";
import { cardForm, closeMark, confirmStep, formStep, orderNote, unitsOf, type FormPlace } from "./pay-step.js";
import { cardMark, cardNumber, cardWords } from "./card-marks.js";
import { planMark, tickMark } from "./plan-marks.js";
import { ANY_LIST, PRO_LIST, roadSay } from "./road-words.js";
import { MORE_MOST, WHYS, type Why } from "../shared/cancel-why.js";
import type { Paid, Paying } from "./paying.js";
import { parts, type Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { amount, leadsOf, termsLink, type UsageReads } from "./usage-page.js";

export const BILLING_PAGES = ["subscribe"] as const;
export type BillingPage = (typeof BILLING_PAGES)[number];
/** What 账单 and its pages ask of the platform. */
export type BillingBackend = Pick<Backend, "accountMoney" | "cards" | "payments" | "payIn" | "payForm" | "saveCard" | "cardPaid" | "cancelRenewal" | "resumeRenewal" | "cancelReason" | "confirmCharge" | "seatsPrice">;
export type BillingPorts = {
  readonly backend: BillingBackend; readonly say: Say; readonly paying: Paying; readonly features: () => Features;
  /** What this opening read of the account, shared with 用量. */
  readonly reads: () => UsageReads | undefined;
  /** Reads the account again after a move, keeping where the seller is. */
  readonly reread: () => Promise<void>;
  /** Whether cx may go on changed here: the page behind, where one stands, reads the account again, and lets it go on where it may. */
  readonly settled?: () => void;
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

const GROUPS = { method: "sw.g.method", cancel: "sw.g.cancel", brings: "sw.planBrings" } as const;
type Said = { readonly what: "methodUpdated" | "methodAdded" | "resumed" | "cancelled" | "moveFailed"; readonly at: string };

/**
 * 账单, and the page before a payment, 订阅: the membership and what the card is charged next, a charge that did not go through, the cards
 * the provider keeps, the payments, and the way to end a renewal. The balance and what goes past it are 用量's. A card is paid in the
 * provider's form over the window. Every figure is a field the platform served at this opening, or the provider's total for a session.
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
    // Where the platform takes no payment, 账单 is the membership, with no way to pay.
    if (!this.#offers) return this.#billing(reads, money, w);
    if (page === "subscribe" && money !== undefined && priced(money)) return this.#plan(reads, money, w);
    return this.#billing(reads, money, w);
  }

  /** A move to another page or section meets 账单 as an opening does, short of the reads: no answer, no pick, the record folded. */
  forget(): void {
    this.#said = undefined;
    this.#paysOpen = false;
    this.#paysReading = undefined;
  }

  /** The pages the account is offered: none where it pays nothing here, its balance is unread, a membership is starting or held, or its charge is being tried again. */
  offered(): readonly BillingPage[] {
    const reads = this.ports.reads(), money = reads?.money;
    if (!this.#offers || money === undefined || this.ports.paying.starting) return [];
    return money.state === "member" || reads?.subscription?.status === "retrying" ? [] : ["subscribe"];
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
  #cardName(card: SavedCard): string { return cardWords(this.ports.say, card); }
  /** What leads 账单: a payment's answer, and an organization's seats whose renewal the card did not pay. */
  #leads(reads: UsageReads, money: AccountMoney | undefined, w: Writer): readonly HTMLElement[] {
    const { say, paying } = this.ports;
    const lead = [...paying.lead(w, say), ...(money === undefined || this.ports.organization === undefined ? [] : leadsOf(reads, money, w, say, paying, true))];
    return lead.length > 0 ? [h("div", { class: "sw-leads" }, ...lead)] : [];
  }
  /** The plan's place where the account could not be read. */
  #unread(): HTMLElement { return this.#top(this.ports.organization === undefined ? "pro" : "org", this.ports.say("sw.unread"), [this.ports.say("sw.retry")]); }
  /** The way to a membership, 订阅, for an account that never held one and for one whose membership has expired alike. */
  #offer(filled: boolean): HTMLElement {
    // Where the window has the plans page, 选择方案 opens it first, as Claude's Upgrade does: Pro and an organisation are still two things to
    // choose between; where it has none, 订阅 goes straight to the pay page.
    const plans = this.ports.plans;
    return this.#button("subscribe", this.ports.say(plans === undefined ? "sw.subscribe" : "sw.seePlans"), plans ?? (() => this.ports.go(`${this.ports.base}/billing/subscribe`)), { class: `f-btn sw-btn${filled ? " primary" : ""}` });
  }
  /** The one act while a failed charge is tried again: the card, in the card form, in place of the one that failed. */
  #cardButton(w: Writer): readonly Child[] {
    return [this.#answered("methodUpdated", "card"), this.#button("card", this.ports.say("sw.updateCard"), () => this.#saveCard(true, "card", w), { class: "f-btn primary sw-btn" })];
  }
  /** The acts on a charge the bank wants confirmed: the bank's own step, and beside it, once that was left, the card. */
  #bankKeys(w: Writer): readonly Child[] {
    const say = this.ports.say;
    return [this.#answered("moveFailed", "confirm"), this.ports.paying.bank === "left" && this.#button("card", say("sw.updateCard"), () => this.#saveCard(true, "card", w)),
      this.#button("confirm", say("xu.confirmGo"), () => { void this.confirm("confirm", "method-update"); }, { class: "f-btn primary sw-btn" })];
  }
  /** What stands under such a charge: that nothing has left the card yet, and what waits for it; once the bank's step was left, that nothing was charged. */
  #bankLine(works: boolean): readonly Child[] {
    const say = this.ports.say;
    return this.ports.paying.bank === "left" ? [h("span", { role: "status" }, say("sw.backUnpaid"))] : [say(works ? "xu.unconfirmedExtra" : "xu.unconfirmed")];
  }
  /**
   * The bank's own step for the charge that waits on it, over the page at the press, here or on 用量: `pressed` names the control, and
   * `after` the one that holds the keyboard once the charge is paid and that control is gone.
   */
  async confirm(pressed: string, after: string): Promise<void> {
    if (this.#moving) return;
    const { paying, backend } = this.ports;
    const reads = this.ports.reads(), stopped = reads?.me?.balance?.can_open === false;
    let paid: number | false = false;
    this.#said = undefined;
    const asked = this.#move(async () => { paid = await paying.confirm(backend); }, undefined, pressed);
    // What the last try left on the page goes as the step opens.
    this.ports.redraw(pressed);
    await asked;
    if (paid !== false) this.#cleared(paid, stopped, after);
  }
  /** What was open is paid, and said where the page is: that cx may go on, only where it had stopped and now may. */
  #cleared(units: number, stopped: boolean, key: string): void {
    this.#said = undefined;
    this.ports.paying.cleared(units, stopped && this.ports.reads()?.me?.balance?.can_open === true);
    this.ports.settled?.();
    this.ports.redraw(key);
  }
  /**
   * A renewal not paid, in the plan's own block. The bank wants it confirmed: its sum, and the bank's own step. The card did not pay it:
   * the day of the next try, what the sum is for, and the card.
   */
  #unpaid(mark: "pro" | "org", retry: Retry | undefined, on: string | undefined, offers: boolean, w: Writer): HTMLElement {
    const say = this.ports.say, seats = mark === "org";
    if (retry?.confirm === true) return this.#top(mark, say("xu.renewConfirm", { amount: w.money(retry.amount) }), [this.#bankLine(false)], offers ? this.#bankKeys(w) : []);
    return this.#top(mark, say("sw.plan.retrying"), [on === undefined ? undefined : say("sw.retryLine", { day: w.dayName(on) }),
      retry === undefined ? undefined : [say(seats ? "bill.retrySum" : "sw.retrySum", { price: w.money(retry.amount), span: w.daysBetween(retry.first_day, retry.last_day) })]],
      offers ? this.#cardButton(w) : []);
  }
  #pageHead(title: "sw.subscribe", page: BillingPage, lead: readonly HTMLElement[] = []): readonly Child[] {
    const say = this.ports.say;
    return [h("p", { class: "sw-back" }, h("a", { href: `${this.ports.base}/billing`, "data-key": "back" }, `← ${say("sw.sec.billing")}`)),
      ...lead,
      h("div", { class: "sw-title-line" }, h("h3", { class: "sw-title", id: "sw-page-title" }, say(title))),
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
      : retrying ? this.#unpaid("pro", reads.subscription!.retry, reads.subscription!.retry!.on, offers, w)
      : money.state === "free" ? this.#top("pro", say("sw.plan.none"), [this.#owes(money, w)], offers ? [said("subscribe"), this.#offer(true)] : [])
      : this.#top("pro", say("sw.plan.on"), [live ? [say("sw.renewsOn"), "\u00a0", next] : cancelling ? undefined : say("sw.plan.ends", { day })], this.#adjust(reads, offers));
    const list = paying.starting || member || retrying ? undefined : money.state === "trial" ? ticks(PRO_LIST) : ticks(ANY_LIST);
    // Cancelled and still running: the last day, what coming back costs, and the way back.
    const strip = cancelling && offers ? this.#strip(say("sw.plan.ends", { day }), say("sw.plan.resumeHelp", { price })) : undefined;
    // 取消: the way to end a card's renewal, or the tries of a failed charge. Gone while cancelled, since the strip holds the way back.
    const cancel = offers && (live || retrying) ? this.#cancelGroup(() => this.#ask(money, w, "cancel")) : undefined;
    const owed = offers && (member || retrying) ? this.#owed(money.unpaid, reads, retrying, w) : undefined;
    // A free account's plan line, 未订阅, is all r5 draws over it: the lapsed and trial-over leads are not drawn on 账单.
    return [...this.#leads(reads, money, w), top, strip, owed, list, ...(offers ? [...this.#methods(w), ...this.#pays(w)] : []), cancel];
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
  /** A balance below nothing is no part of what the card pays: what lands pays it first. */
  #fromBalance(money: AccountMoney | undefined, w: Writer): string | undefined {
    return money === undefined || money.debt === 0 ? undefined : this.ports.say("sw.owedFromBalance", { owed: w.money(money.debt) });
  }
  /** Extra usage left unpaid by a membership that ended: the next one's first payment pays it too. */
  #owes(money: AccountMoney, w: Writer): string | undefined {
    return money.unpaid === undefined ? undefined : this.ports.say(this.ports.organization === undefined ? "bill.owes" : "bill.owesSeats", { sum: w.money(money.unpaid.amount) });
  }
  /**
   * The bill for extra usage still open, a strip under the plan: its sum, what waits for it, and the act that settles it. cx goes on where
   * the balance holds, and then it is extra usage alone that waits. Beside a renewal the card did not pay either, the plan's own key pays both.
   */
  #owed(unpaid: UnpaidExtra | undefined, reads: UsageReads, retrying: boolean, w: Writer): HTMLElement | undefined {
    if (unpaid === undefined) return undefined;
    const say = this.ports.say, failed = unpaid.why === "failed", works = reads.me?.balance?.can_open === true;
    const beside = failed && retrying && reads.subscription?.retry?.confirm !== true;
    const what = say(failed ? "xu.failed" : "xu.confirm", { amount: w.money(unpaid.amount) });
    return h("div", { class: "bl-strip", role: "group", "aria-label": what },
      h("div", { class: "bl-strip-words" }, h("p", {}, what), h("p", { class: "bl-strip-help" }, ...(beside ? [say("xu.withCard")] : failed ? [say(works ? "xu.stoppedExtra" : "xu.stopped")] : this.#bankLine(works)))),
      !beside && h("div", { class: "sw-ctl" }, ...(failed ? this.#cardButton(w) : this.#bankKeys(w))));
  }
  /** 取消, last: one row, 取消订阅, and its key. */
  #cancelGroup(ask: () => void): HTMLElement {
    const say = this.ports.say;
    return this.#group("cancel", [this.#row({ label: say("sw.plan.cancel"), under: true,
      ctl: [this.#answered("moveFailed", "cancel") ?? this.#answered("resumed", "cancel"), this.#button("cancel", say("sw.plan.cancelKey"), ask)] })]);
  }

  /**
   * An organization's 账单, as the seats sheet draws it: its seats in Pro's place, renewed by card alone; and 取消 that names what the
   * members lose. A failed charge's one act is the card.
   */
  #seatsBilling(reads: UsageReads, money: AccountMoney, seats: Seats | undefined, name: string | undefined, w: Writer): readonly Child[] {
    const say = this.ports.say;
    const offers = this.#offers;
    // `/me`'s seat state alone says a retry: its sum and its period are the subscription's detail where that answer is the same retry,
    // and left out where not; an earlier retry answer turns no other state into one.
    const retrying = seats?.state === "retrying";
    const detail = retrying && reads.subscription?.status === "retrying" ? reads.subscription.retry : undefined;
    const nextTry = detail?.on ?? seats?.on;
    const extra = offers && seats?.state !== "none" && !retrying ? money.extra : undefined;
    const n = seats?.thisPeriod;
    const price = money.renewal.price === undefined ? undefined : w.money(money.renewal.price);
    const renews = money.member === undefined ? undefined : w.dayName(money.member.renews_on);
    const top = retrying ? this.#unpaid("org", detail, nextTry, offers, w)
      // No paid seat: 购买席位 is the one key.
      : seats?.state === "none" ? this.#top("org", say("orgs.noSeats"), [this.#owes(money, w) ?? say("seats.noneHelp")], offers ? [this.#button("seats", say("seats.buy"), () => this.ports.seats?.ask(w, "seats"), { class: "f-btn primary sw-btn" })] : [])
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
    const ends = (): readonly Child[] => (last === undefined || name === undefined ? [] : [say("bill.endWhat", { day: last, org: name }), ...this.#endsToo(extra, w)]);
    const cancel = (): void => {
      if (this.#moving) return;
      confirmStep(this.ports.home(), say, { ask: say("sw.plan.cancel"), what: retrying ? [say("bill.cancelRetryWhat")] : ends(), mark: planMark("org", "bl-dlg-mark"),
        yes: say("sw.plan.cancel"), back: () => this.ports.redraw("cancel"),
        // 取消订阅 turns in the step until the platform answers.
        wait: () => this.#moved(() => this.ports.backend.cancelRenewal(), { what: "cancelled", at: "resume" }),
        then: () => this.ports.redraw(retrying ? "seats" : "resume", true) });
    };
    const held = seats?.state !== "none" && seats?.state !== "cancelling" && (n !== undefined || retrying);
    return [...(this.ports.seats?.lead(w) ?? []), ...this.#leads(reads, money, w), top, strip, offers && seats?.state !== "none" ? this.#owed(money.unpaid, reads, retrying, w) : undefined, ...(offers ? [...this.#methods(w), ...this.#pays(w)] : []), offers && held ? this.#cancelGroup(cancel) : undefined];
  }

  /** 付款方式: the cards the provider keeps, the default first, each its network's mark, four dots and its last digits, read as its words. 更新 and 添加付款方式 open the card form; an added card becomes the default. */
  #methods(w: Writer): readonly Child[] {
    const say = this.ports.say;
    const cards = this.#cards;
    if (cards === undefined) return [];
    const row = (card: SavedCard, at: number): HTMLElement => this.#row({ mark: cardMark(card.brand), label: [...cardNumber(card.last4, this.#cardName(card)), ...(card.default ? ["\u00a0", h("span", { class: "pl-tag" }, say("sw.methodDefault"))] : [])],
      help: say("sw.methodEnds", { day: w.monthName(card.exp_year, card.exp_month) }),
      ctl: at === 0 ? [this.#answered("methodUpdated", "method-update"), this.#button("method-update", say("sw.methodUpdate"), () => this.#saveCard(true, "method-update", w), { "aria-label": say("sw.methodUpdateName", { card: this.#cardName(card) }) })] : undefined });
    // No card kept, no 付款方式: a card is asked for where it pays.
    if (cards.length === 0) return [];
    return [this.#group("method", cards.map(row), [this.#answered("methodAdded", "method-add"), this.#button("method-add", say("sw.methodAdd"), () => this.#saveCard(false, "method-add", w))])];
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
    const what = (one: Payments["payments"][number]): readonly Child[] => [say(one.kind === "extra" ? "xu.title" : one.kind === "top_up" ? "sw.entry.top_up" : one.kind === "seats" ? "bill.fee" : "sw.plan.on"),
      ...(one.debt_repaid > 0 ? [h("span", { class: "bl-owed" }, " · ", say("sw.entryOwed", { owed: w.money(one.debt_repaid) }))] : [])];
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
      ask: say("sw.plan.cancel"), what: retrying ? [say("sw.cancelRetryWhat")] : [say("sw.endWhat", { day }), ...this.#endsToo(money.extra, w)], mark: planMark("pro", "bl-dlg-mark"),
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

  /** What a cancel also brings once it has taken effect: extra usage not yet charged by then is charged after it, what is used between the cancel and that day too, so the sum it names is today's. */
  #endsToo(extra: ExtraUsage | undefined, w: Writer): readonly Child[] {
    return extra === undefined || (!extra.on && extra.due <= 0) ? [] : [h("br"), extra.due > 0 ? this.ports.say("xu.endsTooSum", { amount: w.money(extra.due) }) : this.ports.say("xu.endsToo")];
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

  /** 更新银行卡 pressed on another section while a charge that failed is open: the same card form, answered where it was pressed, and `after` as `#saveCard` has it. */
  updateCard(from: string, w: Writer, after: string): void { this.#saveCard(true, from, w, after); }
  /**
   * 购买席位's second step (§六): 账单's card form, paying for `seats` seats. Over the card's choice stand today's sum and the next bill's,
   * both the provider's own total, and what a seat brings where its price is read; 返回 is the count again; the button is the sheet's
   * 确认并购买. An organization that left extra usage unpaid pays it with the same card, a charge of its own after the seats': the two are
   * named, and today's sum is the platform's. Answered, the window reads the account again and `paid` is told the sum where the provider
   * said paid, and nothing otherwise.
   */
  buySeats(seats: number, w: Writer, ask: { readonly price: number | undefined; readonly back: () => void; readonly paid: (units: number | undefined) => void }): void {
    const { say, backend } = this.ports;
    const saved = this.#cards?.find((card) => card.default) ?? this.#cards?.[0];
    const money = this.ports.reads()?.money, unpaid = money?.unpaid?.amount, owed = this.#fromBalance(money, w);
    let units: number | undefined, both: number | undefined;
    const sums = (total: PayForm["total"] | undefined): readonly Child[] => {
      if (total === undefined) return [];
      units = unitsOf(total);
      const sum = w.money(units);
      const named = unpaid === undefined ? [] : [[say("bill.fee"), sum], [say("xu.unpaidRow"), w.money(unpaid)]] as const;
      return [h("dl", { class: "st-sums" }, ...[...named, [say("seats.dueToday"), w.money(both ?? units)], [say("seats.next"), say("seats.nextSum", { amount: sum })]].map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value)))),
        ask.price !== undefined && h("p", { class: "quiet st-help" }, say("hive.seats.brings", { amount: w.money(ask.price) })),
        owed !== undefined && h("p", { class: "quiet st-help" }, owed)];
    };
    const session = backend.payIn({ kind: "seats", seats }, "card");
    const quoted = unpaid === undefined ? session : Promise.all([session, backend.seatsPrice(seats)]).then(([secret, quote]) => { both = quote.due; return secret; });
    const form = cardForm({ kind: "step", home: this.ports.home(), title: say("seats.buy"), back: ask.back, backWord: say("seats.back") }, say, (secret) => backend.payForm(secret), {
      secret: quoted, pays: true, payWord: say("seats.confirm"), head: sums, agree: this.#agree(w, "organisations"), ...(saved === undefined ? {} : { saved, savedName: this.#cardName(saved) }),
      done: (answer) => {
        if (answer === "open") { ask.back(); return; }
        // Only the provider's paid is a payment: a card saved, or one it has not confirmed, is read again and said as the read finds it.
        // Where the card paid the seats alone, the bill stands on 账单 and the sum said is the seats'.
        void this.ports.reread().then(() => { ask.paid(answer === "paid" ? (this.ports.reads()?.money?.unpaid === undefined ? both : undefined) ?? units ?? 0 : undefined); });
      },
    });
    form.classList.add("st-step");
  }
  /** 已更新 beside the control a card was replaced from, where that control is drawn by another pane. */
  cardSaid(at: string): HTMLElement | undefined { return this.#answered("methodUpdated", at); }

  /** What the next card saved pays at once, as the platform sums it: the bill for extra usage, a renewal, or each in turn. */
  #due(): number | undefined {
    const reads = this.ports.reads(), unpaid = reads?.money?.unpaid;
    return reads?.subscription?.status === "retrying" ? unpaid?.with_fee ?? reads.subscription.retry?.amount : unpaid?.amount;
  }
  /**
   * 更新 and 添加付款方式, and 更新银行卡 beside a charge that failed: the provider's form saves a card, and the row answers where it was
   * pressed. Where that card pays what is open, its key says the sum; paid, the page says so at its head, 更新银行卡 is gone, and `after`
   * holds the keyboard.
   */
  #saveCard(replace: boolean, from: string, w: Writer, after = "method-update"): void {
    const { say, backend } = this.ports, due = this.#due(), stopped = this.ports.reads()?.me?.balance?.can_open === false;
    const at = from === "card" && due !== undefined ? after : from, reads = this.ports.reads();
    // A renewal and a bill for extra usage are a charge each.
    const charges = reads?.subscription?.status === "retrying" && reads.money?.unpaid !== undefined ? 2 : 1;
    const was = this.#cards?.find((card) => card.default)?.id;
    let paid = false;
    formStep(this.ports.home(), say, (secret) => backend.payForm(secret), {
      title: say(from === "method-add" ? "sw.methodAdd" : "sw.updateCard"), secret: backend.saveCard(replace, due !== undefined), pays: false, ...(due === undefined ? {} : { payWord: say("sw.cardPay", { amount: w.money(due) }) }),
      back: () => this.ports.redraw(from),
      done: (answer) => { if (answer === "open") { this.ports.redraw(from); return; } void this.#move(async () => { if (due === undefined) await this.#newDefault(was); else paid = await backend.cardPaid(charges); }, { what: from === "method-add" ? "methodAdded" : "methodUpdated", at }, at, from)
        .then(() => { if (due !== undefined && paid && this.#due() === undefined) this.#cleared(due, stopped, at); else this.ports.settled?.(); }); },
    });
  }

  /** The card just saved is the default once the provider's word of it reaches the platform, a moment after the form's: ten seconds at most. */
  async #newDefault(was: string | undefined): Promise<void> {
    for (let time = 0; time < 10; time += 1) {
      const now = (await this.ports.backend.cards().catch(() => undefined))?.find((card) => card.default)?.id;
      if (now !== undefined && now !== was) return;
      await new Promise((done) => { setTimeout(done, 1_000); });
    }
  }

  /** A payment in the provider's form: kept before it is confirmed, then answered on 账单, or, left open, on the page it was asked from. */
  #payIn(ask: CheckoutAsk, way: PayWay, paid: Paid, title: "sw.subscribe", w: Writer, place?: FormPlace, agree?: readonly Child[], payWord = this.ports.say(title)): void {
    const { say, backend, paying } = this.ports;
    const saved = way === "card" ? this.#cards?.find((card) => card.default) ?? this.#cards?.[0] : undefined;
    cardForm(place ?? { kind: "step", home: this.ports.home(), title: say(title), back: () => this.ports.redraw("pay") }, say, (secret) => backend.payForm(secret), {
      secret: backend.payIn(ask, way), pays: true, amount: { units: paid.units, money: w.money }, ...(saved === undefined ? {} : { saved, savedName: this.#cardName(saved) }), ...(agree === undefined ? {} : { agree, payWord }),
      asking: (secret) => paying.asked(paid, secret),
      done: (answer) => {
        paying.answered(answer === "open" ? "unpaid" : "paid");
        if (answer === "open") { this.ports.redraw("pay"); return; }
        void this.ports.reread().then(() => { this.ports.go(`${this.ports.base}/billing`); });
      },
    });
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
    // One who comes back pays the extra usage they left unpaid with the same card, a charge of its own after the fee's: the two are named, and
    // today's sum is the platform's.
    const unpaid = money.unpaid, today = w.money(unpaid?.with_fee ?? priceUnits);
    const named = unpaid === undefined ? [] : [[say("sw.planFee"), priceUnits], [say("xu.unpaidRow"), unpaid.amount]] as const;
    const owed = this.#fromBalance(money, w);
    const rows = this.#group(undefined, [
      this.#row({ label: say("sw.payWay"), ctl: [value(say("sw.pay.card"))] }),
      this.#row({ label: say("sw.renewsOn"), ctl: [value(say("sw.renewsOnDay", { d: w.comma === "，" ? String(renewsDay) : ordinal(renewsDay) }))] }),
      ...named.map(([label, units]) => this.#row({ label, ctl: [amount(units, w, "sw-amount-cell")] })),
      this.#row({ label: say("sw.cardToday", { today, price }), help: owed }),
    ]);
    const paid: Paid = { what: "plan", units: priceUnits, page: "subscribe" };
    const agree = this.#agree(w, "pro"), payWord = unpaid === undefined ? undefined : say("sw.cardPay", { amount: today });
    const payIn = (place?: FormPlace): void => this.#payIn({ kind: "subscription" }, "card", paid, "sw.subscribe", w, place, agree, payWord);
    return { price, rows, payIn, named, today, owed, payWord } as const;
  }

  #plan(reads: UsageReads, money: Priced, w: Writer): readonly Child[] {
    const { say } = this.ports;
    const { price, rows, payIn, payWord } = this.#planForm(money, w);
    const payButton = this.#button("pay", payWord ?? say("sw.planPay", { amount: price }), () => payIn(), { class: "f-btn primary sw-btn" });
    // Only a free account's reason leads 订阅: lapsed, failed, trial over or turned away; no warning about the balance.
    const stop = leadsOf(reads, money, w, say, this.ports.paying);
    const terms = this.#terms;
    return [...this.#pageHead("sw.subscribe", "subscribe", stop),
      h("div", { class: "sw-top" }, h("p", { class: "quiet" }, say("sw.planEach")), h("div", { class: "sw-top-line" }, h("p", { class: "sw-figure" }, price))),
      rows,
      this.#payFoot(payButton, say("sw.planNoRefund")),
      // What the price brings stands under the way to pay it, so the button and every sentence about the charge are on the first screen.
      this.#group("brings", [
        this.#row({ label: say("sw.planUse"), help: say("sw.planUseHelp") }),
        this.#row({ label: say("sw.planCredit", { amount: price }) }),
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
    const { price, payIn, named, today, owed } = this.#planForm(money, w);
    const host = h("div", { class: "sw-card-in road-pay" });
    payIn({ kind: "card", host, pressing });
    // Claude's order card: Pro is one thing at one price, so the total is its one line, unless extra usage left unpaid is charged with it.
    // The agreement and the press stand in it, moved out of the form the same nodes; the provider's fields stay in their box, which is
    // never moved.
    const sum = (label: string, units: string, cls = "road-sumline"): HTMLElement => h("div", { class: cls }, h("span", {}, label), h("span", { class: "road-sum" }, units));
    return {
      method: host,
      order: h("aside", { class: "road-box cfg-order road-pay", "aria-labelledby": "cfg-order-title" },
        h("h2", { class: "cfg-order-title", id: "cfg-order-title" }, say("sw.plan.on")),
        ...named.map(([label, units]) => sum(label, w.money(units))),
        sum(roadSay(w.language)("hive.order.total"), today, "road-sumline road-total"),
        owed !== undefined && h("p", { class: "road-fine is-start" }, owed),
        orderNote(say("sw.plan.card", { next: w.dayName(money.next_period.renews_on), price })),
        paying.unpaidOn("subscribe") && h("p", { class: "sw-lead answer", role: "status" }, say("sw.backUnpaid")),
        host.querySelector<HTMLElement>(".cfg-agree") ?? undefined, host.querySelector<HTMLElement>(".pl-card-acts") ?? undefined,
        h("p", { class: "road-fine sw-refund" }, say("sw.planNoRefund"))),
    };
  }
}

const ordinal = (d: number): string => `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;
