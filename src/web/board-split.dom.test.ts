// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "navigation": { "disableChildFrameNavigation": true } } }
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TASKS_TAB, type BoardEntry } from "../shared/board.js";
import type { BoardRead } from "./backend.js";
import { PAIRS_PREFIX, Pairs } from "./board-pairs.js";
import { BoardView } from "./board-view.js";
import type { Off } from "./board-off.js";
import { text, type StringKey } from "./strings.js";

// Two tabs side by side on one board (sheet 4 of the board's inbox round): as the seller drags, presses and types, in the stand-in DOM.
// What a browser draws, widths and both sides at full opacity among them, is `testing/board-split.layout.ts`'s.
const PAGES = "https://pages.example";
const APP = "https://app.example";
beforeAll(() => {
  Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", { configurable: true, get: () => ({ postMessage: () => undefined }) });
});
afterEach(() => { document.body.replaceChildren(); delete (Element.prototype as { moveBefore?: unknown }).moveBefore; });

const say = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("en", key, values);
const settle = async (): Promise<void> => { for (let n = 0; n < 10; n++) await Promise.resolve(); };
const memory = () => { const kept = new Map<string, string>(); return { kept, read: (key: string) => kept.get(key) ?? null, write: (key: string, value: string) => { kept.set(key, value); }, remove: (key: string) => { kept.delete(key); }, keys: () => [...kept.keys()] }; };
const card = (file: string): BoardEntry => ({ file, place: "todo", modified: 5, readable: true, kind: "finding", title: `Title of ${file}`, at: 5, body: "Words." }) as BoardEntry;

/** A board of three tabs: 收件箱 (Inbox) and 广告 (Ads), plugins' pages whose × takes them off, and 报告 (Report), the base's cards; the board `width` px wide. */
async function board(options: { readonly width?: number; readonly store?: ReturnType<typeof memory>; readonly off?: () => Off | undefined; readonly cold?: readonly string[]; readonly inboxMail?: boolean } = {}) {
  const store = options.store ?? memory();
  const makers = { Inbox: options.inboxMail === true ? { kind: "ours" as const, name: "cx-mail", package: "@comchatx/cx-mail" } : { kind: "ours" as const, name: "cx-board-tasks", package: "@comchatx/cx-board-tasks" }, Ads: { kind: "ours", name: "cx-ads", package: "@comchatx/cx-ads" } } as const;
  const backend = {
    board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => ({
      shown: true, tab: tab ?? "Report", tabs: ["Inbox", "Report", "Ads"], entries: [card(`${tab ?? "Report"}.md`)], pages: [{ tab: "Inbox", by: makers.Inbox }, { tab: "Ads", by: makers.Ads }],
    })),
  };
  // A page named cold is never answered: the frame holds nothing of it.
  const read = vi.fn((tab: string) => (options.cold?.includes(tab) === true ? new Promise<never>(() => undefined) : Promise.resolve({ html: "<p>page</p>", by: makers[tab as keyof typeof makers] })));
  const changed = vi.fn();
  const view = new BoardView({
    backend, say, now: () => 1, time: String, clock: String, day: String, changed, store, account: () => "a", inSight: () => true,
    frame: { origin: PAGES, appOrigin: APP, read },
    ...(options.off === undefined ? {} : { computer: { off: options.off, start: () => undefined, startable: () => true } as never }),
  }, () => "en");
  document.body.append(view.head, view.page);
  const place = view.page.querySelector<HTMLElement>(".board-place")!;
  let width = options.width ?? 1280;
  Object.defineProperty(place, "clientWidth", { configurable: true, get: () => width });
  place.getBoundingClientRect = () => ({ left: 0, top: 100, right: width, bottom: 900, width, height: 800, x: 0, y: 100, toJSON: () => ({}) }) as DOMRect;
  await view.read();
  view.draw();
  return { view, store, read, changed, place, widen: (to: number) => { width = to; view.draw(); } };
}
const tabWrap = (name: string): HTMLElement => document.querySelector<HTMLElement>(`.board-tab-wrap[data-key="${name}"]`)!;
const tab = (name: string): HTMLButtonElement => tabWrap(name).querySelector<HTMLButtonElement>("[role=tab]")!;
const split = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>(".board-split")!;
const menuRows = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>(".board-split-menu .f-menu-row")];
/** Each side shown, by its place: neither is drawn apart for being in use, which its tab says on the strip. */
const sides = (): string[] => [...document.querySelectorAll<HTMLElement>(".board-place > .board-body")].filter((one) => !one.hidden)
  .map((one) => one.classList.contains("left") ? "left" : one.classList.contains("right") ? "right" : "one");
