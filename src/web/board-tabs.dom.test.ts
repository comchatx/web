// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "navigation": { "disableChildFrameNavigation": true } } }
import { afterEach, describe, expect, it, vi } from "vitest";
import { PAGE_FILE, type BoardEntry, type PageMaker } from "../shared/board.js";
import type { BoardRead, OpenRead } from "./backend.js";
import { CLOSED_PREFIX, FILES_PREFIX, OpenFiles } from "./board-files.js";
import { PAIRS_PREFIX } from "./board-pairs.js";
import { ORDER_PREFIX, OUT_PREFIX, StripPlaces } from "./board-strip.js";
import { BoardView } from "./board-view.js";
import { text, type Language, type StringKey } from "./strings.js";

const memory = () => { const kept = new Map<string, string>(); return { kept, keys: () => [...kept.keys()], read: (key: string) => kept.get(key) ?? null, write: (key: string, value: string) => { kept.set(key, value); }, remove: (key: string) => { kept.delete(key); } }; };
const settle = async (): Promise<void> => { for (let n = 0; n < 10; n++) await Promise.resolve(); };
afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

const GUARD = { kind: "ours", name: "cx-featured-offer", package: "@comchatx/cx-featured-offer" } as const;
const INBOX = { kind: "ours", name: "cx-board-tasks", package: "@comchatx/cx-board-tasks" } as const;
const PAGES: readonly (readonly [string, PageMaker])[] = [
  ["Reports", { kind: "cx" }], ["buy-box", GUARD], ["inbox", INBOX], ["日本站", { kind: "cx", of: "buy-box" }], ["英国站", { kind: "cx", of: "buy-box" }], ["Old", { kind: "cx", of: "gone" }],
];
const entry = (file: string): BoardEntry => ({ place: "todo", kind: "generic", file, modified: 1, title: file, body: "" }) as unknown as BoardEntry;

/** A board of two plugins, two pages cx made for the guard, one for a plugin no longer there, and one of the seller's own. */
function board(options: { readonly language?: Language; readonly entries?: readonly BoardEntry[]; readonly pages?: typeof PAGES; readonly store?: ReturnType<typeof memory>; readonly show?: () => void } = {}) {
  const language = options.language ?? "en", store = options.store ?? memory(), pages = options.pages ?? PAGES;
  const backend = {
    board: vi.fn(async (_before?: string, tab = "inbox"): Promise<BoardRead> => ({ shown: true, tab, tabs: pages.map(([one]) => one), entries: [...(options.entries ?? [])], pages: pages.map(([one, by]) => ({ tab: one, by })) })),
    boardOpen: vi.fn(async (path: string): Promise<OpenRead> => ({ kind: "file", size: 1, modified: 1, text: path })),
    boardTab: vi.fn(async () => {}),
  };
  const view = new BoardView({ backend: backend as never, say: (key: StringKey, values) => text(language, key, values), now: () => 1, time: String, clock: String, day: String, changed: () => {}, store, account: () => "a", inSight: () => true,
    frame: { origin: "https://pages.example", appOrigin: "https://app.example", read: vi.fn(async (tab?: string) => ({ html: "<p>page</p>", by: pages.find(([one]) => one === tab)?.[1] ?? INBOX })), plugin: (npm) => (npm === GUARD.package ? "亚马逊 Buy Box 守护" : undefined), ...(options.show === undefined ? {} : { asks: { show: options.show, pressed: () => {} } as never }) } }, () => language);
  document.body.append(view.head, view.page);
  return { view, backend, store };
}
const label = (tab: Element): string => tab.querySelector(".tab-label")!.textContent!;
const tabs = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>(".board-tabs [role=tab]")];
const strip = (): string[] => tabs().map((tab) => `${label(tab)}${tab.getAttribute("aria-selected") === "true" ? "*" : ""}`);
const tab = (name: string): HTMLButtonElement => tabs().find((one) => label(one) === name)!;
const cross = (name: string): HTMLButtonElement => tab(name).parentElement!.querySelector<HTMLButtonElement>(".tab-close")!;
const back = (): HTMLButtonElement | null => document.querySelector<HTMLButtonElement>(".frame-back");
const rows = (): HTMLElement[] => { document.querySelector<HTMLButtonElement>(".board-plugins")!.click(); return [...document.querySelectorAll<HTMLElement>(".board-plugin-menu > *")]; };
const named = (row: HTMLElement): string => row.querySelector(".f-words")!.textContent!;

