import { type AccountMoney, type Awake, type Backend, type Features, type Me, type Member, type Models, type MoneyLot, type RecordEntry, type SpanSpending, type SpendBy, type SpendKind, type Subscription, type Terms, type UsagePageSpan } from "./backend.js";
import { h, type Child } from "./dom.js";
import { Latest } from "./latest.js";
import { csvButton } from "./page-save.js";
import { bankLine, linked, type BoxLine } from "./box-words.js";
import { againKey, choice, dialog, select, switchButton, tip, wayMark, type Room } from "./forms.js";
import { extraStep, usedShare, type ExtraWhy } from "./extra-usage.js";
import { drawChart, drawTable, icon, kindKey, rangeMenu, seriesOf, spanKey, styled, viewOf, type By, type Series, type Shown, type View } from "./spend-chart.js";
import { localDay, tie, type Writer } from "./settings-words.js";
import type { Paying } from "./paying.js";
import type { Say } from "./stream-view.js";
import { SITE_PAGES } from "./site-pages.js";
import { plainName } from "../shared/model-series.js";
import type { StringKey } from "./strings.js";

type SignedIn = Extract<Me, { kind: "signed_in" }>;
/** One read of the account the Settings window's opening makes: 用量 draws from all of them, 账单 and the sheet from those they draw. */
export type UsageRead = "money" | "me" | "subscription" | "record" | "spending" | "models" | "terms" | "kept";
/** What one opening of the window read: each read alone, `undefined` where it could not be read or has not answered. */
export type UsageReads = {
  readonly money: AccountMoney | undefined; readonly me: SignedIn | undefined; readonly subscription: Subscription | undefined;
  readonly record: readonly RecordEntry[] | undefined; readonly spending: SpanSpending | undefined; readonly models: Models | undefined;
  /** Read at every opening: the trial's figure the line under the balance promises, and the fee a period paid from the balance cost. */
  readonly terms: Terms | undefined;
  /** 保持开机 as the account's row holds it: the clock by the computer's time stands only where it reads on. */
  readonly kept: Awake | undefined;
};
export type UsagePorts = {
  readonly backend: Backend; readonly say: Say; readonly features: () => Features;
  /** The Plugins page's name for what a line spent on: a model's vendor by its provider id, a data source by its name. */
  readonly plugin: (kind: "vendor" | "source", id: string) => { readonly href: string; readonly name: string } | undefined;
  /** Where no record names it, what the rest of the app calls it: a source by its row's name in the sidebar. */
  readonly name?: (kind: "vendor" | "source", id: string) => string | undefined;
  /** Draws the pane again, the keyboard back on the control `key` names, brought into view where `reveal` asks. */
  readonly redraw: (key?: string, reveal?: boolean) => void;
  /** Whether the window shows 用量 now. */
  readonly shown: () => boolean;
  /** The window, over which 额外用量's step stands, and where its addresses start: 账单 settles a charge that did not go through. */
  readonly home: () => HTMLElement; readonly base: string;
  /** Whether cx may go on changed here: the page behind the window reads the account again. */
  readonly settled: () => void;
  /** What settles a bill the card has not paid, as 账单 opens it: a new card, or the bank's own step. `from` is the control pressed. */
  readonly updateCard: (from: string, w: Writer) => void; readonly confirm: (from: string) => void;
  /** The payment the seller has come back from, whose answer leads the page while it stands. */
  readonly paying: Paying;
  /** An organisation's members as 成员 reads them, for its admin's 用量 to name each one's part and to narrow to one; none outside 组织设置. */
  readonly members?: () => readonly Member[] | undefined;
};

/** A lot near its end says the days left. */
const SOON_DAYS = 7;
const DEFAULT_SPAN: UsagePageSpan = "d30";
/** Where the two tiles stand in one column: a key's tip there stands as its row there asks. */
const ONE_COLUMN = "not (min-width: 30rem)";
const MARKS = {
  history: ["M2.5 8a5.5 5.5 0 1 0 1.6-3.9", "M2.5 2.5v2.6h2.6", "M8 5.2V8l2 1.5"], download: ["M8 2.5v8", "M4.5 7L8 10.5 11.5 7", "M3 13.5h10"],
  clock: ["M8 2.2a5.8 5.8 0 1 0 0 11.6A5.8 5.8 0 1 0 8 2.2", "M8 5v3.2l2 1.3"], bars: ["M3 13.5V8.5", "M6.3 13.5V3.5", "M9.7 13.5V9.5", "M13 13.5V6"],
  table: ["M2.5 3h11v10h-11z", "M2.5 6.5h11", "M2.5 10h11", "M6.5 6.5V13"], warn: ["M8 2.3l6.2 11H1.8z", "M8 6.5v3", "M8 11.4v.1"],
  floor: ["M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 1 0 8 1.8", "M8 4.8v3.8", "M8 11v.1"], cross: ["M4 4l8 8M12 4l-8 8"],
  model: ["M8 2.2l1.5 3.9 3.9 1.5-3.9 1.5L8 13l-1.5-3.9L2.6 7.6l3.9-1.5z"],
  source: ["M3 4.2c0-1 2.2-1.8 5-1.8s5 .8 5 1.8v7.6c0 1-2.2 1.8-5 1.8s-5-.8-5-1.8z", "M3 4.2c0 1 2.2 1.8 5 1.8s5-.8 5-1.8", "M3 8c0 1 2.2 1.8 5 1.8S13 9 13 8"],
  box_time: ["M2 3h12v8H2z", "M5.5 14h5", "M8 11v3"], box_storage: ["M2.5 9.5h11v3.5h-11z", "M2.5 9.5L4.5 3h7l2 6.5", "M11 11.3h.01"],
  // What the computer sends: the export's own arrow, turned to point away.
  box_egress: ["M8 10.5v-8", "M4.5 6L8 2.5 11.5 6", "M3 13.5h10"],
} as const satisfies Readonly<Record<string, readonly string[]>>;
const KINDS: readonly SpendKind[] = ["model", "source", "box_time", "box_storage", "box_egress"];
const sameSpan = (a: Shown, b: Shown): boolean => (typeof a === "string" || typeof b === "string" ? a === b : a.from === b.from && a.to === b.to);
/** The model lines a grouping reads: by model each model apart, else each maker. */
const filedBy = (by: By): SpendBy => (by === "model" ? "model" : "maker");

