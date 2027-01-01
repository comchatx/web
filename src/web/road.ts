import type { AccountMoney, Backend, Me, MoneyLot, SeatBounds, Spaces, Terms } from "./backend.js";
import { accountGroup, firstLetter, inUseName, switchable } from "./account-switch.js";
import { BillingView, type BillingBackend } from "./billing-page.js";
import { CreateOrg, held, orgPlan } from "./create-org.js";
import { inviteStep } from "./invite-step.js";
import { fill, h, svg, type Child } from "./dom.js";
import { hideTipWithin, menu, ORDER, tip, toast } from "./forms.js";
// cx is a classic script that sets one global; imported here so the bundle carries it (`cx.d.ts`).
import "./cx.js";
import { LANGUAGE_KEY, type DoorLanguage } from "./door-words.js";
import { AMAZON_SELLER } from "./guide-lines.js";
import { Paying } from "./paying.js";
import { ANY_LIST, PRO_LIST, roadSay, type RoadSay } from "./road-words.js";
import { writer } from "./settings-words.js";
import { SITE_PAGES } from "./site-pages.js";
import { preferredLanguage, text } from "./strings.js";
import { SOON_MS, WAIT_MS } from "./visit.js";
import type { PlatformBackend } from "./platform-backend.js";
import { LINE_MAX, SHOPS, WANTS, type SurveyAnswers } from "../shared/survey.js";
import { createdPath, DOOR_PATH, LANGUAGE_PARAM, type InvitationLink } from "../shared/door.js";
import { planMark } from "./plan-marks.js";
import { greet, greeting, welcome } from "./welcome.js";

/**
 * The road from the sign-in card to the chat page, one person's (the signed prototype `spike/signup-flow`): 创建账户 with the terms, the
 * plans with the trial, the name, and two questions whose 开始使用, or 跳过, sets the computer up. Where a person stands on it is read each
 * time the page loads, never kept: a computer set up is the chat page; without one, terms not agreed to are the terms page, a member goes
 * on to the name, and anyone else meets the plans, then the name and the questions. Inside one page load the presses move the person on.
 */
export type RoadBackend = Pick<PlatformBackend, "me" | "accountMoney" | "acceptTerms" | "setName" | "startBox" | "leave" | "spaces" | "use" | "acceptInvitation" | "declineInvitation"> & BillingBackend & Pick<Backend, "returned" | "features" | "terms" | "invite" | "seatsPrice" | "draw" | "subscription">;
export type RoadPorts = {
  readonly backend: RoadBackend;
  readonly language: DoorLanguage;
  /** This year, as the browser's calendar has it: a day in it is written without its year. */
  readonly year: number;
  /** Leaves the road for another address of this origin: the chat page, or the door. */
  readonly go: (path: string) => void;
  /** 跳过 on the plans after a trial: the chat page takes the road's place for its next load alone. */
  readonly skip: () => void;
  /** cx as the door draws it beside its name, a fresh copy each time. */
  readonly cx: () => Node;
  /** The tab's own store: a payment asked for is kept there across a way that leaves the page, as 账单 keeps it, and which account said it sells on Amazon, for cx's greeting. */
  readonly storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined;
  /** The payment session the provider sent the person back from, where the page was opened from one. */
  readonly checkout?: string;
  /** What the chat page's `/me` said of the invitation's link the person followed, handed on with the move, since that read let it go. */
  readonly link?: InvitationLink;
  /**
   * Where on the chat page a person with a computer opened the plans page: its way back. Paid, they go on in the chat. Without it such a
   * person is on the chat page.
   */
  readonly billing?: string;
  /** The door's work sign-in, its code right: the page that names the organisation, under that sign-in. */
  readonly create?: true;
  /**
   * An organisation just made, in its session: the step that invites, with the seats paid for and whether a work sign-in made it, and the
   * organisation each read asks for. With no count, the person came back to one made before, whose seats `/me` reads in its session.
   */
  readonly created?: { readonly seats?: number; readonly work: boolean; readonly organization?: string };
};
type SignedIn = Extract<Me, { kind: "signed_in" }>;

const icon = (d: string): SVGSVGElement => svg("svg", { viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" }, svg("path", { d }));
const tick = (): SVGSVGElement => icon("M3.5 8.5l3 3 6-7");
/** The road's ←, in the 24-unit box its head draws its marks in. */
const backArrow = (): SVGSVGElement => svg("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M19 12H5M11 18l-6-6 6-6" }));
// The door holds a sum with what it is a sum of (「$5.00 试用余额」) and lets the line break before it, and keeps a note's last words whole.

/**
 * The language the person chose last, as the door and the pages keep it. Where nothing is kept, an account just made keeps the language of
 * the page it was made on, which its way here names; anyone else reads the browser's.
 */
export function roadLanguage(store: Pick<Storage, "getItem" | "setItem"> | undefined, search: string, browser: readonly string[]): DoorLanguage {
  let kept: string | null = null;
  try { kept = store?.getItem(LANGUAGE_KEY) ?? null; } catch { /* a browser that keeps nothing */ }
  const named = new URLSearchParams(search).get(LANGUAGE_PARAM);
  if (kept !== null || (named !== "zh" && named !== "en")) return preferredLanguage(kept, browser);
  try { store?.setItem(LANGUAGE_KEY, named); } catch { /* the road alone is in it */ }
  return named;
}

/**
 * Opens the road on `root`: reads where the person stands and draws that page, or leaves for the chat page or the door. A read that does
 * not come back is said in the road's card, and read again as the chat page reads again; the next answer draws the road's own step.
 */