/** The strip as it reads: each place, a block of two in brackets, the tab in use starred and its × drawn. */
const strip = (): string => [...document.querySelector(".board-tabs")!.children].map((one) => {
  const name = (wrap: Element): string => `${(wrap as HTMLElement).dataset["key"]}${wrap.classList.contains("on") ? "*" : ""}${wrap.querySelector<HTMLElement>(".tab-close")?.hidden === false ? "×" : ""}`;
  return one.classList.contains("board-pair") ? `[${[...one.children].map(name).join(" ")}]` : name(one);
}).join(" ");
/** What the board said last, once its moment to say it came. */
const heard = (): string => { vi.advanceTimersByTime(60); return document.querySelector(".board-page > span[role=status]")?.textContent ?? ""; };
const openSplit = async (): Promise<void> => { split().click(); await settle(); };
/** Under the computer's glass, each side shown, left first, by its tab and what it shows: its cards, its page or the board's shape. */
const underGlass = (): string[] => [...document.querySelectorAll<HTMLElement>(".board-place > .board-body")].filter((one) => !one.hidden)
  .sort((one, other) => (one.classList.contains("left") ? -1 : other.classList.contains("left") ? 1 : 0))
  .map((body) => {
    const shown = [...body.children].filter((one): one is HTMLElement => one instanceof HTMLElement && !one.hidden && !one.classList.contains("board-off"));
    const what = shown.map((one) => (one.classList.contains("off-shape") ? "shape" : one.id.startsWith("board-pending") ? (one.querySelector(".board-section:not([hidden])") === null ? "no cards" : "cards") : one.id.startsWith("board-frame") ? "page" : one.className));
    const key = [...document.querySelectorAll<HTMLElement>(".board-tab-wrap")].find((wrap) => {
      const controls = wrap.querySelector("[role=tab][aria-selected=true]")?.getAttribute("aria-controls");
      return controls !== null && controls !== undefined && body.querySelector(`[id="${controls}"]`) !== null;
    })?.dataset["key"] ?? "?";
    return `${key}: ${what.join(" ")}`;
  });
/** The place's one glass over both sides, and whether the place draws the board's shape over both. */
const glass = (place: HTMLElement): [boolean, boolean] => [place.classList.contains("under-glass"), document.querySelector<HTMLElement>(".board-off .off-shape")!.hidden === false];

