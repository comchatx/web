// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MenuRow, Model } from "./backend.js";
import { hideTip } from "./forms.js";
import { cardView, ModelCard, NO_VIEW, type CardPorts, type CardView, type MenuVendor } from "./model-card.js";
import { WORDS } from "./canned-catalogue.js";
import { text, type Language } from "./strings.js";
import { drawnAsABrowserDraws } from "./testing/drawn.js";

afterEach(() => { card.close(); hideTip(); document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
const shown = (): string | undefined => { const box = document.querySelector<HTMLElement>(".f-tip"); return box === null || box.hidden ? undefined : box.textContent ?? ""; };

const m = (provider: string, id: string, name: string): Model => ({ provider, id, name });
const opus = m("anthropic", "claude-opus-5-5", "Claude Opus 5.5");
const haiku = m("anthropic", "claude-haiku-5-5", "Claude Haiku 5.5");
const old = m("anthropic", "claude-opus-4-8", "Claude Opus 4.8");
const flash = m("balance", "google/gemini-3.6-flash", "Google: Gemini 3.6 Flash");
const VENDORS: readonly MenuVendor[] = [
  { key: "anthropic:key:anthropic", card: "anthropic", name: "Claude", way: "key", provider: "anthropic", short: [opus, haiku], rest: [old] },
  { key: "deepseek:key:deepseek", card: "deepseek", name: "DeepSeek", way: "key", provider: "deepseek" },
  { key: "google:platform:balance", card: "google", name: "Gemini", way: "platform", provider: "balance", short: [flash], rest: [] },
];
const VIEW: CardView = { vendors: VENDORS, current: { ...opus, way: "key", served: true }, default: { provider: "balance", id: flash.id, name: "Gemini 3.6 Flash" } };

let chosen: [string, string][];
let card: Omit<ModelCard, "ports"> & { ports: { -readonly [key in keyof CardPorts]: CardPorts[key] } };
let language: Language;
const draw = (view: CardView = VIEW): void => card.update(view, language);
const trigger = (): HTMLButtonElement => card.element.querySelector<HTMLButtonElement>(".mp-trigger")!;
const lists = (): HTMLElement[] => [...card.element.querySelectorAll<HTMLElement>(".mp-card")];
/** Each list's rows as read: name, way tag, tag, tick and what follows it. */
const read = (list: HTMLElement): string[] => [...list.querySelectorAll<HTMLElement>(".mp-row")].map((row) => [
  row.querySelector(".mp-text")?.textContent ?? "", row.querySelector(".f-way-tag")?.getAttribute("aria-label") ?? "", row.querySelector(".f-tag")?.textContent ?? "",
  row.querySelector(".mp-tick")?.textContent ?? "", row.querySelector(".mp-more") === null ? "" : "›", row.querySelector(".f-spin") === null ? "" : "spin",
].filter(Boolean).join(" "));
const row = (key: string, list = lists().at(-1)!): HTMLElement => list.querySelector<HTMLElement>(`[data-row="${key}"]`)!;
const key = (target: Element, name: string): void => { target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })); };
const narrow = (width: number): void => { vi.stubGlobal("innerWidth", width); };

beforeEach(() => {
  drawnAsABrowserDraws();
  chosen = [];
  language = "en";
  card = new ModelCard({ say: (words, values) => text(language, words, values), choose: (provider, id) => chosen.push([provider, id]), add: () => {} });
  document.body.append(card.element);
  draw();
});

it("is the way's mark and the model on the line, spoken with the way's word, and opens on a row for each card and way, the one holding the model ticked", () => {
  expect([trigger().querySelector(".f-way") !== null, trigger().textContent, trigger().getAttribute("aria-label")]).toEqual([true, "Claude Opus 5.5", "Model: Claude Opus 5.5 · API key. Choose a model"]);
  trigger().click();
  expect(read(lists()[0]!)).toEqual(["Claude API key ✓ ›", "DeepSeek API key spin", "Gemini Balance ›", "Gemini 3.6 Flash Default", "Add model"]);
  expect(document.activeElement, "the keyboard lands on the row holding the model").toBe(row("vendor:anthropic:key:anthropic"));
  language = "zh";
  draw();
  expect(read(lists()[0]!)).toEqual(["Claude API Key ✓ ›", "DeepSeek API Key spin", "Gemini 余额 ›", "Gemini 3.6 Flash 默认", "添加模型"]);
});

