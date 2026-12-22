// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { afterKey, standAt, tabBeside, teach } from "./guide-bubble.js";
import { order, roundsHold, tab, tabRounds } from "./testing/tab-walk.js";

afterEach(() => { document.body.replaceChildren(); });

const words = { title: "插件", lines: ["一", "二"], press: "点击「插件」", skip: "跳过" } as const;

it("says a step's title, lines and press, with 跳过 at the end of the last row pressing what it is given", () => {
  const bubble = document.createElement("span");
  const skipped = vi.fn();
  teach(bubble, words, skipped);
  expect([...bubble.querySelectorAll(".teach-title, .teach-line, .teach-press")].map((one) => one.textContent)).toEqual(["插件", "一", "二", "点击「插件」"]);
  const skip = bubble.querySelector<HTMLButtonElement>(".teach-foot > button[data-act='skip']")!;
  expect([skip.textContent, skip.className, bubble.classList.contains("teach")]).toEqual(["跳过", "f-btn", true]);
  skip.click();
  expect(skipped).toHaveBeenCalledTimes(1);
});

/** A page of three presses and a bubble after them, the presses seen. */
function page(): { readonly a: HTMLButtonElement; readonly b: HTMLButtonElement; readonly c: HTMLButtonElement; readonly bubble: HTMLElement; readonly skip: HTMLButtonElement } {
  const [a, b, c] = ["a", "b", "c"].map((name) => Object.assign(document.createElement("button"), { textContent: name }));
  const bubble = document.createElement("span");
  teach(bubble, words, () => undefined);
  document.body.append(a!, b!, c!, bubble);
  for (const one of document.querySelectorAll<HTMLElement>("button")) one.checkVisibility = () => true;
  return { a: a!, b: b!, c: c!, bubble, skip: bubble.querySelector("button")! };
}

it("finds what came after the key, the bubble left out, and past the page's last its first again", () => {
  const { a, b, c, bubble } = page();
  expect(afterKey(a, bubble)).toBe(b);
  expect(afterKey(c, bubble)).toBe(a);
  expect(afterKey(bubble, bubble)).toBeUndefined();
});

/** A tab list whose held tab is the one plain Tab lands on, its 设置 reached by the list's arrows: the key. */
function tabList(before: Element): HTMLElement {
  const list = Object.assign(document.createElement("nav"), {});
  list.setAttribute("role", "tablist");
  const held = Object.assign(document.createElement("a"), { href: "#overview", textContent: "Overview", tabIndex: 0 });
  const settings = Object.assign(document.createElement("a"), { href: "#settings", textContent: "Settings", tabIndex: -1 });
  for (const one of [held, settings]) { one.setAttribute("role", "tab"); one.checkVisibility = () => true; }
  list.append(held, settings);
  before.before(list);
  return settings;
}

const KINDS: Readonly<Record<string, (at: ReturnType<typeof page>) => Element>> = {
  press: ({ a }) => a,
  tab: ({ b }) => tabList(b),
  picture: ({ b }) => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("tabindex", "0"); (svg as unknown as HTMLElement).checkVisibility = () => true; b.before(svg); return svg; },
  last: ({ c }) => c,
  // The page's last press with the bubble drawn before it in the page, as cx's place stands before the message box.
  "last, drawn before": ({ b, c, bubble }) => { b.before(bubble); return c; },
  // An install card: a modal dialog, the bubble standing inside it after its last press, the key. The stand-in DOM matches no
  // `dialog:modal`, so the dialog is read as the browser reads a modal one.
  dialog: ({ bubble }) => {
    const card = document.createElement("dialog");
    const [cancel, install] = ["Cancel", "Install"].map((name) => Object.assign(document.createElement("button"), { textContent: name }));
    card.append(cancel!, install!, bubble);
    card.setAttribute("open", "");
    document.body.append(card);
    for (const one of card.querySelectorAll<HTMLElement>("button")) one.checkVisibility = () => true;
    const read = document.querySelector.bind(document);
    vi.spyOn(document, "querySelector").mockImplementation(((css: string) => (css === "dialog:modal" ? card : read(css))) as typeof document.querySelector);
    return install!;
  },
};
const isSkip = (el: Element | null): boolean => el instanceof HTMLElement && el.dataset["act"] === "skip";

it("takes the focus from the key to 跳过 at one Tab beside every kind of key, a tab its list's arrows reach and the page's last press among them", () => {
  const next = Object.fromEntries(Object.entries(KINDS).map(([kind, made]) => {
    document.body.replaceChildren();
    const at = page();
    const key = made(at);
    const end = tabBeside(document, at.bubble, () => key);
    (key as HTMLElement).focus();
    tab(document);
    const landed = isSkip(document.activeElement);
    end();
    vi.restoreAllMocks();
    return [kind, landed];
  }));
  expect(next).toEqual({ press: true, tab: true, picture: true, last: true, "last, drawn before": true, dialog: true });
});

