// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import type { PayAnswer, PayForm } from "./backend.js";
import { h } from "./dom.js";
import { cardForm, type FormAsk, type FormPlace } from "./pay-step.js";
import { writer } from "./settings-words.js";
import { text, type Language } from "./strings.js";
import { dollars } from "../shared/money.js";
import { UNITS_PER_DOLLAR } from "../shared/unit.js";

const flush = async (): Promise<void> => { for (let n = 0; n < 40; n += 1) await Promise.resolve(); await new Promise((done) => { setImmediate(done); }); };
afterEach(() => { document.body.replaceChildren(); });

/** The provider's form, its total in the provider's own writing, its fields one node it mounts, and a confirm the test answers. */
function provider(): { readonly form: PayForm; readonly fields: HTMLElement; readonly answer: (got: PayAnswer) => void } {
  const fields = h("p", { class: "provider-fields" }, "fields");
  let answer: (got: PayAnswer) => void = () => undefined;
  const form: PayForm = {
    total: { text: "US$20.00", minor: 2000 },
    mount: async (box) => { box.replaceChildren(fields); },
    pay: () => new Promise<PayAnswer>((done) => { answer = done; }),
  };
  return { form, fields, answer: (got) => { answer(got); } };
}

async function open(place: (say: (key: Parameters<typeof text>[1]) => string) => FormPlace, ask: Partial<FormAsk> = {}, language: Language = "zh") {
  const at = provider();
  const done: string[] = [];
  const say = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text(language, key, values);
  const holder = cardForm(place(say), say, async () => at.form, { secret: Promise.resolve("s"), pays: true, amount: { units: 20_000_000, money: writer({ language, say, money: dollars(UNITS_PER_DOLLAR), year: 2026 }).money }, done: (got) => { done.push(got); }, ...ask });
  await flush();
  const yes = holder.querySelector<HTMLButtonElement>("[data-key='card-yes']") ?? document.querySelector<HTMLButtonElement>("[data-key='card-yes']")!;
  return { ...at, holder, yes, done };
}

const cover = (within: ParentNode): HTMLElement | null => within.querySelector<HTMLElement>(".f-cover");
const said = (within: ParentNode): readonly (string | null)[] => {
  const drawn = cover(within);
  return drawn === null ? [] : [drawn.querySelector("[role='status']")?.textContent ?? null, drawn.querySelector(".f-cover-mid p")?.textContent ?? null];
};

it("covers a step while its payment is processed with the ring and 正在处理付款, the provider's fields still in the box beneath", async () => {
  for (const [language, words] of [["zh", "正在处理付款"], ["en", "Processing payment"]] as const) {
    const home = h("div", {});
    document.body.append(home);
    const at = await open((say) => ({ kind: "step", home, title: say("sw.subscribe"), back: () => undefined }), {}, language);
    const rest = at.yes.textContent;
    at.yes.click();
    await flush();
    const step = home.querySelector<HTMLDialogElement>("dialog.sw-card")!;
    expect(said(step)).toEqual([words, words]);
    expect(cover(step)!.querySelector(".f-spin")).not.toBeNull();
    expect(cover(step)!.querySelector(".sk-shape")?.getAttribute("aria-hidden")).toBe("true");
    expect([at.fields.isConnected, step.querySelector(".sw-card-box")!.contains(at.fields), at.yes.disabled, at.yes.textContent]).toEqual([true, true, true, rest]);
    at.answer({ state: "paid" });
    await flush();
    expect([step.isConnected, at.done]).toEqual([false, ["paid"]]);
    document.body.replaceChildren();
  }
});

it("writes the paying button's amount one way before the provider's form is read and after, in both languages, never in the provider's writing", async () => {
  for (const [language, words] of [["zh", "支付 $20.00"], ["en", "Pay $20.00"]] as const) {
    const home = h("div", {});
    document.body.append(home);
    let give: (secret: string) => void = () => undefined;
    const at = await open((say) => ({ kind: "step", home, title: say("sw.subscribe"), back: () => undefined }), { secret: new Promise((done) => { give = done; }) }, language);
    const before = at.yes.textContent;
    give("s");
    await flush();
    expect([before, at.yes.disabled, at.yes.textContent]).toEqual([words, false, words]);
    document.body.replaceChildren();
  }
});

it("takes the cover away on a refusal and gives back the form, the reason under the fields and the keyboard in the box", async () => {
  const home = h("div", {});
  document.body.append(home);
  const at = await open((say) => ({ kind: "step", home, title: say("sw.subscribe"), back: () => undefined }));
  at.yes.click();
  await flush();
  at.answer({ state: "refused", code: "card_declined" });
  await flush();
  const step = home.querySelector<HTMLDialogElement>("dialog.sw-card")!;
  expect([cover(step), step.classList.contains("f-covered"), step.querySelector<HTMLElement>("#sw-card-bad")!.hidden, document.activeElement?.getAttribute("data-key")])
    .toEqual([null, false, false, "card-box"]);
  expect([at.yes.disabled, at.yes.textContent, at.fields.isConnected]).toEqual([false, "支付 $20.00", true]);
});

it("covers the road's column a card stands in, keeps it once paid while the page goes on, and takes it away where the form is left open", async () => {
  for (const [answer, stays] of [[{ state: "paid" }, true], [{ state: "open" }, false]] as const) {
    const host = h("div", {});
    const column = h("div", { class: "road-column" }, h("h1", {}, "Pay"), host);
    document.body.append(column);
    const pressing: boolean[] = [];
    const at = await open(() => ({ kind: "card", host, pressing: (on) => { pressing.push(on); } }));
    at.yes.click();
    await flush();
    expect([said(column), column.classList.contains("f-covered"), cover(host)]).toEqual([["正在处理付款", "正在处理付款"], true, null]);
    at.answer(answer);
    await flush();
    expect([cover(column) !== null, pressing]).toEqual([stays, [true, false]]);
    document.body.replaceChildren();
  }
});