/**
 * 用量, as Claude Console's Usage page: the span at the top, the grouping and the export on the row under it, then the balance and the
 * span's spending as two tiles, and the chart, or its table, with its legend in a card under them. Every figure is a field the platform
 * served at this opening; a failed read of the money or the spending says so where its figures would stand, while the record, the terms
 * and the models draw no line of their own when theirs fails.
 */
export class UsagePage {
  #reads: UsageReads | undefined;
  /** The account's reads in the order they set out: one that set out before the one of its kind standing is dropped as it lands. */
  readonly #latest = new Latest<Exclude<UsageRead, "spending">>();
  #span: Shown = DEFAULT_SPAN;
  #by: By = "plugin";
  #table = false;
  /** The member an admin narrowed 用量 to, by the id their charges carry; null, every member. Each read names whom it reads, so none defaults to the last. */
  #person: string | null = null;
  constructor(readonly ports: UsagePorts) {}

  /** A span's spending, read with its model lines filed as `by` asks. */
  /** The spending questions asked, counted: only the answer to the last one asked is taken, every earlier one, a closed window's too, let go. */
  #asked = 0;
  #spending(span: Shown, by: By, person: string | null): Promise<{ readonly spending: SpanSpending | undefined } | undefined> {
    const asked = ++this.#asked;
    return this.ports.backend.spending(span, filedBy(by), person ?? undefined).catch(() => undefined).then((spending) => (asked === this.#asked ? { spending } : undefined));
  }

  get reads(): UsageReads | undefined { return this.#reads; }

  /**
   * An opening starts with nothing read, and an answer still out lands where it arrives. An opening from the page starts on the last 30
   * days, by plugin, as a chart; Back or Forward into the window is the same opening going on, and keeps them.
   */
  begin(fresh = true, span: UsagePageSpan = DEFAULT_SPAN): void {
    if (fresh) {
      this.#span = span;
      this.#by = "plugin";
      this.#table = false;
      this.#person = null;
    }
    this.#reads = { money: undefined, me: undefined, subscription: undefined, record: undefined, spending: undefined, models: undefined, terms: undefined, kept: undefined };
    this.#asked += 1;
  }

  /** The window closed: what its opening still has out lands nowhere until the next opening. */
  end(): void { this.#reads = undefined; this.#asked += 1; }

  /** One of the opening's reads, asked once by the window for every pane and question of the opening that draws from it. */
  read(read: UsageRead): Promise<void> {
    const { backend } = this.ports;
    const quiet = <T>(value: Promise<T>): Promise<T | undefined> => value.catch(() => undefined);
    if (read === "spending") {
      // One member is asked for only where the members just read hold them; else all are, and the field, the card and the export say so.
      const span = this.#span, by = this.#by, person = this.#person !== null && (this.ports.members?.() ?? []).some((one) => one.person === this.#person) ? this.#person : null;
      // The span changes with its answer, as a pick's does, so the two are never apart.
      return this.#spending(span, by, person).then((answer) => {
        if (answer === undefined || this.#reads === undefined) return;
        const { spending } = answer;
        this.#span = span;
        this.#by = by;
        this.#person = person;
        this.#reads = { ...this.#reads, spending };
      });
    }
    const n = this.#latest.ask();
    const asking: Promise<UsageReads[Exclude<UsageRead, "spending">]> = read === "money" ? quiet(backend.accountMoney())
      : read === "me" ? quiet(backend.me()).then((me) => me?.kind === "signed_in" ? me : undefined)
      : read === "subscription" ? quiet(backend.subscription()) : read === "record" ? quiet(backend.record())
      : read === "models" ? quiet(backend.models()) : read === "kept" ? quiet(backend.keptAwake()) : quiet(backend.terms());
    return asking.then((value) => {
      if (this.#reads === undefined || !this.#latest.take(read, n)) return;
      this.#reads = { ...this.#reads, [read]: value };
    });
  }

  /** The account again after a move made in the window: what the money, the account and the membership hold now, the view kept. Each lands by itself. */
  async reread(): Promise<void> {
    await Promise.all((["money", "me", "subscription", "record"] as const).map((read) => this.read(read)));
  }

  /** 重试's read where a part drawn from the opening's reads could not be drawn: those of a move, and the opening's others that failed. */
  async again(): Promise<void> {
    await Promise.all([this.reread(), ...(["terms", "models"] as const).filter((read) => this.#reads?.[read] === undefined).map((read) => this.read(read))]);
  }

  /** The money a payment's answer carried, read with the credit it names; written as a read numbered `n` of the money is. */
  landed(money: AccountMoney, n: number): void {
    if (this.#reads === undefined || !this.#latest.take("money", n)) return;
    this.#reads = { ...this.#reads, money };
  }

  /**
   * Another section was chosen: 用量 is met again as an opening meets it, on the last 30 days, by plugin, as a chart. That span's spending
   * is read now where another was held, and 用量 is drawn again if it is shown by the time it answers.
   */
  leave(): void {
    this.#table = false;
    if (this.#span === DEFAULT_SPAN && filedBy(this.#by) === "maker" && this.#person === null) { this.#by = "plugin"; return; }
    // As a pick does, the span changes with its answer, so the two are never apart.
    void this.#spending(DEFAULT_SPAN, "plugin", null).then((answer) => {
      if (answer === undefined || this.#reads === undefined) return;
      const { spending } = answer;
      this.#span = DEFAULT_SPAN;
      this.#by = "plugin";
      this.#person = null;
      this.#reads = { ...this.#reads, spending };
      if (this.ports.shown()) this.ports.redraw();
    });
  }

  /**
   * Another span, or a grouping whose models are filed otherwise, is read when chosen, and takes effect when it answers: until then the
   * span, the total, the chart and the export all name what the held answer is for. One that fails is drawn as unread.
   */
  async #take(span: Shown, by: By, key: string, person: string | null): Promise<void> {
    const answer = await this.#spending(span, by, person);
    if (answer === undefined || this.#reads === undefined) return;
    const { spending } = answer;
    this.#span = span;
    this.#by = by;
    this.#person = person;
    this.#reads = { ...this.#reads, spending };
    this.ports.redraw(key);
  }

  draw(w: Writer): readonly Child[] {
    const reads = this.#reads;
    if (reads === undefined) return [];
    return [...this.#leads(reads, w), ...this.#page(reads, w, true)];
  }

  /** A member's own 用量: their spending alone, with no money of the organization's (Claude's help: "This page shows only your own usage."). */
  spent(w: Writer): readonly Child[] {
    const reads = this.#reads;
    return reads === undefined ? [] : this.#page(reads, w, false);
  }

  #leads(reads: UsageReads, w: Writer): readonly Child[] {
    const money = reads.money;
    // A low or short balance is said by its mark in the balance tile; a free account's reason leads the page.
    const free = money === undefined ? [] : leadsOf(reads, money, w, this.ports.say, this.ports.paying, reads.me?.organization !== undefined);
    return [...this.ports.paying.lead(w, this.ports.say), ...free];
  }

  #page(reads: UsageReads, w: Writer, own: boolean): readonly Child[] {
    const { say, backend } = this.ports;
    const answer = reads.spending;
    const today = localDay(backend.now());
    const never = neverSpent(reads.money, backend.now());
    const words = this.#words(w);
    const view = answer === undefined ? undefined : viewOf(answer, backend.now(), w);
    // An account that has never spent, or began today, has one span to show, printed, not offered.
    const top = h("div", { class: "u-top" }, never || beganToday(reads.money, backend.now()) ? h("span", { class: "sw-value", "data-key": "span-value" }, never ? say(spanKey(DEFAULT_SPAN)) : words)
      : rangeMenu({ say, w, held: this.#span, words, band: answer === undefined ? [today, today] : [answer.first_day, answer.last_day], today,
        pick: (span) => { if (!sameSpan(span, this.#span)) void this.#take(span, this.#by, "span", this.#person); } }));
    // An organisation's admin sees each member's part, 按成员, and narrows the page to one member, all of them until then; a member reads their own alone.
    const members = reads.me?.organization?.role === "member" ? [] : (this.ports.members?.() ?? []).filter((one) => one.person !== undefined);
    const nameOf = (one: Member): string => one.name ?? one.email ?? "";
    const personName = (person: string): string | undefined => { const one = members.find((member) => member.person === person); return one === undefined ? undefined : nameOf(one); };
    // A member's spending has no computer, nor has one member's an admin narrowed to: its hours, storage and what it sends are the organization's.
    const shown = reads.me?.organization?.role === "member" || this.#person !== null ? KINDS.slice(0, 2) : KINDS;
    const series = answer === undefined || view === undefined || never ? [] : seriesOf(answer, view, this.#by, (line) => this.#lineName(reads, answer, line), say, shown, personName);
    const groups: readonly By[] = members.length > 0 ? ["kind", "plugin", "model", "member"] : ["kind", "plugin", "model"];
    // The grouping is named once its read answers, so its name never stands over the other grouping's figures.
    const group = select({ label: say("sw.view"), values: groups.map((by) => say(`sw.by.${by}`)), held: groups.indexOf(this.#by), start: true, answered: true,
      take: (index) => {
        const by = groups[index]!;
        if (by === this.#by) return;
        if (filedBy(by) === filedBy(this.#by)) { this.#by = by; this.ports.redraw("group"); } else void this.#take(this.#span, by, "group", this.#person);
      } });
    group.button.dataset["key"] = "group";
    // The member the page is narrowed to, read when picked, as a span is: until it answers the page names what it holds.
    const who = members.length > 0 && select({ label: say("sw.member.label"), values: [say("sw.member.all"), ...members.map(nameOf)],
      held: this.#person === null ? 0 : Math.max(0, 1 + members.findIndex((one) => one.person === this.#person)), start: true, answered: true,
      take: (index) => {
        const person = index === 0 ? null : members[index - 1]!.person ?? null;
        if (person !== this.#person) void this.#take(this.#span, this.#by, "member", person);
      } });
    if (who !== false) who.button.dataset["key"] = "member";
    // The export is the platform's file of the span's charges, which a span with nothing spent has none of.
    const exported = answer !== undefined && answer.total > 0 && tip(csvButton(backend, say, backend.spendingFile(this.#span, filedBy(this.#by), this.#person ?? undefined), { class: "f-icon", "aria-label": `${say("sw.export")}${w.comma}${words}${this.#person === null ? "" : `${w.comma}${personName(this.#person) ?? ""}`}`, "data-key": "download" },
      icon(MARKS.download)), say("sw.export"), { at: "before" });
    const groupMenu = h("span", { class: "sw-span-menu" }, group.button, group.list);
    const tools = !never && answer !== undefined && h("div", { class: "u-tools" }, who === false ? groupMenu : h("span", { class: "u-picks" }, h("span", { class: "sw-span-menu" }, who.button, who.list), groupMenu), exported);
    const tiles = h("div", { class: "u-tiles" }, own && h("div", { class: "u-held" }, this.#balance(reads, w), this.#extra(reads, w)), this.#spendTile(reads, w, never));
    return [top, tools, tiles, answer !== undefined && view !== undefined && this.#card(answer, view, series, w, never)];
  }

  /** The span's words: one of the four by its name, or the days picked, one day alone. */
  #words(w: Writer): string {
    const span = this.#span;
    return typeof span === "string" ? this.ports.say(spanKey(span)) : span.from === span.to ? w.dayName(span.from) : w.daysBetween(span.from, span.to);
  }

  /**
   * 余额: the figure, and under it the lots it is made of: each given lot with its bar and its end, the top-ups as one amount and a line
   * for each within a week of its end. Its head holds the record; a low or short balance a mark by the figure.
   */
  #balance(reads: UsageReads, w: Writer): HTMLElement {
    const say = this.ports.say;
    const money = reads.money;
    const record = (shared: boolean): HTMLElement => tip(h("button", { type: "button", class: "f-icon", "aria-label": say("sw.record"), "data-key": "record", onclick: (event) => this.#record(reads, w, event.currentTarget as HTMLElement) }, icon(MARKS.history)),
      say("sw.record"), shared ? { at: "above", narrow: { media: ONE_COLUMN, at: "below", end: true } } : { at: "above", narrow: { media: ONE_COLUMN, at: "before" } });
    const head = (...marks: readonly Child[]): HTMLElement => h("div", { class: "u-tile-head" }, h("p", { class: "quiet", id: "u-balance" }, say("sw.balance")), h("div", { class: "u-marks" }, ...marks));
    if (money === undefined) {
      return h("section", { class: "f-card u-tile u-balance", "aria-labelledby": "u-balance" }, head(record(false)),
        h("div", { class: "u-figure-line" }, h("p", { class: "u-figure unread" }, say("sw.unread")), againKey(say, () => this.again(), this.ports.redraw)));
    }
    const own = ownModel(reads) !== undefined;
    // With extra usage on, a balance used up stops nothing, and where cx is stopped with it on, its own card says why.
    const short = reads.me?.balance?.can_open === false, extra = money.extra, beyond = extra?.on === true && (extra.stop === undefined || short);
    const warn = money.state === "free" || this.ports.paying.waiting || beyond ? undefined : short ? "floor" : (own ? money.warning.model_low : money.warning.low) ? "low" : undefined;
    const flagWords = warn === "floor" ? say("sw.warnFloor") : warn === "low" ? say("sw.warnLow", { amount: w.money(money.warning.below) }) : undefined;
    const flag = flagWords !== undefined && tip(h("span", { class: `u-flag ${warn}`, role: "img", "aria-label": flagWords, tabindex: "0", "data-key": "warn" }, icon(warn === "floor" ? MARKS.floor : MARKS.warn)),
      flagWords, { says: true, at: "below", narrow: { media: ONE_COLUMN, at: "above" } });
    const figure = own ? money.model_figure : money.figure;
    return h("section", { class: "f-card u-tile u-balance", "aria-labelledby": "u-balance" }, head(record(false)),
      h("div", { class: "u-figure-line" }, h("p", { class: "u-figure" }, amount(figure, w)), flag),
      this.#lots(reads, money, w));
  }

  #lots(reads: UsageReads, money: AccountMoney, w: Writer): HTMLElement | undefined {
    const say = this.ports.say;
    const endsLine = (lot: MoneyLot): string => {
      const day = w.dayName(lot.ends_on);
      if (lot.kind === "included") return say("sw.lotIncludedEnds", { day });
      if (lot.kind === "sign_up") return say("sw.lotEnds", { day });
      return lot.days_left === 0 ? say("sw.lotEndsToday") : say("sw.lotEnds", { day });
    };
    const given = money.lots.filter((lot) => lot.kind !== "top_up");
    // Given credit that is the whole balance holds the same sum as the figure over it, so the sum stands there alone.
    const alone = money.lots.length === 1 && money.debt === 0;
    // Where the period's credit is used up and the next period will start, the credit's place says when the next comes and how much.
    // An organisation's renewal sent without its price has no amount to say: its credit's place is not drawn.
    const next = money.renewal.price;
    const renews = next !== undefined && money.state === "member" && money.member !== undefined && !given.some((lot) => lot.kind === "included") && reads.subscription?.status === "active";
    const nextPart = renews && h("div", { class: "u-lot sw-next" }, h("p", { class: "u-lot-head" }, h("span", {}, say("sw.lot.included"))),
      h("p", { class: "u-lot-line quiet" }, say("sw.lotIncludedNext", { day: w.dayName(money.member!.renews_on), amount: w.money(next) })));
    const givenParts = given.map((lot, at) => {
      const used = say("sw.lotUsed", { used: w.money(lot.used), whole: w.money(lot.units) });
      // The bar's reading stands under the whole lot, its right edge at the lot's amount, so it never lies over the lot's own name or amount.
      const meter = tip(h("div", { class: "sw-meter", role: "img", "aria-label": used, tabindex: "0", "data-key": `meter:${at}` }, lot.used > 0 && styled(h("i"), { width: `${Math.max(0, Math.min(100, (lot.used / lot.units) * 100)).toFixed(1)}%` })),
        used, { says: true, at: "below", end: true, by: (target) => target.closest(".u-lot") });
      return h("div", { class: "u-lot" }, h("p", { class: "u-lot-head" }, h("span", {}, say(`sw.lot.${lot.kind}`)), !alone && amount(lot.remainder, w)), meter, h("p", { class: "u-lot-line quiet" }, endsLine(lot)));
    });
    // Money paid in is one amount and names no day; a top-up within a week of its end says so on a line of its own.
    const paid = money.lots.filter((lot) => lot.kind === "top_up"), soon = paid.filter((lot) => lot.days_left <= SOON_DAYS);
    const paidPart = paid.length > 0 && h("div", { class: "u-lot" }, h("p", { class: "u-lot-head" }, h("span", {}, say("sw.lot.top_up")), amount(money.blocks.paid, w)),
      ...soon.map((lot) => h("p", { class: "u-lot-head u-lot-line quiet" }, h("span", {}, endsLine(lot)), paid.length > 1 && amount(lot.remainder, w))));
    return nextPart === false && givenParts.length === 0 && paidPart === false ? undefined : h("div", { class: "u-lots" }, nextPart, ...givenParts, paidPart);
  }

  /** 额外用量's switch was pressed off and the platform did not take it: said in its card until its next press. */
  #extraBad = false;

  /**
   * 额外用量, under the balance it goes past: its switch in the head, and off, the sentence of what it does. What the period has used past
   * the balance stands as 花费 does, the figure and the days it counts, then the bar of its limit, and the limit with its key. A bill the
   * card has not paid stands under them whether the switch is on or off, named with its sum as 账单 names it, with the way to settle it.
   */
  #extra(reads: UsageReads, w: Writer): HTMLElement | undefined {
    const say = this.ports.say, money = reads.money, extra = money?.extra;
    if (money === undefined || extra === undefined) return undefined;
    const turn = switchButton({ label: say("xu.title"), on: extra.on, turn: (on) => {
      this.#extraBad = false;
      // The switch stands as the account does: on once the step has given the limit, off once the platform says so.
      turn.set(!on);
      if (on) this.askExtra(w, "on"); else void this.#extraOff(turn.busy);
    } });
    turn.element.dataset["key"] = "extra";
    const full = extra.on && extra.stop === "limit", share = usedShare(extra);
    // Off with money still open, the tile says what the card is asked for and when: no day where the plan's state is not read, or its fee is tried again.
    // A plan that has just ended reads as none until its credit ends too. A whole step is asked for in minutes, not on either day.
    const open = !extra.on && extra.due > 0, plan = reads.me?.organization === undefined ? reads.subscription?.status : reads.me.organization.seats?.state;
    const charged = extra.due >= extra.step ? undefined : plan === "active" || plan === "seats" || plan === "cut_pending" ? extra.charged_on.renewing : plan === "cancelling" || plan === "none" ? extra.charged_on.ending : undefined;
    const days = open ? charged && say("xu.chargedOn", { day: w.dayName(charged) })
      : money.member === undefined ? undefined : w.daysBetween(extra.since, money.member.last_day);
    const spent = (extra.on || extra.spent > 0) && [h("div", { class: "u-figure-line" }, h("p", { class: "u-figure" }, amount(open ? extra.due : extra.charged, w))), days !== undefined && h("p", { class: "quiet u-range-line" }, days)];
    const key = h("button", { type: "button", class: `f-btn sw-btn${full ? " primary" : ""}`, "data-key": "extra-limit", onclick: () => this.askExtra(w, "limit") }, say(full ? "xu.raise" : "xu.adjust"));
    const limit = extra.on && extra.limit !== undefined && [h("div", { class: "sw-meter", role: "img", "aria-label": say("xu.used", { n: share }) }, extra.spent > 0 && styled(h("i"), { width: `${share}%` })),
      h("div", { class: "xu-limit" }, h("p", { class: full ? "xu-stop" : undefined }, full ? say("xu.reached") : say("xu.ofLimit", { limit: w.money(extra.limit) })), key)];
    const unpaid = money.unpaid;
    const failed = unpaid?.why === "failed" && h("div", { class: "xu-limit" }, h("p", { class: "xu-stop" }, say("xu.failed", { amount: w.money(unpaid.amount) })),
      h("button", { type: "button", class: "f-btn primary sw-btn", "data-key": "card", onclick: () => this.ports.updateCard("card", w) }, say("sw.updateCard")));
    const line: BoxLine | undefined = unpaid?.why === "confirm" ? bankLine(this.ports.paying.bank, { amount: unpaid.amount, renewal: false }, `${this.ports.base}/billing`, w) : undefined;
    return h("section", { class: "f-card u-tile u-extra", "aria-labelledby": "u-extra" },
      h("div", { class: "u-tile-head" }, h("p", { class: "quiet", id: "u-extra" }, say("xu.title")), turn.element),
      ...(spent === false ? [] : spent), !extra.on && h("p", { class: "xu-does" }, say("xu.off")), ...(limit === false ? [] : limit),
      failed, line !== undefined && h("p", { class: "xu-stop" }, ...linked(say(line.key, line.values), line.href, line.step === undefined ? undefined : () => this.ports.confirm("line-step"))), this.#extraBad && h("p", { class: "xu-stop", role: "status" }, say("sw.moveFailed")));
  }

  /** 额外用量's step over the window, turned on or its limit changed; `#/settings/usage/limit` opens it too. */
  askExtra(w: Writer, why: ExtraWhy): void {
    const reads = this.#reads, money = reads?.money, extra = money?.extra;
    if (reads === undefined || money === undefined || extra === undefined) return;
    const from = why === "on" ? "extra" : "extra-limit";
    // While a bill is open, on would carry cx nowhere: the press settles the bill, and the next one turns it on.
    if (why === "on" && money.unpaid !== undefined) { if (money.unpaid.why === "failed") this.ports.updateCard(from, w); else this.ports.confirm(from); return; }
    extraStep(this.ports.home(), this.ports.say, w, { why, money: { ...money, extra }, backend: this.ports.backend, seats: reads.me?.organization !== undefined, ends: reads.subscription?.status === "cancelling",
      taken: async () => { this.ports.settled(); await this.reread(); }, done: () => this.ports.redraw(from), back: () => this.ports.redraw(from) });
  }

  /** Turned off at once: what is already spent stays spent, and the same press turns it on again. */
  async #extraOff(busy: (on: boolean) => void): Promise<void> {
    busy(true);
    this.#extraBad = await this.ports.backend.extraUsage({ on: false }).then(() => false, () => true);
    if (!this.#extraBad) { this.ports.settled(); await this.reread(); }
    if (this.ports.shown()) this.ports.redraw("extra");
  }

  /** 花费: the span's total, and the five kinds, each with its mark and amount, the most first. */
  // Displayed bin totals can differ from the platform total after rounding.
  #spendTile(reads: UsageReads, w: Writer, never: boolean): HTMLElement {
    const say = this.ports.say;
    const answer = reads.spending;
    const head = h("div", { class: "u-tile-head" }, h("p", { class: "quiet", id: "u-spent" }, say("sw.spending")));
    if (answer === undefined) {
      return h("section", { class: "f-card u-tile", "aria-labelledby": "u-spent" }, head,
        h("div", { class: "u-figure-line" }, h("p", { class: "u-figure unread" }, say("sw.unread")), againKey(say, () => this.read("spending"), this.ports.redraw)));
    }
    // A member's own spending has no computer, nor has one member's an admin narrowed to: its hours, storage and what it sends are the organization's.
    const member = reads.me?.organization?.role === "member" || this.#person !== null;
    const current = reads.models?.current;
    const bySubscription = current !== undefined && reads.models?.available.find((one) => one.provider === current.provider && one.id === current.id)?.own === "account";
    const rows = (member ? KINDS.slice(0, 2) : KINDS).map((kind) => ({ kind, units: never ? 0 : answer.kinds[kind] })).sort((a, b) => b.units - a.units).map(({ kind, units }) =>
      h("p", { class: "u-kind" }, h("span", { class: "u-kind-name" }, icon(MARKS[kind], "icon u-kind-mark"), h("span", {}, say(kindKey(kind))),
        kind === "model" && bySubscription && tip(h("span", { class: "f-way-tag", role: "img", "aria-label": say("card.account"), tabindex: "0", "data-key": "way" }, wayMark("account")), say("card.account"), { says: true }),
        // The computer's time is where it is said that a schedule keeps it on, and that time is charged: its words stand by the whole line.
        // The line is the computer's time alone, what it sends a line of its own: a span with no time on has nothing for the mark to mark,
        // and an account whose 保持开机 is off, or could not be read, has no schedule keeping it on.
        kind === "box_time" && units > 0 && reads.kept?.on === true && tip(h("span", { class: "f-way-tag", role: "img", "aria-label": say("sw.byTimeKept"), tabindex: "0", "data-key": "kept-on" }, icon(MARKS.clock, "icon u-kept")), say("sw.byTimeKept"),
          { says: true, at: "below", end: true, narrow: { media: ONE_COLUMN, at: "above", end: true }, by: (target) => target.closest(".u-kind"), room: underFigure })),
        amount(units, w)));
    return h("section", { class: "f-card u-tile", "aria-labelledby": "u-spent" }, head,
      h("div", { class: "u-figure-line" }, h("p", { class: "u-figure" }, amount(never ? 0 : answer.total, w))),
      h("div", { class: "u-lots u-kinds" }, ...rows));
  }

  /** The chart's card: the chart or its table, switched at its head, and the legend under it; an account that never spent sees the empty chart alone. */
  #card(answer: SpanSpending, view: View, series: readonly Series[], w: Writer, never: boolean): HTMLElement {
    const say = this.ports.say;
    const ports = { say, w, unitsPerMinor: w.unitsPerMinor, step: answer.step };
    if (never) return h("section", { class: "f-card u-card", "aria-label": say("sw.spending") }, drawChart({ ...view, totals: view.totals.map(() => 0) }, [], ports));
    const views = [["chart", MARKS.bars, "sw.chart"], ["table", MARKS.table, "sw.table"]] as const;
    const body = (): readonly HTMLElement[] => {
      const shown = this.#table ? drawTable(view, series, ports) : drawChart(view, series, ports);
      return [shown, legend(series, this.#by, w, say, this.#table ? undefined : shown)];
    };
    let drawn = body();
    // The chart and the table change places under the switch, which stays the one the pointer and the keyboard are on: its key's tip
    // goes as the pointer or the focus leaves it.
    const swap = choice({ label: say("sw.view"), role: "tablist", held: this.#table ? 1 : 0, values: views.map(([key, path, words]) => ({ name: say(words), mark: () => icon(path), key: `view:${key}` })),
      take: (index) => { this.#table = index === 1; const next = body(); drawn[0]!.replaceWith(next[0]!); drawn[1]!.replaceWith(next[1]!); drawn = next; } }).element;
    return h("section", { class: "f-card u-card", "aria-label": say("sw.spending") }, h("div", { class: "u-card-head" }, swap), ...drawn);
  }

  #lineName(reads: UsageReads, answer: SpanSpending, line: number): string {
    const one = answer.lines[line]!;
    if ((one.kind !== "model" && one.kind !== "source") || one.name === undefined) return this.ports.say(kindKey(one.kind));
    // A line read by model is the model's id as the platform filed it, the one asked for: named as cx's model menu names it where the
    // account's models list it, its maker's `Maker: ` taken off.
    if (one.kind === "model" && filedBy(this.#by) === "model") {
      const name = one.name, listed = reads.models?.available.find((model) => model.id === name || `${model.provider}/${model.id}` === name);
      return listed === undefined ? name.slice(name.indexOf("/") + 1) : plainName(listed.name);
    }
    const kind = one.kind === "model" ? "vendor" : "source";
    return this.ports.plugin(kind, one.name)?.name ?? this.ports.name?.(kind, one.name) ?? one.name;
  }

  /**
   * 余额记录, opened from its mark: the money that arrived without a payment and what became of every lot that is gone, newest first, each
   * entry saying where its money came from and went; the rules and the file at its foot.
   */
  #record(reads: UsageReads, w: Writer, opener: HTMLElement): void {
    const { say, backend } = this.ports;
    const entries = reads.record ?? [];
    // The record is a read of its own: the fee it names stands where the balance could not be read.
    const price = reads.terms?.price;
    // The session's account says whose the record is: an organization's included lots are its seats', a person's their Pro's.
    const seats = reads.me?.organization !== undefined;
    const gone = (entry: RecordEntry): string | undefined => {
      const done = entry.done;
      if (done === undefined) return undefined;
      const day = w.dayName(done.on);
      return done.left <= 0 ? say("sw.entryUsed", { day }) : say(entry.kind === "included" ? "sw.entryCleared" : "sw.entryExpired", { day, left: w.money(done.left) });
    };
    const line = (entry: RecordEntry): readonly Child[] => [w.dayName(entry.landed_on),
      entry.invited?.by !== undefined && ` · ${say("sw.entryInviter", { who: entry.invited.by })}`,
      ...(entry.paid_from_balance && price !== undefined ? [" · ", ...around(say, "sw.entryFeeBalance", "price", amount(price, w))] : []),
      gone(entry) !== undefined && ` · ${gone(entry)}`];
    const title = h("h2", { id: "u-record-title", tabindex: "-1" }, say("sw.record"));
    const box = h("dialog", { class: "f-dialog u-record", "aria-labelledby": "u-record-title" });
    // The close's words stand beside it, as the window's own close stands its: under it they lay over the first entry's amount.
    const close = tip(h("button", { type: "button", class: "f-icon", "aria-label": say("sw.closeSheet"), "data-key": "record-close", onclick: () => box.close() }, icon(MARKS.cross)), say("sw.closeSheet"), { at: "beside" });
    box.append(h("div", { class: "u-record-head" }, title, close),
      // A record that could not be read is not an empty one: it says so and offers no file. It is read as Settings opens, not as this opens.
      ...(reads.record === undefined ? [h("p", { class: "unread" }, say("sw.unread"))] : [h("ul", {}, ...entries.flatMap((entry) => [entry.debt_repaid > 0 && h("li", {}, h("div", {}, h("p", {}, say("sw.entryOwedRow")), h("p", { class: "when" }, w.dayName(entry.landed_on))), amount(-entry.debt_repaid, w)), h("li", {}, h("div", {}, h("p", {}, say(seats && entry.kind === "included" ? "sw.entryIncludedSeats" : `sw.entry.${entry.kind}`)), h("p", { class: "when" }, ...line(entry))), amount(entry.units, w))]))]),
      h("div", { class: "u-record-foot" }, termsLink(say, w, "sw.lotsRules", "balance"),
        entries.length > 0 && csvButton(backend, say, backend.recordFile(), { class: "f-btn", "data-key": "record-download" }, say("board.download"))));
    box.addEventListener("close", () => box.remove());
    (opener.closest("dialog[open]") ?? document.body).append(box);
    dialog(box, title)(opener);
  }
}

/** The room the clock's words keep to: from the foot of its tile's figure down to the first key of the card under the tiles. */
function underFigure(target: HTMLElement): Room | null {
  const room = target.closest("dialog[open]")?.getBoundingClientRect(), figure = target.closest(".u-tile")?.querySelector(".u-figure-line")?.getBoundingClientRect();
  if (room === undefined || figure === undefined) return null;
  const next = target.closest(".u-tiles")?.nextElementSibling?.querySelector("button, a[href], [role=tab]")?.getBoundingClientRect();
  return { left: room.left, top: Math.max(room.top, figure.bottom), right: room.right, bottom: next === undefined ? room.bottom : Math.min(room.bottom, next.top) };
}

/**
 * The legend under the chart: each part that spent in the span, its swatch, its name and its amount. A part under the pointer or the
 * keyboard leaves its own part of the bars whole and dims the others; 其他 holds the parts it sums in a card.
 */
function legend(series: readonly Series[], by: By, w: Writer, say: Say, chart: HTMLElement | undefined): HTMLElement {
  return h("ul", { class: "u-legend", "aria-label": say(`sw.by.${by}`) }, ...series.filter((one) => one.units > 0).map((one) => {
    const key = h("li", { class: "u-key" }, h("span", { class: `sw-swatch ${one.cls}`, "aria-hidden": "true" }), h("bdi", { class: "name" }, tie(w.language, one.name)), amount(one.units, w));
    const only = (on: boolean) => (): void => { if (chart === undefined) return; if (on) chart.dataset["only"] = one.cls; else delete chart.dataset["only"]; };
    for (const [type, on] of [["mouseenter", true], ["mouseleave", false], ["focusin", true], ["focusout", false]] as const) key.addEventListener(type, only(on));
    const rest = one.rest;
    if (rest === undefined) return key;
    const sums = say("sw.otherHelp", { n: rest.length });
    key.tabIndex = 0;
    key.dataset["key"] = "other";
    key.setAttribute("aria-label", `${one.name} ${w.money(one.units)}${w.comma}${sums}${w.comma}${rest.map((part) => `${part.name} ${w.money(part.units)}`).join(w.comma)}`);
    return tip(key, () => [h("p", { class: "sw-help quiet" }, sums), ...rest.map((part) => h("p", { class: "sw-read" }, h("bdi", { class: "name" }, part.name), amount(part.units, w)))],
      { card: true, says: true, at: "before", end: true });
  }));
}

/** The model in use is another than the default: the figure is the one that model can draw on. */
export function ownModel(reads: Pick<UsageReads, "models">): { readonly name: string } | undefined {
  const current = reads.models?.current, fallback = reads.models?.default;
  return current === undefined || fallback === undefined || (current.provider === fallback.provider && current.id === fallback.id) ? undefined : { name: current.name ?? current.id };
}

/**
 * What leads 用量, 订阅 and an organization's 账单 where the account is free, after a payment's answer: why it cannot go on. A sign-up
 * turned away has no line here: every direct sign-up is given its trial, so no day's places are spoken of. A membership paid for and yet
 * to start is not told it has none.
 */
export function leadsOf(reads: Pick<UsageReads, "me" | "subscription">, money: AccountMoney, w: Writer, say: Say, paying: Paying, seats = false): readonly HTMLElement[] {
  const lead = (words: string): HTMLElement => h("p", { class: "sw-lead floor" }, words);
  if (money.state !== "free" || paying.starting) return [];
  const why = money.free?.why;
  // Credit given by hand carries cx past the trial: with a balance to go on, nothing stops the account.
  if (why === "trial_ended") return reads.me?.balance?.can_open === true ? [] : [lead(say("sw.leadTrialOver"))];
  // A renewal the bank wants confirmed has not failed: the line names it and its sum, which 账单's own block says.
  const retry = reads.subscription?.status === "retrying" ? reads.subscription.retry : undefined;
  if (retry?.confirm === true) return seats ? [] : [lead(say("xu.renewConfirm", { amount: w.money(retry.amount) }))];
  if (why !== "membership_ended" || money.free?.ended_on === undefined) return [];
  const day = { day: w.dayName(money.free.ended_on) };
  // An organization's lead is its seats' failed charge, as `/me`'s seat state alone says it; with no seats 账单 says so in its plan row.
  if (seats) return reads.me?.organization?.seats?.state === "retrying" ? [lead(say("bill.leadFailed", day))] : [];
  return [lead(say(reads.subscription?.status === "retrying" ? "sw.leadLapsedFailed" : "sw.leadLapsed", day))];
}

/** An account that has never spent, as `/account/money` says it: one whose only lot is today's sign-up lot, untouched. */
function neverSpent(money: AccountMoney | undefined, now: number): boolean {
  if (money === undefined) return false;
  return beganToday(money, now) && money.lots[0]!.used === 0;
}

/** An account whose one lot is the sign-up's, landed today. */
function beganToday(money: AccountMoney | undefined, now: number): boolean {
  const [only, ...rest] = money?.lots ?? [];
  return only !== undefined && rest.length === 0 && only.kind === "sign_up" && only.landed_on === localDay(now);
}

/** A part of the site's terms page by its anchor's name, the same in each language. */
type TermsPart = "balance" | "pro" | "organisations" | "invitations";
/** The way to a rule's own words on the site's terms page, in the window's language, opened beside the window. */
export const termsLink = (say: Say, w: Writer, words: StringKey, part: TermsPart, key = "rules"): HTMLElement =>
  h("a", { class: "sw-link meta", href: `${SITE_PAGES[w.language].terms}#${part}`, target: "_blank", rel: "noopener", "data-key": key },
    say(words), " ↗", h("span", { class: "sw-hidden" }, say("sw.newTab")));
/** Money's face is for the seller's own money: held, arrived, spent or about to go. */
export const amount = (units: number, w: Writer, cls = ""): HTMLElement => h("span", { class: `money ${cls}`.trim() }, w.money(units));
/** A sentence with its amounts drawn as money, its other values as words: the words are split at each drawn value's place. */
export function around(say: Say, key: Parameters<Say>[0], drawn: string, value: HTMLElement, words: Readonly<Record<string, string>> = {}, more: Readonly<Record<string, HTMLElement>> = {}): readonly Child[] {
  const drawnValues = new Map<string, HTMLElement>([[drawn, value], ...Object.entries(more)]);
  const marks = Object.fromEntries([...drawnValues.keys()].map((name) => [name, `\u0000${name}\u0000`]));
  return say(key, { ...words, ...marks }).split("\u0000").map((piece, at) => (at % 2 === 1 ? drawnValues.get(piece)! : piece)).filter((piece) => piece !== "");
}