describe("the files that stay open", () => {
  it("are five, the one not shown for the longest going first, and a reload knows their titles, where each came from and when it was seen", () => {
    vi.useFakeTimers();
    const store = memory(), files = new OpenFiles(store, () => "a");
    for (const name of ["1", "2", "3", "4", "5"]) { vi.advanceTimersByTime(1); files.add(name, "inbox", true); }
    vi.advanceTimersByTime(1);
    files.note("1", { seen: Date.now() });
    files.note("3", { title: "A question" });
    vi.advanceTimersByTime(1);
    files.add("6", "Reports");
    expect(files.all).toEqual(["1", "3", "4", "5", "6"]);
    const again = new OpenFiles(store, () => "a");
    expect([again.of("3"), again.of("6")]).toEqual([{ path: "3", title: "A question", from: "inbox", page: true, seen: expect.any(Number) }, { path: "6", from: "Reports", seen: expect.any(Number) }]);
  });

  it("follow a file they were opened from: to its new name, and where it closes to where it came from", () => {
    const files = new OpenFiles(memory(), () => "a");
    files.add("plan.md", "inbox", true);
    files.add("table.csv", "/plan.md", true);
    files.rename("plan.md", "week.md");
    expect(files.of("table.csv")?.from).toBe("/week.md");
    files.remove("week.md");
    expect(files.of("table.csv")?.from).toBe("inbox");
  });

  it("are none where the browser holds the list as it was written before", () => {
    const store = memory();
    store.kept.set(`${FILES_PREFIX}a`, '["reports/w46.md"]');
    expect(new OpenFiles(store, () => "a").all).toEqual([]);
  });
});

describe("the files closed last", () => {
  const at = (from: string): string[] => JSON.parse(from).map((one: { path: string }) => one.path);
  it("are kept in their own list, the newest first and twenty at most: one closed, and the one let go for want of room; opened again, one leaves it and stands beside the page that opened it while that is there", () => {
    const store = memory(), files = new OpenFiles(store, () => "a");
    files.add("plan.md", "inbox", true);
    files.note("plan.md", { title: "The plan" });
    files.add("old.md", "gone", true);
    files.remove("old.md"); files.remove("plan.md");
    expect([files.closed.map((one) => one.path), at(store.kept.get(`${CLOSED_PREFIX}a`)!)]).toEqual([["plan.md", "old.md"], ["plan.md", "old.md"]]);
    const again = new OpenFiles(store, () => "a"), stands = (key: string): boolean => key === "inbox", group = (): string => "";
    again.again("plan.md", stands, group);
    again.again("old.md", stands, group);
    expect([again.closed, again.of("plan.md"), again.of("old.md")]).toEqual([[], { path: "plan.md", from: "inbox", page: true, title: "The plan", seen: expect.any(Number) }, { path: "old.md", seen: expect.any(Number) }]);
    expect(store.kept.has(`${CLOSED_PREFIX}a`)).toBe(false);
    for (let n = 1; n <= 30; n += 1) again.add(`${n}.csv`);
    expect([again.all.length, again.closed.length, again.closed[0]!.path]).toEqual([5, 20, "25.csv"]);
    // One whose file is no more is not listed.
    again.remove("30.csv", false);
    expect(again.closed[0]!.path).toBe("25.csv");
  });

  it("are each person's own, where several share an account and a browser", () => {
    const store = memory();
    let person = "org:ann";
    const files = new OpenFiles(store, () => "org", () => person);
    files.add("salary.csv"); files.remove("salary.csv");
    person = "org:ben";
    expect(files.closed).toEqual([]);
    files.add("stock.csv"); files.remove("stock.csv");
    person = "org:ann";
    expect(files.closed.map((one) => one.path)).toEqual(["salary.csv"]);
  });

  it("never take what another person left open: not by the sixth of a group, not at a press, nor what was opened before anybody was named", () => {
    const store = memory();
    store.write(`${FILES_PREFIX}org`, JSON.stringify([{ path: "before.csv", seen: 1 }]));
    let person = "org:ann";
    const files = new OpenFiles(store, () => "org", () => person);
    files.add("salary.csv"); files.note("salary.csv", { title: "Salaries" });
    for (const ben of [files, new OpenFiles(store, () => "org", () => person)]) {
      person = "org:ben";
      for (let n = 1; n <= 5; n += 1) ben.add(`${n}.csv`);
      ben.remove("before.csv"); ben.remove("salary.csv");
      expect([ben.has("salary.csv"), ben.closed, [...store.kept].filter(([key, value]) => key.startsWith(CLOSED_PREFIX) && /salar|before/i.test(value))]).toEqual([false, [], []]);
      ben.remove("5.csv");
      expect(ben.closed.map((one) => one.path)).toEqual(["5.csv"]);
      store.kept.clear(); store.write(`${FILES_PREFIX}org`, JSON.stringify([{ path: "before.csv", seen: 1 }, { path: "salary.csv", title: "Salaries", seen: 2, by: "org:ann" }]));
    }
  });
});