it("names each way by its mark alone, its word the mark's tip and spoken name", () => {
  trigger().click();
  const tag = row("vendor:google:platform:balance").querySelector<HTMLElement>(".f-way-tag")!;
  expect([tag.getAttribute("role"), tag.getAttribute("aria-label"), tag.textContent]).toEqual(["img", "Balance", ""]);
  tag.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
  expect(shown()).toBe("Balance");
});

it("draws a list not yet read as being read, a row that opens nothing", () => {
  trigger().click();
  const reading = row("vendor:deepseek:key:deepseek");
  expect([reading.getAttribute("aria-disabled"), reading.getAttribute("aria-busy"), reading.hasAttribute("aria-haspopup")]).toEqual(["true", "true", false]);
  reading.click();
  key(reading, "ArrowRight");
  expect(lists()).toHaveLength(1);
});

it("opens a vendor's list beside the menu where the window has room: bare names, the default tagged, the model ticked, then 更多模型, whose list opens beside it", () => {
  trigger().click();
  row("vendor:anthropic:key:anthropic").click();
  expect(lists()).toHaveLength(2);
  expect([lists()[1]!.classList.contains("mp-fly"), lists()[1]!.getAttribute("aria-label"), row("vendor:anthropic:key:anthropic", lists()[0]).getAttribute("aria-expanded")]).toEqual([true, "Claude", "true"]);
  expect(read(lists()[1]!)).toEqual(["Opus 5.5 ✓", "Haiku 5.5", "More models ›"]);
  expect(lists()[1]!.querySelector('[role="separator"]')).not.toBeNull();
  expect(document.activeElement).toBe(row("model:anthropic/claude-opus-5-5"));
  row("more:anthropic:key:anthropic").click();
  expect(read(lists()[2]!)).toEqual(["Opus 4.8"]);
  // Gemini's flash is the platform's default: its tag, and no tick while another model is in use; with nothing more listed, no 更多模型.
  row("vendor:google:platform:balance", lists()[0]).click();
  expect([lists().length, read(lists()[1]!), lists()[1]!.querySelector('[role="separator"]')]).toEqual([2, ["3.6 Flash Default"], null]);
});

it("ticks 更多模型 where the model in use is in it", () => {
  draw({ ...VIEW, current: { ...old, way: "key", served: true } });
  trigger().click();
  row("vendor:anthropic:key:anthropic").click();
  expect(read(lists()[1]!)).toEqual(["Opus 5.5", "Haiku 5.5", "More models ✓ ›"]);
});

it("chooses a model by the provider of its row and closes, the keyboard back on the line", () => {
  trigger().click();
  row("vendor:google:platform:balance").click();
  const flash = row("model:balance/google/gemini-3.6-flash");
  // The row in the list beside the menu holds the keyboard as the press lands, and the list goes as the menu closes.
  flash.focus();
  flash.click();
  expect([chosen, card.opened, lists().every((list) => list.getAttribute("aria-hidden") === "true" || !list.isConnected)]).toEqual([[["balance", "google/gemini-3.6-flash"]], false, true]);
  expect(document.activeElement).toBe(trigger());
});