export async function openRoad(root: HTMLElement, opened: RoadPorts): Promise<void> {
  let ports = opened;
  const say = roadSay(ports.language);
  // An organisation just made is asked for by its id, so a session another tab of this browser holds on another account turns nothing away.
  if (ports.created?.organization !== undefined) ports.backend.draw?.(ports.created.organization);
  // The account read waits on the tab's token, the SDK's to give; the accounts the sign-in holds are read beside it, and the plans page's
  // head takes them when they come.
  const spaces = ports.backend.spaces().catch(() => undefined);
  const terms = ports.backend.terms().catch(() => undefined);
  const [read, money] = await Promise.all([ports.backend.me().catch(() => undefined), ports.backend.accountMoney().catch(() => undefined)]);
  if (read === undefined) {
    waitCard(root, [h("p", { class: "road-say", role: "status" }, say("status.unreachable")), doing(say("status.reconnecting"))]);
    await later();
    return openRoad(root, ports);
  }
  if (read.kind === "signed_out") { ports.go(DOOR_PATH); return; }
  const me: SignedIn = ports.link !== undefined && read.invitationLink === undefined ? { ...read, invitationLink: ports.link } : read;
  // The way back to the chat page is for a person whose computer stands there: anyone else is on the road to one.
  if (me.box !== "provisioned") { const { billing: _, ...rest } = ports; ports = rest; }
  // A person an admin removed, landing on the road, is told so once, by the chat page's one line at the window's foot.
  if (me.removedFrom !== undefined) {
    const notice = toast();
    document.body.append(notice.element);
    notice.tell(text(ports.language, "orgs.removed", { org: me.removedFrom }));
  }
  // An invitation waiting on the person, or the link they followed, is answered on the road's card first: a person with a computer of
  // their own meets it on coming back from the door, and leaves for the chat page after.
  const invited = me.invited?.[0] !== undefined || me.invitationLink !== undefined;
  const paying = new Paying(ports.storage, () => undefined, () => me.account);
  const road = (): Road => new Road(root, ports, me, money, paying, spaces, terms);
  // The organisation just made greets its admin with the step that invites; the work sign-in the door made names its organisation.
  // The account the road draws is the one each later request names, as the chat page's first draw names it; a read it waits past names none.
  const drawn = (): void => ports.backend.draw?.(me.organization?.id ?? null);
  if (ports.created !== undefined && me.organization?.role === "admin" && seatsOf(ports.created, me) !== undefined) { drawn(); road().draw("created"); if (greeting(ports.storage) === "org") { await welcome("org", say("welcome.org"), true); root.querySelector<HTMLElement>("main h1")?.focus(); } return; }
  // Come back to an organisation made before, as anyone but its admin, or with its seats unread: its chat page.
  if (ports.created !== undefined && ports.created.seats === undefined) { ports.go("/"); return; }
  // Paid, and the switch into the organisation not yet read: the page waits and reads again, and never offers the plans to pay a second time.
  if (ports.created !== undefined) { checking(root, say); await later(SOON_MS); return openRoad(root, ports); }
  drawn();
  // A work sign-in names its organisation once its terms are agreed to: one not yet agreed to meets the terms below first, as every newcomer does.
  if (creating(ports, me) && agreed(me)) { void road().creates(); return; }
  const settled = me.box === "provisioned";
  if (settled && !invited && ports.billing === undefined) { ports.go("/"); return; }
  // An invitation is answered before the plans a person with a computer opened.
  if (settled && invited) { road().draw("invited"); return; }
  if (ports.checkout !== undefined) paying.cameBack(ports.checkout);
  // A payment comes back paid to what follows it, and unpaid to the card it was asked from. While its answer is read, and while it cannot
  // be, the card says so and the plans are not drawn: a person who paid is not asked again.
  const waits = agreed(me) && paying.holding;
  if (waits) checking(root, say);
  let back = waits ? await paying.settle(ports.backend) : undefined;
  // Back from the bank the session itself answers, also where Pro already stands; a payment only the tab still holds is not waited for there.
  while (paying.unread && !paying.paid && (ports.checkout !== undefined || money?.state !== "member")) {
    await later(SOON_MS);
    back = await paying.settle(ports.backend);
  }
  const greeted = ports.checkout !== undefined && paying.paid && paying.plan;
  if (settled) {
    if (paying.paid) { if (greeted) greet("pro", ports.storage); ports.go("/"); }
    else if (back === "subscribe") await road().pay();
    else road().draw("plans");
    return;
  }
  if (greeted) await welcome("pro", say("welcome.pro"), true);
  const step = me.terms !== true ? "terms" : invited ? "invited" : money?.state === "member" || paying.paid || (money?.state === "trial" && back === undefined && taken(ports, me)) ? "name" : back === "subscribe" ? "pay" : "fork";
  if (step === "pay") await road().pay(); else road().draw(step);
}

/** The door's work sign-in, for an account that holds no organisation yet: the road's step that names one. */
const creating = (ports: RoadPorts, me: SignedIn): boolean => ports.create === true && me.organization === undefined;
/** The account is past the terms: `/me` reads them from the provider while it has no computer, and a computer is started only past them. */
const agreed = (me: SignedIn): boolean => me.box === "provisioned" || me.terms === true;
/**
 * The seats the step that invites names, each a figure read: those just paid for, the admin holding one; else, come back to it, the
 * period's count and what its members and invitations hold, from the organisation's `/me`. None where either was not read.
 */
const seatsOf = (made: NonNullable<RoadPorts["created"]>, me: SignedIn): { readonly held: number; readonly left: number } | undefined => {
  if (made.seats !== undefined) return { held: made.seats, left: made.seats - 1 };
  const { thisPeriod, inUse } = me.organization?.seats ?? {};
  return thisPeriod === undefined || inUse === undefined ? undefined : { held: thisPeriod, left: thisPeriod - inUse };
};

/** A payment paid and not confirmed yet: the card turns while the page reads again. */
const checking = (root: HTMLElement, say: RoadSay): void => waitCard(root, [h("p", { class: "road-say", role: "status" }, say("road.payChecking")), h("div", { class: "road-spin", "aria-hidden": "true" }, spinner())]);

/** A title that ends in an organisation's name may turn before it: tied to the word before, the two are too wide for a phone's line, and the name would break inside a word. */
const titleOf = (said: string): string => said.replace(/\u00a0/g, " ");
const spinner = (): HTMLElement => h("span", { class: "cl-spinner", "aria-hidden": "true" });
const doing = (said: string): HTMLElement => h("p", { class: "road-doing" }, spinner(), h("span", {}, said));