describe("看板和文件", () => {
  it("lists what is open, each under what opened it, the one shown marked, and below a line what was closed last, a press on which opens it where it stood", async () => {
    const { view, backend } = board({ language: "zh" });
    Object.assign(backend, { boardOpened: async (paths: readonly string[]) => paths.map((file) => ({ file, size: 1, modified: 1 })) });
    await view.read();
    view.showTab("buy-box");
    view.openFile("board/a/buy-box/w46.csv", "page");
    await settle();
    view.openFile("board/a/buy-box/w47.csv", "page");
    await settle();
    const list = (): string[] => rows().map((row) => (row.matches(".f-menu-rule") ? "—" : row.matches(".closed-rows") ? [...row.children].map((one) => one.querySelector(".f-words")?.textContent ?? one.textContent).join(" / ") : `${row.matches(".under-page") ? "  " : row.matches(".under") ? " " : ""}${named(row)}${row.matches(".shown") ? "*" : ""}`));
    expect(list().filter((one) => /w4|buy-box/.test(one))).toEqual(["buy-box", " w46.csv", "  w47.csv*"]);
    expect(document.querySelector(".closed-rows")).toBeNull();
    cross("w47.csv").click(); cross("w46.csv").click();
    expect([strip().includes("buy-box*"), list().slice(-2)]).toEqual([true, ["—", "最近关闭 / w46.csv / w47.csv"]]);
    document.querySelector<HTMLElement>(".closed-rows .f-menu-row")!.click();
    await settle();
    expect([strip().slice(1, 3), list().slice(-2)]).toEqual([["buy-box", "w46.csv*"], ["—", "最近关闭 / w47.csv"]]);
  });

  it("opens one closed here and dealt with after where the box moved it, in its tab's done/", async () => {
    const { view, backend } = board();
    const todo = "board/a/inbox/todo/reply.md", done = "board/a/inbox/done/reply.md";
    await view.read();
    view.openFile(todo, "chat");
    await settle();
    cross("reply.md").click();
    backend.boardOpen.mockImplementation(async (path: string): Promise<OpenRead> => (path === todo ? { kind: "gone" } : { kind: "file", size: 1, modified: 1, text: path }));
    Object.assign(backend, { boardOpened: vi.fn(async (paths: readonly string[]) => paths.map((file) => (file === done ? { file, size: 1, modified: 1 } : { file, missing: true }))) });
    view.reopen(todo);
    await settle(); await settle();
    expect([view.shownKey, view.has(`/${todo}`)]).toEqual([`/${done}`, false]);
    // An entry of the browser's may name it in todo/ again while it stands open in done/: the one is shown, no second tab beside it.
    view.showTab("inbox");
    view.reopen(todo);
    await settle(); await settle();
    expect([view.shownKey, view.has(`/${todo}`), strip().filter((one) => one.startsWith("reply"))]).toEqual([`/${done}`, false, ["reply.md*"]]);
  });
});