describe("two tabs side by side", () => {
  it("sets a tab beside the one shown from 分屏's menu, on the right, the two one block on the strip, both chosen, the new one in use", async () => {
    vi.useFakeTimers();
    const { store } = await board();
    tab("Inbox").click();
    expect([strip(), split().hidden, split().getAttribute("aria-label")]).toEqual(["Inbox*× Report Ads", false, "Split view"]);
    await openSplit();
    expect(menuRows().map((one) => one.textContent)).toEqual(["Report", "Ads"]);
    menuRows()[1]!.click();
    vi.advanceTimersByTime(0);
    expect([strip(), sides(), [tab("Inbox"), tab("Ads")].map((one) => one.getAttribute("aria-selected")), document.activeElement === tab("Ads"), heard()])
      .toEqual(["[Inbox Ads*×] Report", ["left", "right"], ["true", "true"], true, "Opened “Ads” in split view"]);
    expect(JSON.parse(store.kept.get(`${PAIRS_PREFIX}a`)!)).toEqual([{ a: "Inbox", b: "Ads", share: 0.5 }]);
    vi.useRealTimers();
  });

  it("moves a page to the other side whole where the browser moves a frame (`moveBefore`), and loads it afresh where it cannot", async () => {
    for (const moves of [true, false]) {
      if (moves) (Element.prototype as unknown as { moveBefore: (node: Node, child: Node | null) => void }).moveBefore = function (this: Element, node: Node, child: Node | null) { this.insertBefore(node, child); };
      const { read } = await board();
      tab("Report").click();
      await settle();
      const ads = (): HTMLIFrameElement => [...document.querySelectorAll<HTMLIFrameElement>(".frame-page")].find((one) => one.title === "Ads")!;
      const before = ads();
      const asked = read.mock.calls.length;
      await openSplit();
      menuRows().find((one) => one.textContent === "Ads")!.click();
      await settle();
      expect([moves, ads() === before, read.mock.calls.length > asked, ads().closest(".board-body")!.classList.contains("right")]).toEqual([moves, moves, !moves, true]);
      document.body.replaceChildren();
      delete (Element.prototype as { moveBefore?: unknown }).moveBefore;
    }
  });

  it("takes into use the side pressed, the × going with it; a tab outside the block shows alone, and the block's tab shows both again", async () => {
    await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Ads")!.click();
    document.querySelector<HTMLElement>(".board-body.left")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect([strip(), sides()]).toEqual(["[Inbox*× Ads] Report", ["left", "right"]]);
    tab("Report").click();
    expect([strip(), sides()]).toEqual(["[Inbox Ads] Report*", ["one"]]);
    tab("Ads").click();
    expect([strip(), sides()]).toEqual(["[Inbox Ads*×] Report", ["left", "right"]]);
  });

  it("offers 左右互换 and 退出分屏 with two shown: the two change sides with the edge where it stood, or part, each said", async () => {
    vi.useFakeTimers();
    const { store } = await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Ads")!.click();
    vi.runAllTimers();
    new Pairs(store, () => "a").share("Inbox", 0.62);
    dispatchEvent(new StorageEvent("storage", { key: `${PAIRS_PREFIX}a` }));
    await openSplit();
    expect(menuRows().map((one) => one.textContent)).toEqual(["Swap", "Close split view"]);
    menuRows()[0]!.click();
    expect([strip(), sides(), JSON.parse(store.kept.get(`${PAIRS_PREFIX}a`)!), heard()]).toEqual(["[Ads*× Inbox] Report", ["right", "left"], [{ a: "Ads", b: "Inbox", share: 0.62 }], "Swapped"]);
    await openSplit();
    menuRows()[1]!.click();
    expect([strip(), sides(), store.kept.has(`${PAIRS_PREFIX}a`), heard()]).toEqual(["Ads*× Inbox Report", ["one"], false, "Closed split view"]);
    vi.useRealTimers();
  });

  it("closes the tab in use at its ×: it leaves the strip and its pair, and the other is shown alone", async () => {
    await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Ads")!.click();
    tabWrap("Ads").querySelector<HTMLButtonElement>(".tab-close")!.click();
    expect([strip(), sides()]).toEqual(["Inbox*× Report", ["one"]]);
  });

  it("shows the tab in use alone while the board is under two sides of 20rem and the edge, 分屏 off saying why, and both again once wide", async () => {
    const { widen } = await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Ads")!.click();
    widen(640);
    expect([strip(), sides(), split().getAttribute("aria-disabled"), split().getAttribute("aria-description")]).toEqual(["[Inbox Ads*×] Report", ["one"], "true", "Side by side needs a wider board"]);
    // Off, its press and its keys open nothing.
    split().click();
    split().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(document.querySelector(".board-split-menu:not([hidden])")).toBeNull();
    widen(641);
    expect([sides(), split().hasAttribute("aria-disabled")]).toEqual([["left", "right"], false]);
  });

  it("names the edge by the two it sizes and moves it by the keys, each side at least 20rem, and puts a drag back on Escape", async () => {
    const { place, store } = await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Ads")!.click();
    const edge = document.querySelector<HTMLElement>(".board-edge")!;
    const left = (): string => place.querySelector<HTMLElement>(".board-body.left")!.style.flexBasis;
    expect([edge.hidden, edge.getAttribute("aria-label"), left(), edge.getAttribute("aria-valuemin"), edge.getAttribute("aria-valuemax")]).toEqual([false, "Resize “Inbox” and “Ads”", "640px", "320", "959"]);
    const key = (name: string, shiftKey = false): void => { edge.dispatchEvent(new KeyboardEvent("keydown", { key: name, shiftKey, bubbles: true })); };
    key("ArrowRight");
    expect(left()).toBe("656px");
    key("ArrowRight", true);
    expect(left()).toBe("720px");
    key("Home");
    expect(left()).toBe("320px");
    key("End");
    expect([left(), edge.getAttribute("aria-valuenow")]).toEqual(["959px", "959"]);
    key("Home");
    const kept = store.kept.get(`${PAIRS_PREFIX}a`);
    edge.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 1, clientX: 320, bubbles: true }));
    edge.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 520, bubbles: true }));
    expect([left(), store.kept.get(`${PAIRS_PREFIX}a`) === kept]).toEqual(["520px", true]);
    dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(left()).toBe("320px");
    edge.dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 2, clientX: 320, bubbles: true }));
    edge.dispatchEvent(new PointerEvent("pointermove", { pointerId: 2, clientX: 520, bubbles: true }));
    edge.dispatchEvent(new PointerEvent("pointerup", { pointerId: 2, clientX: 520, bubbles: true }));
    expect([left(), JSON.parse(store.kept.get(`${PAIRS_PREFIX}a`)!)[0].share]).toEqual(["520px", 520 / 1279]);
  });

  it("sets a tab dragged down from the strip on the half it is let go over, marking it while held; let go elsewhere or Escape, nothing moves", async () => {
    await board();
    tab("Inbox").click();
    const drop = document.querySelector<HTMLElement>(".board-drop")!;
    const press = (name: string, id: number): void => { tab(name).dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: id, clientX: 100, clientY: 20, bubbles: true })); };
    const move = (id: number, x: number, y: number): void => { dispatchEvent(new PointerEvent("pointermove", { pointerId: id, buttons: 1, clientX: x, clientY: y })); };
    // Down into the right half: marked, then let go elsewhere: nothing.
    press("Report", 1);
    move(1, 100, 300);
    move(1, 900, 400);
    expect([drop.hidden, drop.style.left, document.querySelector(".board-tab-ghost")?.textContent]).toEqual([false, "calc(641px + var(--space-4))", "Report"]);
    dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientX: 900, clientY: 2000 }));
    expect([drop.hidden, strip(), document.querySelector(".board-tab-ghost")]).toEqual([true, "Inbox*× Report Ads", null]);
    // Escape while held: nothing.
    press("Report", 2);
    move(2, 300, 400);
    dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect([drop.hidden, strip()]).toEqual([true, "Inbox*× Report Ads"]);
    // Let go on the left half: set there, the one shown on the right.
    press("Report", 3);
    move(3, 300, 400);
    dispatchEvent(new PointerEvent("pointerup", { pointerId: 3, clientX: 300, clientY: 400 }));
    expect([strip(), sides(), document.activeElement === tab("Report")]).toEqual(["[Report* Inbox] Ads", ["right", "left"], true]);
    // The tab shown cannot be dragged in: it moves along the strip alone.
    press("Report", 4);
    move(4, 300, 400);
    expect(drop.hidden).toBe(true);
    dispatchEvent(new PointerEvent("pointerup", { pointerId: 4, clientX: 300, clientY: 400 }));
  });

  it("replaces the side a tab is dropped on while two are shown, the widths kept, the tab it replaced alone beside the block", async () => {
    const { store } = await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Report")!.click();
    new Pairs(store, () => "a").share("Inbox", 0.62);
    dispatchEvent(new StorageEvent("storage", { key: `${PAIRS_PREFIX}a` }));
    tab("Ads").dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: 9, clientX: 100, clientY: 20, bubbles: true }));
    dispatchEvent(new PointerEvent("pointermove", { pointerId: 9, buttons: 1, clientX: 100, clientY: 400 }));
    dispatchEvent(new PointerEvent("pointerup", { pointerId: 9, clientX: 100, clientY: 400 }));
    expect([strip(), JSON.parse(store.kept.get(`${PAIRS_PREFIX}a`)!)]).toEqual(["Inbox [Ads*× Report]", [{ a: "Ads", b: "Report", share: 0.62 }]]);
  });

  it("moves the block as one place at Control+Shift and an arrow, saying where the tab with the keyboard stands", async () => {
    await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Report")!.click();
    tab("Report").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", ctrlKey: true, shiftKey: true, bubbles: true }));
    expect(strip()).toBe("Ads [Inbox Report*]");
  });

  it("drags the block past a shorter tab at either end of the row as a single tab passes, let go just inside the row's end", async () => {
    await board();
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Report")!.click();
    tab("Ads").click();
    tab("Ads").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", ctrlKey: true, shiftKey: true, bubbles: true }));
    const row = document.querySelector<HTMLElement>(".board-tabs")!;
    // The block 150px, the tab beside it 42px, the row as long as the two.
    const lay = (): void => {
      let x = 0;
      for (const one of [...row.children] as HTMLElement[]) {
        const left = x, width = one.classList.contains("board-pair") ? 150 : 42;
        one.getBoundingClientRect = () => new DOMRect(left, 0, width, 40);
        x += width;
      }
      row.getBoundingClientRect = () => new DOMRect(0, 0, x, 40);
    };
    const drag = (id: number, from: number, to: number): void => {
      lay();
      tab("Inbox").dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: id, clientX: from, clientY: 20, bubbles: true }));
      dispatchEvent(new PointerEvent("pointermove", { pointerId: id, buttons: 1, clientX: to, clientY: 20 }));
      dispatchEvent(new PointerEvent("pointerup", { pointerId: id, clientX: to, clientY: 20 }));
    };
    expect(strip()).toBe("Ads*× [Inbox Report]");
    drag(1, 42 + 40, 0.5);
    expect(strip()).toBe("[Inbox Report] Ads*×");
    drag(2, 40, 191.5);
    expect(strip()).toBe("Ads*× [Inbox Report]");
  });

  it("shares the pair and its edge with another window of the browser, each window showing the tab it chose", async () => {
    const store = memory();
    await board({ store });
    tab("Ads").click();
    new Pairs(store, () => "a").join("Report", "Inbox", "right");
    dispatchEvent(new StorageEvent("storage", { key: `${PAIRS_PREFIX}a` }));
    expect([strip(), sides()]).toEqual(["[Inbox Report] Ads*×", ["one"]]);
    tab("Report").click();
    expect([strip(), sides()]).toEqual(["[Inbox Report*] Ads", ["left", "right"]]);
  });

  it("lays one glass over both sides while cx's computer is off", async () => {
    let off: Off | undefined;
    const { view, place } = await board({ off: () => off });
    tab("Inbox").click();
    await openSplit();
    menuRows().find((one) => one.textContent === "Ads")!.click();
    off = "off";
    view.draw();
    expect([place.classList.contains("under-glass"), document.querySelector(".board-off")!.parentElement === place, document.querySelector<HTMLElement>(".board-edge")!.inert]).toEqual([true, true, true]);
  });
});