it("opens a list in the menu's own place where the window has no room beside it, a back row first, ArrowLeft and the back row returning to the vendors", () => {
  narrow(280);
  trigger().click();
  row("vendor:anthropic:key:anthropic").click();
  expect([lists().length, read(lists()[0]!)]).toEqual([1, ["Claude API key", "Opus 5.5 ✓", "Haiku 5.5", "More models ›"]]);
  expect(row("back").getAttribute("aria-label")).toBe("Back: Claude");
  row("more:anthropic:key:anthropic").click();
  expect(read(lists()[0]!)).toEqual(["More models", "Opus 4.8"]);
  key(document.activeElement!, "ArrowLeft");
  expect([read(lists()[0]!)[1], document.activeElement]).toEqual(["Opus 5.5 ✓", row("more:anthropic:key:anthropic")]);
  row("back").click();
  expect([read(lists()[0]!).length, document.activeElement]).toEqual([5, row("vendor:anthropic:key:anthropic")]);
});

it("opens a list in the menu's own place where the chat page ends before the window does, as under an open board", () => {
  const page = document.createElement("div");
  page.className = "page";
  page.getBoundingClientRect = () => new DOMRect(0, 0, 200, 800);
  page.append(card.element);
  document.body.append(page);
  trigger().click();
  row("vendor:anthropic:key:anthropic").click();
  expect([lists().length, read(lists()[0]!)]).toEqual([1, ["Claude API key", "Opus 5.5 ✓", "Haiku 5.5", "More models ›"]]);
  page.remove();
});

it("is one vendor's list under its name and way where one row is on offer", () => {
  draw({ ...VIEW, vendors: [VENDORS[0]!] });
  trigger().click();
  expect(read(lists()[0]!)).toEqual(["Claude API key", "Opus 5.5 ✓", "Haiku 5.5", "More models ›", "Gemini 3.6 Flash Default", "Add model"]);
  expect(lists()[0]!.querySelector(".mp-head .f-way")).not.toBeNull();
});

it("names and tips the one row's way mark, its header read, and draws the one row being read as read rows are, busy and its spinner", () => {
  draw({ ...VIEW, vendors: [VENDORS[0]!] });
  trigger().click();
  const head = lists()[0]!.querySelector<HTMLElement>(".mp-head")!;
  expect([head.closest("[aria-hidden=true]"), head.querySelector(".f-way-tag")?.getAttribute("aria-label")]).toEqual([null, "API key"]);
  head.querySelector(".f-way-tag")!.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
  expect(shown()).toBe("API key");
  card.close();
  draw({ ...VIEW, vendors: [VENDORS[1]!] });
  trigger().click();
  expect(read(lists()[0]!)).toEqual(["DeepSeek API key spin", "Gemini 3.6 Flash Default", "Add model"]);
  expect(row("vendor:deepseek:key:deepseek", lists()[0]!).getAttribute("aria-busy")).toBe("true");
});

it("walks by keys: Down, Up, Home and End through a list, Right opens, Left closes the list beside, Escape closes and Tab leaves", () => {
  trigger().click();
  const first = document.activeElement!;
  key(first, "ArrowDown");
  key(document.activeElement!, "ArrowDown");
  expect(document.activeElement).toBe(row("vendor:google:platform:balance"));
  key(document.activeElement!, "ArrowDown");
  expect(document.activeElement).toBe(row("default"));
  key(document.activeElement!, "ArrowDown");
  expect(document.activeElement).toBe(row("plugins:models"));
  key(document.activeElement!, "ArrowDown");
  expect(document.activeElement, "down from the last wraps to the first").toBe(first);
  key(first, "End");
  expect(document.activeElement).toBe(row("plugins:models"));
  row("vendor:google:platform:balance").focus();
  key(document.activeElement!, "ArrowRight");
  expect([lists().length, document.activeElement]).toEqual([2, row("model:balance/google/gemini-3.6-flash")]);
  key(document.activeElement!, "ArrowLeft");
  expect([lists().length, document.activeElement]).toEqual([1, row("vendor:google:platform:balance")]);
  key(document.activeElement!, "Escape");
  expect([card.opened, document.activeElement]).toEqual([false, trigger()]);
  trigger().click();
  key(document.activeElement!, "Tab");
  expect(card.opened).toBe(false);
});