describe("a card opened from a page", () => {
  it("stands right after that page's tab, and its ← and its × alike close it and show the page where it stood", async () => {
    const { view } = board();
    await view.read();
    view.showTab("inbox");
    await settle();
    const side = document.querySelector<HTMLElement>(".board-side") ?? document.querySelector<HTMLElement>(".board-body")!;
    for (const close of [() => back()!.click(), () => cross("one.md").click()]) {
      side.scrollTop = 240;
      view.openFile("cards/one.md", "page");
      await settle();
      expect([strip(), back()?.getAttribute("aria-label"), document.activeElement === tab("one.md")]).toEqual([["Reports", "buy-box", "日本站", "英国站", "inbox", "one.md*", "Old"], "Back: inbox", true]);
      side.scrollTop = 0;
      close();
      await settle();
      expect([view.file, view.tab, strip().includes("inbox*"), side.scrollTop]).toEqual([undefined, "inbox", true, 240]);
    }
  });

  it("stays as the person goes to another tab, and one opened from the chat stands last, has no ←, and closes to the tab it was opened over", async () => {
    const { view } = board();
    await view.read();
    view.showTab("inbox");
    view.openFile("cards/one.md", "page");
    await settle();
    view.showTab("Reports");
    view.openFile("data/sales.csv", "chat");
    await settle();
    expect([strip().at(-1), strip().includes("one.md"), back()?.isConnected ?? false]).toEqual(["sales.csv*", true, false]);
    cross("sales.csv").click();
    expect([view.tab, strip().includes("Reports*")]).toEqual(["Reports", true]);
  });
});