describe("a tab dragged along the strip", () => {
  /** The strip's places laid from 0 at the widths named, in a row `room` px long; then a press at `from`, a move to `to` and a let-go there. */
  function dragAt(widths: Readonly<Record<string, number>>, room: number, name: string, from: number, to: number, id: number): string {
    const row = document.querySelector<HTMLElement>(".board-tabs")!;
    let x = 0;
    for (const one of [...row.children] as HTMLElement[]) {
      const left = x, width = widths[one.dataset["key"]!]!;
      one.getBoundingClientRect = () => new DOMRect(left, 0, width, 40);
      x += width;
    }
    row.getBoundingClientRect = () => new DOMRect(0, 0, room, 40);
    tab(name).dispatchEvent(new PointerEvent("pointerdown", { button: 0, pointerId: id, clientX: from, clientY: 20, bubbles: true }));
    dispatchEvent(new PointerEvent("pointermove", { pointerId: id, buttons: 1, clientX: to, clientY: 20 }));
    dispatchEvent(new PointerEvent("pointerup", { pointerId: id, clientX: to, clientY: 20 }));
    return [...row.children].map((one) => (one as HTMLElement).dataset["key"]).join(" ");
  }
  // Each place moves once its middle passes its neighbour's, whatever their widths: 8px short of that it stays, 8px past it moves.
  const cases = [
    { what: "a 42px tab past a 176px one to its right", widths: { Inbox: 42, Report: 176, Ads: 42 }, name: "Inbox", from: 21, middle: 42 + 88, moved: "Report Inbox Ads" },
    { what: "a 42px tab past a 176px one to its left", widths: { Inbox: 42, Report: 176, Ads: 42 }, name: "Ads", from: 239, middle: 42 + 88, moved: "Inbox Ads Report" },
    { what: "a 176px tab past a 42px one to its right", widths: { Inbox: 42, Report: 176, Ads: 42 }, name: "Report", from: 130, middle: 218 + 21, moved: "Inbox Ads Report" },
    { what: "a tab past one as wide", widths: { Inbox: 60, Report: 60, Ads: 60 }, name: "Inbox", from: 30, middle: 90, moved: "Report Inbox Ads" },
  ] as const;
  for (const one of cases) {
    it(`moves ${one.what} once its middle passes that one's, the row longer than its tabs`, async () => {
      await board();
      tab("Inbox").click();
      const toward = one.middle > one.from ? 1 : -1;
      expect(dragAt(one.widths, 400, one.name, one.from, one.middle - 8 * toward, 1)).toBe("Inbox Report Ads");
      expect(dragAt(one.widths, 400, one.name, one.from, one.middle + 8 * toward, 2)).toBe(one.moved);
    });
  }
  it("puts a tab held against an end of the row in that end's place", async () => {
    await board();
    tab("Inbox").click();
    expect(dragAt({ Inbox: 42, Report: 176, Ads: 42 }, 260, "Report", 130, 259.5, 1)).toBe("Inbox Ads Report");
    expect(dragAt({ Inbox: 42, Report: 176, Ads: 42 }, 260, "Report", 84 + 88, 0.5, 2)).toBe("Report Inbox Ads");
  });
});