/** The road's card alone, saying what the page waits on: nothing on it can be pressed. */
function waitCard(root: HTMLElement, inside: readonly Child[]): void {
  hideTipWithin(root);
  fill(root, h("div", { class: "road" },
    h("header", { class: "road-head" }, h("span", { class: "wordmark" }, "ComChatX")),
    h("main", { class: "road-main is-card", id: "main" },
      h("div", { class: "road-column door-column" }, h("div", { class: "cl-cardBox road-card road-waits" }, h("div", { class: "cl-card" }, ...inside))))));
}

/** The chat page's way of asking again: after its wait, whether or not anyone looks at the page; right after a payment or a sign-in, sooner. */
function later(wait = WAIT_MS): Promise<void> {
  return new Promise((done) => { setTimeout(done, wait); });
}

/** The account whose trial was taken in this tab: a reload before its computer starts goes on at the name. */
const TRIAL = "cmx-trial-taken";
const taken = (ports: RoadPorts, me: SignedIn): boolean => { try { return ports.storage?.getItem(TRIAL) === me.account; } catch { return false; } };

type Step = "terms" | "invited" | "fork" | "pay" | "name" | "plans" | "created";

class Road {
  readonly #say: RoadSay;
  readonly #write: ReturnType<typeof writer>;
  readonly #billing: BillingView;
  #name = "";
  #busy = false;
  // What the questions hold while the person goes between their two pages.
  readonly #shops = new Set<string>();
  readonly #wants = new Set<string>();
  #line = "";
  // The cx the questions draw: the one a page replaces is ended by its own lifetime, frame and timer.
  #figure: ReturnType<typeof CxCharacter.mount> | undefined;
  #spaces: Spaces | undefined;
  /** The identity SDK's list of the person's organisations, asked once; what can make an organisation waits on its answer. */
  readonly #asked: Promise<Spaces | undefined>;
  #answered = false;
  /** The plans page's 组织 card drawn into its place once the list has answered. */
  #fillPlans: (() => void) | undefined;
  #step: Step | undefined;
  /** The organization the person just joined, new to ComChatX: the name page leads to its chat page. */
  #joining: string | undefined;
  #termsRead: Terms | undefined;
  /** `/terms`, read once: what makes an organisation waits on it, as on the list, for the seats' bounds the platform holds. */
  readonly #termsAsked: Promise<Terms | undefined>;
  readonly #create: CreateOrg;
  constructor(readonly root: HTMLElement, readonly ports: RoadPorts, readonly me: SignedIn, readonly money: AccountMoney | undefined, readonly paying: Paying, spaces: Promise<Spaces | undefined>,
    terms: Promise<Terms | undefined>) {
    // A seat's price and the seats' bounds print once `/terms` is read; the plans and the created card, drawn before it, are drawn again with it.
    this.#termsAsked = terms;
    void terms.then((read) => { this.#termsRead = read; if (read !== undefined && (this.#step === "fork" || this.#step === "plans" || this.#step === "created")) this.draw(this.#step); });
    this.#asked = spaces;
    void spaces.then((held) => {
      this.#spaces = switchable(held, me);
      this.#answered = held !== undefined;
      const head = this.root.querySelector(".road-head");
      if (this.#step === "fork" && head !== null && this.#spaces !== undefined) fill(head, this.#switch());
      if (this.#answered && (this.#step === "fork" || this.#step === "plans")) this.#fillPlans?.();
    });
    this.#say = roadSay(ports.language);
    const say = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text(ports.language, key, values);
    this.#write = writer({ language: ports.language, say, money: me.money, year: ports.year });
    this.#billing = new BillingView({
      backend: ports.backend, say, paying, features: () => ports.backend.features, home: () => root, base: "#/settings",
      reads: () => ({ money, me, subscription: undefined, record: undefined, spending: undefined, models: undefined, terms: undefined, kept: undefined }),
      reread: async () => undefined,
      again: async () => undefined,
      // The form is drawn again after a choice: the choice made keeps the focus, as it does in 账单.
      redraw: (key) => { this.draw("pay"); if (key !== undefined) root.querySelector<HTMLElement>(`[data-key='${key}']`)?.focus(); },
      // Paid, a person with a computer goes to the chat, which welcomes them over itself; a newcomer is welcomed here and gives a name.
      go: () => this.#paid(),
      unsettled: () => { void this.#unsettled(); },
    });
    const sayApp = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text(ports.language, key, values);
    this.#create = new CreateOrg({
      backend: ports.backend, say: this.#say, words: sayApp, write: this.#write, me, work: ports.create === true, storage: ports.storage,
      price: () => this.#termsRead?.seat_price,
      // Asked for a member alone: one who has cancelled is still a member, until the period's last day.
      pro: me.organization === undefined && money?.state === "member" ? ports.backend.subscription().then((held) => (held.status === "active" ? money.renewal.price : undefined), () => undefined) : Promise.resolve(undefined),
      page: (main, head) => this.#page(main, { head, back: true }),
      card: (main) => this.#page(main, { card: true }),
      cardBox: (...inside) => this.#cardBox(...inside),
      plans: () => this.draw(this.ports.billing === undefined ? "fork" : "plans"),
    });
  }

  draw(step: Step): void {
    this.#step = step;
    if (step === "terms") this.#page(this.#terms(), { card: true, foot: true });
    // The plans and the name pages carry the terms page's foot too, the address and the way to another, so no step of the road is without a way out.
    else if (step === "fork") this.#page(this.#fork(), { head: this.#switch(), foot: true });
    else if (step === "pay") this.#page(this.#pay(), { head: this.#payHead(), back: true });
    else if (step === "invited") this.#invitedPage();
    else if (step === "plans") this.#page(this.#fork(this.ports.billing), { head: this.#back(this.ports.billing!), back: true });
    else if (step === "created") this.#created();
    else this.#page(this.#namePage(), { foot: true });
  }

  /**
   * The plans page's head for a person in an organisation, where the wordmark stands for anyone else: the account in use, whose own has
   * no computer yet, and the corner's group of accounts under it, so there is a way back; a press switches as the corner's does.
   */
  #switch(): Child {
    const spaces = this.#spaces;
    if (spaces === undefined) return undefined;
    const say = (key: "space.own" | "space.switch"): string => text(this.ports.language, key);
    const name = inUseName(spaces, say("space.own"));
    const who = this.me.name ?? this.me.email ?? "";
    const words = h("span", { class: "road-space-name" }, name);
    const button = tip(h("button", { type: "button", class: "road-space", "aria-label": `${say("space.switch")}${this.ports.language === "zh" ? "：" : ": "}${name}` },
      spaces.active !== null && h("span", { class: "f-account-mark", "aria-hidden": "true" }, firstLetter(name)), words,
      svg("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: "M8 10l4-4 4 4" }), svg("path", { d: "M8 14l4 4 4-4" }))),
      () => (words.scrollWidth > words.clientWidth + 1 ? [name] : []));
    const list = h("div", { class: "f-menu", role: "menu", "aria-label": say("space.switch") },
      accountGroup({ spaces, own: say("space.own"), who, label: say("space.switch"), use: (id) => { void this.ports.backend.use(id).catch(() => undefined); } }));
    menu(button, list, { order: ORDER.below, end: "centre" });
    return h("div", { class: "road-switch" }, button, list);
  }

  /** The page around every step: the wordmark, the step, and under the terms the address verified with the way to another. */
  #page(main: readonly Child[], { card = false, foot = false, head, back = false }: { readonly card?: boolean; readonly foot?: boolean; readonly head?: Child | readonly Child[]; readonly back?: boolean }): void {
    const say = this.#say;
    const email = this.me.email;
    // A step drawn again takes the tip of the one it replaces with it.
    hideTipWithin(this.root);
    fill(this.root, h("div", { class: "road" },
      h("header", { class: `road-head${back ? " has-back" : ""}` }, ...(Array.isArray(head) ? head : [head ?? h("span", { class: "wordmark" }, "ComChatX")])),
      h("main", { class: `road-main${card ? " is-card" : ""}`, id: "main" }, ...main),
      foot && h("footer", { class: "road-foot" },
        email !== undefined && h("p", {}, ...this.#around("foot.verified", { email: h("b", {}, email) })),
        h("p", {}, h("button", { type: "button", class: "road-link", onclick: () => { void this.ports.backend.leave().catch(() => undefined); } }, say("foot.other"))))));
    // A new step takes the keyboard to its heading, where a screen reader starts reading it; a step that puts it in a control does so after.
    const heading = this.root.querySelector<HTMLElement>("main h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus();
  }

  /** A line with elements in it: the words around each `{name}` stay text. */
  #around(key: Parameters<RoadSay>[0], parts: Readonly<Record<string, Node>>): readonly Child[] {
    const marked = Object.fromEntries(Object.keys(parts).map((name) => [name, `{${name}}`]));
    return this.#say(key, marked).split(/(\{\w+\})/).map((piece) => {
      const one = /^\{(\w+)\}$/.exec(piece);
      return one !== null && parts[one[1]!] !== undefined ? parts[one[1]!]! : piece.replace(/^ | $/g, " ");
    });
  }

