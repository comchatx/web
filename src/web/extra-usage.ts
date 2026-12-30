import type { AccountMoney, Backend, ExtraUsage } from "./backend.js";
import { cardWords } from "./card-marks.js";
import { h } from "./dom.js";
import { dialog } from "./forms.js";
import { tie, type Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { ringed } from "./waiting.js";
import { UNITS_PER_DOLLAR } from "../shared/unit.js";

/** From this share of the limit on the chat says it is near: the first mark GitHub and Railway tell theirs at. */
const NEAR = 0.75;
export const nearLimit = (extra: ExtraUsage): boolean => extra.on && extra.limit !== undefined && extra.stop === undefined && extra.spent >= extra.limit * NEAR;

/** How much of the limit is used, in whole percents: 100 only where all of it is. */
export const usedShare = (extra: ExtraUsage): number => (extra.limit === undefined ? 0 : Math.floor((extra.charged / extra.limit) * 100));

/** What the card is still charged as an account or an organization is deleted, and its step names: a bill still open, else what the period has not charged yet. */
export const owedAtEnd = (money: Pick<AccountMoney, "extra" | "unpaid"> | undefined): number => money?.unpaid?.amount ?? money?.extra?.due ?? 0;
/** A deletion asked for at the sum its step named. A smaller one by now was agreed to with it and is sent by itself, once; any other is the answer, to be asked about. */
export async function deleteAt(backend: Pick<Backend, "deleteAccount">, owed: number): Promise<number | undefined> {
  const now = await backend.deleteAccount(owed);
  return now !== undefined && now < owed ? backend.deleteAccount(now) : now;
}
/** A limit as typed: whole dollars, digits of either width, a comma only before the last three; undefined where it is not one, or under the least. */
function typed(words: string, least: number): number | undefined {
  const clean = words.trim().replace(/[０-９]/g, (digit) => String(digit.charCodeAt(0) - 0xFF10)).replace(/[．。]/g, ".").replace(/，/g, ",").replace(/^[$＄]\s*/, "");
  if (!/^(\d{1,5}|\d{1,2},\d{3})(\.0{1,2})?$/.test(clean)) return undefined;
  const dollars = Math.round(Number(clean.replace(",", "")));
  return dollars * UNITS_PER_DOLLAR >= least ? dollars : undefined;
}

/** What opens the step: extra usage turned on, or its limit changed. */
export type ExtraWhy = "on" | "limit";
export type ExtraAsk = {
  readonly why: ExtraWhy; readonly money: AccountMoney & { readonly extra: ExtraUsage };
  readonly backend: Pick<Backend, "cards" | "extraUsage">;
  /** An organization's limit is one for all its members. */
  readonly seats: boolean;
  /** Cancelled, the plan has no renewal day: the rest is charged after it ends. */
  readonly ends: boolean;
  /** The platform took it: the page reads the account again before the step closes. */
  readonly taken: () => Promise<void>;
  readonly done: () => void; readonly back: () => void;
};

/**
 * The one step of extra usage, over the page it was asked from: what it does and which card pays, what is owed already and counts towards
 * it once it is on, the limit in a field, and two keys.
 * Turning it on and changing the limit are the same field, so the person gives the number before the card is ever charged: the first time
 * the field is empty, after that it holds their own last number. The step opens at the press; its card is named once it is read.
 */
export function extraStep(home: HTMLElement, words: Say, w: Writer, { why, money, backend, seats, ends, taken, done, back }: ExtraAsk): HTMLDialogElement {
  // Over the chat too its lines break as the settings window's do, a figure kept with the word beside it.
  const say: Say = (key, values) => tie(w.language, words(key, values));
  const extra = money.extra, least = extra.least, adjusts = why === "limit", owed = adjusts ? 0 : extra.counted - extra.charged, owes = owed > 0;
  let answer = back, waiting = false;
  const field = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", maxlength: "8", id: "xu-in", "data-key": "limit-in", value: extra.limit === undefined ? "" : String(extra.limit / UNITS_PER_DOLLAR),
    ...(adjusts ? { "aria-labelledby": "xu-ask" } : {}) });
  const wrong = h("p", { class: "sw-card-bad", id: "xu-wrong", role: "alert", hidden: true });
  const answers = (words: string | undefined): void => {
    wrong.hidden = words === undefined;
    wrong.textContent = words ?? "";
    if (words === undefined) { field.removeAttribute("aria-invalid"); field.setAttribute("aria-describedby", "xu-what"); } else { field.setAttribute("aria-invalid", "true"); field.setAttribute("aria-describedby", "xu-wrong"); }
  };
  const shut = (after: () => void): void => { answer = after; step.close(); };
  const press = async (): Promise<void> => {
    if (waiting) return;
    const dollars = typed(field.value, least);
    if (dollars === undefined) {
      // Where what is spent already is what the least comes from, the words say so: the page that shows it is under the step.
      const from = w.money(least);
      answers(least > UNITS_PER_DOLLAR ? say("xu.limitLow", { used: w.money(adjusts ? extra.charged : extra.counted), from }) : say("sw.pickBad", { from }));
      field.focus();
      field.select();
      return;
    }
    answers(undefined);
    waiting = true; no.disabled = true; field.readOnly = true; ringed(go, true);
    // The limit alone: whether it is on stays as another window may have left it since.
    const saved = await backend.extraUsage({ ...(adjusts ? {} : { on: true }), limit: dollars * UNITS_PER_DOLLAR }).then(() => true, () => false);
    if (saved) await taken();
    waiting = false; no.disabled = false; field.readOnly = false; ringed(go, false);
    if (saved) shut(done); else { answers(say("sw.moveFailed")); go.focus(); }
  };
  field.addEventListener("input", () => answers(undefined));
  field.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); void press(); } });
  const no = h("button", { type: "button", class: "f-btn", "data-key": "step-no", onclick: () => shut(back) }, say(adjusts ? "sw.cardCancel" : "sw.notNow"));
  const go = h("button", { type: "button", class: "f-btn primary", "data-key": "step-yes", onclick: () => { void press(); } }, say(adjusts ? "sw.cardSave" : "xu.go"));
  const charged = { step: w.money(extra.step) };
  const does = h("p", { id: "xu-does" }, say(ends ? "xu.whatEnds" : "xu.what", charged));
  const step = h("dialog", { class: "f-dialog bl-dlg xu-step", "aria-labelledby": "xu-ask", ...(adjusts ? {} : { "aria-describedby": owes ? "xu-does xu-owed" : "xu-does" }) },
    h("h2", { id: "xu-ask" }, say(adjusts ? "xu.limit" : "xu.turnOn")), !adjusts && does, owes && h("p", { id: "xu-owed" }, say("xu.whatOwed", { amount: w.money(owed) })),
    h("div", { class: "xu-field" }, !adjusts && h("label", { for: "xu-in", class: "xu-name" }, say("xu.limit")), h("label", { class: "sw-amount" }, h("span", { "aria-hidden": "true" }, "$"), field)), wrong,
    h("p", { class: "quiet", id: "xu-what" }, say(seats ? "orgs.limitWhat" : "xu.limitWhat")),
    h("div", { class: "f-acts" }, no, go));
  answers(undefined);
  const open = dialog(step, field, () => waiting);
  // Escape and the dimmed page close it as its first key does.
  step.addEventListener("close", () => { const answered = step.isConnected; step.remove(); if (answered) answer(); });
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : home;
  home.append(step);
  open(opener);
  field.select();
  if (!adjusts) void backend.cards().catch(() => []).then((cards) => {
    const card = cards.find((one) => one.default) ?? cards[0];
    if (card === undefined) return;
    // The card's name keeps to one line inside the sentence.
    const [before = "", after = ""] = say(ends ? "xu.whatCardEnds" : "xu.whatCard", { ...charged, card: "{card}" }).split("{card}");
    does.replaceChildren(before, h("span", { class: "nowrap" }, cardWords(say, card)), after);
  });
  return step;
}