/** The strip as it stands: a tab by its name, `*` where shown, a group's in brackets. */
const groups = (): string => [...document.querySelectorAll(".board-tabs > *")].map((one) => { const names = [...one.querySelectorAll("[role=tab]")].map((tab) => `${label(tab)}${tab.getAttribute("aria-selected") === "true" ? "*" : ""}`).join(" "); return one.classList.contains("board-group") ? `[${names}]` : names; }).join(" ");
const step = (name: string, way: "Left" | "Right"): void => { tab(name).focus(); tab(name).dispatchEvent(new KeyboardEvent("keydown", { key: `Arrow${way}`, ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); };
const out = (store: ReturnType<typeof memory>): unknown => JSON.parse(store.kept.get(`${OUT_PREFIX}a`) ?? "[]");

describe("a tab and those that came from it", () => {
  const opened = async (cards: readonly string[], options: Parameters<typeof board>[0] = {}) => {
    const made = board(options);
    await made.view.read();
    for (const card of cards) { made.view.showTab("inbox"); made.view.openFile(`cards/${card}.md`, "page"); await settle(); }
    return made;
  };
  const START = "Reports [buy-box 日本站 英国站] [inbox two.md* one.md] Old";

  it("stand in one block, their line under them; a tab by itself, and what the chat opened, in none", async () => {
    await opened([]);
    expect(groups().replace("*", "")).toBe("Reports [buy-box 日本站 英国站] inbox Old");
    document.body.replaceChildren();
    const { view } = await opened(["one", "two"]);
    expect(groups()).toBe(START);
    for (const table of ["a.csv", "b.csv"]) { view.openFile(table, "chat"); await settle(); }
    expect(groups()).toBe("Reports [buy-box 日本站 英国站] [inbox two.md one.md] Old a.csv b.csv*");
  });

  it("move by the keyboard: the first tab takes them all along, past another group whole; any other moves among them, then out, its own from then on", async () => {
    const { store } = await opened(["one", "two"]);
    step("inbox", "Left");
    expect(groups()).toBe("Reports [inbox two.md* one.md] [buy-box 日本站 英国站] Old");
    expect(document.activeElement).toBe(tab("inbox"));
    step("two.md", "Right");
    expect([groups(), out(store)]).toEqual(["Reports [inbox one.md two.md*] [buy-box 日本站 英国站] Old", []]);
    step("two.md", "Right");
    expect([groups(), out(store), back()?.isConnected ?? false]).toEqual(["Reports [inbox one.md] [buy-box 日本站 英国站] two.md* Old", ["/cards/two.md"], false]);
    step("two.md", "Left");
    expect([groups(), out(store), back()?.isConnected]).toEqual(["Reports [inbox one.md two.md*] [buy-box 日本站 英国站] Old", [], true]);
    step("two.md", "Left");
    step("two.md", "Left");
    expect([groups(), out(store)]).toEqual(["Reports two.md* [inbox one.md] [buy-box 日本站 英国站] Old", ["/cards/two.md"]]);
  });

  it("know the one moved out after a reload, and lose from the list, once it is written, what is there no more", async () => {
    const store = memory();
    store.kept.set(`${OUT_PREFIX}a`, '["日本站","long gone"]');
    const first = board({ store });
    await first.view.read();
    expect(groups()).toContain("[buy-box 英国站]");
    step("英国站", "Left");
    step("英国站", "Left");
    expect(out(store)).toEqual(["日本站", "英国站"]);
    document.body.replaceChildren();
    await board({ store }).view.read();
    expect(groups()).not.toContain("[");
  });

  it("are five at most in each group, the least lately seen going first, and one moved out is not counted and stays", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { view } = await opened([]);
    const open = async (path: string, from: "page" | "chat"): Promise<void> => { vi.advanceTimersByTime(1_000); view.showTab("inbox"); view.openFile(path, from); await settle(); };
    for (const table of ["1.csv", "2.csv", "3.csv", "4.csv", "5.csv"]) await open(table, "chat");
    for (const card of ["a.md", "b.md", "c.md", "d.md", "e.md"]) await open(card, "page");
    for (let steps = 0; steps < 5; steps++) step("a.md", "Right");
    expect(groups()).toContain("[inbox e.md* d.md c.md b.md] Old");
    for (const card of ["f.md", "g.md"]) await open(card, "page");
    expect(groups()).toContain("[inbox g.md* f.md e.md d.md c.md]");
    expect(strip().filter((name) => name.endsWith(".csv")).length).toBe(5);
    expect(strip()).toContain("a.md");
  });

  it("fold away together at the first tab's ×, all but the one moved out, and come back in their order as they stood", async () => {
    const { view } = await opened(["one", "two", "three"]);
    step("one.md", "Right");
    expect(groups()).toBe("Reports [buy-box 日本站 英国站] [inbox three.md* two.md] Old one.md");
    const pages = [...document.querySelectorAll("iframe")];
    view.showTab("inbox");
    cross("inbox").click();
    await view.read();
    expect(groups().replace("*", "")).toBe("Reports [buy-box 日本站 英国站] Old one.md");
    expect(pages.every((one) => one.isConnected)).toBe(true);
    rows().find((row) => named(row) === "inbox")!.click();
    await settle();
    expect(groups()).toBe("Reports [buy-box 日本站 英国站] [inbox* three.md two.md] Old one.md");
    expect(pages.every((one) => one.isConnected)).toBe(true);
    // A file of a group folded away, opened again elsewhere, brings the group back.
    cross("inbox").click();
    view.openFile("cards/two.md", "chat");
    await settle();
    expect(groups()).toContain("[inbox three.md two.md*]");
  });

  it("take a guest set beside one of them under their line, and give one of theirs away to a tab of no group; parted, each is back in its own", async () => {
    // The place two joined tabs take is the one of the two that was shown, whose neighbour the other becomes.
    for (const [pair, order, joined] of [
      [{ a: "日本站", b: "Reports" }, ["buy-box", "日本站", "Reports", "英国站", "inbox", "Old"], "[buy-box 日本站 Reports 英国站] inbox Old"],
      [{ a: "Reports", b: "日本站" }, ["Reports", "日本站", "buy-box", "英国站", "inbox", "Old"], "Reports 日本站 [buy-box 英国站] inbox Old"],
      [{ a: "Reports", b: "buy-box" }, ["Reports", "buy-box", "日本站", "英国站", "inbox", "Old"], "[Reports buy-box 日本站 英国站] inbox Old"],
    ] as const) {
      const store = memory();
      store.kept.set(`${PAIRS_PREFIX}a`, JSON.stringify([{ ...pair, share: 0.5 }]));
      store.kept.set(`${ORDER_PREFIX}a`, JSON.stringify(order));
      const { view } = board({ store });
      await view.read();
      expect(groups().replace("*", "")).toBe(joined);
      store.kept.delete(`${PAIRS_PREFIX}a`);
      window.dispatchEvent(new StorageEvent("storage", { key: `${PAIRS_PREFIX}a` }));
      expect(groups().replace("*", "")).toContain("[buy-box 日本站 英国站]");
      document.body.replaceChildren();
    }
  });

  it("fold away under the person who looks at one of them, and what is shown then is none of theirs", async () => {
    const { view } = await opened(["one", "two"]);
    view.showTab("inbox");
    cross("inbox").click();
    expect([groups(), view.file]).toEqual(["Reports [buy-box 日本站 英国站] Old*", undefined]);
    view.showTab("日本站");
    cross("buy-box").click();
    expect(groups()).toBe("Reports Old*");
  });

  it("follow another window of the browser, and a tab moved out keeps it under a new name, until it is closed", async () => {
    const { store } = await opened(["one", "two"]);
    store.kept.set(`${OUT_PREFIX}a`, '["/cards/one.md"]');
    window.dispatchEvent(new StorageEvent("storage", { key: `${OUT_PREFIX}a` }));
    expect(groups()).toBe("Reports [buy-box 日本站 英国站] [inbox two.md*] one.md Old");
    const places = new StripPlaces(store, () => "a", () => ["/cards/done.md"]);
    places.rename("/cards/one.md", "/cards/done.md");
    expect([places.isOut("/cards/one.md"), places.isOut("/cards/done.md")]).toEqual([false, true]);
    places.forget("/cards/done.md");
    expect(places.isOut("/cards/done.md")).toBe(false);
  });

  it("lose from that list what went elsewhere at any write of it: a card closed, one that got a new name", async () => {
    const { store } = await opened(["one", "two"]);
    const moved = (names: readonly string[]): void => { store.kept.set(`${OUT_PREFIX}a`, JSON.stringify(names)); window.dispatchEvent(new StorageEvent("storage", { key: `${OUT_PREFIX}a` })); };
    moved(["gone elsewhere", "/cards/two.md"]);
    cross("two.md").click();
    expect(out(store)).toEqual([]);
    store.kept.set(`${OUT_PREFIX}b`, '["gone elsewhere","/cards/one.md"]');
    new StripPlaces(store, () => "b", () => ["/cards/done.md"]).rename("/cards/one.md", "/cards/done.md");
    expect(store.kept.get(`${OUT_PREFIX}b`)).toBe('["/cards/done.md"]');
  });

  it("keep that list where a card is closed before the board is read", async () => {
    const { store } = await opened(["one"]);
    store.kept.set(`${OUT_PREFIX}a`, '["日本站","/cards/one.md"]');
    document.body.replaceChildren();
    const { view } = board({ store });
    view.draw();
    tab("one.md").click();
    cross("one.md").click();
    expect(out(store)).toEqual(["日本站"]);
  });

  it("leave the keyboard where it was as a tab joins them", async () => {
    const pages = [...PAGES.filter(([one]) => one !== "日本站" && one !== "英国站")];
    const { view } = board({ pages });
    await view.read();
    tab("buy-box").focus();
    pages.push(["日本站", { kind: "cx", of: "buy-box" }]);
    await view.read();
    expect([groups().replace("*", ""), document.activeElement === tab("buy-box")]).toEqual(["Reports [buy-box 日本站] inbox Old", true]);
  });

  it("do not take back one moved out that is folded away; a card closed or a page deleted leaves the list at once, and the card opened again is theirs", async () => {
    const { view, store } = await opened(["one", "two"]);
    step("英国站", "Right");
    step("one.md", "Right");
    expect(out(store)).toEqual(["英国站", "/cards/one.md"]);
    view.showTab("英国站");
    cross("英国站").click();
    step("two.md", "Right");
    expect(out(store)).toEqual(["英国站", "/cards/one.md", "/cards/two.md"]);
    rows().find((row) => named(row) === "英国站")!.querySelector("button")!.click();
    await settle();
    expect(groups()).toBe("Reports [buy-box 日本站] inbox one.md 英国站* two.md Old");
    cross("one.md").click();
    expect(out(store)).toEqual(["英国站", "/cards/two.md"]);
    view.showTab("inbox");
    view.openFile("cards/one.md", "page");
    await settle();
    expect(groups()).toContain("[inbox one.md*]");
    rows().find((row) => named(row) === "英国站")!.querySelectorAll("button")[1]!.click();
    document.querySelector<HTMLButtonElement>("dialog .tab-ask-acts button:last-child")!.click();
    await settle();
    expect([strip().includes("英国站"), out(store)]).toEqual([false, ["/cards/two.md"]]);
  });

  it("have no say folded away: a page's own ask to be shown goes nowhere, and a card of theirs that changed marks nothing", async () => {
    const show = vi.fn();
    const { view, backend } = await opened(["one"], { show });
    const frame = [...document.querySelectorAll("iframe")].find((one) => one.title === "日本站")!;
    const asks = (id: number): void => { window.dispatchEvent(new MessageEvent("message", { origin: "https://pages.example", source: frame.contentWindow, data: { cx: "ask", id, verb: "show", name: "日本站" } })); };
    const changed = async (modified: number): Promise<void> => { Object.assign(backend, { boardOpened: async (files: readonly string[]) => files.map((file) => ({ file, modified })) }); await view.read(); await settle(); };
    view.showTab("Reports");
    asks(1);
    await changed(5);
    expect([show.mock.calls.length, view.fresh]).toEqual([1, true]);
    for (const name of ["buy-box", "inbox"]) cross(name).click();
    asks(2);
    await changed(9);
    expect([groups(), show.mock.calls.length, view.fresh]).toEqual(["Reports* Old", 1, false]);
  });
});

describe("a tab dragged with the pointer", () => {
  /** Each tab 100 px wide, side by side; those folded into a group in hand take no room. */
  const laid = (): void => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const row = document.querySelector(".board-tabs")!, wraps = [...row.querySelectorAll<HTMLElement>(".board-tab-wrap")].filter((one) => !one.matches(".board-group.lifted > :not(:first-child), .board-group.lifted > :not(:first-child) *"));
      if (this === row) return new DOMRect(0, 0, 1_200, 30);
      const mine = wraps.filter((one) => this.contains(one)), at = wraps.indexOf(mine[0]!);
      return new DOMRect(at * 100, 0, mine.length * 100, 30);
    });
  };
  afterEach(() => { vi.restoreAllMocks(); });
  const send = (on: EventTarget, type: string, x: number, y = 10): void => { on.dispatchEvent(new PointerEvent(type, { button: 0, buttons: type === "pointerup" ? 0 : 1, pointerId: 1, clientX: x, clientY: y, bubbles: true, cancelable: true })); };
  /** The tab taken by its middle and led `by` pixels. */
  const lead = (name: string, by: number): number => { const from = tabs().findIndex((one) => label(one) === name) * 100 + 50; send(tab(name), "pointerdown", from); send(window, "pointermove", from + Math.sign(by) * 5); send(window, "pointermove", from + by); return from + by; };
  const ready = async () => {
    laid();
    const made = board();
    await made.view.read();
    for (const card of ["one", "two"]) { made.view.showTab("inbox"); made.view.openFile(`cards/${card}.md`, "page"); await settle(); }
    expect(groups()).toBe("Reports [buy-box 日本站 英国站] [inbox two.md* one.md] Old");
    return made;
  };

  it("takes its group along where it is the first, folded until it lands beside another group, never inside it; Escape puts all back", async () => {
    const { store } = await ready();
    let x = lead("inbox", -260);
    expect([...document.querySelectorAll(".board-group.lifted [role=tab]")].map(label)).toEqual(["inbox", "two.md", "one.md"]);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect([groups(), document.querySelector(".lifted"), store.kept.has(`${ORDER_PREFIX}a`)]).toEqual(["Reports [buy-box 日本站 英国站] [inbox two.md* one.md] Old", null, false]);
    x = lead("inbox", -260);
    send(window, "pointerup", x);
    expect(groups()).toBe("Reports [inbox two.md* one.md] [buy-box 日本站 英国站] Old");
    x = lead("one.md", 900);
    send(window, "pointerup", 1_300);
    expect(groups()).toBe("Reports [inbox two.md*] [buy-box 日本站 英国站] Old one.md");
    x = lead("one.md", -560);
    send(window, "pointerup", x);
    expect(groups()).toMatch(/^Reports \[inbox .*one\.md.*\] \[buy-box/);
    x = lead("Old", -560);
    send(window, "pointerup", x);
    expect(groups()).toMatch(/^Reports Old \[inbox [^\]]*\] \[buy-box 日本站 英国站\]$/);
  });

  it("is its own once let go out of its group, its line gone in the hand already, and belongs again once led back; let go off the row it stays", async () => {
    const { store } = await ready();
    let x = lead("one.md", 120);
    expect(tab("one.md").parentElement!.className).toMatch(/\bout\b/);
    send(window, "pointerup", x, 400);
    expect([groups(), out(store)]).toEqual(["Reports [buy-box 日本站 英国站] [inbox two.md* one.md] Old", []]);
    x = lead("one.md", 120);
    send(window, "pointerup", x);
    expect([groups(), out(store)]).toEqual(["Reports [buy-box 日本站 英国站] [inbox two.md*] Old one.md", ["/cards/one.md"]]);
    x = lead("one.md", -200);
    expect(tab("one.md").parentElement!.className).toMatch(/\bin\b/);
    send(window, "pointerup", x);
    expect([groups(), out(store)]).toEqual([expect.stringMatching(/\[inbox (one\.md two\.md\*|two\.md\* one\.md)\]/), []]);
  });

  it("is out where it leans a quarter of its width past the last of its group, though no other tab gave way", async () => {
    const { store } = await ready();
    let x = lead("one.md", 20);
    send(window, "pointerup", x);
    expect(out(store)).toEqual([]);
    x = lead("one.md", 30);
    send(window, "pointerup", x);
    expect([groups(), out(store)]).toEqual(["Reports [buy-box 日本站 英国站] [inbox two.md*] one.md Old", ["/cards/one.md"]]);
  });
});