const saved = { id: "card-2", brand: "mastercard", last4: "4444", exp_month: 1, exp_year: 2029, default: true };

it("draws the saved card as one row: its network's mark, four dots and the last digits heard as the card's words, and a pencil named for it, with no choice of cards", async () => {
  const home = h("div", {});
  document.body.append(home);
  await open((say) => ({ kind: "step", home, title: say("sw.subscribe"), back: () => undefined }), { saved, savedName: "Mastercard 尾号 4444" });
  const row = home.querySelector<HTMLElement>(".sw-card-saved")!;
  const shown = row.querySelector(".sw-card-number")!;
  const pencil = row.querySelector<HTMLButtonElement>("[data-key='card-edit']")!;
  expect([row.querySelector(".sw-card-mark")?.getAttribute("data-brand"), row.querySelector(".sw-card-mark")?.getAttribute("aria-hidden"),
    [...shown.children].map((one) => [one.getAttribute("aria-hidden"), one.className, one.textContent]),
    pencil.classList.contains("f-icon"), pencil.getAttribute("aria-label"), pencil.textContent, pencil.querySelector("svg")?.getAttribute("aria-hidden")])
    .toEqual(["mastercard", "true", [["true", "", "\u2022\u2022\u2022\u2022 4444"], [null, "sw-card-read", "Mastercard 尾号 4444"]], true, "更新 Mastercard 尾号 4444", "", "true"]);
  expect([home.querySelector("input[type='radio']"), home.querySelector("[role='radiogroup']"), home.querySelector<HTMLElement>(".sw-card-box")!.hidden, (document.activeElement as HTMLElement).dataset["key"]])
    .toEqual([null, null, true, "card-edit"]);
});

it("pays with the saved card from its row, and the pencil swaps the row for the provider's fields, the keyboard on them, which pay with another card", async () => {
  const paid: (string | undefined)[] = [];
  for (const edit of [false, true]) {
    const home = h("div", {});
    document.body.append(home);
    const at = await open((say) => ({ kind: "step", home, title: say("sw.subscribe"), back: () => undefined }), { saved, savedName: "Mastercard 尾号 4444" });
    (at.form as { pay: PayForm["pay"] }).pay = async (card) => { paid.push(card); return { state: "paid" }; };
    if (edit) {
      home.querySelector<HTMLButtonElement>("[data-key='card-edit']")!.click();
      await flush();
      expect([home.querySelector<HTMLElement>(".sw-card-saved")!.hidden, home.querySelector<HTMLElement>(".sw-card-box")!.hidden, (document.activeElement as HTMLElement).dataset["key"]]).toEqual([true, false, "card-box"]);
    }
    at.yes.click();
    await flush();
    document.body.replaceChildren();
  }
  expect(paid).toEqual(["card-2", undefined]);
});

it("says a declined saved card on its pencil, which takes the keyboard back", async () => {
  const home = h("div", {});
  document.body.append(home);
  const at = await open((say) => ({ kind: "step", home, title: say("sw.subscribe"), back: () => undefined }), { saved, savedName: "Mastercard 尾号 4444" });
  at.yes.click();
  await flush();
  at.answer({ state: "refused", code: "card_declined" });
  await flush();
  const pencil = home.querySelector<HTMLButtonElement>("[data-key='card-edit']")!;
  expect([pencil.getAttribute("aria-describedby"), home.querySelector<HTMLElement>("#sw-card-bad")!.hidden, document.activeElement === pencil]).toEqual(["sw-card-bad", false, true]);
});

it("draws no cover for a card being saved: the press says 正在处理… as before", async () => {
  const home = h("div", {});
  document.body.append(home);
  const at = await open((say) => ({ kind: "step", home, title: say("sw.methodAdd"), back: () => undefined }), { pays: false });
  at.yes.click();
  await flush();
  expect([cover(home), at.yes.textContent]).toEqual([null, "正在处理…"]);
});

it("breathes the cover's shapes and turns its ring, and stills both under reduced motion", () => {
  const css = readFileSync(join(process.cwd(), "src/web/site/forms.css"), "utf8");
  const still = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([^{}]*)\{ animation: none; \}/g)].map((m) => m[1] ?? "").join(",");
  for (const one of [".f-spin", ".f-cover-bar", ".f-cover-box"]) expect(still, one).toContain(one);
});

it("keeps the fields' shape in the box until the provider says its fields are ready, the provider's frame unseen beside it, then the shape goes", async () => {
  const home = h("div", {});
  document.body.append(home);
  let ready: () => void = () => undefined;
  const fields = h("p", { class: "provider-fields" }, "fields");
  const form: PayForm = { total: { text: "US$20.00", minor: 2000 }, mount: (box) => new Promise<void>((done) => { box.replaceChildren(fields); ready = done; }), pay: async () => ({ state: "paid" }) };
  const say = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text("zh", key, values);
  const holder = cardForm({ kind: "card", host: home, pressing: () => undefined }, say, async () => form, { secret: Promise.resolve("s"), pays: true, done: () => undefined });
  await flush();
  const box = holder.querySelector<HTMLElement>(".sw-card-box")!;
  const waiting = [box.querySelector(".f-sk") !== null, box.querySelector(".sw-card-frame")?.classList.contains("is-waiting"), box.querySelector(".sw-card-frame")?.contains(fields)];
  ready();
  await flush();
  expect([waiting, [box.querySelector(".f-sk") !== null, box.querySelector(".sw-card-frame")?.classList.contains("is-waiting"), box.contains(fields)]]).toEqual([[true, true, true], [false, false, true]]);
});