it("closes on a press outside and not on one inside", () => {
  trigger().click();
  lists()[0]!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  expect(card.opened).toBe(true);
  document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  expect(card.opened).toBe(false);
});

it("keeps the row in the person's hand when the rows are drawn again while open, and draws nothing again for the same view", () => {
  trigger().click();
  row("vendor:anthropic:key:anthropic").click();
  key(document.activeElement!, "ArrowDown");
  const before = row("model:anthropic/claude-haiku-5-5");
  draw({ ...VIEW });
  expect(row("model:anthropic/claude-haiku-5-5")).toBe(before);
  draw({ ...VIEW, current: { ...haiku, way: "key", served: true } });
  expect([document.activeElement, read(lists()[1]!)]).toEqual([row("model:anthropic/claude-haiku-5-5"), ["Opus 5.5", "Haiku 5.5 ✓", "More models ›"]]);
});

it("says on the line's tip a model the box no longer serves", () => {
  draw({ ...VIEW, current: { ...opus, way: "key", served: false } });
  expect(trigger().classList.contains("mp-unserved")).toBe(true);
  trigger().dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
  expect(shown()).toBe("Not served: choose another model");
});

it("while the computer is off is main's off line: the model it had, nothing opens, and its tip says why", () => {
  draw({ ...VIEW, off: true });
  const off = card.element.querySelector<HTMLButtonElement>(".mp-off")!;
  expect([off.textContent, off.hasAttribute("aria-haspopup"), lists().length]).toEqual(["Claude Opus 5.5", false, 0]);
  expect([off.getAttribute("aria-disabled"), document.getElementById(off.getAttribute("aria-describedby")!)?.textContent]).toEqual(["true", "Model and thinking level can't be changed until cx's computer is on."]);
  off.click();
  expect([card.opened, shown()]).toEqual([false, "Model and thinking level can't be changed until cx's computer is on."]);
});

it("while the computer is off with no model kept names the default in the same off line, the way that pays it and all, and opens nothing", () => {
  const none = cardView([], { current: undefined, available: [{ ...flash, own: "platform" }], default: { provider: flash.provider, id: flash.id } }, WORDS);
  draw({ ...none, off: true });
  const off = card.element.querySelector<HTMLButtonElement>(".mp-off")!;
  expect([off.textContent, off.querySelector(".f-way") !== null, off.getAttribute("aria-label"), off.hasAttribute("aria-haspopup"), lists().length])
    .toEqual(["Gemini 3.6 Flash", true, "Model: Gemini 3.6 Flash · Balance. Choose a model", false, 0]);
  off.click();
  expect([card.opened, shown()]).toEqual([false, "Model and thinking level can't be changed until cx's computer is on."]);
  language = "zh";
  draw({ ...none, off: true });
  expect(card.element.querySelector(".mp-off")?.textContent).toBe("Gemini 3.6 Flash");
  // On, the menu opens on the default's own row: the line asks for a pick until pi names the model in use.
  draw(none);
  expect(trigger().textContent).toBe("选择模型");
});

it("with nothing on offer and no default known is the model in use in plain words, or nothing", () => {
  draw({ ...VIEW, vendors: [], default: undefined });
  expect([card.element.querySelector(".model-label")?.textContent, trigger()]).toEqual(["Claude Opus 5.5", null]);
  draw(NO_VIEW);
  expect(card.element.textContent).toBe("");
});

it("opens where 重新选择 sends the person, on the vendors", () => {
  trigger().click();
  row("vendor:anthropic:key:anthropic").click();
  card.reopen();
  expect([card.opened, lists().length, card.level]).toEqual([true, 1, "vendors"]);
});

