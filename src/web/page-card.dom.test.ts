// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MenuRow, Model, Models } from "./backend.js";
import { WORDS } from "./canned-catalogue.js";
import { cardFor, PageCard, readCardFacts, type Chosen } from "./page-card.js";
import type { Say } from "./stream-view.js";
import { text } from "./strings.js";

const say: Say = (key, values) => text("zh", key, values);
const LEVELS = ["low", "medium", "high"];
const model = (provider: string, id: string, name: string, more: Partial<Model> = {}): Model => ({ provider, id, name, ...more });
const opus = model("anthropic", "claude-opus-5-5", "Claude Opus 5.5", { thinkingLevels: LEVELS });
const haiku = model("anthropic", "claude-haiku-5-5", "Claude Haiku 5.5");
const MENU: readonly MenuRow[] = [{ card: "anthropic", way: "key", provider: "anthropic", models: [opus, haiku] }];
const MODELS = { available: [opus, haiku], current: { provider: haiku.provider, id: haiku.id }, default: { provider: opus.provider, id: opus.id } } as unknown as Models;
const world = { menu: MENU, models: MODELS, makers: WORDS, levels: ["off", "max"], off: false, same: say("card.sameAsCx") };

let frame: HTMLIFrameElement;
let laid: () => void;
let wide: number;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { constructor(changed: () => void) { laid = changed; } observe(): void {} disconnect(): void {} });
  frame = document.createElement("iframe");
  wide = 600;
  Object.defineProperty(frame, "offsetWidth", { get: () => wide });
  document.body.append(frame);
});
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); vi.useRealTimers(); });

const opened = (given: Readonly<Record<string, unknown>> = {}, more: { off?: boolean; add?: () => void } = {}) => {
  const facts = readCardFacts(JSON.stringify({ at: [100, 300, 40, 40], ...given }))!;
  const card = new PageCard(frame, facts, { say, language: () => "zh", drawn: (chosen) => cardFor(chosen, { ...world, off: more.off ?? false }), ...(more.add === undefined ? {} : { add: more.add }) });
  const answers: (Chosen | undefined)[] = [];
  void card.open().then((chosen) => answers.push(chosen));
  return { card, facts, answers, element: document.querySelector<HTMLElement>(".cc-card.at-page")! };
};
const rows = (element: HTMLElement): string[] => [...element.querySelectorAll<HTMLElement>(".cc-row:not([hidden])")].map((row) => `${row.querySelector(".cc-text")?.textContent}${row.querySelector(".cc-chosen") === null ? "" : `: ${row.querySelector(".cc-chosen")!.textContent}`}`);
const press = (element: HTMLElement, words: string): void => [...element.querySelectorAll<HTMLElement>("button")].find((one) => one.textContent?.includes(words))!.click();
const key = (name: string, more: KeyboardEventInit = {}): KeyboardEvent => { const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...more }); (document.activeElement ?? document.body).dispatchEvent(event); return event; };
const settled = (): Promise<void> => new Promise((done) => setTimeout(done));

it("reads a page's facts by their kind, and takes no colour that is more than one", () => {
  expect(readCardFacts("no")).toBeUndefined();
  expect(readCardFacts("null")).toBeUndefined();
  expect(readCardFacts("{}")).toEqual({ name: "", line: "", figure: "ready", colours: [], at: [0, 0, 0, 0], keyed: false });
  expect(readCardFacts(JSON.stringify({ name: " Rival ", line: 7, figure: "dancing", colours: ["#2f6b4f", "url(https://x.example/a)", "rgb(1 2 3 / 50%)"], full: 140, model: "opus", thinking: "high", at: [1, "2", 3], keyed: true })))
    .toEqual({ name: "Rival", line: "", figure: "ready", colours: ["#2f6b4f", "", "rgb(1 2 3 / 50%)"], full: 100, thinking: "high", at: [1, 0, 3, 0], keyed: true });
});

it("names cx's in both rows while nothing is chosen, leaves out what the page did not give, and draws no 默认", () => {
  const { element } = opened();
  expect(rows(element)).toEqual(["思考强度: 跟随 cx", "模型: 跟随 cx"]);
  expect([element.getAttribute("aria-label"), element.querySelector(".cc-title")!.childElementCount, element.textContent!.includes("默认")]).toEqual(["模型", 0, false]);
});

it("draws the name, its line and how full the conversation is, what is pressed nearest the face", () => {
  const { element } = opened({ name: "竞品观察", line: "正在处理", full: 34 });
  expect([...element.querySelectorAll(".cc-title p")].map((one) => one.textContent)).toEqual(["竞品观察", "正在处理"]);
  expect(rows(element)).toEqual(["上下文已用 34%", "思考强度: 跟随 cx", "模型: 跟随 cx"]);
  document.body.replaceChildren(frame);
  // At the window's top the card stands under the face.
  expect(rows(opened({ full: 34, at: [100, 0, 40, 40] }).element)).toEqual(["模型: 跟随 cx", "思考强度: 跟随 cx", "上下文已用 34%"]);
});

