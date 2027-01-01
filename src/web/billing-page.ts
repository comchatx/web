import { AddressRefused, priced, type AccountMoney, type Backend, type CheckoutAsk, type ExtraUsage, type Features, type PayForm, type Payments, type PayWay, type Priced, type Retry, type SavedCard, type Seats, type UnpaidExtra } from "./backend.js";
import { h, type Child } from "./dom.js";
import { Latest } from "./latest.js";
import { againKey, dialog } from "./forms.js";
import { keepRows, ringed, Waits } from "./waiting.js";
import { cardForm, closeMark, confirmStep, formStep, orderNote, unitsOf, type FormPlace } from "./pay-step.js";
import { cardMark, cardNumber, cardWords } from "./card-marks.js";
import { planMark, tickMark } from "./plan-marks.js";
import { ANY_LIST, PRO_LIST, roadSay } from "./road-words.js";
import { MORE_MOST, WHYS, type Why } from "../shared/cancel-why.js";
import { invitationAddress } from "../shared/invitation-address.js";
import { OFFER } from "./box-words.js";
import type { Paid, Paying } from "./paying.js";
import { localDay, type Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { termsLink, type UsageReads } from "./usage-page.js";

/** What 账单 and its pages ask of the platform. */
export type BillingBackend = Pick<Backend, "accountMoney" | "cards" | "payments" | "receiptsTo" | "setReceiptsTo" | "payIn" | "payForm" | "saveCard" | "cardPaid" | "cancelRenewal" | "resumeRenewal" | "cancelReason" | "confirmCharge" | "seatsPrice" | "now">;
export type BillingPorts = {
  readonly backend: BillingBackend; readonly say: Say; readonly paying: Paying; readonly features: () => Features;
  /** What this opening read of the account, shared with 用量. */
  readonly reads: () => UsageReads | undefined;
  /** Reads the account again after a move, keeping where the seller is. */
  readonly reread: () => Promise<void>;
  /** The opening's reads again, for a plan that could not be drawn; no payment is settled by it. */
  readonly again: () => Promise<void>;
  /** Whether cx may go on changed here: the page behind, where one stands, reads the account again, and lets it go on where it may. */
  readonly settled?: () => void;
  /** Draws the pane again, the keyboard back on the control `key` names, brought into view where `reveal` asks. */
  readonly redraw: (key?: string, reveal?: boolean) => void;
  /** Takes the window to one of its addresses, in the entry it stands in. */
  readonly go: (hash: string) => void;
  /** 订阅's form is done and does not say it was paid: the page it is on waits for the platform's word. */
  readonly unsettled?: () => void;
  /** Where a step over the window is put. */
  readonly home: () => HTMLElement;
  /** Where the window's addresses start: a person's 设置, or 组织设置. */
  readonly base: string;
  /** 组织设置's: the organization's seats, which take Pro's place on 账单, and its name. */
  readonly organization?: () => { readonly seats: Seats | undefined; readonly name: string | undefined };
  /** 组织's seats step, opened from the control `at` names, and the sum it paid said once at the head of the page it was paid from. */
  readonly seats?: { readonly ask: (w: Writer, at: string) => void; readonly lead: (w: Writer) => readonly HTMLElement[]; readonly bought: () => boolean };
};

const DAY_MS = 86_400_000;
/** A long list shows its first rows and folds the rest. */
const SHOWN = 3;

const GROUPS = { method: "sw.g.method", receipts: "sw.g.receipts", cancel: "sw.g.cancel" } as const;
type Said = { readonly what: "methodUpdated" | "methodAdded" | "resumed" | "cancelled" | "moveFailed"; readonly at: string };

/**
 * 账单, and the form the plans page pays 订阅 in: the membership and what the card is charged next, a charge that did not go through, the cards
 * the provider keeps, the payments, and the way to end a renewal. The balance and what goes past it are 用量's. A card is paid in the
 * provider's form over the window. Every figure is a field the platform served at this opening, or the provider's total for a session.
 */
export class BillingView {
  #cards: readonly SavedCard[] | undefined;
  #payments: Payments | undefined;
  /** Where the provider mails the receipts; not read, or with no payer yet, nothing of it is drawn. */
  #to: string | undefined;
  /** That address's field is open, holding what is typed; and why the last 保存 did not keep it: no address, or one the provider would not take, or no answer. */
  #typing: string | undefined;
  #unkept: "refused" | "failed" | undefined;
  /** The cards, the payments and that address in the order their reads set out: one older than the one standing is dropped as it lands. */
  readonly #latest = new Latest<"cards" | "payments" | "to">();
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

  /** Each opening that shows 账单 reads the cards and the payments afresh, the terms being 用量's read of the same opening. */
  async open(): Promise<void> {
    this.forget();
    await Promise.all([this.readCards(), this.#readPayments(), this.#readTo()]);
  }

  /** The saved cards alone, read as the road's payment page opens: a card on file is offered as its row; none, or a failed read, leaves the fields. */
  async readCards(): Promise<void> {
    const n = this.#latest.ask();
    const cards = await this.ports.backend.cards().catch(() => undefined);
    if (!this.#latest.take("cards", n)) return;
    this.#cards = cards === undefined ? undefined : [...cards].sort((a, b) => Number(b.default) - Number(a.default));
  }

  /** An organization's alone: a person's receipts go to the address they sign in with. */
  async #readTo(): Promise<void> {
    if (this.ports.organization === undefined) return;
    const n = this.#latest.ask();
    const to = await this.ports.backend.receiptsTo().catch(() => undefined);
    if (this.#latest.take("to", n)) this.#to = to;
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
    await Promise.all([this.readCards(), this.#readPayments(), this.#readTo()]);
  }

  draw(w: Writer): readonly Child[] {
    const reads = this.ports.reads();
    if (reads === undefined) return [];
    return this.#billing(reads, reads.money, w);
  }

  /** A move to another page or section meets 账单 as an opening does, short of the reads: no answer, no pick, the record folded. */
  forget(): void {
    this.#said = undefined;
    this.#typing = undefined;
    this.#unkept = undefined;
    this.#paysOpen = false;
    this.#paysReading = undefined;
  }

  /** Whether 订阅 is offered: not where nothing is paid here, the balance is unread, a membership is starting or held, or its charge is being tried again. */
  offered(): boolean {
    const reads = this.ports.reads(), money = reads?.money;
    return this.#offers && money !== undefined && !this.ports.paying.starting && money.state !== "member" && reads?.subscription?.status !== "retrying";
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
  /** Back without paying, the page is as it was left: that nothing was charged is told to a screen reader alone. */
  #unpaidSaid(page: "billing" | "subscribe"): readonly HTMLElement[] { return this.ports.paying.unpaidOn(page) || (page === "billing" && this.ports.paying.bank === "left") ? [h("p", { class: "unseen", role: "status" }, this.ports.say("sw.backUnpaid"))] : []; }
  /** A payment's answer, told to a screen reader: the page's own parts show it. */
  #leads(w: Writer): readonly HTMLElement[] {
    const { say, paying } = this.ports;
    return [...paying.lead(w, say), ...this.#unpaidSaid("billing")];
  }
  /** The plan's place where the account could not be read. */
  #unread(): HTMLElement { return this.#top(this.ports.organization === undefined ? "pro" : "org", this.ports.say("sw.unread"), [], [againKey(this.ports.say, () => Promise.all([this.ports.again(), this.reread()]), this.ports.redraw)]); }
  /** The way to a membership, 订阅, for an account that never held one and for one whose membership has expired alike. */
  #offer(filled: boolean): HTMLElement {
    // Pro and an organisation are two things to choose between, so the way leads to the plans, as Claude's Upgrade does.
    return this.#asks(h("a", { class: `f-btn sw-btn${filled ? " primary" : ""}`, "data-key": "subscribe", href: OFFER }, this.ports.say("sw.seePlans")));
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
  #unpaid(mark: "pro" | "org", retry: Retry | undefined, on: string | undefined, offers: boolean, w: Writer, ended?: string): HTMLElement {
    const say = this.ports.say;
    if (retry?.confirm === true) return this.#top(mark, say("xu.renewConfirm", { amount: w.money(retry.amount) }), [], offers ? this.#bankKeys(w) : []);
    return this.#top(mark, ended ?? say("sw.plan.retrying"), [on === undefined ? undefined : retry === undefined ? say("sw.retryLine", { day: w.dayName(on) }) : say("sw.retrySum", { day: w.dayName(on), price: w.money(retry.amount) })],
      offers ? this.#cardButton(w) : []);
  }
  /** Since when a plan whose renewal failed no longer holds, where its day is read. */
  #ended(money: AccountMoney, key: "sw.leadLapsedFailed" | "bill.leadFailed", w: Writer): string | undefined {
    return money.free?.why !== "membership_ended" || money.free.ended_on === undefined ? undefined : this.ports.say(key, { day: w.dayName(money.free.ended_on) });
  }

  // ---- 账单 ----

  #billing(reads: UsageReads, money: AccountMoney | undefined, w: Writer): readonly Child[] {
    const { say, paying } = this.ports;
    const offers = this.#offers;
    if (money === undefined) return [...this.#leads(w), this.#unread(), ...(offers ? [...this.#methods(w), ...this.#pays(w)] : [])];
    const organization = this.ports.organization?.();
    if (organization !== undefined) return this.#seatsBilling(reads, money, organization.seats, organization.name, w);
    // A person's renewal is always priced; an answer without it reads as one not read. So does a plan whose subscription was not read: whether it
    // renews or ends, or a failed charge is tried again, would be a guess. A trial, and a payment just made, do not turn on it.
    if (!priced(money) || (reads.subscription === undefined && money.state !== "trial" && !paying.starting)) return [...this.#leads(w), this.#unread(), ...(offers ? [...this.#methods(w), ...this.#pays(w)] : [])];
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
    // Paid is paid, credited or not: the renewal's day and the receipt come once the ledger has them.
    const top = paying.starting ? this.#top("pro", this.#new(say("sw.plan.on"), true), [])
      : money.state === "trial" ? this.#top("pro", say(reads.me?.balance?.can_open === false ? "sw.plan.trialLow" : "sw.plan.trial"), [], offers ? [this.#offer(warned)] : [])
      : retrying ? this.#unpaid("pro", reads.subscription!.retry, reads.subscription!.retry!.on, offers, w, this.#ended(money, "sw.leadLapsedFailed", w))
      : money.state === "free" ? this.#top("pro", say("sw.plan.none"), [this.#owes(money, w)], offers ? [said("subscribe"), this.#offer(true)] : [])
      : this.#top("pro", this.#new(say("sw.plan.on"), paying.arrived === "plan" || this.#renewed), [live ? [say("sw.renewsOn"), "\u00a0", next] : cancelling ? undefined : say("sw.plan.ends", { day })], this.#adjust(reads, offers));
    const list = paying.starting || member || retrying ? undefined : money.state === "trial" ? ticks(PRO_LIST) : ticks(ANY_LIST);
    // Cancelled and still running: the last day, what coming back costs, and the way back.
    const strip = cancelling && offers ? this.#strip(say("sw.plan.ends", { day }), say("sw.plan.resumeHelp", { price }), this.#endsOwed(money.extra, w)) : undefined;
    // 取消: the way to end a card's renewal, or the tries of a failed charge. Gone while cancelled, since the strip holds the way back.
    const cancel = offers && (live || retrying) ? this.#cancelGroup(() => this.#ask(money, w, "cancel")) : undefined;
    const owed = offers && (member || retrying) ? this.#owed(money.unpaid, reads, retrying, w) : undefined;
    // A free account's plan line, 未订阅, is all r5 draws over it: the lapsed and trial-over leads are not drawn on 账单.
    return [...this.#leads(w), top, strip, owed, list, ...(offers ? [...this.#methods(w), ...this.#pays(w)] : []), cancel];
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
    return !offers || reads.me?.organization !== undefined ? [] : [h("a", { class: "f-btn sw-btn", "data-key": "plans", href: OFFER }, this.ports.say("sw.plan.adjust"))];
  }
  /** The strip a cancelled renewal leaves under the plan until its period ends: the last day, the extra usage the card is charged for after it, what coming back costs, and the way back. */
  /** The charge the bank wanted confirmed was for the renewal, not for extra usage. */
  get #renewed(): boolean { const kind = this.#payments?.payments[0]?.kind; return this.ports.paying.settled !== undefined && (kind === "membership" || kind === "seats"); }
  /** A key that asks for money, while a payment is not read to its end: it turns and takes no press. */
  #asks<K extends HTMLElement>(key: K): K | HTMLButtonElement {
    if (!this.ports.paying.waiting) return key;
    // A link cannot be turned off: the key that turns in its place is a button.
    return ringed(key instanceof HTMLButtonElement ? key : h("button", { type: "button", class: key.className, "data-key": key.dataset["key"] }, ...key.childNodes), true);
  }
  /** The plan or the seats just paid for: a tick at the name, until the next opening. */
  #new(name: string, fresh: boolean): string | readonly Child[] { return fresh ? [name, h("span", { class: "bl-here" }, tickMark())] : name; }
  #strip(ends: string, help: string | undefined, owed: string | undefined): HTMLElement {
    const say = this.ports.say;
    return h("div", { class: "bl-strip", role: "group", "aria-label": ends },
      h("div", { class: "bl-strip-words" }, h("p", {}, ends), owed !== undefined && h("p", { class: "bl-strip-help" }, owed), help !== undefined && h("p", { class: "bl-strip-help" }, help)),
      h("div", { class: "sw-ctl" }, this.#answered("moveFailed", "resume") ?? this.#answered("cancelled", "resume"),
        this.#button("resume", say("sw.resume"), () => { void this.#move(() => this.ports.backend.resumeRenewal(), { what: "resumed", at: "cancel" }, "cancel", "resume"); })));
  }
  /** Extra usage left unpaid by a membership that ended: the next one's first payment pays it too. */
  #owes(money: AccountMoney, w: Writer): string | undefined {
    return money.unpaid === undefined ? undefined : `${this.ports.say("xu.unpaidRow")}\u3000${w.money(money.unpaid.amount)}`;
  }
  /**
   * The bill for extra usage still open, a strip under the plan: its sum, and the act that settles it. Beside a renewal the card did not pay either, the plan's own key pays both.
   */
  #owed(unpaid: UnpaidExtra | undefined, reads: UsageReads, retrying: boolean, w: Writer): HTMLElement | undefined {
    if (unpaid === undefined) return undefined;
    const say = this.ports.say, failed = unpaid.why === "failed";
    const beside = failed && retrying && reads.subscription?.retry?.confirm !== true;
    const what = say(failed ? "xu.failed" : "xu.confirm", { amount: w.money(unpaid.amount) });
    return h("div", { class: "bl-strip", role: "group", "aria-label": what },
      h("div", { class: "bl-strip-words" }, h("p", {}, what)),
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
    const top = retrying ? this.#unpaid("org", detail, nextTry, offers, w, this.#ended(money, "bill.leadFailed", w))
      // No paid seat: 购买席位 is the one key.
      : seats?.state === "none" ? this.#top("org", say("orgs.noSeats"), [this.#owes(money, w)], offers ? [this.#asks(this.#button("seats", say("seats.buy"), () => this.ports.seats?.ask(w, "seats"), { class: "f-btn primary sw-btn" }))] : [])
      // Seats held whose count the vendor did not give are not said to be none.
      : n === undefined ? this.#top("org", say("sw.unread"), [])
      // A cut asked for stands in the plan's name as a size change does, the count in force quiet, an arrow, the count
      // from the renewal; 续费日 under it is the day the cut takes.
      : seats?.state === "cut_pending" && seats.nextPeriod !== undefined ? this.#top("org", [h("span", { class: "unseen" }, `${say("cz.current")} `), h("span", { class: "cz-was" }, say("seats.planRow", { n: String(n) })),
        h("span", { class: "cz-arrow", "aria-hidden": "true" }, " → "), h("span", { class: "unseen" }, `${say("cz.new")} `), h("span", { class: "cz-will" }, say("seats.planRow", { n: String(seats.nextPeriod.seats) }))],
        [renews === undefined ? undefined : [say("sw.renewsOn"), "\u00a0", renews]])
      : this.#top("org", this.#new(say("seats.planRow", { n: String(n) }), this.ports.paying.paid || this.#renewed || this.ports.seats?.bought() === true), [seats?.state === "cancelling" || renews === undefined ? undefined : [say("sw.renewsOn"), "\u00a0", renews]]);
    const strip = offers && seats?.state === "cancelling" && seats.on !== undefined ? this.#strip(say("sw.plan.ends", { day: w.dayName(seats.on) }), price === undefined ? undefined : say("sw.plan.resumeHelp", { price }), this.#endsOwed(extra, w)) : undefined;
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
    return [...(this.ports.seats?.lead(w) ?? []), ...this.#leads(w), top, strip, offers && seats?.state !== "none" ? this.#owed(money.unpaid, reads, retrying, w) : undefined, ...(offers ? [...this.#methods(w), ...this.#receipts(w), ...this.#pays(w)] : []), offers && held ? this.#cancelGroup(cancel) : undefined];
  }

  /** 付款方式: the cards the provider keeps, the default first, each its network's mark, four dots and its last digits, read as its words. 更新 and 添加付款方式 open the card form; an added card becomes the default. */
  #methods(w: Writer): readonly Child[] {
    const say = this.ports.say;
    const cards = this.#cards;
    if (cards === undefined) return [];
    const row = (card: SavedCard, at: number): HTMLElement => this.#row({ mark: cardMark(card.brand), label: [...cardNumber(card.last4, this.#cardName(card)), "\u3000", h("span", { "aria-hidden": "true", class: "sw-until" }, `${String(card.exp_month).padStart(2, "0")}/${String(card.exp_year % 100).padStart(2, "0")}`), h("span", { class: "sw-card-read" }, say("sw.methodEnds", { day: w.monthName(card.exp_year, card.exp_month) })), ...(card.default ? ["\u00a0", h("span", { class: "pl-tag" }, say("sw.methodDefault"))] : [])],
      ctl: at === 0 ? [this.#answered("methodUpdated", "method-update"), this.#button("method-update", say("sw.methodUpdate"), () => this.#saveCard(true, "method-update", w), { "aria-label": say("sw.methodUpdateName", { card: this.#cardName(card) }) })] : undefined });
    // No card kept, no 付款方式: a card is asked for where it pays.
    if (cards.length === 0) return [];
    return [this.#group("method", cards.map(row), [this.#answered("methodAdded", "method-add"), this.#button("method-add", say("sw.methodAdd"), () => this.#saveCard(false, "method-add", w))])];
  }

  /**
   * 收据邮箱, between the card that pays and the record of what it paid, as the provider's own customer page has it: the address, and 更新,
   * which opens the field with the address chosen, as 组织's 名称 does; 保存, or Enter, keeps it and closes the field. An address left as
   * it was, or emptied, closes the field and says nothing; one not kept stays in it, and the line under it says why.
   */
  #receipts(w: Writer): readonly Child[] {
    const say = this.ports.say, to = this.#to;
    if (to === undefined) return [];
    if (this.#typing === undefined) return [this.#group("receipts", [this.#row({ label: to, ctl: [this.#answered("methodUpdated", "receipts-update"),
      h("button", { type: "button", class: "f-btn sw-btn", "data-key": "receipts-update", "aria-label": say("sw.receiptsUpdateName"), onclick: () => this.#openTo(to) }, say("sw.methodUpdate"))] })])];
    const field = this.#waits.hold("to", h("input", { type: "text", inputmode: "email", autocomplete: "email", spellcheck: "false", autocapitalize: "off", class: "sw-name-field", "data-key": "receipts-field", value: this.#typing,
      "aria-labelledby": "sw-g-receipts", "aria-invalid": this.#unkept === "refused" ? "true" : undefined, "aria-describedby": this.#unkept === undefined ? undefined : "sw-receipts-bad" }));
    field.addEventListener("input", () => {
      this.#typing = field.value;
      if (this.#unkept === undefined) return;
      // The line goes with the first key, the field and its caret staying as they are.
      this.#unkept = undefined;
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
      field.closest("li")?.querySelector("#sw-receipts-bad")?.remove();
    });
    field.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); void this.#saveTo(); } });
    const bad = this.#unkept === undefined ? undefined : h("p", { class: "sw-help f-line bad", id: "sw-receipts-bad", role: "alert" }, this.#unkept === "refused" ? roadSay(w.language)("door.emailBad") : say("sw.moveFailed"));
    return [this.#group("receipts", [h("li", { class: "sw-row" }, h("div", { class: "sw-text" }, h("p", { class: "sw-label" }, field), bad),
      h("div", { class: "sw-ctl" }, this.#waits.ring("to", h("button", { type: "button", class: "f-btn sw-btn", "data-key": "receipts-save", onclick: () => { void this.#saveTo(); } }, say("sw.cardSave")))))])];
  }
  #openTo(to: string): void {
    this.#typing = to;
    this.#said = undefined;
    this.ports.redraw("receipts-field");
    this.#toField()?.select();
  }
  /** Escape while the address is being changed closes its field alone, and leaves one being kept as it is: whether it was this page's to take. */
  leaveField(): boolean {
    if (this.#typing === undefined) return false;
    if (this.#waits.has("to")) return true;
    this.#typing = undefined;
    this.#unkept = undefined;
    this.ports.redraw("receipts-update");
    return true;
  }
  #toField(): HTMLInputElement | null { return this.ports.home().querySelector<HTMLInputElement>("[data-key='receipts-field']"); }
  /** What was typed was no address: it stays in the field, the caret after it. */
  #refuseTo(): void {
    this.#unkept = "refused";
    this.ports.redraw("receipts-field");
    const field = this.#toField();
    field?.setSelectionRange(field.value.length, field.value.length);
  }
  async #saveTo(): Promise<void> {
    if (this.#typing === undefined || this.#waits.has("to")) return;
    const typed = this.#typing.trim(), email = invitationAddress(typed);
    this.#unkept = undefined;
    if (typed === "" || typed === this.#to) { this.#typing = undefined; this.ports.redraw("receipts-update"); return; }
    if (email === undefined) { this.#refuseTo(); return; }
    let refused = false;
    const saved = this.#waits.run("to", () => this.ports.backend.setReceiptsTo(email).then((kept) => {
      // The address kept is the newest there is: a read that set out before it was brings an older one, and is dropped as it lands.
      this.#latest.take("to", this.#latest.ask());
      this.#to = kept;
      this.#typing = undefined;
      this.#said = { what: "methodUpdated", at: "receipts-update" };
    }, (error: unknown) => { if (error instanceof AddressRefused) refused = true; else this.#unkept = "failed"; }));
    // Drawn at once: what the last 保存 left under the field goes as this one is sent.
    this.ports.redraw("receipts-save");
    await saved;
    if (refused) this.#refuseTo(); else this.ports.redraw(this.#typing === undefined ? "receipts-update" : "receipts-save");
  }

  /** 付款记录: each payment the ledger was credited for, newest first, as Claude's table: the day, what it paid for, the sum, and its receipt, the one place a seller leaves our pages. */
  #pays(w: Writer): readonly Child[] {
    const say = this.ports.say;
    const paid = this.#payments?.payments ?? [];
    if (this.#payments !== undefined) keepRows("payments", Math.min(paid.length, SHOWN));
    // Payments that could not be read are not none: the group stands and says so, as the window's other unread parts do.
    if (this.#payments === undefined) return [h("section", { class: "sw-group", "aria-labelledby": "sw-g-pays" }, h("div", { class: "sw-head" }, h("h3", { id: "sw-g-pays" }, say("sw.g.pays"))),
      h("p", { class: "sw-help sw-again", role: "status" }, say("sw.unread"), againKey(say, () => this.reread(), this.ports.redraw)))];
    // A payment made and not yet in the ledger stands first, as one just credited does: shaded until the next opening.
    const coming = this.ports.paying.coming, kind = this.ports.paying.arrived;
    const newest = this.ports.paying.settled !== undefined || this.ports.seats?.bought() === true ? 0 : kind === undefined ? -1 : paid.findIndex((one) => one.kind === (kind === "plan" ? "membership" : kind === "seats" ? "seats" : "top_up"));
    // A list read before the ledger had the payment ends in an older one, which is not new: a day's slack is the ledger's calendar and this one's.
    const fresh = newest >= 0 && paid[newest] !== undefined && paid[newest].on >= localDay(this.ports.backend.now() - DAY_MS) ? newest : -1;
    if (paid.length === 0 && coming === undefined) return [];
    const shown = this.#paysOpen ? paid : paid.slice(0, SHOWN);
    const total = this.#payments?.total ?? paid.length;
    const what = (one: Payments["payments"][number]): readonly Child[] => [say(one.kind === "extra" ? "xu.title" : one.kind === "top_up" ? "sw.entry.top_up" : one.kind === "seats" ? "bill.fee" : "sw.plan.on")];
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
        h("tbody", {}, coming !== undefined && h("tr", { class: "bl-fresh" }, h("td", {}, w.dayName(localDay(this.ports.backend.now()))), h("td", {}, say("sw.plan.on")), h("td", { class: "bl-num" }, w.money(coming)), h("td", { class: "bl-view" })),
          ...shown.map((one, at) => h("tr", { class: at === fresh ? "bl-fresh" : undefined }, h("td", {}, w.dayName(one.on)), h("td", {}, ...what(one)), h("td", { class: "bl-num" }, w.money(one.amount)), h("td", { class: "bl-view" }, link(one, at))))))),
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

  /** Extra usage the card has not been charged for yet, said of a plan that ends: it is charged after that. */
  #endsOwed(extra: ExtraUsage | undefined, w: Writer): string | undefined {
    return extra === undefined || extra.due <= 0 ? undefined : this.ports.say("xu.endsTooSum", { amount: w.money(extra.due) });
  }

  /** What a cancel also brings once it has taken effect: extra usage not yet charged by then is charged after it, what is used between the cancel and that day too, so the sum it names is today's. */
  #endsToo(extra: ExtraUsage | undefined, w: Writer): readonly Child[] {
    return extra === undefined || (!extra.on && extra.due <= 0) ? [] : [h("br"), this.#endsOwed(extra, w) ?? this.ports.say("xu.endsToo")];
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
    const money = this.ports.reads()?.money, unpaid = money?.unpaid?.amount;
    let units: number | undefined, both: number | undefined;
    const sums = (total: PayForm["total"] | undefined): readonly Child[] => {
      if (total === undefined) return [];
      units = unitsOf(total);
      const sum = w.money(units);
      const named = unpaid === undefined ? [] : [[say("bill.fee"), sum], [say("xu.unpaidRow"), w.money(unpaid)]] as const;
      return [h("dl", { class: "st-sums" }, ...[...named, [say("seats.dueToday"), w.money(both ?? units)], [say("seats.next"), say("seats.nextSum", { amount: sum })]].map(([name, value]) => h("div", {}, h("dt", {}, name), h("dd", {}, value)))),
        ask.price !== undefined && h("p", { class: "quiet st-help" }, say("hive.seats.brings", { amount: w.money(ask.price) }))];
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
      back: () => this.ports.redraw(from), ...(due === undefined ? {} : { charged: async () => { paid = await backend.cardPaid(charges); } }),
      ...(charges === 2 && reads?.subscription?.retry !== undefined && reads.money?.unpaid !== undefined ? { head: () => [h("dl", { class: "st-sums" }, ...([[say(this.ports.organization === undefined ? "sw.planFee" : "bill.fee"), reads.subscription!.retry!.amount], [say("xu.unpaidRow"), reads.money!.unpaid!.amount]] as const).map(([name, units]) => h("div", {}, h("dt", {}, name), h("dd", {}, w.money(units)))))] } : {}),
      done: (answer) => { if (answer === "open") { this.ports.redraw(from); return; } void this.#move(async () => { if (due === undefined) await this.#newDefault(was); }, { what: from === "method-add" ? "methodAdded" : "methodUpdated", at }, at, from)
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
  #payIn(ask: CheckoutAsk, way: PayWay, paid: Paid, title: "sw.subscribe", w: Writer, place: FormPlace, agree?: readonly Child[], payWord = this.ports.say(title)): void {
    const { say, backend, paying } = this.ports;
    const saved = way === "card" ? this.#cards?.find((card) => card.default) ?? this.#cards?.[0] : undefined;
    cardForm(place, say, (secret) => backend.payForm(secret), {
      secret: backend.payIn(ask, way), pays: true, amount: { units: paid.units, money: w.money }, ...(saved === undefined ? {} : { saved, savedName: this.#cardName(saved) }), ...(agree === undefined ? {} : { agree, payWord }),
      asking: (secret) => paying.asked(paid, secret),
      done: (answer) => {
        paying.answered(answer === "open" ? "unpaid" : answer === "paid" ? "paid" : "checking");
        if (answer === "open") { this.ports.redraw("pay"); return; }
        if (answer !== "paid") { this.ports.unsettled?.(); return; }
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
    // One who comes back pays the extra usage they left unpaid with the same card, a charge of its own after the fee's: the two are named, and
    // today's sum is the platform's.
    const unpaid = money.unpaid, today = w.money(unpaid?.with_fee ?? priceUnits);
    const named = unpaid === undefined ? [] : [[say("sw.planFee"), priceUnits], [say("xu.unpaidRow"), unpaid.amount]] as const;
    const paid: Paid = { what: "plan", units: priceUnits, page: "subscribe" };
    const agree = this.#agree(w, "pro"), payWord = unpaid === undefined ? undefined : say("sw.cardPay", { amount: today });
    const payIn = (place: FormPlace): void => this.#payIn({ kind: "subscription" }, "card", paid, "sw.subscribe", w, place, agree, payWord);
    return { price, payIn, named, today } as const;
  }

  /**
   * 订阅's form in a card of another page, the road's: the same rows, and the provider's form standing in the card where the
   * pane has the button that opens it over the window. Paid, the window is sent to 账单 as from the pane; the page that holds the card
   * reads that as its own way on.
   */
  planCard(w: Writer, pressing: (on: boolean) => void): { readonly method: HTMLElement; readonly order: HTMLElement } | undefined {
    const money = this.ports.reads()?.money;
    if (money === undefined || !priced(money)) return undefined;
    const { say } = this.ports;
    const { price, payIn, named, today } = this.#planForm(money, w);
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
        orderNote(say("sw.plan.card", { next: w.dayName(money.next_period.renews_on), price })),
        ...this.#unpaidSaid("subscribe"),
        host.querySelector<HTMLElement>(".cfg-agree") ?? undefined, host.querySelector<HTMLElement>(".pl-card-acts") ?? undefined,
        h("p", { class: "road-fine sw-refund" }, say("sw.planNoRefund"))),
    };
  }
}