it("takes the plain name's label away at the next move or key once the picker replaced it, with no close of its own, and the event goes on", () => {
  const plain: CardView = { ...VIEW, vendors: [], default: undefined };
  const further = vi.fn();
  document.addEventListener("keydown", further);
  for (const next of [() => window.dispatchEvent(new PointerEvent("pointermove")), () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }))]) {
    draw(plain);
    const label = card.element.querySelector<HTMLElement>(".model-label")!;
    label.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    expect(shown()).toBe("Model");
    draw();
    expect([label.isConnected, trigger() !== null, shown()], "the picker in, the label still up until the seller's next move").toEqual([false, true, "Model"]);
    next();
    expect(shown()).toBeUndefined();
  }
  expect(further, "the key went on to the page").toHaveBeenCalledOnce();
  document.removeEventListener("keydown", further);
});

it("keeps a list beside the menu open from its row through a redraw that moves 默认, and ArrowLeft returns to that row", () => {
  trigger().click();
  row("vendor:google:platform:balance").click();
  draw({ ...VIEW, default: { provider: "anthropic", id: opus.id, name: "Claude Opus 5.5" } });
  expect(row("vendor:google:platform:balance", lists()[0]!).getAttribute("aria-expanded")).toBe("true");
  row("model:balance/google/gemini-3.6-flash").focus();
  key(document.activeElement!, "ArrowLeft");
  expect([lists().length, document.activeElement]).toEqual([1, row("vendor:google:platform:balance")]);
});

/** The signed sheet's states: the default's row, the ✓ and the line as each reads, 中文. */
{
  const own = (id: string, name: string): Model => ({ provider: "balance", id, name, own: "platform" });
  const flash41 = own("deepseek/deepseek-v4.1-flash", "DeepSeek: DeepSeek V4.1 Flash"), gemini = own("google/gemini-3.8-flash", "Google: Gemini 3.8 Flash"), gone = own("google/gemini-3.6-flash", "Google: Gemini 3.6 Flash");
  const opus55 = own("anthropic/claude-opus-5.5", "Anthropic: Claude Opus 5.5"), gpt = own("openai/gpt-6-sol", "OpenAI: GPT-6 Sol");
  const rowOf = (card: string, model: Model): MenuRow => ({ card, way: "platform", provider: "balance", models: [model] });
  const G = rowOf("openai", gpt), M = rowOf("google", gemini), D = rowOf("deepseek", flash41), C = rowOf("anthropic", opus55);
  const three = ["GPT 余额 ›", "Gemini 余额 ›", "DeepSeek 余额 ›"];
  const DEFAULT = "DeepSeek V4.1 Flash 默认", NEXT = "Gemini 3.8 Flash 默认", ADD = "添加模型";
  type State = { readonly rows: readonly MenuRow[]; readonly current: Model; readonly changed?: true; readonly follows?: true; readonly line: string; readonly menu: readonly string[]; readonly list?: readonly [string, readonly string[]]; readonly available?: readonly Model[] };
  const STATES: Readonly<Record<string, State>> = {
    "1, no model plugin, on the default": { rows: [], current: flash41, follows: true, line: "DeepSeek V4.1 Flash", menu: [`${DEFAULT} ✓`, ADD] },
    "2, a card installed, the chat follows the default": { rows: [G, M, D], current: flash41, follows: true, line: "DeepSeek V4.1 Flash", menu: [...three, `${DEFAULT} ✓`, ADD], list: ["deepseek", ["V4.1 Flash 默认"]] },
    "3, the same model picked by name": { rows: [G, M, D], current: flash41, line: "DeepSeek V4.1 Flash", menu: [three[0]!, three[1]!, "DeepSeek 余额 ✓ ›", DEFAULT, ADD], list: ["deepseek", ["V4.1 Flash 默认 ✓"]] },
    "4, the default moved, following": { rows: [G, M, D], current: gemini, changed: true, follows: true, line: "Gemini 3.8 Flash", menu: [...three, `${NEXT} ✓`, ADD], list: ["deepseek", ["V4.1 Flash"]] },
    "5, the default moved, the old one picked by name": { rows: [G, M, D], current: flash41, changed: true, line: "DeepSeek V4.1 Flash", menu: [three[0]!, three[1]!, "DeepSeek 余额 ✓ ›", NEXT, ADD], list: ["google", ["3.8 Flash 默认"]] },
    "6, no model plugin, the default moved": { rows: [], current: gemini, changed: true, follows: true, line: "Gemini 3.8 Flash", menu: [`${NEXT} ✓`, ADD] },
    "7, several vendors": { rows: [D, G, M], current: flash41, follows: true, line: "DeepSeek V4.1 Flash", menu: [three[2]!, three[0]!, three[1]!, `${DEFAULT} ✓`, ADD] },
    "8, one vendor": { rows: [C], current: flash41, follows: true, line: "DeepSeek V4.1 Flash", menu: ["Claude 余额", "Opus 5.5", `${DEFAULT} ✓`, ADD] },
    "10, the default's card removed, following": { rows: [G, M], current: flash41, follows: true, line: "DeepSeek V4.1 Flash", menu: [three[0]!, three[1]!, `${DEFAULT} ✓`, ADD] },
    "11, held on a model no card serves": { rows: [], current: gone, available: [flash41], line: "Gemini 3.6 Flash", menu: [DEFAULT, ADD] },
  };
  it.each(Object.entries(STATES))("state %s", (_name, state) => {
    language = "zh";
    const fallback = state.changed ? gemini : flash41;
    draw(cardView(state.rows, { current: state.current, available: state.available ?? [gpt, gemini, flash41, opus55], default: { provider: fallback.provider, id: fallback.id }, ...(state.follows ? { follows: true as const } : {}) }, WORDS));
    trigger().click();
    expect([trigger().textContent, read(lists()[0]!)]).toEqual([state.line, state.menu]);
    expect(lists()[0]!.querySelectorAll(".mp-sep")).toHaveLength(state.rows.length === 0 ? 1 : 2);
    expect(trigger().classList.contains("mp-unserved")).toBe(state.available !== undefined);
    if (state.list === undefined) return;
    row(`vendor:${state.list[0]}\u0000platform\u0000balance`, lists()[0]!).click();
    expect(read(lists()[1]!)).toEqual(state.list[1]);
  });
}