describe("a page cx made for a plugin", () => {
  it("stands right after the plugin's own, and one whose plugin draws no board is the seller's own: its × asks before it deletes", async () => {
    const { view, backend } = board();
    await view.read();
    expect(strip().map((one) => one.replace("*", "")).join(" ")).toContain("buy-box 日本站 英国站");
    view.showTab("Old");
    cross("Old").click();
    expect(document.querySelector("dialog h2")?.textContent).toBe("Delete “Old”?");
    expect(backend.boardTab).not.toHaveBeenCalled();
  });

  it("stays in its plugin's group under a new name before the list is read again", async () => {
    const { view, backend } = board();
    await view.read();
    view.showTab("日本站");
    backend.board.mockImplementation(() => new Promise<never>(() => {}));
    tab("日本站").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    const field = document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!;
    field.value = "日本";
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await settle();
    expect(backend.boardTab).toHaveBeenCalledWith({ op: "rename", tab: "日本站", to: "日本" });
    expect(groups()).toContain("[buy-box 日本* 英国站]");
  });

  it("is put away at its ×, asking and deleting nothing, the plugin's own page shown, and stands grey under the plugin in 看板和文件, whose press brings it back", async () => {
    const { view, backend } = board();
    await view.read();
    view.showTab("日本站");
    cross("日本站").click();
    expect([document.querySelector("dialog"), backend.boardTab.mock.calls.length, view.tab, strip().includes("日本站")]).toEqual([null, 0, "buy-box", false]);
    const list = rows();
    expect(list.map((row) => [named(row), row.querySelectorAll("button").length, row.matches(".off-strip") || row.querySelector(".off-strip") !== null])).toEqual([["Reports", 0, false], ["buy-box", 0, false], ["日本站", 2, true], ["英国站", 2, false], ["inbox", 0, false], ["Old", 0, false]]);
    list.find((row) => named(row) === "日本站")!.querySelector("button")!.click();
    expect(strip()).toContain("日本站*");
  });

  it("is deleted from 看板和文件 after one question, which says the plugin goes on, and counts only what lies beside the page", async () => {
    for (const [entries, language, said] of [
      [[entry(PAGE_FILE)], "zh", "删除页面不会停止亚马逊 Buy Box 守护。"],
      [[entry(PAGE_FILE), entry("prices.csv")], "zh", "其中的 1 条内容会一并删除。删除页面不会停止亚马逊 Buy Box 守护。"],
      [[entry(PAGE_FILE), entry("prices.csv")], "en", "Its 1 card is deleted too. Deleting this page doesn't stop 亚马逊 Buy Box 守护."],
    ] as const) {
      const { view, backend } = board({ entries, language });
      await view.read();
      view.showTab("日本站");
      await view.read();
      const del = rows().find((row) => named(row) === "日本站")!.querySelectorAll("button")[1]!;
      expect(del.getAttribute("aria-label")).toBe(text(language, "base.delNamed", { name: "日本站" }));
      del.click();
      expect(document.querySelector("#board-del-what")!.textContent).toBe(said);
      document.querySelector<HTMLButtonElement>("dialog .tab-ask-acts button:last-child")!.click();
      await settle();
      expect([backend.boardTab.mock.calls.length, view.tab, strip().includes("日本站")]).toEqual([1, "buy-box", false]);
      document.body.replaceChildren();
    }
  });
});

describe("two quick presses on a tab", () => {
  it("never press the × the first one brings under the pointer; one press on it does", async () => {
    const { view } = board();
    await view.read();
    view.showTab("inbox");
    const press = (target: Element, detail: number): void => { target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail })); };
    press(tab("Reports"), 1);
    press(cross("Reports"), 2);
    expect([view.tab, document.querySelector("dialog")]).toEqual(["Reports", null]);
    press(cross("Reports"), 1);
    expect(document.querySelector("dialog h2")?.textContent).toBe("Delete “Reports”?");
  });
});
