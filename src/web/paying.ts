import type { AccountMoney, Backend } from "./backend.js";
import { h } from "./dom.js";
import { Latest } from "./latest.js";
import type { Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { amount, around } from "./usage-page.js";

/** What a payment was for: a membership or a top-up, the units it asked, and the page it was asked from. */
export type Paid = { readonly what: "plan" | "seats" | "topUp"; readonly units: number; readonly page: "subscribe" | "top-up" };
/**
 * A payment the seller made and the ledger is yet to credit, as the browser keeps it for the tab: a way that leaves the page comes back
 * to a page that remembers nothing else. What it brought is the platform's word on its own session, never the newest payment listed. A
 * person who edits what the browser keeps misleads their own screen alone.
 */
type Held = Paid & {
  readonly session: string; readonly how: "asked" | "checking" | "paid" | "credited"; readonly amount?: number; readonly owed?: number;
  /** Taken back from the browser: a hint that a payment may be on its way, whose sum the tab no longer vouches for. */
  readonly restored?: true;
};
/** What the browser keeps: the payment asked for, and whose account asked it. */
type Kept = Paid & { readonly session: string; readonly account: string };
const SESSION = /^cs_[A-Za-z0-9_]{1,200}$/;
const keptOf = (raw: string | null, account?: string): Kept | undefined => {
  let kept: unknown;
  try { kept = JSON.parse(raw ?? "null"); } catch { return undefined; }
  if (typeof kept !== "object" || kept === null || Array.isArray(kept)) return undefined;
  const { what, units, page, session, account: whose } = kept as Record<string, unknown>;
  const whole = (what === "plan" || what === "seats" || what === "topUp") && (page === "subscribe" || page === "top-up") && Number.isSafeInteger(units) && (units as number) >= 0
    && typeof session === "string" && SESSION.test(session) && typeof whose === "string" && (account === undefined || whose === account);
  return whole ? { what, units: units as number, page, session, account: whose } : undefined;
};
const KEY = "cmx-paying";
/** Whether this tab asked for the payment `session` on the plans page, which reads its answer before anything else is drawn. */
export const askedOnPlans = (session: string, storage: Pick<Storage, "getItem"> | undefined): boolean => {
  try { const kept = keptOf(storage?.getItem(KEY) ?? null); return kept?.page === "subscribe" && kept.session === session; } catch { return false; }
};
/** A payment session's id is what its secret is made from, before the secret's own part. */
export const sessionOf = (secret: string): string => secret.split("_secret_")[0]!;

/**
 * The payment the seller has come back from, read at each opening while its answer stands: the provider's word through the platform —
 * paid, or not — and then the ledger's: the sum the platform says it credited under that session's own key, never a payment matched by
 * its sum or its place in the list. Once credited the answer is said at that opening and no longer kept.
 */
export class Paying {
  #held: Held | undefined;
  /** A payment that came back unpaid, for the page it was asked from to say so; 账单 says it of a session this tab did not ask for. */
  #unpaid: Paid["page"] | "billing" | undefined;
  /** The unpaid word has been drawn: the next move or opening drops it. */
  #unpaidDrawn = false;
  /** The seller came back from the provider's page, and the page the answer is said on is still to be gone to. */
  #returning = false;
  #unread = false;
  /** The payment's answers in the order they set out: one that set out before the answer standing is dropped as it lands. */
  readonly #answers = new Latest<"answer">();
  /** The bank's own step, open over the page or left unpaid: one word for the chat, 用量 and 账单, until the next press or the charge is paid. */
  #bank: "open" | "left" | undefined;
  /** What a new card or the bank's step has just paid of what was open, and whether cx, stopped until then, may go on. */
  #cleared: { readonly units: number; readonly goesOn: boolean } | undefined;
  /** What the browser kept is read once the signed-in account is known, at the first opening. */
  #restored = false;
  /** The session the provider sent the seller back from, still to be weighed against what the browser kept. */
  #back: string | undefined;
  /**
   * `credited` is told whenever the ledger has a payment: the page behind the window reads the account again. `account` is whose
   * account is signed in: what the browser kept for another account, or kept in a shape no tab writes, is dropped.
   */
  constructor(readonly storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined, readonly credited: () => void = () => undefined,
    readonly account: () => string | undefined = () => undefined) {}

  #keep(held: Held | undefined): void {
    const credited = held?.how === "credited" && this.#held?.how !== "credited";
    this.#held = held;
    if (credited) this.credited();
    const account = this.account();
    // Only what was asked is kept, never the provider's word or the ledger's: a page that comes back asks the platform again.
    const kept: Kept | undefined = held === undefined || held.how === "credited" || account === undefined ? undefined
      : { what: held.what, units: held.units, page: held.page, session: held.session, account };
    try { if (kept === undefined) this.storage?.removeItem(KEY); else this.storage?.setItem(KEY, JSON.stringify(kept)); } catch { /* a browser that keeps nothing keeps the answer for this page alone */ }
  }

  #restore(): void {
    if (this.#restored) return;
    const account = this.account();
    if (account === undefined) return;
    this.#restored = true;
    if (this.#held === undefined) {
      let raw: string | null = null;
      try { raw = this.storage?.getItem(KEY) ?? null; } catch { raw = null; }
      const kept = keptOf(raw, account);
      if (kept !== undefined) this.#held = { what: kept.what, units: kept.units, page: kept.page, session: kept.session, how: "asked", restored: true };
      else if (raw !== null) try { this.storage?.removeItem(KEY); } catch { /* nothing kept to drop */ }
    }
    const back = this.#back;
    this.#back = undefined;
    // A session this tab did not keep: the platform still answers for it, and for what it brought.
    if (back !== undefined && this.#held?.session !== back) this.#keep({ what: "topUp", units: 0, page: "top-up", session: back, how: "asked" });
  }

  /** A payment about to be confirmed: kept before the provider answers, since a way that leaves the page answers on coming back. */
  asked(paid: Paid, secret: string): void { this.clearUnpaid(); this.#keep({ ...paid, session: sessionOf(secret), how: "asked" }); }
  /** The provider's word in the page. `checking`: done there and not known to be paid, so nothing but the platform's own word settles it. */
  answered(state: "paid" | "unpaid" | "checking"): void {
    if (this.#held === undefined) return;
    if (state !== "unpaid") this.#keep({ ...this.#held, how: state }); else { this.#unpaid = this.#held.units === 0 ? "billing" : this.#held.page; this.#unpaidDrawn = false; this.#keep(undefined); }
  }
  /** Coming back to the page at `?checkout=`: the session the provider sent the seller back from. */
  cameBack(session: string): void {
    this.#returning = true;
    this.#back = session;
    this.#restored = false;
  }

  /**
   * Reads the payment's answer at an opening: the platform's word on the session — paid or not, and once the ledger holds this payment's
   * own credit, what it brought, with the account's money as that same read of the ledger has it, handed to `money`. Once credited, the
   * answer stands however often it is read, until the next opening (`opened`). Kept as it is: a checkout that turns paid between two
   * returns, with reads out, can say not completed until the window opens again; nothing is lost or charged twice.
   */
  async settle(backend: Pick<Backend, "returned">, money?: (money: AccountMoney, n: number) => void): Promise<Paid["page"] | undefined> {
    this.#restore();
    const held = this.#held;
    const returning = this.#returning;
    this.#returning = false;
    if (held === undefined) return undefined;
    if (held.how === "credited" && held.amount !== undefined) return undefined;
    const n = this.#answers.ask();
    const answer = await backend.returned(held.session).catch(() => undefined);
    if (!this.#answers.take("answer", n)) return undefined;
    // A read that failed is kept as one, and the next read is still a coming back.
    this.#unread = answer === undefined;
    if (answer === undefined) { this.#returning ||= returning; return undefined; }
    if (this.#held !== held) return undefined;
    // Where the figure is drawn beside the note, the two are one answer's: a credit that comes without its money is no arrival yet.
    if (money !== undefined && answer.state === "paid" && answer.credited !== undefined && answer.money === undefined) { this.#unread = true; this.#returning ||= returning; return undefined; }
    // No such payment on this account: there is nothing to wait for.
    if (answer.state === "unknown") { this.#keep(undefined); return undefined; }
    if (answer.money !== undefined) money?.(answer.money, n);
    // A payment the provider called paid in the page and the platform does not yet is a way still settling: it is waited for.
    if (answer.state === "unpaid" && held.how === "asked") {
      this.answered("unpaid");
      // Back without paying, the seller is taken to the page the payment was asked from, which says so.
      return returning && this.#unpaid !== "billing" ? this.#unpaid : undefined;
    }
    // What was paid is the ledger's word, not the tab's: a session this tab did not keep is a plan or a top-up as the ledger credited it.
    if (answer.state === "paid" && answer.credited !== undefined) this.#keep({ ...held, what: answer.credited.kind === "membership" ? "plan" : answer.credited.kind === "seats" ? "seats" : "topUp", how: "credited", amount: answer.credited.amount, owed: answer.credited.debt_repaid });
    else if (answer.state === "paid" && held.how !== "paid") this.answered("paid");
    return undefined;
  }

  get bank(): "open" | "left" | undefined { return this.#bank; }
  /** The bank's own step for the charge it wants confirmed: the sum paid, as the platform names it. One that could not be asked says nothing of the payment. */
  async confirm(backend: Pick<Backend, "confirmCharge">): Promise<number | false> {
    this.#bank = "open";
    this.#cleared = undefined;
    let paid: number | false | undefined;
    try { paid = await backend.confirmCharge(); return paid; } finally { this.#bank = paid === false ? "left" : undefined; }
  }
  /** What was open is paid: said at the head of the page it was paid from, until the next move. */
  cleared(units: number, goesOn: boolean): void { this.#bank = undefined; this.#cleared = { units, goesOn }; }

  /** A window opens: a payment credited at an earlier opening is no longer said. */
  opened(): void {
    this.#restore();
    this.#cleared = undefined;
    if (this.#held?.how === "credited" && this.#held.amount !== undefined) this.#keep(undefined);
  }

  /** The last read of a payment's answer failed: nothing is known of it. */
  get unread(): boolean { return this.#unread; }
  /** A payment is held for this tab, or the seller came back from one: an opening reads its answer, whichever section it opens on. */
  get holding(): boolean { this.#restore(); return this.#held !== undefined || this.#returning; }
  /** A payment the provider or the ledger has called paid, credited or not. */
  get paid(): boolean { return this.#held?.how === "paid" || this.#held?.how === "credited"; }
  /** A payment the ledger has yet to credit, or whose answer could not be read: while it stands, the page asks for no more money and warns of nothing. */
  get waiting(): boolean { return this.#held !== undefined && (this.#held.how === "paid" || this.#held.how === "checking" || this.#unread); }
  /** The payment held is a membership's. */
  get plan(): boolean { return this.#held?.what === "plan"; }
  /** A membership paid for and yet to start. */
  get starting(): boolean { return this.#held?.how === "paid" && this.#held.what === "plan"; }
  /** What was credited at this opening: the plan or the seats, and the payment's row in the record, are new. */
  get arrived(): Paid["what"] | undefined { return this.#held?.how === "credited" ? this.#held.what : undefined; }
  /** A charge the bank wanted confirmed is paid, its sum: its row is the record's newest. */
  get settled(): number | undefined { return this.#cleared?.units; }
  /** Pro's payment, paid and not credited yet: its sum. */
  get coming(): number | undefined { const held = this.#held; return held?.how === "paid" && held.what === "plan" && !this.#unread && held.units > 0 ? held.units : undefined; }
  /** A plan asked for before this page opened, its answer not read yet. */
  get unanswered(): boolean { return this.#held?.restored === true && this.#held.how === "asked" && this.#held.what === "plan"; }
  /** The page a payment came back unpaid to, once: it says so there. */
  unpaidOn(page: Paid["page"] | "billing"): boolean { if (this.#unpaid !== page) return false; this.#unpaidDrawn = true; return true; }
  /** The seller picked again: the word on the last payment goes. */
  clearUnpaid(): void { this.#unpaid = undefined; this.#unpaidDrawn = false; }
  /** A move inside the window, or an opening: an unpaid word already drawn goes, and one still to be drawn on the page it is going to stays. */
  moved(): void { this.#cleared = undefined; if (this.#unpaidDrawn) this.clearUnpaid(); }

  /** The answer that leads the pane, in the record's words where the payment paid off what was owed. */
  lead(w: Writer, say: Say): readonly HTMLElement[] {
    const held = this.#held, cleared = this.#cleared;
    if (cleared !== undefined) return [h("p", { class: "unseen", role: "status" }, ...around(say, cleared.goesOn ? "xu.paid" : "xu.paidOnly", "amount", amount(cleared.units, w)))];
    // An answer that could not be read is a wait as any other: the page asks for no more money, and says why.
    if (held !== undefined && this.#unread) return [h("p", { class: "unseen", role: "status" }, say("road.payChecking"))];
    // A payment paid by a session this tab did not ask for has no sum to say until the ledger has it.
    if (held === undefined || held.how === "asked" || held.how === "checking" || (held.how === "paid" && (held.units === 0 || held.restored === true))) return [];
    const arrived = amount(held.amount ?? held.units, w);
    const words = held.what !== "plan" ? around(say, "xu.paidOnly", "amount", arrived) : around(say, held.how === "paid" ? "sw.backPaidPlan" : "sw.backCreditedPlan", "amount", held.how === "paid" ? amount(held.units, w) : arrived);
    const owed = held.how === "credited" && (held.owed ?? 0) > 0 ? [w.comma === "，" ? "，" : "; ", ...around(say, "sw.entryOwed", "owed", amount(held.owed!, w))] : [];
    // What a payment did stands in the page's own parts; the words are for a reader who cannot see them.
    return [h("p", { class: "unseen", role: "status" }, ...words, ...owed)];
  }
}