it("moves the ✓ between the default's row and the model's own with the two presses, the row's press alone following", () => {
  const presses: unknown[][] = [];
  card.ports.choose = (...press) => { presses.push(press); };
  const following: CardView = { ...VIEW, current: { provider: "balance", id: flash.id, name: "Gemini 3.6 Flash", way: "platform", served: true }, follows: true };
  draw(following);
  trigger().click();
  expect(document.activeElement, "the keyboard lands on the row in use").toBe(row("default"));
  row("vendor:google:platform:balance").click();
  expect(row(`model:balance/${flash.id}`).getAttribute("aria-checked")).toBe("false");
  row(`model:balance/${flash.id}`).click();
  const { follows: _, ...picked } = following;
  draw(picked);
  trigger().click();
  expect(read(lists()[0]!)).toEqual(["Claude API key ›", "DeepSeek API key spin", "Gemini Balance ✓ ›", "Gemini 3.6 Flash Default", "Add model"]);
  row("default").click();
  expect(presses).toEqual([["balance", flash.id], ["balance", flash.id, true]]);
  expect([card.opened, document.activeElement]).toEqual([false, trigger()]);
});

it("closes and opens the Plugins page's models at the last row, and wears a card's own mark where the set has one", () => {
  const add = vi.fn();
  card.ports.add = add;
  draw({ ...VIEW, vendors: [{ ...VENDORS[0]!, logo: "anthropic" }, VENDORS[2]!] });
  trigger().click();
  const marks = [...lists()[0]!.querySelectorAll('[data-row^="vendor:"] .mp-glyph')];
  expect(marks.map((mark) => [mark.querySelector("text")?.textContent, mark.querySelector("path") !== null])).toEqual([[undefined, true], ["G", expect.any(Boolean)]]);
  row("plugins:models").click();
  expect([add.mock.calls.length, card.opened]).toEqual([1, false]);
});
