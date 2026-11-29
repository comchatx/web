// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import type { PayAnswer, PayForm } from "./backend.js";
import { h } from "./dom.js";
import { cardForm, type FormAsk, type FormPlace } from "./pay-step.js";
import { text, type Language } from "./strings.js";

const flush = async (): Promise<void> => { for (let n = 0; n < 40; n += 1) await Promise.resolve(); await new Promise((done) => { setImmediate(done); }); };
afterEach(() => { document.body.replaceChildren(); });

/** The provider's form, its fields one node it mounts, and a confirm the test answers. */
function provider(): { readonly form: PayForm; readonly fields: HTMLElement; readonly answer: (got: PayAnswer) => void } {
  const fields = h("p", { class: "provider-fields" }, "fields");
  let answer: (got: PayAnswer) => void = () => undefined;
  const form: PayForm = {
    total: { text: "$20.00", minor: 2000 },
    mount: async (box) => { box.replaceChildren(fields); },
    pay: () => new Promise<PayAnswer>((done) => { answer = done; }),
  };
  return { form, fields, answer: (got) => { answer(got); } };
}

async function open(place: (say: (key: Parameters<typeof text>[1]) => string) => FormPlace, ask: Partial<FormAsk> = {}, language: Language = "zh") {
  const at = provider();
  const done: string[] = [];
  const say = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text(language, key, values);
  const holder = cardForm(place(say), say, async () => at.form, { secret: Promise.resolve("s"), pays: true, amount: "$20.00", done: (got) => { done.push(got); }, ...ask });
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
    const at = await open((say) => ({ kind: "step", home, title: say("sw.topUp"), back: () => undefined }), {}, language);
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

it("takes the cover away on a refusal and gives back the form, the reason under the fields and the keyboard in the box", async () => {
  const home = h("div", {});
  document.body.append(home);
  const at = await open((say) => ({ kind: "step", home, title: say("sw.topUp"), back: () => undefined }));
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