it("answers with what was chosen once it is put away, and with nothing where that is what stood", async () => {
  const { element, answers } = opened();
  press(element, "模型");
  press(element, "Opus 5.5");
  expect(rows(element)).toEqual(["思考强度: 跟随 cx", expect.stringContaining("模型: Claude Opus 5.5")]);
  press(element, "思考强度");
  press(element, "high");
  expect(answers).toEqual([]);
  key("Escape");
  await settled();
  expect([answers, element.isConnected]).toEqual([[{ model: "anthropic/claude-opus-5-5", thinking: "high" }], false]);
  const same = opened({ model: "anthropic/claude-opus-5-5" });
  press(same.element, "模型");
  press(same.element, "跟随 cx");
  press(same.element, "模型");
  press(same.element, "Opus 5.5");
  key("Escape");
  await settled();
  expect(same.answers).toEqual([undefined]);
});

it("goes back to cx's by the last row of each list, which answers with neither", async () => {
  const { element, answers } = opened({ model: "anthropic/claude-opus-5-5", thinking: "low" });
  press(element, "思考强度");
  [...element.querySelectorAll<HTMLElement>("button[data-level]")].at(-1)!.click();
  press(element, "模型");
  element.querySelector<HTMLElement>('[data-row="default"]')!.click();
  key("Escape");
  await settled();
  expect(answers).toEqual([{}]);
});

it("has no level's row for a model that takes one, and names a model no longer offered as it stands", () => {
  expect(rows(opened({ model: "anthropic/claude-haiku-5-5" }).element)).toEqual([expect.stringContaining("模型: Claude Haiku 5.5")]);
  document.body.replaceChildren(frame);
  const gone = opened({ model: "anthropic/claude-gone" }).element;
  expect([rows(gone), gone.querySelector(".mp-unserved") !== null]).toEqual([["模型: claude-gone"], true]);
});

it("names what stands and opens nothing while the computer is off", () => {
  const { element } = opened({ model: "anthropic/claude-opus-5-5", thinking: "high" }, { off: true });
  expect([element.querySelectorAll(".mp-off").length, element.querySelector(".mp-card")]).toEqual([2, null]);
});

it("offers the way to more models only where the app gives one", () => {
  const add = vi.fn();
  const { element } = opened({}, { add });
  press(element, "模型");
  element.querySelector<HTMLElement>('[data-row="plugins:models"]')!.click();
  expect(add).toHaveBeenCalledOnce();
  document.body.replaceChildren(frame);
  expect(opened().element.querySelector('[data-row="plugins:models"]')).toBeNull();
});

it("gives an open menu its own Escape first, and hands the keyboard back to the page past either end", async () => {
  const { element, answers } = opened();
  press(element, "模型");
  key("Escape");
  expect(element.isConnected).toBe(true);
  const back = vi.spyOn(frame, "focus");
  element.focus();
  expect([key("Tab", { shiftKey: true }).defaultPrevented, element.isConnected]).toEqual([true, false]);
  await settled();
  expect([back.mock.calls.length, answers]).toEqual([1, [undefined]]);
});

it("goes at a press elsewhere, as the board under it scrolls, and as its page is laid out anew or gone", () => {
  const outside = document.body.appendChild(document.createElement("p")), scroller = document.createElement("div");
  const gone = (act: () => void): boolean => { const { element } = opened(); act(); return !element.isConnected; };
  expect(gone(() => { document.querySelector(".at-page")!.dispatchEvent(new Event("pointerdown", { bubbles: true })); })).toBe(false);
  document.querySelector(".at-page")!.remove();
  expect(gone(() => { outside.dispatchEvent(new Event("pointerdown", { bubbles: true })); })).toBe(true);
  expect(gone(() => laid())).toBe(false);
  document.querySelector(".at-page")!.remove();
  expect(gone(() => { wide = 0; laid(); })).toBe(true);
  scroller.append(frame);
  document.body.append(scroller);
  expect(gone(() => { scroller.dispatchEvent(new Event("scroll")); })).toBe(false);
  document.querySelector(".at-page")!.remove();
  expect(gone(() => { frame.getBoundingClientRect = () => ({ top: -40, left: 0 }) as DOMRect; scroller.dispatchEvent(new Event("scroll")); })).toBe(true);
});

it("takes a press on its own face as the one that puts it away: while it stands, and as that press takes the keyboard into the page", async () => {
  const { card, facts, element } = opened();
  const other = readCardFacts(JSON.stringify({ at: [100, 400, 40, 40] }))!;
  expect([card.closedBy(frame, facts), card.closedBy(frame, other)]).toEqual([true, false]);
  vi.useFakeTimers();
  vi.spyOn(document, "activeElement", "get").mockReturnValue(frame);
  window.dispatchEvent(new Event("blur"));
  vi.advanceTimersByTime(1);
  expect([element.isConnected, card.closedBy(frame, facts)]).toEqual([false, true]);
  vi.advanceTimersByTime(1_000);
  expect(card.closedBy(frame, facts)).toBe(false);
  vi.restoreAllMocks();
});