it("gives 跳过 one place in the Tab order beside every kind of key, left to its true neighbours both ways: Tab once round the page and Shift+Tab once back visit each control once, the way back the way forth reversed", () => {
  const held = Object.fromEntries(Object.entries(KINDS).map(([kind, made]) => {
    document.body.replaceChildren();
    const at = page();
    const key = made(at);
    const end = tabBeside(document, at.bubble, () => key);
    const rounds = tabRounds(document, order(document).find((el) => !isSkip(el))!, 30);
    end();
    vi.restoreAllMocks();
    return [kind, roundsHold(rounds, isSkip)];
  }));
  const each = { once: true, mirrored: true, skip: true };
  expect(held).toEqual({ press: each, tab: each, picture: each, last: each, "last, drawn before": each, dialog: each });
});

it("moves Tab from the key to 跳过, from 跳过 to what came after the key, and Shift+Tab back the same way, until it is ended", () => {
  const { a, b, bubble, skip } = page();
  const end = tabBeside(document, bubble, () => a);
  const tab = (from: HTMLElement, shiftKey = false): void => { from.focus(); from.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true })); };
  tab(a);
  expect(document.activeElement).toBe(skip);
  expect(skip.tabIndex).toBe(-1);
  tab(skip);
  expect(document.activeElement).toBe(b);
  tab(b, true);
  expect(document.activeElement).toBe(skip);
  tab(skip, true);
  expect(document.activeElement).toBe(a);
  end();
  tab(a);
  expect(document.activeElement).toBe(a);
});

it("goes round a key that is a picture taking the focus, as the desk's computer is: Shift+Tab on 跳过 is back on it", () => {
  const { b, bubble, skip } = page();
  const computer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  computer.setAttribute("tabindex", "0");
  computer.checkVisibility = () => true;
  b.before(computer);
  const end = tabBeside(document, bubble, () => computer);
  const tab = (from: HTMLElement | SVGElement, shiftKey = false): void => { from.focus(); from.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true })); };
  tab(computer);
  expect(document.activeElement).toBe(skip);
  tab(skip, true);
  expect(document.activeElement).toBe(computer);
  tab(skip);
  expect(document.activeElement).toBe(b);
  end();
});

it("draws no press line while the key cannot be pressed yet, and where the key ends the tutorial a named close mark in place of 跳过", () => {
  const bubble = document.createElement("span");
  const skipped = vi.fn();
  teach(bubble, { title: "连接店铺", lines: ["填好这三项。"], skip: "跳过" }, skipped);
  expect([bubble.querySelector(".teach-press")?.textContent, bubble.querySelector("[data-act='skip']")?.textContent, bubble.classList.contains("ends")]).toEqual(["", "跳过", false]);
  teach(bubble, { ...words, ends: { name: "关闭", mark: () => document.createElementNS("http://www.w3.org/2000/svg", "svg") } }, skipped);
  const close = bubble.querySelector<HTMLButtonElement>(".teach-end button[data-act='skip']")!;
  expect([bubble.querySelectorAll("[data-act='skip']").length, close.getAttribute("aria-label"), close.className, bubble.querySelector(".teach-foot > button"), bubble.classList.contains("ends")]).toEqual([1, "关闭", "f-icon", null, true]);
  close.click();
  expect(skipped).toHaveBeenCalledTimes(1);
});

it("stands the bubble back in cx's place once no step holds it", () => {
  const place = document.createElement("div");
  const slot = document.createElement("span");
  const bubble = document.createElement("span");
  place.append(slot);
  document.body.append(place, bubble);
  bubble.classList.add("fixed", "under", "hold");
  standAt(bubble, place, null, null);
  expect([bubble.parentElement, place.children[1], bubble.className]).toEqual([place, bubble, ""]);
});

it("joins each full stop and clause mark to the character before it in a span that does not wrap, its words unchanged, brackets left as they are", () => {
  const bubble = document.createElement("div");
  teach(bubble, { title: "插件", lines: ["电脑首次开机需要一些时间，我们先来看看插件。", "Plugins decide what I can do."], press: "点击「插件」", skip: "跳过" }, () => undefined);
  expect([...bubble.querySelectorAll(".teach-join")].map((one) => one.textContent)).toEqual(["间，", "件。", "o."]);
  expect([...bubble.querySelectorAll(".teach-title, .teach-line, .teach-press")].map((one) => one.textContent))
    .toEqual(["插件", "电脑首次开机需要一些时间，我们先来看看插件。", "Plugins decide what I can do.", "点击「插件」"]);
});