describe("two sides under the computer's glass", () => {
  /** Two tabs side by side, `left` on the left, then the computer off. */
  async function offSplit(left: string, right: string, options: { readonly cold?: readonly string[]; readonly inboxMail?: boolean }) {
    let off: Off | undefined;
    const made = await board({ ...options, off: () => off });
    tab(left).click();
    await openSplit();
    menuRows().find((one) => one.textContent === right)!.click();
    await settle();
    off = "off";
    made.view.draw();
    return made;
  }
  for (const [left, right] of [["Inbox", "Ads"], ["Ads", "Inbox"]] as const) {
    it(`keeps 待办's kept cards on its side beside a page that never came, the shape on that side alone (${left} left)`, async () => {
      const { place } = await offSplit(left, right, { cold: ["Inbox", "Ads"] });
      expect([underGlass(), glass(place)]).toEqual([[left, right].map((one) => (one === "Inbox" ? "Inbox: cards" : "Ads: shape")), [true, false]]);
    });
    it(`keeps 待办's kept cards and a page held on their sides (${left} left)`, async () => {
      const { place } = await offSplit(left, right, { cold: ["Inbox"] });
      expect([underGlass(), glass(place)]).toEqual([[left, right].map((one) => (one === "Inbox" ? "Inbox: cards" : "Ads: page")), [true, false]]);
    });
    it(`keeps a page held on its side beside a page that never came, the shape on that side alone (${left} left)`, async () => {
      const { place } = await offSplit(left, right, { cold: ["Inbox"], inboxMail: true });
      expect([underGlass(), glass(place)]).toEqual([[left, right].map((one) => (one === "Inbox" ? "Inbox: shape" : "Ads: page")), [true, false]]);
    });
  }
  it("draws the board's shape over both sides from the place where neither side holds anything", async () => {
    const { place } = await offSplit("Inbox", "Ads", { cold: ["Inbox", "Ads"], inboxMail: true });
    expect([underGlass(), glass(place)]).toEqual([["Inbox: ", "Ads: "], [true, true]]);
  });
});