  #cardBox(...inside: readonly Child[]): HTMLElement {
    return h("div", { class: "road-column door-column" }, h("div", { class: "cl-cardBox road-card" }, h("div", { class: "cl-card" }, ...inside)));
  }

  /**
   * A press that waits on the platform: one at a time, its button off meanwhile; a refusal or no answer says so under it, and it may be
   * pressed again. Off is `aria-disabled`, not `disabled`, so the button pressed keeps the keyboard through the wait and after a failure.
   */
  async #pressing(buttons: readonly HTMLButtonElement[], bad: HTMLElement | undefined, act: () => Promise<boolean>, ring?: HTMLButtonElement): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    for (const button of buttons) button.setAttribute("aria-disabled", "true");
    // The press that was heard keeps its word's room under a ring until its requests end, and through the page it opens.
    // Its word, unseen under the ring, stays its name; a mark with a name of its own (↑) keeps that.
    const named = ring?.hasAttribute("aria-label") === true;
    if (ring !== undefined) { ring.classList.add("busy"); ring.setAttribute("aria-busy", "true"); if (!named) ring.setAttribute("aria-label", ring.textContent ?? ""); ring.append(h("span", { class: "f-spin", "aria-hidden": "true" })); }
    const done = await act().catch(() => false);
    this.#busy = false;
    if (done) return;
    for (const button of buttons) button.removeAttribute("aria-disabled");
    if (ring !== undefined) { ring.classList.remove("busy"); ring.removeAttribute("aria-busy"); if (!named) ring.removeAttribute("aria-label"); ring.querySelector(".f-spin")?.remove(); }
    if (bad !== undefined) bad.hidden = false;
  }

  /** Claude's payment page, opened once the account's saved cards are read, so a card on file stands as its row. */
  async pay(): Promise<void> {
    await this.#billing.readCards();
    this.draw("pay");
  }

  /** 订阅 on the plans: it turns while the cards are read, and the payment page follows; the read has no failure to say. */
  #subscribe(press: HTMLButtonElement): void { void this.#pressing([press], undefined, async () => { await this.pay(); return true; }, press); }

  #terms(): readonly Child[] {
    const say = this.#say;
    const language = this.ports.language;
    const missed = h("p", { class: "road-bad", id: "terms-bad", role: "alert", hidden: true }, say("terms.missed"));
    const failed = h("p", { class: "road-bad is-alone", role: "alert", hidden: true }, say("pl.toastNotDone"));
    // The box is named by its whole sentence: a screen reader leaves the links out of a label's words, and read 「我已阅读并同意和」.
    const agree = h("input", { type: "checkbox", class: "cl-formFieldCheckboxInput", id: "agree", "aria-label": say("terms.agree", { terms: say("legal.terms"), privacy: say("legal.privacy") }).replaceAll("\u2060", ""), onchange: () => { if (agree.checked) { missed.hidden = true; agree.removeAttribute("aria-invalid"); agree.removeAttribute("aria-describedby"); } } });
    const news = h("input", { type: "checkbox", class: "cl-formFieldCheckboxInput", id: "news" });
    const outside = (which: "terms" | "privacy"): HTMLElement =>
      h("a", { href: SITE_PAGES[language][which], target: "_blank", rel: "noopener" }, say(`legal.${which}`), h("span", { class: "door-unseen" }, say("legal.newTab")));
    const go: HTMLButtonElement = h("button", { type: "button", class: "cl-formButtonPrimary", onclick: () => {
      if (!agree.checked) {
        missed.hidden = false;
        agree.setAttribute("aria-invalid", "true");
        agree.setAttribute("aria-describedby", "terms-bad");
        agree.focus();
        return;
      }
      failed.hidden = true;
      void this.#pressing([go], failed, async () => {
        await this.ports.backend.acceptTerms(news.checked);
        if (creating(this.ports, this.me)) { void this.creates(); return true; }
        this.draw(this.me.invited?.[0] !== undefined || this.me.invitationLink !== undefined ? "invited" : this.money?.state === "member" ? "name" : "fork");
        return true;
      });
    } }, say("terms.go"));
    return [
      h("h1", { class: "section-title road-title" }, say("terms.title")),
      h("p", { class: "road-sub" }, say("terms.sub")),
      this.#cardBox(
        h("div", { class: "road-ticks" },
          h("div", { class: "road-tick f-pick" }, agree, h("label", { class: "cl-formFieldCheckboxLabel", for: "agree" }, ...this.#around("terms.agree", { terms: outside("terms"), privacy: outside("privacy") })), missed),
          h("div", { class: "road-tick f-pick" }, news, h("label", { class: "cl-formFieldCheckboxLabel", for: "news" }, say("terms.news")))),
        go, failed),
    ];
  }

  /**
   * The organization's invitation (the road signed on 2026-11-13, its two presses Claude's): who invites the person and to what, what the
   * organization's computer holds, 接受邀请 and 拒绝邀请. A link that waits on another address, or is gone, says so, with the way on as a
   * person alone; an organization full by then says so where its press stood.
   */
  #invitedPage(state?: "full" | "gone"): void {
    const say = this.#say, me = this.me;
    const invitation = me.invited?.[0];
    const link = state ?? (me.invitationLink === undefined && invitation !== undefined ? undefined : me.invitationLink ?? "gone");
    const own = (): void => { if (me.box === "provisioned") this.ports.go("/"); else this.draw(this.money?.state === "member" ? "name" : "fork"); };
    const failed = h("p", { class: "road-bad is-alone", role: "alert", hidden: true }, say("pl.toastNotDone"));
    const primary = (words: string, act: () => void): HTMLButtonElement => h("button", { type: "button", class: "cl-formButtonPrimary", onclick: act }, words);
    const header = (key: "invite.gone"): HTMLElement => h("div", { class: "cl-header" }, h("h1", { class: "cl-headerTitle" }, say(key)));
    if (link === "elsewhere") {
      this.#page([this.#cardBox(header("invite.gone"), h("p", { class: "road-words" }, say("invite.otherWhat", { me: me.email ?? "" })),
        h("div", { class: "road-acts" }, primary(say("foot.other"), () => { void this.ports.backend.leave().catch(() => undefined); }),
          h("button", { type: "button", class: "road-second", onclick: own }, say("invite.own"))))], { card: true });
      return;
    }
    if (link === "gone" || invitation === undefined) {
      this.#page([this.#cardBox(header("invite.gone"), h("p", { class: "road-words" }, say("invite.goneWhat", { me: me.email ?? "" })), primary(say("invite.own"), own))], { card: true, foot: true });
      return;
    }
    const org = invitation.organization.name;
    const top = h("div", { class: "road-org" }, h("span", { class: "road-org-mark", "aria-hidden": "true" }, [...org][0] ?? ""),
      h("div", {}, h("h1", { class: "cl-headerTitle" }, titleOf(say("invite.title", { org }))), invitation.inviter !== undefined && h("p", { class: "road-by" }, say("invite.by", { who: invitation.inviter }))));
    if (state === "full") {
      this.#page([this.#cardBox(top, h("p", { class: "road-words" }, say("invite.full", { org, inviter: invitation.inviter ?? "" })),
        h("button", { type: "button", class: "road-second", onclick: own }, say("invite.own")))], { card: true, foot: true });
      return;
    }
    const go: HTMLButtonElement = primary(say("invite.go"), () => {
      failed.hidden = true;
      void this.#pressing([go, no], failed, async () => {
        const answer = await this.ports.backend.acceptInvitation(invitation.id);
        if (answer !== "accepted") { this.#invitedPage(answer); return true; }
        // One who has an account of their own goes straight to the organization's chat page; one new to ComChatX is named first.
        if (me.box === "provisioned") { await this.ports.backend.use(invitation.organization.id); return true; }
        this.#joining = invitation.organization.id;
        this.draw("name");
        return true;
      });
    });
    const no: HTMLButtonElement = h("button", { type: "button", class: "road-link", onclick: () => {
      failed.hidden = true;
      void this.#pressing([go, no], failed, async () => { await this.ports.backend.declineInvitation(invitation.id); own(); return true; });
    } }, say("invite.no"));
    this.#page([this.#cardBox(top, h("p", { class: "road-words" }, say("invite.shared")), h("div", { class: "road-acts" }, go, no), failed)], { card: true, foot: true });
  }

  /**
   * 组织's key on the plans: a person who already administers an organisation is taken into it, the first the list holds, and nothing is
   * sold again; anyone else, a member of another's organisation too, founds their own, this card being a member's only road to one. A
   * switch the vendor refuses leaves the plans as they are, as the switcher's does.
   */
  #found(seats: SeatBounds): void {
    const held = this.#belongs();
    if (held === undefined) { this.#create.start(seats); return; }
    void this.ports.backend.use(held.id).catch(() => undefined);
  }
  /** The organisation the plans' 组织 card switches to, where the person already administers one. */
  #belongs(): { readonly id: string; readonly name: string } | undefined {
    return this.#spaces?.organizations.find((one) => one.admin === true);
  }

  /**
   * The work sign-in's step that names an organisation, once the list of the person's organisations and `/terms` have answered: an account
   * that holds one already is taken into it, as a person who paid and closed the tab comes back by the door; one that holds none names its
   * own. Until both answer nothing here can be pressed. A refused list or switch is the road's unreachable line, read again after the chat
   * page's wait, as a refused `/terms` is where no organisation is listed; one listed is entered all the same.
   */
  async creates(): Promise<void> {
    waitCard(this.root, [h("div", { class: "road-spin", "aria-hidden": "true" }, spinner())]);
    const [held, terms] = await Promise.all([this.#asked, this.#termsAsked]);
    const first = held?.organizations[0];
    if (held !== undefined && first === undefined && terms !== undefined) { this.#create.start(terms.seats); return; }
    if (first !== undefined && await this.ports.backend.use(first.id, createdPath(undefined, false, first.id)).then(() => true, () => false)) return;
    waitCard(this.root, [h("p", { class: "road-say", role: "status" }, this.#say("status.unreachable")), doing(this.#say("status.reconnecting"))]);
    await later(SOON_MS);
    return openRoad(this.root, this.ports);
  }

  /**
   * The step after an organisation is made, in its session (the signed creation pages, with the members sheet's step in the place they left
   * for it): the sum paid, said once; 添加成员's step in the card, the admin holding one of the seats; 跳过 to the organisation's chat page;
   * and where the person's own account is.
   */
  #created(): void {
    const say = this.#say, made = this.ports.created!, name = this.me.organization?.name ?? "";
    // The road draws this step only where both figures were read.
    const { held, left } = seatsOf(made, this.me)!;
    const price = this.#termsRead?.seat_price;
    const host = h("div", { class: "road-invite" });
    const failed = h("p", { class: "road-bad is-alone", role: "alert", hidden: true }, say("pl.toastNotDone"));
    // To the chat page: the organisation's computer is set up here, as the survey's 跳过 sets one up, answering nothing, so a person who
    // gave their name and 身份 on their own account's road is not asked them again; one who never gave a name meets the road's two pages.
    const toChat = (): void => {
      if (this.me.name === undefined) { this.ports.go("/"); return; }
      failed.hidden = true;
      void this.#pressing([skip], failed, async () => {
        const done = await this.ports.backend.startBox();
        if (done) this.ports.go("/");
        return done;
      }, skip);
    };
    const skip: HTMLButtonElement = h("button", { type: "button", class: "road-link", "data-key": "skip", onclick: toChat }, say("fork.notNow"));
    this.#page([this.#cardBox(
      h("div", { class: "road-org" }, h("span", { class: "road-org-mark", "aria-hidden": "true" }, [...name][0] ?? ""), h("h1", { class: "cl-headerTitle" }, titleOf(say("created.title", { org: name })))),
      h("p", { class: "road-words" }, say("created.later")),
      host, failed,
      h("p", { class: "road-fine" }, made.work ? say("created.ownElsewhere") : say("created.ownStays", { org: name })))], { card: true });
    const words = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text(this.ports.language, key, values);
    // The most is the organisation's own from its `/me`, else `/terms`'; the step stands once either is read.
    const most = this.me.organization?.seats?.most ?? this.#termsRead?.seats.most;
    if (most === undefined) return;
    inviteStep({
      backend: this.ports.backend, say: words, w: this.#write, home: this.root, opener: skip,
      held, left, most, known: this.me.email === undefined ? [] : [this.me.email], price, lastDay: undefined,
      toCard: () => this.ports.go("/#/organization/billing"), sent: toChat,
    }, { host, skip });
  }

  #paid(): void {
    const { billing, storage, go } = this.ports;
    if (billing !== undefined) { greet("pro", storage); go("/"); } else void welcome("pro", this.#say("welcome.pro")).then(() => this.draw("name"));
  }

  /** The form is done and does not say it was paid: the card turns until the platform says so, and nothing is asked for a second time. */
  async #unsettled(): Promise<void> {
    checking(this.root, this.#say);
    while (this.paying.holding && !this.paying.paid) {
      await later(SOON_MS);
      await this.paying.settle(this.ports.backend);
    }
    if (this.paying.paid) this.#paid(); else this.draw(this.ports.billing === undefined ? "fork" : "plans");
  }

  /** The plans page's head as the chat page opens it: the bare arrow back to where 订阅 was pressed, and the wordmark. */
  #back(billing: string): readonly Child[] {
    return [h("a", { class: "road-back-arrow", "data-key": "back", href: billing, "aria-label": this.#say("back") }, backArrow()),
      h("span", { class: "road-brand" }, h("span", { class: "wordmark" }, "ComChatX"))];
  }

  /** The account's own sign-up lot, where one still runs: what it holds, its last day, and who invited the person. */
  #lot(): MoneyLot | undefined { return this.money?.lots.find((lot) => lot.kind === "sign_up"); }

  /**
   * The plans. Opened from 账单 (`billing`), the page is past the road: no trial strip, no 跳过, and Pro's press is the person's own —
   * 当前方案, off, for one who holds Pro; else 订阅 — whose 订阅 is 账单's.
   */
  #fork(billing?: string): readonly Child[] {
    const say = this.#say;
    const lot = this.#lot();
    const ended = billing === undefined && this.money !== undefined && this.money.state !== "trial";
    const sw = (key: "plan.current" | "sw.subscribe"): string => text(this.ports.language, key);
    const holds = this.money?.state === "member", lapsed = this.money?.state === "free" && this.money.free?.why === "membership_ended";
    const subscribe = (event: Event): void => { this.#subscribe(event.currentTarget as HTMLButtonElement); };
    const go = billing === undefined ? h("button", { type: "button", class: "btn btn-primary btn-block", onclick: subscribe }, say("plan.pro.go"))
      : holds ? h("button", { type: "button", class: "btn btn-block", "aria-disabled": "true" }, sw("plan.current"))
      : h("button", { type: "button", class: "btn btn-primary btn-block", onclick: subscribe }, lapsed ? sw("sw.subscribe") : say("plan.pro.go"));
    // 组织 stands beside Pro where the page takes payments, as Pro's own 订阅 does: without it nothing can make one. It waits on
    // the list of the person's organisations and on `/terms`, as the work sign-in's step that names one does; either refused leaves it undrawn.
    const org = (): HTMLElement | false => {
      const read = this.#termsRead;
      return this.ports.backend.features.checkout && this.#answered && read !== undefined && orgPlan(say, this.#write, read.seat_price, read.seats, () => this.#found(read.seats), this.#belongs()?.name);
    };
    const by = lot?.invited?.by;
    const list = (...keys: readonly Parameters<RoadSay>[0][]): HTMLElement => h("ul", { class: "plan-list", role: "list" }, ...keys.map((key) => h("li", {}, tick(), h("span", {}, ...held(say(key))))));
    const pro = h("article", { class: "plan", "aria-labelledby": "plan-pro" },
      planMark("pro", "plan-icon"),
      h("h3", { class: "plan-name", id: "plan-pro" }, "Pro"),
      h("p", { class: "plan-note" }, say("plan.pro.for")),
      h("p", { class: "plan-price" }, "$10.00"),
      h("p", { class: "plan-note" }, ...held(say("plan.pro.note"))),
      go,
      // Under the key, that the renewal can be cancelled at any time, as the site's card says it; 组织's card keeps the row empty.
      h("p", { class: "plan-fine" }, say("plan.pro.fine")),
      h("hr", { class: "plan-rule" }),
      h("div", {}, list(...PRO_LIST), h("p", { class: "plan-lead" }, say("plan.any")), list(...ANY_LIST)));
    const plans = h("div", { class: "plans" });
    this.#fillPlans = (): void => { const card = org(); plans.className = card === false ? "plans is-one" : "plans"; plans.replaceChildren(pro, ...(card === false ? [] : [card])); };
    this.#fillPlans();
    return [
      h("h1", { class: "section-title road-title" }, say("fork.title")),
      ended && h("p", { class: "road-sub" }, say("fork.ended")),
      h("div", { class: "road-plans" },
        !ended && billing === undefined && h("div", { class: "trial" },
          h("p", { class: "trial-words" },
            lot !== undefined && say("fork.line", { amount: this.#write.money(lot.remainder), day: this.#write.dayName(lot.ends_on) }),
            by !== undefined && h("br"), by !== undefined && h("span", { class: "road-by" }, say("note.invited", { who: by }))),
          h("button", { type: "button", class: "btn btn-primary", onclick: () => { try { this.ports.storage?.setItem(TRIAL, this.me.account); } catch { /* a reload shows the plans again */ } this.draw("name"); } }, say("fork.trial.go"))),
        plans),
      ended && h("p", { class: "road-skip" }, h("button", { type: "button", class: "road-link", onclick: () => { this.ports.skip(); this.ports.go("/"); } }, say("fork.notNow"))),
    ];
  }

  /**
   * 订阅 as Claude's payment page: the payment method under the page's heading, and beside it the order card with the total, the day it
   * renews, the agreement and the press, whose payment goes on to the name. The arrow is the way back to the plans.
   */
  #pay(): readonly Child[] {
    const sw = (key: Parameters<typeof text>[1]): string => text(this.ports.language, key);
    // Unread, the account's money gives the form nothing to ask: the page says so, and the arrow still stands.
    const read = this.money === undefined ? undefined : this.#billing.planCard(this.#write, (on) => this.#holding(on));
    return [h("div", { class: "cfg" },
      h("div", { class: "cfg-head" }, h("h1", { class: "cl-headerTitle" }, sw("sw.g.method"))),
      h("div", { class: "cfg-left" }, h("section", { class: "cfg-part" }, read?.method ?? h("p", { class: "sw-card-bad road-pay" }, sw("sw.unread")))),
      read?.order)];
  }

  #payHead(): readonly Child[] {
    return [h("button", { type: "button", class: "road-back-arrow", "data-key": "back", "aria-label": this.#say("back"), onclick: () => { this.paying.clearUnpaid(); this.#billing.forget(); this.draw(this.ports.billing === undefined ? "fork" : "plans"); } }, backArrow()),
      h("span", { class: "road-brand" }, h("span", { class: "wordmark" }, "ComChatX"))];
  }

  // While a payment confirms, the arrow would draw a new form that could be paid as well: it waits for its answer.
  #holding(on: boolean): void {
    for (const one of this.root.querySelectorAll<HTMLButtonElement>(".road-back-arrow")) one.disabled = on;
  }

  #cx(): HTMLElement { return h("div", { class: "road-cx-holder" }, this.ports.cx()); }

  #namePage(): readonly Child[] {
    const say = this.#say;
    // A name already given, as a member removed from an organisation gave it there, stands in the field, to be kept or changed.
    const field = h("input", { type: "text", id: "call", autocomplete: "nickname", maxlength: "64", "aria-labelledby": "name-ask", value: this.me.name ?? "" });
    const press: HTMLButtonElement = tip(h("button", { type: "submit", class: "road-go is-icon", "aria-label": say("name.go"), disabled: field.value.trim() === "" }, icon("M8 13V3M3.5 7.5 8 3l4.5 4.5")), say("name.go"));
    const failed = h("p", { class: "road-bad is-alone", role: "alert", hidden: true }, say("pl.toastNotDone"));
    field.addEventListener("input", () => { press.disabled = field.value.trim() === ""; });
    const form = h("form", { class: "road-name", onsubmit: (event) => {
      event.preventDefault();
      const name = field.value.trim();
      if (name === "") return;
      failed.hidden = true;
      void this.#pressing([press], failed, async () => {
        await this.ports.backend.setName(name);
        this.#name = name;
        // Named after joining, the person goes to the organization's chat page: its computer is the organization's.
        if (this.#joining !== undefined) { await this.ports.backend.use(this.#joining); return true; }
        this.#page(this.#ask(false), {});
        return true;
      }, press);
    } }, field, press);
    queueMicrotask(() => field.focus());
    return [h("div", { class: "road-ask" }, this.#cx(), h("h1", { class: "road-question", id: "name-ask" }, say("name.ask")), form, failed)];
  }


  /**
   * cx itself, not the door's still drawing, cut to the door's frame and size so nothing around it moves: it waves once on the first
   * question, stands when the person comes back to it, and studies on the second. With reduced motion each is its still frame.
   */
  #liveCx(state: "greeting" | "ready" | "analysing"): HTMLElement {
    const holder = h("div", { class: "road-cx-holder" });
    this.#figure?.destroy();
    this.#figure = CxCharacter.mount(holder, { size: 67.2, state });
    const drawing = this.#figure.element;
    drawing.setAttribute("viewBox", "-78 -40 156 81");
    drawing.setAttribute("focusable", "false");
    drawing.classList.add("road-cx");
    drawing.style.display = "";
    return holder;
  }

  /**
   * The two questions, one a page: who the person is, then what cx should help with and a line of their own. 继续 carries the first on,
   * 返回 brings it back as it was left; 开始使用 sends what is answered and 跳过 sends nothing, and either sets the computer up.
   */
  #ask(second: boolean, back = false): readonly Child[] {
    const say = this.#say;
    const zh = this.ports.language === "zh";
    // Enter on an option chooses it, as Space does: left to the form, it would be the page's press, made with the answers half given.
    const tickOn = (event: Event): void => {
      if ((event as KeyboardEvent).key !== "Enter") return;
      event.preventDefault();
      const box = event.target as HTMLInputElement;
      box.checked = !box.checked;
      box.dispatchEvent(new Event("change", { bubbles: true }));
    };
    // An option is a block with nothing drawn before its words; its tick box is kept, not drawn, for the keyboard and a screen reader.
    // Its name is its words, not its value: a reader that names a box by its value would say the key the survey sends.
    const block = (key: string, words: string, held: Set<string>): HTMLElement => {
      const box = h("input", { type: "checkbox", class: "door-unseen", value: key, checked: held.has(key), onkeydown: tickOn, "aria-labelledby": `ask-${key}`,
        onchange: () => { if (box.checked) held.add(key); else held.delete(key); } });
      return h("label", { class: "f-block" }, box, h("span", { id: `ask-${key}` }, words));
    };
    // A space stands before 「可多选」, but not after a full-width mark, which holds its own room.
    const many = (question: string): readonly Child[] => [zh && /[？。！]$/.test(question) ? "" : " ", h("span", { class: "road-many" }, say("ask.many"))];
    const group = (id: string, heading: HTMLElement, blocks: readonly HTMLElement[]): HTMLElement =>
      h("fieldset", { class: "road-group", "aria-labelledby": id }, heading, h("div", { class: "road-chips" }, ...blocks));
    const failed = h("p", { class: "road-bad is-alone", role: "alert", hidden: true }, say("pl.toastNotDone"));
    const start = (answers: SurveyAnswers | undefined, pressed?: HTMLButtonElement): void => {
      failed.hidden = true;
      void this.#pressing([go, quiet], failed, async () => {
        const done = await this.ports.backend.startBox(answers);
        // The start is made: a store that will not write costs the greeting alone.
        if (done && answers?.shops.includes("amazonSeller") === true) try { this.ports.storage?.setItem(AMAZON_SELLER, this.me.account); } catch { /* cx greets with T1n */ }
        if (done) this.ports.go("/");
        return done;
      }, pressed);
    };
    const busy = (): boolean => go.getAttribute("aria-disabled") === "true";
    const line = h("input", { type: "text", id: "ask-line", maxlength: String(LINE_MAX), autocomplete: "off", value: this.#line, oninput: () => { this.#line = line.value; } });
    const go: HTMLButtonElement = h("button", { type: "submit", class: "road-go" }, h("span", { class: "f-word" }, say(second ? "pick.go" : "name.go")));
    const quiet: HTMLButtonElement = h("button", { type: "button", class: "road-link", onclick: () => {
      if (busy()) return;
      if (second) this.#page(this.#ask(false, true), {});
      else start(undefined);
    } }, say(second ? "back" : "fork.notNow"));
    const form = h("form", { class: "road-asks", onsubmit: (event) => {
      event.preventDefault();
      if (busy()) return;
      if (!second) { this.#page(this.#ask(true), {}); return; }
      const said = this.#line.trim();
      const answers: SurveyAnswers = { shops: SHOPS.filter((one) => this.#shops.has(one)), wants: WANTS.filter((one) => this.#wants.has(one)), ...(said === "" ? {} : { line: said }) };
      start(answers.shops.length + answers.wants.length > 0 || said !== "" ? answers : undefined, go);
    } },
      !second && h("div", { class: "road-first" },
        h("p", { class: "road-question", id: "ask-hello" }, say("ask.hello", { name: this.#name })),
        group("ask-shops", h("h1", { class: "road-question", id: "ask-shops", "aria-describedby": "ask-hello" }, say("ask.shops"), ...many(say("ask.shops"))),
          SHOPS.map((one) => block(one, say(`ask.shop.${one}`), this.#shops)))),
      second && group("ask-next", h("h1", { class: "road-question", id: "ask-next" }, say("ask.next.ask"), ...many(say("ask.next.ask"))),
        WANTS.map((one) => block(one, say(`ask.next.${one}`), this.#wants))),
      second && h("div", { class: "road-line" }, h("label", { class: "cl-formFieldLabel", for: "ask-line" }, say("ask.line")), line),
      failed,
      h("div", { class: "road-ask-acts" }, go, quiet));
    return [h("div", { class: "road-ask" }, this.#liveCx(second ? "analysing" : back ? "ready" : "greeting"), form)];
  }
}
