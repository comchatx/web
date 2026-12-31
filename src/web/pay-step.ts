import type { PayAnswer, PayForm, SavedCard } from "./backend.js";
import { cardMark, cardNumber } from "./card-marks.js";
import { h, svg, type Child } from "./dom.js";
import { dialog, tip } from "./forms.js";
import type { Say } from "./stream-view.js";
import { UNITS_PER_DOLLAR } from "../shared/unit.js";
import { ringed, skeleton } from "./waiting.js";

/** An order card's note under its total, what the card goes on being charged for, beside the mark of a notice. */
export const orderNote = (words: string): HTMLElement => h("div", { class: "cfg-note" },
  svg("svg", { class: "cfg-info", viewBox: "0 0 16 16", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round" },
    ...["M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5Z", "M8 7.25v4", "M8 4.9v.1"].map((d) => svg("path", { d }))), h("p", {}, words));

/** The ×, in a 16-unit box. */
export const closeMark = (): SVGSVGElement => svg("svg", { viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M4 4l8 8M12 4l-8 8" }));

/**
 * A step over the window, the kit's `dialog`: asked once, answered by one of its two buttons; Escape and a click beside it are 暂不. It
 * closes a menu or tip behind it as it opens, and gives the keyboard back to what opened it before the answer runs.
 */
export function confirmStep(home: HTMLElement, say: Say, { ask, what, rules, yes, then, back, history, mark, wait }: {
  /** The question, and what it does where it says more than the question; a step whose question says it all has no sentence. */
  readonly ask: string; readonly what?: readonly Child[]; readonly yes: string; readonly then: () => void; readonly back: () => void;
  /** The way to the rules of what the step ends, a link after the sentence and not read with it: it opens the site beside the window, and the step stays. */
  readonly rules?: { readonly link: HTMLElement; readonly gap: string };
  /** A step the browser's Back answers as its own 暂不: it stands in an entry of its own, at the window's address, which closing takes back. */
  readonly history?: History;
  /** The plan the step ends, as 账单 draws the cancel: its mark over the question, and × at the corner, a third way to 暂不. */
  readonly mark?: SVGSVGElement;
  /**
   * The act the step waits on. Pressed, its key turns where its words stood, as 管理席位's 确认 does, and the step stays until
   * the act answers: done, it closes and `then` draws what came of it; failed, main's line says so in the step and the key can be pressed again.
   */
  readonly wait?: () => Promise<boolean>;
}): HTMLDialogElement {
  let answer = back;
  let waiting = false;
  const shut = (after: () => void): void => { answer = after; step.close(); };
  const failed = h("p", { class: "sw-card-bad", role: "alert", hidden: true }, say("sw.moveFailed"));
  const press = async (): Promise<void> => {
    if (wait === undefined) { shut(then); return; }
    if (waiting) return;
    waiting = true; failed.hidden = true; no.disabled = true; if (x !== undefined) x.disabled = true; ringed(go, true);
    const done = await wait().catch(() => false);
    waiting = false; no.disabled = false; if (x !== undefined) x.disabled = false; ringed(go, false);
    if (done) shut(then); else { failed.hidden = false; go.focus(); }
  };
  const popped = (): void => { if (step.open) shut(back); };
  const no = h("button", { type: "button", class: "f-btn", "data-key": "step-no", onclick: () => shut(back) }, say("sw.notNow"));
  const go = h("button", { type: "button", class: "f-btn", "data-key": "step-yes", onclick: () => { void press(); } }, yes);
  // × is a third way to 暂不, so it waits with 暂不 while the act is out.
  const x = mark === undefined ? undefined : h("button", { type: "button", class: "f-icon bl-dlg-x", "data-key": "step-x", "aria-label": say("sw.closeSheet"), onclick: () => shut(back) }, closeMark());
  // What cannot be undone is not the inviting button: both are outlined, and the sentence that says what goes is read with the question.
  const step = h("dialog", { class: `f-dialog${mark === undefined ? "" : " bl-dlg"}`, "aria-labelledby": "sw-step-ask", "aria-describedby": what === undefined ? undefined : "sw-step-what" },
    x,
    mark,
    h("h2", { id: "sw-step-ask" }, ask),
    what !== undefined && h("p", {}, h("span", { id: "sw-step-what" }, ...what), rules?.gap, rules?.link), failed,
    h("div", { class: "f-acts" }, no, go));
  // The kit's close, which gives the keyboard back to the opener, comes first; the answer after it may move the keyboard on.
  // While the act is out, Escape and the dimmed page leave the step where it is.
  const open = dialog(step, no, () => waiting);
  // Escape and the dimmed page close it as 暂不: `answer` is `back` until a button says otherwise.
  step.addEventListener("close", () => {
    // One the window took out of the document as it closed is answered by nothing.
    const answered = step.isConnected;
    step.remove();
    if (history !== undefined) { removeEventListener("popstate", popped); if (answered && (history.state as { step?: true } | null)?.step === true) history.back(); }
    if (answered) answer();
  });
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : home;
  home.append(step);
  open(opener);
  if (history !== undefined) {
    history.pushState({ ...(history.state as object | null), step: true }, "", location.href);
    addEventListener("popstate", popped);
  }
  return step;
}

/** The saved card's edit key, a pencil in a 16-unit box. */
const pencil = (): SVGSVGElement => svg("svg", { viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M10.5 2.5l3 3L6 13H3v-3z" }), svg("path", { d: "M9 4l3 3" }));

/** What stands on a page whose payment is processed and turns grey: its words a bar for each line, its fields and buttons a box. */
const WORDS = "h1, h2, h3, h4, p, label, dt, dd";
const BOXES = "input, select, button, .sw-card-box";

/**
 * A payment being processed, as Claude draws it: over `page`, a grey shape where each of its words, fields and
 * buttons stands, the ring at the centre and 正在处理付款 under it, said once to a screen reader as the page's other waits say theirs.
 * It covers and does not replace: the provider's fields stay mounted beneath, and a step the bank asks for is the provider's, drawn
 * above the page. Returns what takes it away.
 */
export function processing(page: HTMLElement, say: Say): () => void {
  const at = page.getBoundingClientRect();
  const taken: HTMLElement[] = [];
  for (const one of page.querySelectorAll<HTMLElement>(`${WORDS}, ${BOXES}`)) {
    if (taken.some((outer) => outer.contains(one))) continue;
    const box = one.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) taken.push(one);
  }
  const shape = (box: DOMRect, bar: boolean): HTMLElement => {
    // A bar stands in a line's middle three fifths, as the picture's bars are thinner than their lines.
    const height = bar ? box.height * 0.6 : box.height;
    const one = h("i", { class: bar ? "f-cover-bar" : "f-cover-box" });
    for (const [name, value] of [["left", box.left - at.left - page.clientLeft], ["top", box.top - at.top - page.clientTop + (box.height - height) / 2], ["width", box.width], ["height", height]] as const) {
      one.style.setProperty(name, `${Math.round(value)}px`);
    }
    return one;
  };
  const shapes = taken.flatMap((one) => {
    if (!one.matches(WORDS)) return [shape(one.getBoundingClientRect(), false)];
    // Words for a screen reader alone are clipped to nothing, but their text still measures its whole line: they take no bar.
    const shown = (text: Node): boolean => {
      for (let at = text.parentElement; at !== null && at !== one.parentElement; at = at.parentElement) if (!["", "none"].includes(getComputedStyle(at).clipPath)) return false;
      return true;
    };
    const lines: DOMRect[] = [];
    const walker = document.createTreeWalker(one, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
      if (!shown(text)) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      lines.push(...[...range.getClientRects()].filter((line) => line.width > 0));
    }
    return lines.map((line) => shape(line, true));
  });
  const words = say("sw.cardProcessing");
  const drawn = skeleton(words, ...shapes, h("div", { class: "f-cover-mid" }, h("span", { class: "f-spin" }), h("p", {}, words)));
  // A press is answered at once: the cover holds no moment unseen, as a read's shape does.
  drawn.classList.remove("sk-wait");
  const cover = h("div", { class: "f-cover" }, drawn);
  page.classList.add("f-covered");
  page.append(cover);
  return () => { cover.remove(); page.classList.remove("f-covered"); };
}

/** The card's fields not read yet, as the provider lays them: the number across, then the expiry and the code side by side. */
const fieldsShape = (word: string): HTMLElement => h("div", { class: "f-sk sw-card-shape", "aria-busy": "true" }, h("span", { class: "unseen", role: "status" }, word),
  ...["is-label", "is-field", "is-label", "is-field"].map((cls) => h("i", { class: cls, "aria-hidden": "true" })));

/** A session's total in the platform's units: the provider counts it in cents. */
export const unitsOf = (total: PayForm["total"]): number => total.minor * (UNITS_PER_DOLLAR / 100);

export type FormAsk = {
  /** The session's secret, asked of the platform as the form opens. */
  readonly secret: Promise<string>;
  /** A card the account keeps, offered first where a payment can be made with it. */
  readonly saved?: SavedCard; readonly savedName?: string;
  /** Whether the form pays: its button writes the session's total; otherwise it saves a card. */
  readonly pays: boolean;
  /**
   * What the page asked to pay, in units, which the button writes until the provider's own total is read; `money` writes both, so the
   * amount reads the same before and after: the provider's writing of its total (`US$10.00`) is drawn nowhere.
   */
  readonly amount?: { readonly units: number; readonly money: (units: number) => string };
  /** Called before the provider is asked to confirm, with the session's secret: a way that leaves the page answers on coming back. */
  readonly asking?: (secret: string) => void;
  /** The provider's answer: paid; a card saved; a payment it has not confirmed yet, `checking`; or the form left open. */
  readonly done: (answer: "paid" | "saved" | "checking" | "open") => void;
  /** A card saved that pays what is open: the charge's own answer, waited for before the form closes. */
  readonly charged?: () => Promise<void>;
  /** The button's words at rest, where the payment is named by the sheet's own, or a card saved pays what is open; otherwise 支付 and the total, or 保存. */
  readonly payWord?: string;
  /** What stands over the card's choice, drawn again once the provider's own total is read. */
  readonly head?: (total: PayForm["total"] | undefined) => readonly Child[];
  /** The agreement a payment is made under, its words beside a box to tick: the press does nothing until it is ticked. */
  readonly agree?: readonly Child[];
};
/**
 * Where the form stands: in a step of ours over the window, with its title and 取消; or in a card of the page, whose own way back stands
 * beside it. A step holds the window while a payment confirms; a card's page is told, as `pressing`, to hold what would draw another form.
 */
export type FormPlace =
  | { readonly kind: "step"; readonly home: HTMLElement; readonly title: string; readonly back: () => void; readonly backWord?: string }
  | { readonly kind: "card"; readonly host: HTMLElement; readonly pressing: (on: boolean) => void };

/**
 * The card form, holding the payment provider's own fields, drawn by `/payment.js` alone, so the seller never leaves the page for a card.
 * It stands where `place` puts it: over the window, as 账单's pages open it, or in a card of a page, as the road's 订阅 holds it. Paying
 * offers the saved card as one row, whose pencil swaps it for the fields of another card. The provider's answer closes a step where it is
 * accepted or left open, and the form stays where the card is declined.
 */
export function cardForm(place: FormPlace, say: Say, opening: (secret: string) => Promise<PayForm>, ask: FormAsk): HTMLElement {
  // Until the provider's form is asked for, the box holds the fields' shape at their height; the provider's own loader draws in it after.
  const box = h("div", { class: "sw-card-box", role: "group", "aria-label": say("sw.cardFields"), tabindex: "0", "data-key": "card-box" }, fieldsShape(say("stream.loading")));
  let form: PayForm | undefined, secret: string | undefined, failed = false, other = ask.saved === undefined, bad = false, wait = true, pressed = false, shutting = false;
  const step = place.kind === "step";
  const shut = (after: () => void): void => { if (step) { shutting = true; (holder as HTMLDialogElement).close(); holder.remove(); } after(); };
  // The saved card as one row, its mark, number and pencil; the pencil swaps the row for the provider's fields, for another card.
  const editName = say("sw.methodUpdateName", { card: ask.savedName ?? "" });
  const edit = ask.saved === undefined ? undefined
    : tip(h("button", { type: "button", class: "f-icon", "data-key": "card-edit", "aria-label": editName, onclick: () => { other = true; bad = false; draw("card-box"); } }, pencil()), editName);
  const which = ask.saved !== undefined && h("div", { class: "sw-card-saved" }, cardMark(ask.saved.brand), h("p", { class: "sw-card-number" }, ...cardNumber(ask.saved.last4, ask.savedName ?? "")), edit);
  const unread = h("p", { class: "sw-card-bad", role: "alert", hidden: true }, say("sw.unread"));
  const declined = h("p", { class: "sw-card-bad", id: "sw-card-bad", role: "alert", hidden: true }, say("sw.cardDeclined"));
  const no = step ? h("button", { type: "button", class: "f-btn", "data-key": "card-no", onclick: () => shut(place.back) }, place.backWord ?? say("sw.cardCancel")) : undefined;
  const head = h("div", { class: "sw-card-head" });
  const yes = h("button", { type: "button", class: "f-btn primary", "data-key": "card-yes", onclick: () => { if (agreed()) void submit(); } });
  const tick = ask.agree !== undefined ? h("input", { type: "checkbox", id: "cfg-agree", "data-key": "agree", onchange: () => draw() }) : undefined;
  const agreed = (): boolean => tick === undefined || tick.checked;
  const agreement = tick !== undefined && h("div", { class: "f-pick cfg-agree" }, tick, h("label", { for: "cfg-agree", id: "cfg-agree-words" }, ...(ask.agree ?? [])));
  const body = h("div", { class: "sw-card-body" }, ask.head !== undefined && head, which, unread, box, declined, agreement, h("div", { class: step ? "f-acts" : "row pl-card-acts" }, no, yes));
  const holder = step ? h("dialog", { class: "f-dialog sw-card", "aria-labelledby": "sw-card-title" }, h("h2", { id: "sw-card-title" }, place.title), body) : body;
  // Every node is built once and only its attributes and words change: the provider's fields live in a frame inside the box, and a
  // frame taken out of the page, even for a moment, loses what it holds.
  const draw = (focus?: string): void => {
    if (ask.head !== undefined) head.replaceChildren(...ask.head(form?.total).filter((one): one is HTMLElement => one instanceof HTMLElement));
    const said = bad ? "sw-card-bad" : undefined;
    for (const [node, describe] of [[box, said], ...(edit !== undefined ? [[edit, other ? undefined : said] as const] : [])] as const) {
      if (describe === undefined) node.removeAttribute("aria-describedby"); else node.setAttribute("aria-describedby", describe);
    }
    if (which) which.hidden = other;
    if (edit !== undefined) edit.disabled = wait;
    unread.hidden = !failed;
    box.hidden = failed || !other;
    declined.hidden = !bad;
    if (no !== undefined) no.disabled = wait && form !== undefined;
    // A form that could not be opened has nothing to pay or save: it says it is unread, and a step offers only 取消.
    yes.hidden = failed;
    yes.disabled = wait || failed;
    // Unticked, the press stays where the keyboard can reach it and says why it does nothing.
    if (agreed()) { yes.removeAttribute("aria-disabled"); yes.removeAttribute("aria-describedby"); } else { yes.setAttribute("aria-disabled", "true"); yes.setAttribute("aria-describedby", "cfg-agree-words"); }
    if (tick !== undefined) tick.disabled = pressed;
    // The button is at rest while the form opens. A press that saves a card says it is being processed; one that pays stands under the
    // cover that says it.
    const amount = ask.amount === undefined ? "" : ask.amount.money(form === undefined ? ask.amount.units : unitsOf(form.total));
    yes.textContent = pressed && !ask.pays ? say("sw.cardWait") : ask.payWord ?? (ask.pays ? say("sw.cardPay", { amount }) : say("sw.cardSave"));
    if (focus !== undefined) body.querySelector<HTMLElement>(`[data-key='${focus}']`)?.focus();
  };
  const submit = async (): Promise<void> => {
    if (form === undefined || secret === undefined) return;
    wait = true;
    pressed = true;
    bad = false;
    draw();
    if (place.kind === "card") place.pressing(true);
    // A payment covers the page it is made on: a step's own dialog, or the road's column a card stands in. Paid, it stays until the
    // page moves on: a step closes with it, and the road stays covered while it goes on or waits for its organisation to be named.
    const uncover = ask.pays ? processing(step ? holder : holder.closest<HTMLElement>(".road-column, .cfg") ?? holder, say) : undefined;
    ask.asking?.(secret);
    const answer: PayAnswer = await form.pay(other ? undefined : ask.saved?.id).catch((): PayAnswer => ({ state: "refused", code: "unavailable" }));
    if (answer.state === "saved") await ask.charged?.();
    wait = false;
    pressed = false;
    if (place.kind === "card") place.pressing(false);
    if (answer.state === "refused" || answer.state === "open") uncover?.();
    // The provider's own message where it gave one, in the page's language as it has it; ours where it gave none.
    if (answer.state === "refused") { bad = true; declined.textContent = answer.message ?? say("sw.cardDeclined"); draw(other ? "card-box" : "card-edit"); return; }
    // A form in a card is left as it stands: the page it is on moves on.
    if (!step) draw();
    shut(() => ask.done(answer.state));
  };
  if (place.kind === "step") {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : place.home;
    // The forms' dialog, held while a payment confirms: Escape or the dimmed page otherwise closes it, and that close is the way back.
    holder.addEventListener("close", () => { if (!shutting) { holder.remove(); place.back(); } });
    place.home.append(holder);
    draw();
    dialog(holder as HTMLDialogElement, no!, () => wait && form !== undefined)(opener);
  } else {
    place.host.append(holder);
    draw();
  }
  void (async () => {
    try {
      secret = await ask.secret;
      form = await opening(secret);
      // The provider draws into a frame of its own under the fields' shape, unseen, and the shape stays until the provider says its
      // fields are ready: its own loader never shows as an empty box.
      const frame = h("div", { class: "sw-card-frame is-waiting" });
      box.append(frame);
      await form.mount(frame);
      box.replaceChildren(frame);
      frame.classList.remove("is-waiting");
      wait = false;
    } catch { failed = true; wait = false; box.replaceChildren(); }
    // A step takes the keyboard to what it asks; a card leaves it where the person is.
    draw(!step ? undefined : failed ? "card-no" : ask.saved !== undefined ? "card-edit" : "card-box");
  })();
  return holder;
}

/** The card form in a step of ours over the window. */
export const formStep = (home: HTMLElement, say: Say, opening: (secret: string) => Promise<PayForm>, { title, back, ...ask }: FormAsk & { readonly title: string; readonly back: () => void }): HTMLDialogElement =>
  cardForm({ kind: "step", home, title, back }, say, opening, ask) as HTMLDialogElement;