describe("a board split as it first draws", () => {
  /** A pair kept from before, `pair` left to right, read afresh: 待办's first part answers at once, every later read waits for `release`. */
  async function reopen(pair: readonly [string, string], rest: "answers" | "fails") {
    const store = memory();
    new Pairs(store, () => "a").join(pair[0], pair[1], "left");
    const ads = { kind: "ours", name: "cx-ads", package: "@comchatx/cx-ads" } as const;
    let release!: () => void;
    const gate = new Promise<void>((done) => { release = done; });
    const tabs = [TASKS_TAB, "Report", "Ads"];
    const backend = {
      board: vi.fn(async (before?: string, tab?: string): Promise<BoardRead> => {
        if (before === undefined && tab === undefined) return { shown: true, tabs, entries: [card("first.md")], next: "p2", pages: [{ tab: "Ads", by: ads }] } as BoardRead;
        await gate;
        if (rest === "fails") throw new Error("unreachable");
        return { shown: true, tab: tab ?? TASKS_TAB, tabs, entries: [card(tab === undefined ? "later.md" : `${tab}.md`)] } as BoardRead;
      }),
    };
    const view = new BoardView({
      backend, say, now: () => 1, time: String, clock: String, day: String, changed: vi.fn(), store, account: () => "a", inSight: () => true,
      frame: { origin: PAGES, appOrigin: APP, read: async () => ({ html: "<p>page</p>", by: ads }) },
      computer: { off: () => undefined, start: () => undefined, startable: () => true } as never,
    }, () => "en");
    document.body.append(view.head, view.page);
    const place = view.page.querySelector<HTMLElement>(".board-place")!;
    Object.defineProperty(place, "clientWidth", { configurable: true, get: () => 1280 });
    const reading = view.read();
    await settle();
    return { view, place, done: async () => { release(); await reading; } };
  }
  /** The cards each side shown draws, left first, by their file. */
  const cardsOf = (): string[][] => [...document.querySelectorAll<HTMLElement>(".board-place > .board-body")].filter((one) => !one.hidden)
    .sort((one, other) => (one.classList.contains("left") ? -1 : other.classList.contains("left") ? 1 : 0))
    .map((body) => [...body.querySelectorAll<HTMLElement>(".board-section:not([hidden]) .board-list > *")].map((one) => /\S+\.md/.exec(one.textContent ?? "")?.[0] ?? ""));
  const place = (): HTMLElement => document.querySelector<HTMLElement>(".board-off")!;
  for (const rest of ["answers", "fails"] as const) {
    it(`fills both sides from the board's first part, a page beside 待办, and keeps them where the rest ${rest}`, async () => {
      const { done } = await reopen([TASKS_TAB, "Ads"], rest);
      expect([underGlass(), cardsOf()]).toEqual([[`${TASKS_TAB}: cards`, "Ads: page"], [["first.md"], []]]);
      await done();
      expect([underGlass(), cardsOf()[0]!.sort()]).toEqual([[`${TASKS_TAB}: cards`, "Ads: page"], rest === "answers" ? ["first.md", "later.md"] : ["first.md"]]);
    });
    for (const pair of [[TASKS_TAB, "Report"], ["Report", TASKS_TAB]] as const) {
      it(`draws 待办's first part on its side while the board beside it, chosen and not read yet, breathes alone; the rest ${rest} (${pair[0]} left)`, async () => {
        const { done } = await reopen(pair, rest);
        tab("Report").click();
        expect([underGlass(), cardsOf().flat(), place().hidden, document.querySelector(".board-tab-wrap.on")?.getAttribute("data-key")])
          .toEqual([pair.map((key) => (key === TASKS_TAB ? `${TASKS_TAB}: cards` : "Report: shape")), ["first.md"], true, "Report"]);
        await done();
        expect([underGlass(), cardsOf().flat().sort()]).toEqual([pair.map((key) => (key === TASKS_TAB ? `${TASKS_TAB}: cards` : rest === "answers" ? "Report: cards" : "Report: no cards")),
          rest === "answers" ? ["Report.md", "first.md", "later.md"] : ["first.md"]]);
      });
    }
  }
  it("lets the board beside 待办 breathe alone while 待办 is the one chosen", async () => {
    const { done } = await reopen([TASKS_TAB, "Report"], "answers");
    tab(TASKS_TAB).click();
    expect([underGlass(), place().hidden]).toEqual([[`${TASKS_TAB}: cards`, "Report: shape"], true]);
    await done();
    expect(underGlass()).toEqual([`${TASKS_TAB}: cards`, "Report: cards"]);
  });
});

describe("the pairs kept in the browser", () => {
  it("keeps each tab in one pair at most, for the account, and lets one go as its tab leaves", () => {
    const store = memory();
    const pairs = new Pairs(store, () => "a");
    pairs.join("b", "a", "right");
    pairs.join("c", "b", "left");
    expect([pairs.all, pairs.partner("c"), pairs.partner("a")]).toEqual([[{ a: "c", b: "b", share: 0.5 }], "b", undefined]);
    pairs.share("b", 0.3, false);
    expect([pairs.of("c")?.share, JSON.parse(store.kept.get(`${PAIRS_PREFIX}a`)!)[0].share]).toEqual([0.3, 0.5]);
    pairs.swap("c");
    expect(pairs.all).toEqual([{ a: "b", b: "c", share: 0.3 }]);
    pairs.rename("b", "d");
    expect(pairs.all).toEqual([{ a: "d", b: "c", share: 0.3 }]);
    pairs.part("c");
    expect([pairs.all, store.kept.has(`${PAIRS_PREFIX}a`), new Pairs(store, () => "b").all]).toEqual([[], false, []]);
  });
});
