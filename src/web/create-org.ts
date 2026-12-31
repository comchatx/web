import { BeingMade, type Backend, type Me, type SeatBounds } from "./backend.js";
import { h, svg, type Child } from "./dom.js";
import { NAME_MOST } from "./org-page.js";
import { cardForm, orderNote } from "./pay-step.js";
import { termsLink } from "./usage-page.js";
import { sessionOf } from "./paying.js";
import { greet } from "./welcome.js";
import { heldParts, ORG_LIST, type RoadSay } from "./road-words.js";
import { seatCount, type SeatsPast } from "./seats-step.js";
import type { Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { SOON_MS } from "./visit.js";
import { createdPath } from "../shared/door.js";
import { isPublicMailbox } from "../shared/public-mailbox.js";
import { planMark } from "./plan-marks.js";
import { firstLetter } from "./account-switch.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type CreateBackend = Pick<Backend, "payIn" | "payForm" | "returned" | "use" | "leave">;
export type CreatePorts = {
  readonly backend: CreateBackend;
  readonly say: RoadSay;
  readonly write: Writer;
  /** A seat's monthly price, from `/terms`; the lines that print it are left out where it was not read. */
  readonly price: () => number | undefined;
  readonly me: Extract<Me, { kind: "signed_in" }>;
  /** What the person's own Pro costs a month, where it renews: an organisation is an account of its own and ends nothing of it, which is said before the payment. */
  readonly pro: Promise<number | undefined>;
  /** The product's own words, for the provider's form. */
  readonly words: Say;
  /** The page around a step: its main, and its head with ← at its start. */
  readonly page: (main: readonly Child[], head: readonly Child[]) => void;
  /** The road's card around a step. */
  readonly card: (main: readonly Child[]) => void;
  readonly cardBox: (...inside: readonly Child[]) => HTMLElement;
  /** The plans page the pages were opened from. */
  readonly plans: () => void;
  /** The sign-in is the one a work address was signed in with from another, the organisation's own. */
  readonly work: boolean;
  /** The tab's own store, where the welcome waits for the organisation's page. */
  readonly storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined;
};

const tick = (): SVGSVGElement => svg("svg", { viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M3.5 8.5l3 3 6-7" }));
/** A plan's line with the phrase it keeps to one line held so (`heldParts`), as the site's cards draw it. */
export const held = (said: string): readonly Child[] => { const cut = heldParts(said); return cut === undefined ? [said] : [cut[0], h("span", { class: "nowrap" }, cut[1]), ...(cut[2] === "" ? [] : [cut[2]])]; };
const later = (): Promise<void> => new Promise((done) => { setTimeout(done, SOON_MS); });

/**
 * The 组织 card beside Pro on the plans page (`spike/hive-create`): its price a seat's and the seats' bounds, from `/terms`, what an
 * organisation holds, and 创建组织, which opens the pages that make one; for an account that already administers one, 切换到 and its name.
 */
export function orgPlan(say: RoadSay, write: Writer, price: number | undefined, seats: SeatBounds, create: () => void, belongs?: string): HTMLElement {
  const list = (...lines: readonly string[]): HTMLElement => h("ul", { class: "plan-list", role: "list" }, ...lines.map((line) => h("li", {}, tick(), h("span", {}, line))));
  return h("article", { class: "plan", "aria-labelledby": "plan-org" },
    planMark("org", "plan-icon"),
    h("h3", { class: "plan-name", id: "plan-org" }, say("fork.org.name")),
    h("p", { class: "plan-note" }, say("fork.org.for", { least: seats.least, most: seats.most })),
    price !== undefined && h("p", { class: "plan-price" }, write.money(price)),
    price !== undefined && h("p", { class: "plan-note" }, ...held(say("fork.org.note", { price: write.money(price) }))),
    h("button", { type: "button", class: "btn btn-primary btn-block", "data-key": "create-org", onclick: create }, belongs === undefined ? say("fork.org.go") : say("fork.org.switch", { org: belongs })),
    h("p", { class: "plan-fine" }),
    h("hr", { class: "plan-rule" }),
    h("div", {}, h("p", { class: "plan-lead" }, say("fork.org.plus")), list(...ORG_LIST.map((key) => say(key)))));
}

/**
 * The pages that make an organisation (the signed creation pages, Claude's two): its name on a page of its own, then the seats, the
 * order and the payment on one page. For an address the platform calls a public mailbox a step stands first: a work address, and the
 * door's code sent to it. Nothing is made until the payment lands: once the provider says paid, the page waits for the platform to name
 * the organisation, then the browser switches into it, where the step that invites stands.
 */
export class CreateOrg {
  #name = "";
  #seats: number | undefined;
  constructor(readonly ports: CreatePorts) {}

  /**
   * 创建组织 on the plans page: the work address first where the address in use is a public mailbox. The bounds are `/terms`', which the
   * platform enforces, refusing a count outside them at checkout.
   */
  start(bounds: SeatBounds): void { if (this.ports.me.publicMailbox === true) this.work(); else this.name(bounds); }

  /** The step for a public mailbox: a work address, refused where it is one too; the code is the door's, under the address given. */
  work(): void {
    const { say, write } = this.ports;
    const field = h("input", { class: "cl-formFieldInput", id: "work-email", type: "text", inputmode: "email", autocomplete: "email", spellcheck: "false" });
    const bad = h("p", { class: "road-bad is-alone", id: "work-bad", role: "alert", hidden: true });
    const failed = h("p", { class: "road-bad is-alone", role: "alert", hidden: true }, say("pl.toastNotDone"));
    const tell = (words: string | undefined): void => {
      bad.hidden = words === undefined;
      bad.textContent = words ?? "";
      if (words === undefined) { field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); return; }
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", "work-bad");
    };
    const go: HTMLButtonElement = h("button", { type: "button", class: "cl-formButtonPrimary", "data-key": "work-go", onclick: () => {
      const value = field.value.trim();
      const refused = value === "" ? say("door.emailMissed") : !EMAIL.test(value) ? say("door.emailBad") : isPublicMailbox(value) ? say("work.public") : undefined;
      tell(refused);
      if (refused !== undefined) { field.focus(); return; }
      failed.hidden = true;
      go.disabled = true;
      go.textContent = say("sw.cardWait");
      // This sign-in ends, and the door signs the person in under the work address; its code right, the door opens the name page.
      void this.ports.backend.leave(false, { work: value }).catch(() => { go.disabled = false; go.textContent = say("door.continue"); failed.hidden = false; });
    } }, say("door.continue"));
    field.addEventListener("input", () => tell(undefined));
    field.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); go.click(); } });
    const note = h("p", { class: "road-words is-quiet" }, say("work.note"));
    void this.ports.pro.then((price) => { if (price !== undefined) note.textContent = say("work.notePro", { price: write.money(price) }); });
    this.ports.card([this.ports.cardBox(
      h("div", { class: "cl-header" }, h("h1", { class: "cl-headerTitle" }, say("pay.org.title")), h("p", { class: "cl-headerSubtitle" }, say("work.lead"))),
      h("div", { class: "cl-formField" }, h("label", { class: "cl-formFieldLabel", for: "work-email" }, say("work.email")), field, bad),
      note,
      failed, go,
      h("div", { class: "cl-backRow" }, h("button", { type: "button", class: "cl-backLink road-link", onclick: () => this.ports.plans() }, say("back"))))]);
  }

  /** The head of Claude's pages: ← at its start, the wordmark, and beside it what `beside` holds. */
  #head(back: () => void, beside?: HTMLElement): readonly Child[] {
    const arrow = svg("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M19 12H5M11 18l-6-6 6-6" }));
    return [h("button", { type: "button", class: "road-back-arrow", "data-key": "back", "aria-label": this.ports.say("back"), onclick: back }, arrow),
      h("span", { class: "road-brand" }, h("span", { class: "wordmark" }, "ComChatX"), beside)];
  }

  #step(column: readonly Child[], back: () => void, beside?: HTMLElement): void {
    this.ports.page([h("div", { class: "road-column door-column road-step" }, ...column)], this.#head(back, beside));
  }

  /** The name, a page of its own; the name typed stands in the head beside the wordmark. 继续 with the field empty says so under it. */
  name(bounds: SeatBounds): void {
    const { say } = this.ports;
    const field = h("input", { class: "cl-formFieldInput", id: "org-name", type: "text", autocomplete: "organization", maxlength: String(NAME_MOST), "data-key": "org-name" });
    field.value = this.#name;
    const bad = h("p", { class: "road-bad is-alone", id: "org-bad", role: "alert", hidden: true }, say("pay.org.nameMissed"));
    const echo = h("span", { class: "road-brand-org", "aria-hidden": "true" });
    const paint = (): void => { const value = field.value.trim(); echo.textContent = value; echo.hidden = value === ""; };
    const press = (): void => {
      const value = field.value.trim();
      if (value === "") { bad.hidden = false; field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", "org-bad"); field.focus(); return; }
      this.#name = value;
      this.seats(bounds);
    };
    field.addEventListener("input", () => {
      this.#name = field.value.trim();
      paint();
      if (field.value.trim() !== "") { bad.hidden = true; field.removeAttribute("aria-invalid"); field.removeAttribute("aria-describedby"); }
    });
    field.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); press(); } });
    paint();
    this.#step([
      h("div", { class: "road-step-head" }, h("h1", { class: "cl-headerTitle" }, say("pay.org.title")), h("p", { class: "road-words is-quiet" }, say("pay.org.lead", { most: bounds.most }))),
      h("div", { class: "cl-formField" }, h("label", { class: "cl-formFieldLabel", for: "org-name" }, say("pay.org.name")), field, bad),
      h("button", { type: "button", class: "cl-formButtonPrimary road-press-fit", "data-key": "name-go", onclick: press }, say("door.continue")),
    ], () => this.ports.plans(), echo);
  }

  /**
   * The seats, the order and the payment, one page as Claude's: the count's stepper and the payment method on the left, the order card on
   * the right with its line, the total, the agreement and the press. The count is − and +, and a number typed, held to the bounds once the
   * field is left. The provider's fields are asked for the count shown, and again when it changes. Paid, the page waits for the
   * organisation, then switches into it.
   */
  seats(bounds: SeatBounds): void {
    const { say, write, words, backend } = this.ports;
    const price = this.ports.price();
    const { least, most } = bounds;
    let n = this.#seats ?? least, refused: SeatsPast, waiting = false;
    const sum = (count: number): string => (price === undefined ? "" : write.money(count * price));
    const stepped = seatCount({ least, most, from: n, say,
      field: { class: "cl-formFieldInput road-count", "data-key": "seats-count", "aria-labelledby": "seats-label", "aria-describedby": "seats-notes" },
      button: (which) => ({ "data-step": which }),
      changed: (past) => { n = stepped.now(); refused = past; paint(); if (!stepped.typing()) form(); } });
    const { field: count, fewer, more } = stepped;
    // The seats as faces beside the count, the first the admin's own mark as the account menu draws it, the rest open: the
    // count holds the one who makes the organisation before any sentence says so. Its name is the first face's, for a screen reader.
    const who = this.ports.me.name ?? this.ports.me.email ?? "";
    const faces = h("div", { class: "road-faces" });
    const paintFaces = (): void => faces.replaceChildren(h("span", { class: "f-account-mark person road-face", role: "img", "aria-label": words("seats.you", { name: who }) }, firstLetter(who)),
      ...Array.from({ length: Math.max(0, n - 1) }, () => h("span", { class: "road-face open", "aria-hidden": "true" })));
    const notes = h("div", { class: "road-notes", id: "seats-notes", role: "status" });
    const lineCount = h("span", {}), lineSum = h("span", { class: "road-sum" }), totalSum = h("span", { class: "road-sum" });
    // The stepper alone: − is off at the least and + at the most, so neither needs a sentence; its name is for a screen reader.
    const stepper = h("div", { class: "cfg-seats" }, h("div", { class: "road-seats" }, h("p", { class: "door-unseen", id: "seats-label" }, say("hive.seats.count")),
      h("div", { class: "road-stepper", role: "group", "aria-labelledby": "seats-label" }, fewer, count, more), faces), notes);
    const payBox = h("div", { class: "road-fields road-pay" });
    // The agreement and the press stand in the order card, moved out of the form the same nodes; the provider's fields stay in their box.
    const agreeBox = h("div", { class: "road-agree" });
    const press = h("div", { class: "road-pay" });
    // The seats are a card charged each month, under the organisations' terms.
    const [before, after] = words("sw.agree").split("{terms}");
    const agree = [before, termsLink(words, write, "sw.agreeTerms", "organisations", "terms"), after];
    // Paid, the page is the payment's until the organisation is named: nothing on it, ← too, can ask another.
    let paid = false;
    const back = (): void => { if (!waiting && !paid) { this.#seats = n; this.name(bounds); } };
    let asked = 0;
    let shownFor: number | undefined;
    // The provider's fields for the count shown: a new session for each count, the last one asked the one drawn. A session asked and not
    // paid makes nothing and lapses at the provider.
    const form = (): void => {
      if (shownFor === n) return;
      shownFor = n;
      const mine = ++asked;
      const secret = backend.payIn({ kind: "seats", seats: n, name: this.#name }, "card");
      payBox.replaceChildren();
      agreeBox.replaceChildren();
      press.replaceChildren();
      secret.catch((error: unknown) => {
        if (mine !== asked) return;
        // Seats bought before are still becoming an organisation: nothing is left to choose or to pay, and that purchase is waited for.
        if (error instanceof BeingMade) {
          const turning = h("div", { class: "road-spin", "aria-hidden": "true" }, h("span", { class: "cl-spinner" }));
          this.#step([turning], back);
          void this.#wait(error.session, error.seats, turning);
          return;
        }
        shownFor = undefined;
        // The organisation was not made and nothing was paid: main's sentence, and the press asks again with everything kept.
        payBox.replaceChildren(h("p", { class: "road-bad is-alone", role: "alert" }, say("pl.toastNotDone")));
        agreeBox.replaceChildren();
        press.replaceChildren(h("button", { type: "button", class: "cl-formButtonPrimary", "data-key": "card-yes", onclick: () => { form(); } }, words("sw.subscribe")));
      });
      const bought = n;
      const body = cardForm({ kind: "card", host: payBox, pressing: (on) => { waiting = on || paid; paint(); } }, words, (got) => backend.payForm(got), {
        secret, pays: true, payWord: words("sw.subscribe"), agree,
        done: (answer) => {
          if (answer === "open") return;
          paid = true;
          waiting = true;
          void secret.then((got) => this.#wait(sessionOf(got), bought, press));
        },
      });
      agreeBox.replaceChildren(...[body.querySelector(".cfg-agree")].filter((one): one is Element => one !== null));
      press.replaceChildren(...[body.querySelector(".pl-card-acts")].filter((one): one is Element => one !== null));
    };
    const paint = (): void => {
      lineCount.textContent = say("hive.order.seats", { count: n });
      paintFaces();
      lineSum.textContent = totalSum.textContent = sum(n);
      stepped.paint(waiting);
      notes.replaceChildren(...(refused === "most" ? [h("p", { class: "road-words is-quiet" }, say("seats.most", { n: most }))] : []));
    };
    paint();
    const total = h("div", { class: "road-sumline road-total" }, h("span", {}, say("hive.order.total")), totalSum);
    void this.ports.pro.then((own) => { if (own !== undefined) total.after(orderNote(say("hive.order.pro", { price: write.money(own) }))); });
    this.ports.page([h("div", { class: "cfg road-step" },
      h("div", { class: "cfg-head road-step-head" }, h("h1", { class: "cl-headerTitle" }, say("hive.seats.title"))),
      h("div", { class: "cfg-left" }, stepper,
        h("section", { class: "cfg-part", "aria-labelledby": "pay-title" }, h("h2", { class: "cfg-part-title", id: "pay-title" }, say("sw.g.method")), payBox)),
      h("aside", { class: "road-box cfg-order", "aria-labelledby": "order-title" },
        h("h2", { class: "cfg-order-title", id: "order-title" }, say("fork.org.name")),
        h("div", { class: "road-sumline" }, lineCount, lineSum),
        h("hr", { class: "road-rule" }),
        total,
        agreeBox, press,
        h("p", { class: "road-fine" }, say("hive.seats.noRefund"))))], this.#head(back));
    form();
  }

  /**
   * Paid: the press holds its wait while the platform makes the organisation, read again until it names it; then the browser switches
   * into it, at the step that invites. A read that fails is read again, as the road reads a payment it came back from, and so is a
   * switch refused once the organisation is named.
   */
  async #wait(session: string, seats: number, box: HTMLElement): Promise<void> {
    const { say, backend } = this.ports;
    for (const one of document.querySelectorAll<HTMLButtonElement | HTMLInputElement>(".road-step button, .road-step input, .road-back-arrow")) one.disabled = true;
    const yes = box.querySelector<HTMLButtonElement>("[data-key='card-yes']");
    if (yes !== null) { yes.textContent = say("sw.cardWait"); yes.classList.add("cl-button", "cl-loading"); }
    for (;;) {
      const answer = await backend.returned(session).catch(() => undefined);
      if (answer?.organization !== undefined && answer.organization !== "pending") {
        greet("org", this.ports.storage);
        const moved = await backend.use(answer.organization, createdPath(seats, this.ports.work, answer.organization)).then(() => true, () => false);
        if (moved) return;
      }
      await later();
    }
  }
}
