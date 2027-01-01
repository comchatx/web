// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { afterCursor, BOARD_PART, entryCursor, readCursor, TASKS_PACKAGE, TASKS_TAB, writeCursor, type BoardEntry } from "../shared/board.js";
import { BoardRefused, type BoardRead, type BoardTabAsk } from "./backend.js";
import { BoardFrame } from "./board-frame.js";
import { BoardView } from "./board-view.js";
import type { Off } from "./board-off.js";
import { text, type StringKey } from "./strings.js";
import type { QuoteFrom } from "./quote.js";

const entry = (file: string, kind: string, at: number, more: Partial<Record<string, unknown>> = {}): BoardEntry => ({ file, place: "todo", modified: at, readable: true, kind, title: `Title of ${file}`, at, body: `Words of **${file}**.`, ...more }) as BoardEntry;
const read = (shown: boolean, entries: readonly BoardEntry[], next?: string): BoardRead => ({ shown, entries, ...(next === undefined ? {} : { next }) });

afterEach(() => { document.body.replaceChildren(); });

function world(places: { todo: BoardEntry[] }, options: { readonly shown?: boolean; readonly fail?: boolean; readonly openFile?: (path: string, from: string) => void; readonly quote?: (words: string, from: QuoteFrom) => void; readonly language?: () => "en" | "zh" } = {}) {
  const language = options.language ?? ((): "en" => "en");
  const asked: string[] = [];
  const backend = {
    board: vi.fn(async (before?: string): Promise<BoardRead> => {
      asked.push(before === undefined ? "todo" : `todo<${before}`);
      if (options.fail === true) throw new Error("/board answered 503");
      // As the box pages: the rows after the cursor by the one rule, never by finding the cursor's row.
      const all = places.todo.filter((one) => afterCursor(entryCursor(one), before === undefined ? undefined : readCursor(before), false));
      const part = all.slice(0, BOARD_PART);
      return read(options.shown ?? true, part, BOARD_PART < all.length ? writeCursor(entryCursor(part.at(-1)!)) : undefined);
    }),
  };
  const changed = vi.fn();
  const view = new BoardView({
    backend, say: (key: StringKey, values) => text(language(), key, values), now: () => 1_000,
    time: (time) => `t${time}`, clock: (time) => `c${time}`, day: (time) => (time >= 100 ? "Today" : "Yesterday"), changed,
    ...(options.openFile === undefined ? {} : { openFile: options.openFile }),
    ...(options.quote === undefined ? {} : { quote: options.quote }),
  }, language);
  document.body.append(view.head, view.page);
  return { view, backend, asked, changed };
}
const cards = (root: ParentNode = document): string[] => [...root.querySelectorAll<HTMLElement>("#board-pending .board-entry")].map((card) => card.dataset["file"]!);
const words = (selector: string): string[] => [...document.querySelectorAll<HTMLElement>(selector)].filter((one) => !one.closest("[hidden]")).map((one) => one.textContent ?? "");
const card = (file: string): HTMLElement => document.querySelector<HTMLElement>(`#board-pending [data-file="${file}"]`)!;

describe("the board's named reads", () => {
  it("reads one at a time: a named read asked while one runs is made whole after it, so two disjoint changes both stand", async () => {
    const places = { todo: [entry("a.md", "finding", 2), entry("b.md", "finding", 1)] };
    const { view, backend, asked } = world(places);
    await view.read();
    const pending: ((part: BoardRead) => void)[] = [];
    const boardNamed = vi.fn((_tab: string | undefined, _files: readonly string[]): Promise<BoardRead> => new Promise((done) => pending.push(done)));
    Object.assign(backend, { boardNamed });
    const event = (file: string, modified: number) => view.readNamed({ changed: [{ tab: TASKS_TAB, file: `todo/${file}`, modified }], tabs: false });
    const a = event("a.md", 20), b = event("b.md", 10);
    expect([boardNamed.mock.calls, asked]).toEqual([[[undefined, ["todo/a.md"]]], ["todo"]]);
    places.todo = [entry("a.md", "finding", 20), entry("b.md", "finding", 10)];
    pending[0]!(read(true, [entry("a.md", "finding", 20)]));
    await Promise.all([a, b]);
    expect([["a.md", "b.md"].map((f) => card(f).querySelector(".board-meta")?.textContent), asked]).toEqual([["t20", "t10"], ["todo", "todo"]]);
  });

  it("lays a named reply on the board as it stands when it comes: a late reply for one file never puts an older card over a newer", async () => {
    const places = { todo: [entry("a.md", "finding", 1)] };
    const { view, backend } = world(places);
    await view.read();
    const pending: ((part: BoardRead) => void)[] = [];
    Object.assign(backend, { boardNamed: () => new Promise<BoardRead>((done) => pending.push(done)) });
    const named = (modified: number) => view.readNamed({ changed: [{ tab: TASKS_TAB, file: "todo/a.md", modified }], tabs: false });
    const older = named(20), newer = named(25);
    expect(pending).toHaveLength(1);
    places.todo = [entry("a.md", "finding", 25)];
    pending[0]!(read(true, [entry("a.md", "finding", 20)]));
    await Promise.all([older, newer]);
    expect(card("a.md").querySelector(".board-meta")?.textContent).toBe("t25");
  });

  it("reads a failed named read's event whole once, so the file it named is fresh at once and stays fresh past another file's event", async () => {
    const places = { todo: [entry("a.md", "finding", 2), entry("b.md", "finding", 1)] };
    const { view, backend, asked } = world(places);
    await view.read();
    const boardNamed = vi.fn(async (_tab: string | undefined, files: readonly string[]): Promise<BoardRead> => read(true, places.todo.filter((one) => files.includes(`todo/${one.file}`))));
    boardNamed.mockRejectedValueOnce(new Error("/board answered 503"));
    Object.assign(backend, { boardNamed });
    const event = (file: string, modified: number) => view.readNamed({ changed: [{ tab: TASKS_TAB, file: `todo/${file}`, modified }], tabs: false });
    places.todo = [entry("a.md", "finding", 20), entry("b.md", "finding", 1)];
    await event("a.md", 20);
    const time = (file: string) => card(file).querySelector(".board-meta")?.textContent;
    expect([time("a.md"), asked]).toEqual(["t20", ["todo", "todo"]]);
    places.todo = [entry("a.md", "finding", 20), entry("b.md", "finding", 10)];
    await event("b.md", 10);
    expect([time("a.md"), time("b.md"), boardNamed.mock.calls.length, asked]).toEqual(["t20", "t10", 2, ["todo", "todo"]]);
  });

  it("leaves the board as drawn and throws nothing where a named read and the whole read after it both fail", async () => {
    const { view, backend } = world({ todo: [entry("a.md", "finding", 2)] });
    await view.read();
    Object.assign(backend, { boardNamed: vi.fn(async (): Promise<BoardRead> => { throw new Error("/board answered 503"); }) });
    backend.board.mockRejectedValueOnce(new Error("/board answered 503"));
    await expect(view.readNamed({ changed: [{ tab: TASKS_TAB, file: "todo/a.md", modified: 20 }], tabs: false })).resolves.toBeUndefined();
    expect([cards(), card("a.md").querySelector(".board-meta")?.textContent, backend.board.mock.calls.length]).toEqual([["a.md"], "t2", 2]);
  });

  it("reads the files an event named alone and patches them in, a file that left gone; a tab not read, a change of the tabs or a failed read each leave the rest to a whole read", async () => {
    const { view, backend, asked } = world({ todo: [entry("c.md", "finding", 20), entry("f.md", "finding", 10)] });
    await view.read();
    const boardNamed = vi.fn(async (_tab: string | undefined, _files: readonly string[]): Promise<BoardRead> => read(true, [entry("f.md", "finding", 30), entry("g.md", "finding", 15)]));
    Object.assign(backend, { boardNamed });
    await view.readNamed({ changed: [{ tab: TASKS_TAB, file: "todo/f.md", modified: 30 }, { tab: TASKS_TAB, file: "todo/g.md", modified: 15 }, { tab: TASKS_TAB, file: "todo/c.md", modified: null }, { tab: "Unread", file: "x.md", modified: 1 }], tabs: false });
    expect(boardNamed.mock.calls).toEqual([[undefined, ["todo/f.md", "todo/g.md", "todo/c.md"]]]);
    expect([cards().sort(), card("f.md").querySelector(".board-meta")!.textContent, asked]).toEqual([["f.md", "g.md"], "t30", ["todo"]]);
    // A named read that fails reads the board whole, as a change of the tabs does.
    boardNamed.mockRejectedValueOnce(new Error("/board answered 503"));
    await view.readNamed({ changed: [{ tab: TASKS_TAB, file: "todo/g.md", modified: null }], tabs: false });
    expect([cards().sort(), asked]).toEqual([["c.md", "f.md"], ["todo", "todo"]]);
    await view.readNamed({ changed: [], tabs: true });
    expect(asked).toEqual(["todo", "todo", "todo"]);
  });
});

describe("the board's base", () => {
  it("draws every file of 待办 as one list with no group's name, each its time, title and words, with no views, nothing to press but 复制 and nothing to answer, and counts nothing", async () => {
    const { view, asked } = world({ todo: [entry("c.md", "choice", 20, { options: ["Red"] }), entry("f.md", "finding", 10), entry("d.md", "proposal", 5, { done: "answered", doneAt: 50, answer: "Go ahead." })] });
    await view.read();
    view.draw();
    const shown = [...document.querySelectorAll<HTMLElement>(".board-section")].filter((one) => !one.hidden);
    expect([cards(), shown.length, shown[0]!.hasAttribute("aria-label"), view.count, asked]).toEqual([["c.md", "f.md", "d.md"], 1, false, 0, ["todo"]]);
    expect([document.querySelector(".board-views"), document.querySelector("#board-done"), document.querySelector(".board-handover")]).toEqual([null, null, null]);
    // With no chat beside the board to quote into, a card's one press is 复制.
    expect([...document.querySelectorAll("#board-pending .board-entry button")].map((press) => press.getAttribute("aria-label"))).toEqual([...document.querySelectorAll("#board-pending .board-entry")].map(() => "Copy"));
    expect(document.querySelectorAll("#board-pending .board-answer, #board-pending .board-field, #board-pending .board-foot").length).toBe(0);
    // The time is the file's, as the base reads no front matter; a file done says nothing of it.
    expect([document.querySelector('[data-file="c.md"] .board-meta')!.textContent, words('[data-file="c.md"] .board-words').map((one) => one.trim()), card("d.md").querySelector(".board-outcome")]).toEqual(["t20", ["Words of c.md."], null]);
    expect([...document.querySelectorAll("#board-pending .board-entry")].map((one) => one.className)).toEqual(["board-entry board-generic", "board-entry board-generic", "board-entry board-generic"]);
  });

  it("draws a file of the tab that is no Markdown among its cards as the file box and its time, which opens it from the board by its path", async () => {
    const openFile = vi.fn();
    const box: BoardEntry = { file: "文档/报告.docx", place: "todo", modified: 30, readable: false, title: "报告.docx", body: "", box: `board/acct-1/${TASKS_TAB}/文档/报告.docx` };
    const { view } = world({ todo: [entry("c.md", "finding", 20), box] }, { openFile });
    await view.read();
    view.draw();
    expect([...document.querySelectorAll<HTMLElement>("#board-pending .board-list > *")].map((one) => [one.className, one.dataset["file"]])).toEqual([["board-file", "文档/报告.docx"], ["board-entry board-generic", "c.md"]]);
    const row = card("文档/报告.docx");
    const pressed = row.querySelector<HTMLButtonElement>("button.file-open")!;
    expect([pressed.dataset["cxFile"], pressed.textContent, row.querySelector(".board-file-when")!.textContent, row.querySelector(".board-entry-title")]).toEqual([`board/acct-1/${TASKS_TAB}/文档/报告.docx`, "报告.docx", "t30", null]);
    pressed.click();
    expect(openFile).toHaveBeenCalledWith(`board/acct-1/${TASKS_TAB}/文档/报告.docx`, "card");
  });

  it("reads every file of 待办, part after part, and nothing done", async () => {
    const many = Array.from({ length: BOARD_PART + 3 }, (_, n) => entry(`f${String(999 - n)}.md`, "finding", 1_000 - n));
    const { view, asked } = world({ todo: many });
    await view.read();
    expect([cards().length, asked.length, asked[1]!.startsWith("todo<")]).toEqual([BOARD_PART + 3, 2, true]);
  });

  it("keeps the first part drawn, with nothing said, where the rest of a first read fails, and draws the whole board at the next read", async () => {
    const many = Array.from({ length: BOARD_PART + 3 }, (_, n) => entry(`f${String(999 - n)}.md`, "finding", 1_000 - n));
    const { view, backend } = world({ todo: many });
    const whole = backend.board.getMockImplementation()!;
    let tail = "fails";
    backend.board.mockImplementation(async (before?: string) => { if (before !== undefined && tail === "fails") throw new Error("/board answered 503"); return whole(before); });
    view.draw();
    await view.read();
    const said = (): string[] => words(".board-off [role=status], .board-empty, .board-failed");
    expect([cards().length, view.shown, view.place, said().filter((one) => one !== "")]).toEqual([BOARD_PART, true, undefined, []]);
    tail = "answers";
    await view.read();
    expect(cards().length).toBe(BOARD_PART + 3);
  });

  it("draws a card kept for the keyboard again when its row's words or title change under the same key, and another version as another card", async () => {
    const places = { todo: [entry("a.md", "finding", 3)] };
    const { view } = world(places);
    await view.read();
    view.draw();
    const kept = card("a.md");
    kept.focus();
    places.todo = [entry("a.md", "finding", 3, { title: "Corrected title", body: "Corrected **words**." })];
    await view.read();
    expect([card("a.md"), document.activeElement]).toEqual([kept, kept]);
    expect([kept.querySelector(".board-meta")!.textContent, kept.querySelector(".board-entry-title")!.textContent, kept.querySelector(".board-words")!.textContent!.trim()]).toEqual(["t3", "Corrected title", "Corrected words."]);
    // A file written again is another version, its own key: its own card.
    places.todo = [entry("a.md", "finding", 9)];
    await view.read();
    expect([document.querySelectorAll('[data-file="a.md"]').length, card("a.md") === kept]).toEqual([1, false]);
  });

  it("hands the keyboard on to the card after a focused one cx wrote again, never to the page, and not to the new version by its name", async () => {
    const places = { todo: [entry("x.md", "finding", 5), entry("a.md", "finding", 3), entry("c.md", "finding", 1)] };
    const { view } = world(places);
    await view.read();
    card("a.md").focus();
    places.todo = [entry("a.md", "finding", 9), entry("x.md", "finding", 5), entry("c.md", "finding", 1)];
    await view.read();
    expect([document.activeElement === document.body, document.activeElement]).toEqual([false, card("c.md")]);
  });

  it("gives two names one escaping would join two ids, and no id twice on the board", async () => {
    const { view } = world({ todo: [entry("a b.md", "finding", 50, { title: "First" }), entry("a_20b.md", "finding", 50, { title: "Second" })] });
    await view.read();
    const named = [card("a b.md"), card("a_20b.md")].map((one) => one.getAttribute("aria-labelledby")!);
    expect([named[0] !== named[1], ...named.map((id) => document.getElementById(id)?.textContent)]).toEqual([true, "First", "Second"]);
    const ids = [...document.querySelectorAll("[id]")].map((one) => one.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it("moves only the cards out of order, the longest run in order left standing", async () => {
    const files = ["a.md", "b.md", "c.md", "d.md", "e.md"];
    const places = { todo: files.map((file, at) => entry(file, "finding", 10 - at)) };
    const { view } = world(places);
    await view.read();
    const list = card("a.md").parentElement!;
    const moves = vi.spyOn(list, "insertBefore");
    // a.md written again goes to the head and a new f.md comes between c.md and d.md: two insertions, nothing else touched.
    places.todo = [entry("a.md", "finding", 11), entry("b.md", "finding", 9), entry("c.md", "finding", 8), entry("f.md", "finding", 7.5), entry("d.md", "finding", 7), entry("e.md", "finding", 6)];
    await view.read();
    expect([[...list.children].map((one) => (one as HTMLElement).dataset["file"]), moves.mock.calls.map(([moved]) => (moved as HTMLElement).dataset["file"]).sort()]).toEqual([["a.md", "b.md", "c.md", "f.md", "d.md", "e.md"], ["a.md", "f.md"]]);
  });

  it("says what will come on a board that never held anything", async () => {
    const { view } = world({ todo: [] });
    await view.read();
    expect(words("#board-pending .board-empty > :is(h3, p)")).toEqual(["Nothing shown on this board yet", "Ask cx to make or open a file to preview here."]);
  });

  it("reads once more when asked while a read runs, keeps what it drew when a read fails, and knows no board the packages do not show", async () => {
    const places = { todo: [entry("a.md", "finding", 3)] };
    const { view, asked } = world(places);
    void view.read();
    await view.read();
    await vi.waitFor(() => expect(asked.filter((one) => one === "todo")).toHaveLength(2));
    const failing = world(places, { fail: true });
    await failing.view.read();
    expect(failing.view.shown).toBeUndefined();
    const hidden = world(places, { shown: false });
    await hidden.view.read();
    expect([hidden.view.shown, hidden.view.count, hidden.asked]).toEqual([false, 0, ["todo"]]);
  });
});

describe("quoting a card the board draws", () => {
  it("names a drawn card's 引用 in the page's language when the language changes, its file unchanged", async () => {
    let now: "en" | "zh" = "en";
    const { view } = world({ todo: [entry("f.md", "finding", 10, { title: "Title of f.md:" })] }, { quote: vi.fn(), language: () => now });
    await view.read();
    view.draw();
    const press = card("f.md").querySelector<HTMLButtonElement>(".board-meta .board-quote")!;
    const before = press.getAttribute("aria-label");
    now = "zh";
    view.draw();
    expect([before, card("f.md").querySelector(".board-meta .board-quote")!.getAttribute("aria-label")]).toEqual(["Quote “Title of f.md”", text("zh", "quote.card", { words: "Title of f.md" })]);
    // The colon its title ends in is the file's: neither the card nor the name of its 引用 draws it.
    expect(card("f.md").getAttribute("aria-labelledby")!.split(" ").map((id) => document.getElementById(id)?.textContent)).toEqual(["Title of f.md"]);
  });

  it("quotes a card whole from 引用 in its corner, by the board's name, and words selected in it with its title; none where no chat takes them", async () => {
    const quote = vi.fn();
    const { view } = world({ todo: [entry("f.md", "finding", 10)] }, { quote });
    await view.read();
    view.draw();
    const press = card("f.md").querySelector<HTMLButtonElement>(".board-meta .board-quote")!;
    expect([press.getAttribute("aria-label"), press.hasAttribute("title")]).toEqual(["Quote “Title of f.md”", false]);
    press.click();
    expect(quote).toHaveBeenLastCalledWith("Title of f.md\n\nWords of **f.md**.", { board: "待办", card: "f.md", label: view.label("待办") });
    // Words selected in the card's text float 引用 over them; its press quotes them with the card's title.
    const text = card("f.md").querySelector(".board-words p")!;
    const range = document.createRange();
    range.selectNodeContents(text);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    await new Promise((resolve) => setTimeout(resolve, 5));
    const pick = document.querySelector<HTMLButtonElement>(".board-page .quote-pick")!;
    expect([pick.hidden, pick.getAttribute("aria-label")]).toEqual([false, "Quote the selected words"]);
    pick.click();
    expect(quote).toHaveBeenLastCalledWith("Words of f.md.", { board: "待办", card: "f.md", label: `${view.label("待办")} · Title of f.md` });
    // Words selected outside a card's text float nothing.
    range.selectNodeContents(card("f.md").querySelector(".board-entry-title")!);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(pick.hidden).toBe(true);
    document.body.replaceChildren();
    const plain = world({ todo: [entry("f.md", "finding", 10)] });
    await plain.view.read();
    plain.view.draw();
    expect([card("f.md").querySelector(".board-quote"), document.querySelector(".quote-pick")]).toEqual([null, null]);
  });
});

describe("the board's tabs", () => {
  const tabbed = (others: Record<string, BoardEntry[]>, todo: BoardEntry[]) => {
    const tabs = [TASKS_TAB, ...Object.keys(others)].sort();
    const asked: string[] = [];
    const backend = {
      board: vi.fn(async (_before?: string, tab = TASKS_TAB): Promise<BoardRead> => {
        asked.push(tab);
        return { shown: true, tab, tabs, entries: tab === TASKS_TAB ? todo : others[tab] ?? [] };
      }),
    };
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: (time) => `t${time}`, clock: (time) => `c${time}`, day: () => "Today", changed: vi.fn() }, () => "en");
    document.body.append(view.head, view.page);
    return { view, asked, backend };
  };
  const strip = (): string[][] => [...document.querySelectorAll<HTMLElement>(".board-tabs [role=tab]")].map((one) => [one.textContent ?? "", one.getAttribute("aria-selected")!]);
  const base = (file: string, modified: number): BoardEntry => ({ file, place: "todo", modified, readable: false, title: `Title of ${file}`, body: "Words." });

  it("draws one tab per directory by name, 待办 current, and a strip of one tab as of many", async () => {
    const one = tabbed({}, [entry("f.md", "finding", 10)]);
    await one.view.read();
    expect([strip(), document.querySelector<HTMLElement>(".board-tabs")!.hidden]).toEqual([[[TASKS_TAB, "true"]], false]);
    document.body.replaceChildren();
    const { view, asked } = tabbed({ Reports: [base("r.md", 5), base("q.md", 7)], Watch: [] }, [entry("f.md", "finding", 10)]);
    await view.read();
    expect([strip(), view.tab, asked, view.count]).toEqual([[["Reports", "false"], ["Watch", "false"], [TASKS_TAB, "true"]], TASKS_TAB, [TASKS_TAB, "Reports", "Watch"], 0]);
  });

  it("draws each tab as its cards in the one pane, 待办 as any other, the keyboard going between tabs at the arrows", async () => {
    const { view } = tabbed({ Reports: [base("r.md", 5), base("q.md", 7)], Watch: [] }, [entry("f.md", "finding", 10)]);
    await view.read();
    document.querySelector<HTMLButtonElement>(".board-tabs [role=tab]")!.click();
    expect([view.tab, cards()]).toEqual(["Reports", ["q.md", "r.md"]]);
    expect([document.querySelector<HTMLElement>("#board-pending")!.hidden, document.querySelector<HTMLElement>("#board-pending")!.getAttribute("aria-labelledby"), document.querySelector(".board-section[aria-label]")]).toEqual([false, "board-tab-Reports", null]);
    expect([...document.querySelectorAll(".board-tabs [role=tab]")].map((one) => one.getAttribute("aria-controls"))).toEqual(["board-pending", "board-pending", "board-pending"]);
    // An empty tab says what the base's empty list says.
    view.showTab("Watch");
    expect([cards().length, document.querySelector<HTMLElement>("#board-pending .board-empty")!.hidden, document.querySelector("#board-pending .board-empty > p")!.textContent]).toEqual([0, false, text("en", "board.neverYet")]);
    view.showTab("Reports");
    const row = document.querySelector<HTMLElement>(".board-tabs")!;
    document.querySelector<HTMLButtonElement>(".board-tabs [aria-selected=true]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect([view.tab, row.contains(document.activeElement), cards(), view.landing]).toEqual([TASKS_TAB, true, ["f.md"], document.activeElement]);
  });

  it("shows a tab at one of its cards a chat's row names, the card scrolled to and holding the keyboard", async () => {
    const { view } = tabbed({ Reports: [base("r.md", 5), base("q/deep.md", 7)] }, [entry("f.md", "finding", 10)]);
    await view.read();
    view.focusCard("Reports", "q/deep.md");
    expect([view.tab, (document.activeElement as HTMLElement).dataset["file"]]).toEqual(["Reports", "q/deep.md"]);
  });

  describe("the way back after a page shows another tab's card", () => {
    const plugin = { kind: "third", name: "example-watch" } as const;
    const back = (): HTMLButtonElement | null => document.querySelector<HTMLButtonElement>('[data-key="board-back"]');
    const row = (): Element[] => [...[...document.querySelectorAll<HTMLElement>(".board-frame")].find((one) => !one.hidden)!.querySelector(".frame-head")!.children];
    const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
    const shownBody = (): HTMLElement => [...document.querySelectorAll<HTMLElement>(".board-body")].find((one) => !one.hidden)!;
    // Reports holds cards; Watch and 待办 hold pages, each under its address row.
    const three = async () => {
      const tabs = [TASKS_TAB, "Reports", "Watch"];
      const others: Record<string, BoardEntry[]> = { Reports: [base("r.md", 5), base("q.md", 7)] };
      const backend = {
        board: vi.fn(async (_before?: string, tab = TASKS_TAB): Promise<BoardRead> => ({ shown: true, tab, tabs, entries: others[tab] ?? [], pages: [TASKS_TAB, "Watch"].map((one) => ({ tab: one, by: plugin })) })),
        boardTab: vi.fn(async (): Promise<void> => {}),
      };
      const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: String, clock: String, day: () => "Today", changed: vi.fn(),
        frame: { origin: "https://pages.example", appOrigin: "https://app.example", read: vi.fn(async () => ({ html: "<p>page</p>", by: plugin })) }, inSight: () => true }, () => "en");
      document.body.append(view.head, view.page);
      await view.read();
      view.showTab("Reports");
      return { view, backend };
    };

    it("draws an arrow alone at the start of the landing tab's address row, named for the tab left; pressed from the keyboard, that tab comes back at its place, the keyboard on its tab, and the key goes", async () => {
      const { view } = await three();
      shownBody().scrollTop = 120;
      view.focusCard("Watch", "w.md", true);
      expect([view.tab, row()[0] === back(), row()[1]?.classList.contains("frame-reload"), back()?.textContent, back()?.querySelector("svg") !== null, back()?.getAttribute("aria-label"), back()?.hasAttribute("title")])
        .toEqual(["Watch", true, true, "", true, "Back: Reports", false]);
      expect(view.head.contains(back())).toBe(false);
      back()!.focus();
      back()!.click();
      expect([view.tab, shownBody().scrollTop, (document.activeElement as HTMLElement).getAttribute("role"), document.activeElement?.textContent, back()?.isConnected ?? false]).toEqual(["Reports", 120, "tab", "Reports", false]);
    });

    it("leaves the address row as it is when there is no way back, and draws no key on a landing tab that has no address row", async () => {
      const { view } = await three();
      view.showTab("Watch");
      expect(row().map((one) => one.className)).toEqual(["page-icon f-icon frame-reload", "frame-by"]);
      view.focusCard("Reports", "q.md", true);
      expect([view.tab, back()?.isConnected ?? false]).toEqual(["Reports", false]);
    });

    it("draws no key for a card a chat's row opens, nor for a card on the tab already shown", async () => {
      const { view } = await three();
      view.focusCard("Watch", "w.md");
      expect([view.tab, back()?.isConnected ?? false]).toEqual(["Watch", false]);
      view.focusCard("Watch", "w.md", true);
      expect(back()?.isConnected ?? false).toBe(false);
    });

    it("keeps one step: a second page's show names the tab it left, and the first is not kept", async () => {
      const { view } = await three();
      view.focusCard("Watch", "w.md", true);
      view.focusCard(TASKS_TAB, "f.md", true);
      expect([view.tab, row()[0] === back(), back()?.getAttribute("aria-label")]).toEqual([TASKS_TAB, true, "Back: Watch"]);
      back()!.click();
      expect([view.tab, back()?.isConnected ?? false]).toEqual(["Watch", false]);
    });

    it("goes once the seller chooses a tab by hand, or once the tab it names leaves the strip", async () => {
      const { view, backend } = await three();
      view.focusCard("Watch", "w.md", true);
      document.querySelector<HTMLButtonElement>(".board-tabs [role=tab]")!.click();
      expect([view.tab, back()?.isConnected ?? false]).toEqual([TASKS_TAB, false]);
      view.showTab("Reports");
      view.focusCard("Watch", "w.md", true);
      expect(back()?.getAttribute("aria-label")).toBe("Back: Reports");
      backend.board.mockImplementation(async (_before?: string, tab = TASKS_TAB): Promise<BoardRead> => ({ shown: true, tab, tabs: [TASKS_TAB, "Watch"], entries: [], pages: [{ tab: "Watch", by: plugin }] }));
      await view.read();
      expect([view.tab, back()?.isConnected ?? false]).toEqual(["Watch", false]);
    });

    it("stays and works when the seller presses the tab already shown", async () => {
      const { view } = await three();
      shownBody().scrollTop = 80;
      view.focusCard("Watch", "w.md", true);
      document.querySelector<HTMLButtonElement>(".board-tabs [role=tab][aria-selected=true]")!.click();
      expect([view.tab, back()?.getAttribute("aria-label")]).toEqual(["Watch", "Back: Reports"]);
      back()!.click();
      expect([view.tab, shownBody().scrollTop, back()?.isConnected ?? false]).toEqual(["Reports", 80, false]);
    });

    it("goes once 「+」 makes a new board and shows it", async () => {
      const { view } = await three();
      view.focusCard("Watch", "w.md", true);
      expect(back()?.getAttribute("aria-label")).toBe("Back: Reports");
      document.querySelector<HTMLButtonElement>(".board-add")!.click();
      await settle();
      expect([view.tab, back()?.isConnected ?? false]).toEqual(["Board 1", false]);
    });

    it("goes once a file's tab opens in its place", async () => {
      const { view } = await three();
      view.focusCard("Watch", "w.md", true);
      view.openFile("notes/a.md", "chat");
      expect([view.file, back()?.isConnected ?? false]).toEqual(["notes/a.md", false]);
    });
  });

  it("goes to 待办 for a tab the board does not hold", async () => {
    const { view } = tabbed({ Reports: [base("r.md", 5)] }, [entry("p.md", "proposal", 10)]);
    await view.read();
    view.showTab("Nowhere");
    expect(view.tab).toBe(TASKS_TAB);
  });
});

describe("the base's own boards at the strip", () => {
  const card = (file: string, modified: number): BoardEntry => ({ file, place: "todo", modified, readable: false, title: `Title of ${file}`, body: "Words." });
  const own = (boards: Record<string, BoardEntry[]>, options: { readonly pages?: BoardRead["pages"]; readonly keptAt?: number; readonly store?: Map<string, string> } = {}) => {
    const held = new Map(Object.entries(boards));
    const gone = new Map<string, BoardEntry[]>();
    const refuse: { next: BoardRefused | undefined } = { next: undefined };
    // Held, a change answers only once the test lets it: as a box a few hops away answers.
    const late: { hold: PromiseWithResolvers<void> | undefined } = { hold: undefined };
    const backend = {
      board: vi.fn(async (_before?: string, tab = TASKS_TAB): Promise<BoardRead> => {
        const tabs = [...held.keys()].sort();
        return { shown: true, tab, tabs, entries: held.get(tab) ?? [], ...(options.pages === undefined ? {} : { pages: options.pages }), ...(options.keptAt === undefined ? {} : { keptAt: options.keptAt }) };
      }),
      boardTab: vi.fn(async (ask: BoardTabAsk): Promise<void> => {
        if (late.hold !== undefined) await late.hold.promise;
        const refused = refuse.next;
        refuse.next = undefined;
        if (refused !== undefined) throw refused;
        if (ask.op === "make") held.set(ask.tab, []);
        if (ask.op === "rename") { held.set(ask.to, held.get(ask.tab)!); held.delete(ask.tab); }
        if (ask.op === "restore") { held.set(ask.tab, gone.get(ask.tab)!); gone.delete(ask.tab); }
        if (ask.op === "delete") { gone.set(ask.tab, held.get(ask.tab)!); held.delete(ask.tab); }
      }),
    };
    const store = options.store ?? new Map<string, string>();
    const storage = { keys: () => [...store.keys()], read: (key: string) => store.get(key) ?? null, write: (key: string, value: string) => { store.set(key, value); }, remove: (key: string) => { store.delete(key); } };
    const sight = { open: false };
    const changed = vi.fn();
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: (time) => `t${time}`, clock: (time) => `c${time}`, day: () => "Today", changed, store: storage, account: () => "acct-1", inSight: () => sight.open }, () => "en");
    document.body.append(view.head, view.page);
    return { view, backend, held, refuse, late, sight, changed, store };
  };
  const tabNamed = (name: string): HTMLButtonElement => [...document.querySelectorAll<HTMLButtonElement>(".board-tabs [role=tab]")].find((one) => one.querySelector(".tab-label")!.textContent === name)!;
  const names = (): string[] => [...document.querySelectorAll<HTMLElement>(".board-tabs [role=tab] .tab-label")].map((one) => one.textContent!);
  const key = (target: Element, name: string): void => { target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true })); };
  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  const note = (): string | null => { const one = document.querySelector<HTMLElement>(".tab-note"); return one === null || one.hidden ? null : one.textContent; };

  it("keeps a board deleted, or made, while a read from before it runs, and reads the board once more", async () => {
    const { view, backend, held } = own({ [TASKS_TAB]: [], "Board 1": [] });
    await view.read();
    // The box tells the page of every tab that comes or goes, and the page reads the board whole, a tab at a time: a slow tab holds it.
    const slow = { hold: Promise.withResolvers<void>() };
    const answer = backend.board.getMockImplementation()!;
    backend.board.mockImplementation(async (before?: string, tab?: string) => { const read = await answer(before, tab); if (tab === "Board 1") await slow.hold.promise; return read; });
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    const told = view.read();
    await settle();
    view.showTab("Board 2");
    key(tabNamed("Board 2"), "Delete");
    [...document.querySelector<HTMLDialogElement>("dialog.tab-ask")!.querySelectorAll("button")].find((one) => one.textContent === "Delete")!.click();
    await settle();
    expect([names(), held.has("Board 2")]).toEqual([["Board 1", TASKS_TAB], false]);
    const reads = backend.board.mock.calls.length;
    slow.hold.resolve();
    await told;
    expect([names(), backend.board.mock.calls.length > reads]).toEqual([["Board 1", TASKS_TAB], true]);
    // A read whose first part was asked before a board is made does not take the board away.
    slow.hold = Promise.withResolvers<void>();
    const before = view.read();
    await settle();
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    slow.hold.resolve();
    await before;
    expect(names()).toEqual(["Board 1", "Board 2", TASKS_TAB]);
  });

  it("keeps a board made at the plus across a read from before it, and the tab the seller pressed while the box made it", async () => {
    const { view, backend, late } = own({ [TASKS_TAB]: [], "Board 1": [] });
    await view.read();
    const slow = Promise.withResolvers<void>();
    const answer = backend.board.getMockImplementation()!;
    backend.board.mockImplementation(async (before?: string, tab?: string) => { const read = await answer(before, tab); if (tab === "Board 1") await slow.promise; return read; });
    const reading = view.read();
    await settle();
    late.hold = Promise.withResolvers<void>();
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    tabNamed("Board 1").click();
    late.hold.resolve();
    await settle(); await settle();
    const reads = backend.board.mock.calls.length;
    slow.resolve();
    await reading;
    expect([view.tab, names(), backend.board.mock.calls.length > reads]).toEqual(["Board 1", ["Board 1", "Board 2", TASKS_TAB], true]);
  });

  it("keeps a board's new name while a read from before the rename ends, and shows the next read's", async () => {
    const { view, backend } = own({ [TASKS_TAB]: [], Alpha: [], Zulu: [] });
    await view.read();
    // Each read of Zulu waits for the test, so the page is seen between the read from before the rename and the one after it.
    const gates: PromiseWithResolvers<void>[] = [];
    const answer = backend.board.getMockImplementation()!;
    backend.board.mockImplementation(async (before?: string, tab?: string) => { const read = await answer(before, tab); if (tab === "Zulu") { const gate = Promise.withResolvers<void>(); gates.push(gate); await gate.promise; } return read; });
    const told = view.read();
    await vi.waitFor(() => expect(gates).toHaveLength(1));
    view.showTab("Alpha");
    key(tabNamed("Alpha"), "F2");
    document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!.value = "Bravo";
    key(document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!, "Enter");
    await settle();
    expect(names()).toEqual(["Bravo", "Zulu", TASKS_TAB]);
    gates[0]!.resolve();
    await vi.waitFor(() => expect(gates).toHaveLength(2));
    expect(names()).toEqual(["Bravo", "Zulu", TASKS_TAB]);
    gates[1]!.resolve();
    await told;
    expect(names()).toEqual(["Bravo", "Zulu", TASKS_TAB]);
  });

  it("makes 「Board {n}」 at the plus by the lowest number no board has, shows it empty, and gives its tab the keyboard", async () => {
    const { view, backend } = own({ [TASKS_TAB]: [entry("f.md", "finding", 10)], "Board 1": [], "Board 3": [] });
    await view.read();
    const plus = document.querySelector<HTMLButtonElement>(".board-add")!;
    expect([plus.hidden, plus.getAttribute("aria-label")]).toEqual([false, "New board"]);
    plus.click();
    await settle();
    expect(backend.boardTab).toHaveBeenCalledWith({ op: "make", tab: "Board 2" });
    expect([view.tab, names(), document.activeElement]).toEqual(["Board 2", ["Board 1", "Board 2", "Board 3", TASKS_TAB], tabNamed("Board 2")]);
    expect(document.querySelector("#board-pending .board-empty:not([hidden]) > p")!.textContent).toBe(text("en", "board.neverYet"));
  });

  it("goes to a board made at the plus from a file's tab, and leaves the seller on a tab they pressed while the box answered", async () => {
    const { view, late } = own({ [TASKS_TAB]: [], "Board 1": [] });
    await view.read();
    const selected = (): string | undefined => document.querySelector(".board-tabs [role=tab][aria-selected=true] .tab-label")?.textContent ?? undefined;
    view.openFile("reports/w46.md", "chat");
    expect(selected()).toBe("w46.md");
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    expect([view.tab, selected(), document.activeElement]).toEqual(["Board 2", "Board 2", tabNamed("Board 2")]);
    // Late, and the seller presses another tab meanwhile: their press stands, and the board made is on the strip.
    late.hold = Promise.withResolvers<void>();
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    tabNamed("Board 1").click();
    late.hold.resolve();
    await settle(); await settle();
    expect([selected(), names().includes("Board 3")]).toEqual(["Board 1", true]);
  });

  it("draws a board made at the plus once the box answers and reads nothing then; a board the box does not make is not drawn, the name said", async () => {
    const { view, backend, late, refuse } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)] });
    await view.read();
    view.showTab("Reports");
    const reads = backend.board.mock.calls.length;
    late.hold = Promise.withResolvers<void>();
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    expect([view.tab, names()]).toEqual(["Reports", ["Reports", TASKS_TAB]]);
    late.hold.resolve();
    await settle();
    expect([view.tab, names(), document.activeElement, backend.board.mock.calls.length - reads]).toEqual(["Board 1", ["Board 1", "Reports", TASKS_TAB], tabNamed("Board 1"), 0]);
    view.showTab("Reports");
    late.hold = Promise.withResolvers<void>();
    refuse.next = new BoardRefused("name_taken");
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    late.hold.resolve();
    await settle();
    expect([view.tab, names(), note()]).toEqual(["Reports", ["Board 1", "Reports", TASKS_TAB], text("en", "base.nameTaken")]);
  });

  it("takes a deleted board away once the box answers 删除 and reads nothing then; one the box refuses stays, with the card saying why", async () => {
    const { view, backend, late, refuse, held } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)], Watch: [card("w.md", 3)] });
    await view.read();
    view.showTab("Reports");
    const ask = (): HTMLDialogElement | null => document.querySelector<HTMLDialogElement>("dialog.tab-ask");
    const press = (): void => { [...ask()!.querySelectorAll("button")].find((one) => one.textContent === "Delete")!.click(); };
    late.hold = Promise.withResolvers<void>();
    refuse.next = new BoardRefused("busy");
    key(tabNamed("Reports"), "Delete");
    press();
    await settle();
    expect([ask(), names(), view.tab]).toEqual([null, ["Reports", "Watch", TASKS_TAB], "Reports"]);
    late.hold.resolve();
    await settle();
    expect([names(), view.tab, ask()!.querySelector("#board-del-what")!.textContent, held.has("Reports")]).toEqual([["Reports", "Watch", TASKS_TAB], "Reports", "cx is updating this board. Try again later.", true]);
    const reads = backend.board.mock.calls.length;
    late.hold = Promise.withResolvers<void>();
    press();
    await settle();
    expect([ask(), names()]).toEqual([null, ["Reports", "Watch", TASKS_TAB]]);
    late.hold.resolve();
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([names(), view.tab, held.has("Reports"), backend.board.mock.calls.length - reads, view.page.querySelector(".f-toast:not([hidden]) > span")!.textContent]).toEqual([["Watch", TASKS_TAB], "Watch", false, 0, "Deleted “Reports”."]);
  });

  it("sends one delete for a board confirmed twice before the box answers the first", async () => {
    const { view, backend, late } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)], Watch: [card("w.md", 3)] });
    await view.read();
    view.showTab("Reports");
    const confirm = (): void => {
      key(tabNamed("Reports"), "Delete");
      [...document.querySelector<HTMLDialogElement>("dialog.tab-ask")!.querySelectorAll("button")].find((one) => one.textContent === "Delete")!.click();
    };
    late.hold = Promise.withResolvers<void>();
    confirm();
    await settle();
    confirm();
    await settle();
    late.hold.resolve();
    await settle();
    expect([backend.boardTab.mock.calls.filter(([asked]) => asked.op === "delete").length, names()]).toEqual([1, ["Watch", TASKS_TAB]]);
  });

  it("takes the door's dot with a deleted board, here or on the box: a new board of the same name carries none", async () => {
    const { view, held } = own({ [TASKS_TAB]: [], "Board 1": [], Watch: [] });
    await view.read();
    const dotted = (name: string): boolean => !tabNamed(name).querySelector<HTMLElement>(".tab-dot")!.hidden;
    view.doorMarked("Board 1");
    expect(dotted("Board 1")).toBe(true);
    view.showTab("Board 1");
    key(tabNamed("Board 1"), "Delete");
    [...document.querySelector<HTMLDialogElement>("dialog.tab-ask")!.querySelectorAll("button")].find((one) => one.textContent === "Delete")!.click();
    await settle();
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    expect([names(), dotted("Board 1"), view.fresh]).toEqual([["Board 1", "Watch", TASKS_TAB], false, false]);
    // Deleted on the box, by cx or another window, the read that no longer lists it takes its dot.
    view.doorMarked("Watch");
    held.delete("Watch");
    await view.read();
    held.set("Watch", []);
    await view.read();
    expect([names().includes("Watch"), dotted("Watch")]).toEqual([true, false]);
  });

  it("gives a file box of a renamed board its new address once the list read after the rename gives it, and offers no old one meanwhile", async () => {
    const { view, backend } = own({ [TASKS_TAB]: [], Reports: [{ file: "weekly.pdf", place: "todo", modified: 7, readable: false, title: "weekly.pdf", body: "" }] });
    // The steward's address is the file's place in the tree, as it is when the list is read; the file's time does not change with the rename.
    const read = backend.board.getMockImplementation()!;
    let gate: PromiseWithResolvers<void> | undefined;
    backend.board.mockImplementation(async (before, tab = TASKS_TAB) => {
      if (gate !== undefined) await gate.promise;
      const answer = await read(before, tab);
      return { ...answer, entries: answer.entries.map((one) => (one.file.endsWith(".pdf") ? { ...one, box: `board/acct-1/${tab}/${one.file}` } : one)) };
    });
    await view.read();
    tabNamed("Reports").click();
    await vi.waitFor(() => expect(view.tab).toBe("Reports"));
    const boxes = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>("#board-pending:not([hidden]) button.file-open")].map((one) => one.dataset["cxFile"]);
    expect(boxes()).toEqual(["board/acct-1/Reports/weekly.pdf"]);
    gate = Promise.withResolvers<void>();
    key(tabNamed("Reports"), "F2");
    document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!.value = "Weekly";
    key(document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!, "Enter");
    await settle();
    expect([view.tab, boxes()]).toEqual(["Weekly", []]);
    gate.resolve();
    await vi.waitFor(() => expect(boxes()).toEqual(["board/acct-1/Weekly/weekly.pdf"]));
    expect(document.querySelectorAll("#board-pending:not([hidden]) .board-file").length).toBe(1);
  });

  it("renames in place: a double press, F2 or Enter makes the name a selected field; Enter or leaving it keeps it, Escape and an empty name do not", async () => {
    const { view, backend } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)] });
    await view.read();
    const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!;
    tabNamed("Reports").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect([view.tab, field().value, field().selectionStart, field().selectionEnd, document.activeElement]).toEqual(["Reports", "Reports", 0, 7, field()]);
    field().value = "Weekly";
    key(field(), "Escape");
    await settle();
    expect([names(), backend.boardTab.mock.calls.length, document.activeElement]).toEqual([["Reports", TASKS_TAB], 0, tabNamed("Reports")]);
    key(tabNamed("Reports"), "F2");
    field().value = "   ";
    key(field(), "Enter");
    await settle();
    expect([names(), backend.boardTab.mock.calls.length]).toEqual([["Reports", TASKS_TAB], 0]);
    key(tabNamed("Reports"), "Enter");
    field().value = " Weekly ";
    key(field(), "Enter");
    await settle();
    expect(backend.boardTab).toHaveBeenLastCalledWith({ op: "rename", tab: "Reports", to: "Weekly" });
    expect([names(), view.tab, document.activeElement]).toEqual([[TASKS_TAB, "Weekly"].sort(), "Weekly", tabNamed("Weekly")]);
    key(tabNamed("Weekly"), "F2");
    field().value = "Monthly";
    field().dispatchEvent(new FocusEvent("blur"));
    await settle();
    expect([names(), view.tab]).toEqual([["Monthly", TASKS_TAB], "Monthly"]);
  });

  it("says under the tab a rename the box refused, the old name back: a name taken meanwhile once the field was left, else that it did not go through", async () => {
    const { view, refuse } = own({ [TASKS_TAB]: [], Reports: [], Watch: [] });
    await view.read();
    const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!;
    view.showTab("Reports");
    for (const [refusal, leave, said] of [["name_taken", true, "Name already in use"], ["box_not_running", false, "That did not go through. Try again."], ["too_often", true, "That did not go through. Try again."]] as const) {
      refuse.next = new BoardRefused(refusal);
      key(tabNamed("Reports"), "F2");
      field().value = "Later";
      field().dispatchEvent(new Event("input"));
      if (leave) field().dispatchEvent(new FocusEvent("blur")); else key(field(), "Enter");
      await settle();
      expect([note(), names().includes("Reports"), document.querySelector(".tab-rename:not([hidden])")], refusal).toEqual([said, true, null]);
    }
  });

  it("says under the field a name taken, a slash or a leading dot, the box's refusal of a name taken meanwhile too, and takes no name for a plugin's", async () => {
    const { view, backend, refuse } = own({ [TASKS_TAB]: [], Reports: [], Watch: [], Restock: [] }, { pages: [{ tab: "Restock", by: { kind: "third", name: "example-restock" } }] });
    await view.read();
    const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>(".tab-rename:not([hidden])")!;
    view.showTab("Reports");
    key(tabNamed("Reports"), "F2");
    for (const [typed, said] of [["Watch", "Name already in use"], ["a/b", "A name can't contain / or \\"], [".x", "A name can't start with a dot"]] as const) {
      field().value = typed;
      field().dispatchEvent(new Event("input"));
      expect([note(), field().getAttribute("aria-invalid")]).toEqual([said, "true"]);
      key(field(), "Enter");
      await settle();
      expect([document.activeElement, backend.boardTab.mock.calls.length, note()]).toEqual([field(), 0, said]);
    }
    field().value = "Later";
    field().dispatchEvent(new Event("input"));
    expect(note()).toBeNull();
    refuse.next = new BoardRefused("name_taken");
    key(field(), "Enter");
    await settle();
    expect([note(), document.activeElement]).toEqual(["Name already in use", field()]);
    // Leaving a name that cannot be taken puts the old one back.
    field().value = "Watch";
    field().dispatchEvent(new FocusEvent("blur"));
    await settle();
    expect([names(), note()]).toEqual([["Reports", "Restock", "Watch", TASKS_TAB], null]);
    // A name a package's board holds is refused as a held one is: said under the field, and at the plus for a board made.
    refuse.next = new BoardRefused("name_taken");
    key(tabNamed("Reports"), "F2");
    field().value = "Elsewhere";
    field().dispatchEvent(new Event("input"));
    key(field(), "Enter");
    await settle();
    expect([note(), document.activeElement]).toEqual(["Name already in use", field()]);
    key(field(), "Escape");
    await settle();
    expect(note()).toBeNull();
    refuse.next = new BoardRefused("name_taken");
    document.querySelector<HTMLButtonElement>(".board-add")!.click();
    await settle();
    expect([note(), names()]).toEqual(["Name already in use", ["Reports", "Restock", "Watch", TASKS_TAB]]);
    key(tabNamed("Reports"), "F2");
    expect(note()).toBeNull();
    key(field(), "Escape");
    await settle();
    for (const tab of ["Restock"]) {
      view.showTab(tab);
      tabNamed(tab).dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      key(tabNamed(tab), "F2");
      key(tabNamed(tab), "Delete");
      expect([document.querySelector(".tab-rename:not([hidden])"), tabNamed(tab).parentElement!.querySelector<HTMLElement>(".tab-close")!.hidden, document.querySelector("dialog.tab-ask")]).toEqual([null, true, null]);
    }
  });

  it("asks before a delete at the tab with the name and the count of cards, the keyboard on Cancel; Escape and Cancel delete nothing", async () => {
    const { view, backend } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5), card("q.md", 7)], Watch: [card("w.md", 3)] });
    await view.read();
    view.showTab("Reports");
    const close = tabNamed("Reports").parentElement!.querySelector<HTMLButtonElement>(".tab-close")!;
    expect([close.hidden, close.getAttribute("aria-label"), tabNamed("Watch").parentElement!.querySelector<HTMLElement>(".tab-close")!.hidden]).toEqual([false, "Delete “Reports”", true]);
    close.click();
    const ask = (): HTMLDialogElement | null => document.querySelector<HTMLDialogElement>("dialog.tab-ask");
    expect([ask()!.querySelector("h2")!.textContent, ask()!.querySelector("#board-del-what")!.textContent, document.activeElement!.textContent]).toEqual(["Delete “Reports”?", "Its 2 cards are deleted too.", "Cancel"]);
    key(ask()!, "Escape");
    expect([ask(), backend.boardTab.mock.calls.length, document.activeElement]).toEqual([null, 0, tabNamed("Reports")]);
    key(tabNamed("Reports"), "Delete");
    [...ask()!.querySelectorAll("button")].find((one) => one.textContent === "Cancel")!.click();
    expect([ask(), backend.boardTab.mock.calls.length]).toEqual([null, 0]);
  });

  it("asks in the set's dialog over the dimmed page: a press there is Cancel, one on its own padding is not, and Cancel gives the keyboard back to the tab's ×", async () => {
    const { view, backend } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)] });
    await view.read();
    view.showTab("Reports");
    const close = tabNamed("Reports").parentElement!.querySelector<HTMLButtonElement>(".tab-close")!;
    const ask = (): HTMLDialogElement | null => document.querySelector<HTMLDialogElement>("dialog.tab-ask");
    // The stand-in DOM lays nothing out: the card is given the box a browser would draw it in, its padding inside it.
    const opened = (): HTMLDialogElement => { close.focus(); close.click(); const one = ask()!; one.getBoundingClientRect = () => new DOMRect(100, 100, 300, 160); return one; };
    const press = (one: HTMLDialogElement, x: number, y: number): void => {
      one.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }));
      one.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y }));
    };
    let one = opened();
    expect([one.classList.contains("f-dialog"), one.open, document.activeElement!.textContent]).toEqual([true, true, "Cancel"]);
    press(one, 110, 110);
    expect([ask(), one.open]).toEqual([one, true]);
    press(one, 20, 20);
    expect([ask(), backend.boardTab.mock.calls.length, document.activeElement]).toEqual([null, 0, close]);
    one = opened();
    key(one, "Escape");
    expect([ask(), backend.boardTab.mock.calls.length]).toEqual([null, 0]);
    one = opened();
    [...one.querySelectorAll("button")].find((button) => button.textContent === "Cancel")!.click();
    expect([ask(), backend.boardTab.mock.calls.length, document.activeElement]).toEqual([null, 0, close]);
  });

  it("deletes at 删除, saying so and showing the next board; a board changed since says so and counts again, and one cx is writing waits", async () => {
    const { view, backend, refuse, held } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5), card("q.md", 7)], Watch: [card("w.md", 3)] });
    await view.read();
    view.showTab("Reports");
    key(tabNamed("Reports"), "Delete");
    const ask = (): HTMLDialogElement | null => document.querySelector<HTMLDialogElement>("dialog.tab-ask");
    const press = (): void => { [...ask()!.querySelectorAll("button")].find((one) => one.textContent === "Delete")!.click(); };
    refuse.next = new BoardRefused("busy");
    press();
    await settle();
    expect([ask()!.querySelector("#board-del-what")!.textContent, held.has("Reports")]).toEqual(["cx is updating this board. Try again later.", true]);
    expect(backend.boardTab).toHaveBeenLastCalledWith({ op: "delete", tab: "Reports", n: 2, newest: 7 });
    held.set("Reports", [card("s.md", 9), card("r.md", 5), card("q.md", 7)]);
    refuse.next = new BoardRefused("changed", { n: 3, newest: 9 });
    press();
    await settle();
    expect(ask()!.querySelector("#board-del-what")!.textContent).toBe("This board has changed. Its 3 cards are deleted too.");
    press();
    await settle();
    expect(backend.boardTab).toHaveBeenLastCalledWith({ op: "delete", tab: "Reports", n: 3, newest: 9 });
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect([ask(), names(), view.tab, document.activeElement, view.page.querySelector<HTMLElement>(".f-toast:not([hidden]) > span")!.textContent]).toEqual([null, ["Watch", TASKS_TAB], "Watch", tabNamed("Watch"), "Deleted “Reports”."]);
  });

  describe("a delete's notice", () => {
    const notice = (): HTMLElement => document.querySelector<HTMLElement>(".board-page > .f-toast")!;
    const undo = (): HTMLButtonElement => notice().querySelector("button")!;
    const remove = async (name: string): Promise<void> => {
      key(tabNamed(name), "Delete");
      [...document.querySelectorAll("dialog.tab-ask button")].find((one) => one.textContent === "Delete")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await settle();
    };
    const undoKey = (target: Element, init: KeyboardEventInit): KeyboardEvent => { const event = new KeyboardEvent("keydown", { key: "z", bubbles: true, cancelable: true, ...init }); target.dispatchEvent(event); return event; };

    it("brings the board back at 撤销, in its place, shown, with its cards and the keyboard on its tab, and says so", async () => {
      const store = new Map([["cmx-board-order:acct-1", JSON.stringify(["Watch", "Reports", "Notes"])]]);
      const { view, backend } = own({ Notes: [], Reports: [card("r.md", 5)], Watch: [] }, { store });
      await view.read();
      view.showTab("Reports");
      await remove("Reports");
      expect([names(), notice().textContent, undo().textContent]).toEqual([["Watch", "Notes"], "Deleted “Reports”.Undo", "Undo"]);
      undo().click();
      await settle();
      expect(backend.boardTab).toHaveBeenLastCalledWith({ op: "restore", tab: "Reports" });
      expect([names(), view.tab, document.activeElement, notice().hidden, cards()]).toEqual([["Watch", "Reports", "Notes"], "Reports", tabNamed("Reports"), true, ["r.md"]]);
      expect(JSON.parse(store.get("cmx-board-order:acct-1")!)).toEqual(["Watch", "Reports", "Notes"]);
      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(view.page.querySelector(".unseen[role=status]")!.textContent).toBe("Restored “Reports”.");
    });

    it.each([{ metaKey: true }, { ctrlKey: true }])("does the same at %o with Z in the column, and nothing in a field, with Shift, or once the notice is gone", async (keys) => {
      const { view, backend } = own({ Reports: [], Watch: [] });
      await view.read();
      view.showTab("Reports");
      await remove("Reports");
      const field = document.createElement("input");
      view.page.append(field);
      expect([undoKey(field, keys).defaultPrevented, undoKey(tabNamed("Watch"), { ...keys, shiftKey: true }).defaultPrevented, backend.boardTab.mock.calls.length]).toEqual([false, false, 1]);
      expect(undoKey(tabNamed("Watch"), keys).defaultPrevented).toBe(true);
      await settle();
      expect([names(), undoKey(tabNamed("Watch"), keys).defaultPrevented, backend.boardTab.mock.calls.length]).toEqual([["Reports", "Watch"], false, 2]);
    });

    it("stays where the box brings nothing back, 撤销 to be pressed again, and is gone after eight seconds", async () => {
      const { view, refuse } = own({ Reports: [], Watch: [] });
      await view.read();
      view.showTab("Reports");
      vi.useFakeTimers();
      try {
        key(tabNamed("Reports"), "Delete");
        [...document.querySelectorAll<HTMLElement>("dialog.tab-ask button")].find((one) => one.textContent === "Delete")!.click();
        await vi.advanceTimersByTimeAsync(0);
        refuse.next = new BoardRefused("name_taken");
        undo().click();
        await vi.advanceTimersByTimeAsync(7_900);
        expect([names(), notice().hidden]).toEqual([["Watch"], false]);
        await vi.advanceTimersByTimeAsync(200);
        expect(notice().hidden).toBe(true);
      } finally { vi.useRealTimers(); }
    });

    it("is replaced by a second delete, so 撤销 brings the last one back", async () => {
      const { view, backend } = own({ Notes: [], Reports: [], Watch: [] });
      await view.read();
      view.showTab("Notes");
      await remove("Notes");
      await remove("Reports");
      undo().click();
      await settle();
      expect(backend.boardTab).toHaveBeenLastCalledWith({ op: "restore", tab: "Reports" });
      expect([names(), undo().textContent]).toEqual([["Reports", "Watch"], "Undo"]);
    });
  });

  it("draws no plus, no × and no field while cx's computer sleeps and the board is a kept read", async () => {
    const { view } = own({ [TASKS_TAB]: [], Reports: [] }, { keptAt: 500 });
    await view.read();
    view.showTab("Reports");
    key(tabNamed("Reports"), "F2");
    expect([document.querySelector<HTMLElement>(".board-add")!.hidden, tabNamed("Reports").parentElement!.querySelector<HTMLElement>(".tab-close")!.hidden, document.querySelector(".tab-rename:not([hidden])")]).toEqual([true, true, null]);
  });

  it("gives a board of the base's own the dot for a file landed since the seller last had it in sight, and takes it away once seen", async () => {
    const store = new Map<string, string>();
    const { view, held, sight } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)] }, { store });
    await view.read();
    view.draw();
    // Met the first time, a board is seen as it stands.
    expect([view.fresh, tabNamed("Reports").querySelector<HTMLElement>(".tab-dot")!.hidden]).toEqual([false, true]);
    held.set("Reports", [card("n.md", 9), card("r.md", 5)]);
    await view.read();
    expect([view.fresh, view.count, view.countName, tabNamed("Reports").querySelector<HTMLElement>(".tab-dot")!.hidden, tabNamed("Reports").getAttribute("aria-label")]).toEqual([true, 0, "Board, new", false, "Reports, new"]);
    // Shown with the column shut is not seen; shown in sight is.
    view.showTab("Reports");
    expect(view.fresh).toBe(true);
    sight.open = true;
    view.draw();
    expect([view.fresh, tabNamed("Reports").querySelector<HTMLElement>(".tab-dot")!.hidden, JSON.parse(store.get("cmx-board-seen:acct-1")!)]).toEqual([false, true, { [TASKS_TAB]: 0, Reports: 9 }]);
  });

  it("gives the dot to a board first met after the visit's first read, a file already in it, on its tab and the icon, until the seller has it in sight (V1)", async () => {
    const store = new Map<string, string>();
    const { view, held, sight } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)] }, { store });
    await view.read();
    view.draw();
    held.set("Competitors", [card("c.md", 20)]);
    held.set("Empty", []);
    await view.read();
    view.draw();
    const dot = (tab: string): boolean => !tabNamed(tab).querySelector<HTMLElement>(".tab-dot")!.hidden;
    expect([view.fresh, view.countName, dot("Competitors"), tabNamed("Competitors").getAttribute("aria-label"), dot("Reports"), dot("Empty")]).toEqual([true, "Board, new", true, "Competitors, new", false, false]);
    view.showTab("Competitors");
    sight.open = true;
    view.draw();
    expect([view.fresh, dot("Competitors"), JSON.parse(store.get("cmx-board-seen:acct-1")!)]).toEqual([false, false, { [TASKS_TAB]: 0, Reports: 5, Competitors: 20, Empty: 0 }]);
  });

  it("marks nothing while the box sleeps: once it wakes, a board the visit listed is seen as it stands, and nothing landed gives no dot (V2)", async () => {
    const store = new Map<string, string>();
    const options: { store: Map<string, string>; keptAt?: number } = { store, keptAt: 500 };
    const { view, backend } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)], Notes: [card("n.md", 7)] }, options);
    const live = backend.board.getMockImplementation()!;
    let asleep = true;
    backend.board.mockImplementation(async (before, tab = TASKS_TAB) => {
      if (asleep && tab !== TASKS_TAB) throw new Error("box_not_running");
      return live(before, tab);
    });
    await view.read();
    view.draw();
    expect([view.fresh, store.get("cmx-board-seen:acct-1")]).toEqual([false, undefined]);
    asleep = false;
    delete options.keptAt;
    await view.read();
    view.draw();
    const dot = (tab: string): boolean => !tabNamed(tab).querySelector<HTMLElement>(".tab-dot")!.hidden;
    expect([view.fresh, view.countName, dot("Reports"), dot("Notes"), JSON.parse(store.get("cmx-board-seen:acct-1")!)]).toEqual([false, "Board", false, false, { [TASKS_TAB]: 0, Reports: 5, Notes: 7 }]);
  });

  it("takes a board whose own read failed at the visit's first read as seen as it stands when its read comes back, nothing landed (V3)", async () => {
    const store = new Map<string, string>();
    const { view, backend } = own({ [TASKS_TAB]: [], Reports: [card("r.md", 5)], Notes: [card("n.md", 7)] }, { store });
    const live = backend.board.getMockImplementation()!;
    let failNotes = true;
    backend.board.mockImplementation(async (before, tab = TASKS_TAB) => {
      if (failNotes && tab === "Notes") throw new Error("board_unreadable");
      return live(before, tab);
    });
    await view.read();
    view.draw();
    failNotes = false;
    await view.read();
    view.draw();
    expect([view.fresh, !tabNamed("Notes").querySelector<HTMLElement>(".tab-dot")!.hidden, JSON.parse(store.get("cmx-board-seen:acct-1")!)]).toEqual([false, false, { [TASKS_TAB]: 0, Reports: 5, Notes: 7 }]);
  });

  it("refuses a page's rows `changed` for a tab the board's last read could not read, which holds its rows from before, until a read reads it", async () => {
    const { view, backend, held } = own({ [TASKS_TAB]: [], Notes: [card("n.md", 7)] });
    await view.read();
    expect((await view.rows("Notes", undefined, 20)).rows.map((row) => row.file)).toEqual(["n.md"]);
    held.set("Notes", [card("m.md", 9), card("n.md", 7)]);
    const live = backend.board.getMockImplementation()!;
    backend.board.mockImplementation(async (before, tab = TASKS_TAB) => {
      if (tab === "Notes") throw new Error("board_unreadable");
      return live(before, tab);
    });
    await view.read();
    const reason = await view.rows("Notes", undefined, 20).then(() => "answered", (error: unknown) => (error instanceof BoardRefused ? error.reason : "other"));
    expect(reason).toBe("changed");
    backend.board.mockImplementation(live);
    await view.read();
    expect((await view.rows("Notes", undefined, 20)).rows.map((row) => row.file)).toEqual(["m.md", "n.md"]);
  });
});

describe("a file the board cannot draw", () => {
  const unshown = (file: string, at: number, why: "large" | "unreadable" | undefined, more: Partial<Record<string, unknown>> = {}): BoardEntry => ({ file, place: "todo", modified: at, readable: false, title: file, body: "", ...(why === undefined ? {} : { unshown: why }), ...more }) as BoardEntry;
  const line = (file: string, selector: string): string | null => { const one = document.querySelector<HTMLElement>(`[data-file="${file}"] ${selector}`); return one === null || one.hidden ? null : one.textContent; };

  it("says in the words' place why a file is not drawn on its card", async () => {
    const base = world({ todo: [unshown("big.md", 10, "large"), unshown("locked.md", 9, "unreadable"), unshown("old.md", 8, undefined), entry("f.md", "finding", 7)] });
    await base.view.read();
    expect([line("big.md", ".board-unshown"), line("locked.md", ".board-unshown"), line("old.md", ".board-unshown"), line("f.md", ".board-unshown")]).toEqual(["This file is too large to show.", "This file can't be read.", null, null]);
    expect(document.querySelector('[data-file="big.md"] .board-unshown')!.previousElementSibling!.classList.contains("board-entry-title")).toBe(true);
  });

  it("draws a card too large to show as a file's box, where the box says its path", async () => {
    const base = world({ todo: [unshown("big.md", 10, "large", { box: "board/me/todo/big.md" }), unshown("locked.md", 9, "unreadable")] });
    await base.view.read();
    expect([document.querySelector('.board-file[data-file="big.md"] .file-ref') !== null, line("big.md", ".board-unshown"), line("locked.md", ".board-unshown")]).toEqual([true, null, "This file can't be read."]);
  });
});

describe("the board while cx's computer is off", () => {
  function offWorld(off: { now: Off | undefined }, unread: readonly string[] = []) {
    const backend = {
      board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => {
        if (tab !== undefined && unread.includes(tab)) throw new Error("/board answered 503 box_not_running");
        return { ...read(true, [entry("20261101-0900-a.md", "finding", 5)]), tab: TASKS_TAB, tabs: ["Notes", TASKS_TAB] };
      }),
      boardTab: vi.fn(async (): Promise<void> => undefined),
    };
    const wake = vi.fn();
    const view = new BoardView({
      backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: (time) => `t${time}`, clock: (time) => `c${time}`, day: () => "Today", changed: () => {},
      computer: { off: () => off.now, wake, help: "mailto:help@example.com", floor: () => ["Balance too low."] },
    }, () => "en");
    document.body.append(view.head, view.page);
    return { view, wake };
  }
  const place = (): HTMLElement => document.querySelector<HTMLElement>(".board-off")!;
  /** The seller's system asking for less transparency, which takes the glass away: way A. */
  const lessGlass = (less: boolean): void => { vi.stubGlobal("matchMedia", (query: string) => ({ matches: less && query.includes("prefers-reduced-transparency"), media: query, addEventListener: () => {}, removeEventListener: () => {} })); };
  afterEach(() => { vi.unstubAllGlobals(); });

  it("says a first read lost over a computer that is on as a page that did not load says it, at that read's end, and breathes while 重试's read runs", async () => {
    const view = new BoardView({
      backend: { board: vi.fn(async (): Promise<BoardRead> => { throw new TypeError("Failed to fetch"); }) }, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: (time) => `t${time}`, clock: (time) => `c${time}`, day: () => "Today", changed: () => {},
      computer: { off: () => undefined, wake: vi.fn(), help: "mailto:help@example.com", floor: () => [] },
    }, () => "en");
    document.body.append(view.head, view.page);
    const drawn = (): unknown => [view.place, place().hidden, place().querySelector("[role=status]")!.textContent, words(".board-off .frame-note:not([hidden]) .frame-words, .board-off .frame-note:not([hidden]) button")];
    view.draw();
    expect(drawn()).toEqual(["reading", false, "Loading", []]);
    await view.read();
    expect(drawn()).toEqual(["lost", false, "This page did not load.", ["This page did not load.", "Try again"]]);
    place().querySelector<HTMLButtonElement>(".frame-note button")!.click();
    expect(drawn()).toEqual(["reading", false, "Loading", []]);
    await view.read();
    expect(drawn()).toEqual(["lost", false, "This page did not load.", ["This page did not load.", "Try again"]]);
  });

  it("puts the one line and the press in the board's place, the strip standing, and nothing of a board drawn, made or handed over, where there is no glass", async () => {
    lessGlass(true);
    const off = { now: undefined as Off | undefined };
    const { view, wake } = offWorld(off);
    await view.read();
    expect([cards(), place().hidden]).toEqual([["20261101-0900-a.md"], true]);
    off.now = "off";
    view.draw();
    expect([cards().length > 0 && !document.querySelector("#board-pending")!.closest("[hidden]"), place().hidden]).toEqual([false, false]);
    expect(words(".board-off .off-line, .board-off button")).toEqual(["Switch on to see the board", "Switch on"]);
    expect(words(".board-tabs [role=tab] .tab-label")).toEqual(["Notes", "待办"]);
    expect(document.querySelector<HTMLElement>(".board-add")!.hidden).toBe(true);
    place().querySelector<HTMLButtonElement>("button")!.click();
    expect(wake).toHaveBeenCalledTimes(1);
    off.now = "starting";
    view.draw();
    expect([words(".board-off .off-line, .board-off button"), place().querySelector(".off-shape")!.closest("[hidden]")]).toEqual([[], null]);
    off.now = undefined;
    view.draw();
    expect([place().hidden, document.querySelector("#board-pending")!.closest("[hidden]")]).toEqual([true, null]);
  });

  it("takes the keyboard from a card to the place as the computer goes off, never to the press, and gives it to the tab as it comes on", async () => {
    lessGlass(false);
    const off = { now: undefined as Off | undefined };
    const { view } = offWorld(off);
    await view.read();
    view.draw();
    document.querySelector<HTMLElement>("#board-pending .board-entry")!.focus();
    expect(document.querySelector("#board-pending")!.contains(document.activeElement)).toBe(true);
    off.now = "off";
    view.draw();
    expect(document.activeElement).toBe(place());
    off.now = undefined;
    view.draw();
    expect(document.activeElement?.getAttribute("role")).toBe("tab");
    expect(document.activeElement?.textContent).toContain("待办");
  });
  it("keeps the board the page holds drawn under the glass, out of reach of a press, a key and a screen reader, and clears it as the computer comes on", async () => {
    lessGlass(false);
    const off = { now: undefined as Off | undefined };
    const { view } = offWorld(off);
    await view.read();
    view.draw();
    const body = document.querySelector<HTMLElement>(".board-body")!;
    const pending = document.querySelector<HTMLElement>("#board-pending")!;
    off.now = "off";
    view.draw();
    expect([body.classList.contains("under-glass"), pending.hidden, pending.inert, pending.getAttribute("aria-hidden"), cards()]).toEqual([true, false, true, "true", ["20261101-0900-a.md"]]);
    expect([place().classList.contains("glass"), place().querySelector<HTMLElement>(".off-glass")!.hidden, place().querySelector<HTMLElement>(".off-shape")!.hidden]).toEqual([true, false, true]);
    expect(words(".board-off .off-line, .board-off button")).toEqual(["Switch on to see the board", "Switch on"]);
    off.now = "starting";
    view.draw();
    expect([body.classList.contains("starting"), words(".board-off .off-line, .board-off button")]).toEqual([true, []]);
    off.now = undefined;
    view.draw();
    expect([body.classList.contains("under-glass"), body.classList.contains("unglass"), pending.inert, pending.hasAttribute("aria-hidden")]).toEqual([false, true, false, false]);
    body.dispatchEvent(Object.assign(new Event("animationend", { bubbles: true }), { animationName: "off-unglass" }));
    expect(body.classList.contains("unglass")).toBe(false);
  });

  it("draws the board's shape under the glass on a board the page has never read, and no glass where the system asks for less transparency", async () => {
    lessGlass(false);
    const off = { now: "off" as Off | undefined };
    const { view } = offWorld(off, ["Notes"]);
    await view.read();
    view.showTab("Notes");
    view.draw();
    const shape = place().querySelector<HTMLElement>(".off-shape")!;
    expect([place().classList.contains("glass"), shape.hidden, shape.querySelectorAll(".off-sk-card").length, document.querySelector(".board-body")!.classList.contains("under-glass")]).toEqual([true, false, 12, false]);
    lessGlass(true);
    view.draw();
    expect([place().classList.contains("glass"), shape.hidden, place().querySelector<HTMLElement>(".off-glass")!.hidden]).toEqual([false, true, true]);
  });
  it("says once that the computer is on, in place of the start's sentence, the keyboard going from the press to the place and on to the tab", async () => {
    vi.useFakeTimers();
    try {
      lessGlass(false);
      const off = { now: "off" as Off | undefined };
      const { view, wake } = offWorld(off);
      await view.read();
      view.draw();
      const go = place().querySelector<HTMLButtonElement>("button")!;
      go.focus();
      go.click();
      expect(wake).toHaveBeenCalledTimes(1);
      off.now = "starting";
      view.draw();
      expect([document.activeElement, place().querySelector("[role=status]")!.textContent]).toEqual([place(), "cx's computer is switching on"]);
      off.now = undefined;
      view.draw();
      await vi.advanceTimersByTimeAsync(100);
      const said = [...document.querySelectorAll<HTMLElement>(".board-page > .unseen[role=status]")].map((one) => one.textContent);
      expect([said, document.activeElement?.getAttribute("role"), place().hidden]).toEqual([["cx's computer is on"], "tab", true]);
      view.draw();
      await vi.advanceTimersByTimeAsync(100);
      expect([...document.querySelectorAll<HTMLElement>(".board-page > .unseen[role=status]")].map((one) => one.textContent)).toEqual(["cx's computer is on"]);
      // Said once, then gone: a page switched to the other language later reads no line left in this one.
      await vi.advanceTimersByTimeAsync(1500);
      expect([...document.querySelectorAll<HTMLElement>(".board-page > .unseen[role=status]")].map((one) => one.textContent)).toEqual([""]);
    } finally { vi.useRealTimers(); }
  });

  it("offers no 删除 on a board while the computer is off, by the ✕ or by Delete, as it offers no 新建看板", async () => {
    lessGlass(false);
    const off = { now: undefined as Off | undefined };
    const { view } = offWorld(off);
    await view.read();
    view.showTab("Notes");
    const close = (): HTMLElement => [...document.querySelectorAll<HTMLElement>(".board-tabs .tab-close")].find((one) => !one.hidden) ?? document.createElement("i");
    expect(close().classList.contains("tab-close")).toBe(true);
    off.now = "off";
    view.draw();
    expect(close().classList.contains("tab-close")).toBe(false);
    const tab = [...document.querySelectorAll<HTMLElement>(".board-tabs [role=tab]")].find((one) => one.textContent?.includes("Notes"))!;
    tab.focus();
    tab.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    expect(document.querySelector("dialog.tab-ask")).toBeNull();
  });
  it("opens no board's name for change while the computer is off, by F2, Enter or a double click, and opens it again once it is on", async () => {
    lessGlass(false);
    const off = { now: undefined as Off | undefined };
    const { view } = offWorld(off);
    await view.read();
    view.showTab("Notes");
    off.now = "off";
    view.draw();
    const tab = (): HTMLElement => [...document.querySelectorAll<HTMLElement>(".board-tabs [role=tab]")].find((one) => one.textContent?.includes("Notes"))!;
    const field = (): HTMLInputElement | undefined => [...document.querySelectorAll<HTMLInputElement>(".board-tabs input")].find((one) => !one.hidden);
    tab().focus();
    for (const key of ["F2", "Enter"]) tab().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    tab().dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    expect(field()).toBeUndefined();
    off.now = undefined;
    view.draw();
    tab().dispatchEvent(new KeyboardEvent("keydown", { key: "F2", bubbles: true }));
    expect(field()).toBeDefined();
  });
});

describe("the strip's order and the plugins' boards", () => {
  const plugin = { kind: "third", name: "example-restock" } as const;
  type StripOptions = { readonly plugins?: readonly string[]; readonly store?: Map<string, string>; readonly entries?: Map<string, BoardEntry[]>; readonly off?: { now: Off | undefined }; readonly refuse?: boolean; readonly counts?: BoardRead["counts"] };
  const strip = (boards: readonly string[], options: StripOptions = {}) => {
    const store = options.store ?? new Map<string, string>();
    const backend = {
      board: vi.fn(async (_before?: string, tab = TASKS_TAB): Promise<BoardRead> => ({ shown: true, tab, tabs: [...boards], entries: [...(options.entries?.get(tab) ?? [])], pages: (options.plugins ?? []).map((one) => ({ tab: one, by: plugin })), ...(options.counts === undefined ? {} : { counts: options.counts }) })),
      boardTab: vi.fn(async () => { if (options.refuse === true) throw new Error("/board/tab answered 500"); }),
    };
    const storage = { keys: () => [...store.keys()], read: (key: string) => store.get(key) ?? null, write: (key: string, value: string) => { store.set(key, value); }, remove: (key: string) => { store.delete(key); } };
    const page = vi.fn(async () => ({ html: "<p>page</p>", by: plugin }));
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: String, clock: String, day: () => "Today", changed: vi.fn(),
      frame: { origin: "https://pages.example", appOrigin: "https://app.example", read: page }, store: storage, account: () => "acct-1", inSight: () => true,
      ...(options.off === undefined ? {} : { computer: { off: () => options.off!.now, wake: vi.fn(), help: "mailto:help@example.com", floor: () => [] } }) }, () => "en");
    document.body.append(view.head, view.page);
    return { view, backend, store, page };
  };
  const names = (): string[] => [...document.querySelectorAll<HTMLElement>(".board-tabs [role=tab] .tab-label")].map((one) => one.textContent!);
  const tabNamed = (name: string): HTMLButtonElement => [...document.querySelectorAll<HTMLButtonElement>(".board-tabs [role=tab]")].find((one) => one.querySelector(".tab-label")!.textContent === name)!;
  const key = (target: Element, name: string, more: KeyboardEventInit = {}): void => { target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, ...more })); };
  const said = async (): Promise<string> => { await new Promise((resolve) => setTimeout(resolve, 80)); return document.querySelector<HTMLElement>(".unseen[role=status]")!.textContent ?? ""; };
  const plugs = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>(".board-plugins")!;
  const listed = (name: string): HTMLElement => [...document.querySelectorAll<HTMLElement>(".board-plugin-menu [role=menuitem]")].find((one) => one.querySelector(".f-words")!.textContent === name)!;

  it("moves the tab shown one place at Control+Shift+arrow, the keyboard staying on it, says where, and keeps the order for the account", async () => {
    const store = new Map<string, string>();
    const { view } = strip([TASKS_TAB, "Reports", "Watch"], { store });
    await view.read();
    view.showTab(TASKS_TAB);
    expect(names()).toEqual([TASKS_TAB, "Reports", "Watch"]);
    expect(tabNamed("Reports").getAttribute("aria-description")).toBe("Press Control+Shift+Left Arrow or Right Arrow to move the tab");
    tabNamed(TASKS_TAB).focus();
    key(tabNamed(TASKS_TAB), "ArrowRight", { ctrlKey: true, shiftKey: true });
    expect([names(), document.activeElement, view.tab]).toEqual([["Reports", TASKS_TAB, "Watch"], tabNamed(TASKS_TAB), TASKS_TAB]);
    expect(await said()).toBe(`Moved tab ${TASKS_TAB}, 2 of 3`);
    // At the end it goes no further, and nothing is said.
    key(tabNamed(TASKS_TAB), "ArrowRight", { ctrlKey: true, shiftKey: true });
    key(tabNamed(TASKS_TAB), "ArrowRight", { ctrlKey: true, shiftKey: true });
    expect(names()).toEqual(["Reports", "Watch", TASKS_TAB]);
    expect(JSON.parse(store.get("cmx-board-order:acct-1")!)).toEqual(["Reports", "Watch", TASKS_TAB]);
    document.body.replaceChildren();
    const again = strip([TASKS_TAB, "Reports", "Watch", "Ads"], { store });
    await again.view.read();
    // A board made since stands after the one it follows in the board's own order.
    expect(names()).toEqual(["Reports", "Watch", "Ads", TASKS_TAB]);
  });

  it("keeps one strip with another window of the browser: what one moves or takes off the other draws at the storage event, each keeping the tab it shows", async () => {
    const store = new Map<string, string>();
    const boards = [TASKS_TAB, "Restock", "Watch"];
    const one = strip(boards, { plugins: ["Restock"], store });
    const two = strip(boards, { plugins: ["Restock"], store });
    await one.view.read();
    await two.view.read();
    one.view.showTab("Watch");
    two.view.showTab("Restock");
    const of = (view: BoardView): string[] => [...view.head.querySelectorAll<HTMLElement>(".board-tabs [role=tab] .tab-label")].map((tab) => tab.textContent!);
    const shownOf = (view: BoardView): HTMLButtonElement => view.head.querySelector<HTMLButtonElement>(".board-tab-wrap.on [role=tab]")!;
    key(shownOf(one.view), "ArrowLeft", { ctrlKey: true, shiftKey: true });
    key(shownOf(one.view), "ArrowLeft", { ctrlKey: true, shiftKey: true });
    expect([of(one.view), of(two.view)]).toEqual([["Watch", TASKS_TAB, "Restock"], boards]);
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-order:acct-1" }));
    expect([of(two.view), two.view.tab, one.view.tab]).toEqual([["Watch", TASKS_TAB, "Restock"], "Restock", "Watch"]);
    two.view.head.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-unpinned:acct-1" }));
    expect([of(one.view), one.view.tab]).toEqual([["Watch", TASKS_TAB], "Watch"]);
    // A key of another kind changes nothing drawn.
    store.set("cmx-board-unpinned:acct-1", "[]");
    dispatchEvent(new StorageEvent("storage", { key: "cmx-language" }));
    expect(of(one.view)).toEqual(["Watch", TASKS_TAB]);
  });

  it("gives way as a tab closed here does when the other window takes off the tab shown here, and keeps its own tab when it comes back", async () => {
    const store = new Map<string, string>();
    const boards = [TASKS_TAB, "Reports", "Watch"];
    const here = strip(boards, { plugins: ["Reports"], store });
    const there = strip(boards, { plugins: ["Reports"], store });
    await here.view.read();
    await there.view.read();
    here.view.showTab("Reports");
    there.view.showTab("Reports");
    const shownOf = (view: BoardView): string | null | undefined => view.head.querySelector(".board-tab-wrap.on .tab-label")?.textContent;
    there.view.head.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-unpinned:acct-1" }));
    // The next tab still on the strip, not the board's first.
    expect([here.view.tab, shownOf(here.view)]).toEqual(["Watch", "Watch"]);
    // Put back there, shown there; here stays where it went.
    there.view.showTab("Reports");
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-unpinned:acct-1" }));
    expect([here.view.tab, shownOf(here.view), there.view.tab]).toEqual(["Watch", "Watch", "Reports"]);
    // A file shown here and closed there: the tab after it, else the one before; opened again there, it is not shown here.
    here.view.openFile("notes/a.md", "chat");
    there.view.openFile("notes/a.md", "chat");
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-files:acct-1" }));
    expect(here.view.file).toBe("notes/a.md");
    there.view.head.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-files:acct-1" }));
    expect([here.view.file, here.view.shownKey]).toEqual([undefined, "Watch"]);
    there.view.openFile("notes/a.md", "chat");
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-files:acct-1" }));
    expect([here.view.file, here.view.shownKey]).toEqual([undefined, "Watch"]);
  });

  it("shows the first board put back after the other window took off every one, and keeps it as the next comes back", async () => {
    const store = new Map<string, string>();
    const boards = ["Reports", "Watch"];
    const here = strip(boards, { plugins: boards, store });
    const there = strip(boards, { plugins: boards, store });
    await here.view.read();
    await there.view.read();
    here.view.showTab("Reports");
    const shownOf = (view: BoardView): string | null | undefined => view.head.querySelector(".board-tab-wrap.on .tab-label")?.textContent;
    const takeOff = (tab: string): void => {
      there.view.showTab(tab);
      there.view.head.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
      dispatchEvent(new StorageEvent("storage", { key: "cmx-board-unpinned:acct-1" }));
    };
    takeOff("Watch");
    takeOff("Reports");
    expect(here.view.shownKey).toBeUndefined();
    there.view.showTab("Watch");
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-unpinned:acct-1" }));
    expect(shownOf(here.view)).toBe("Watch");
    there.view.showTab("Reports");
    dispatchEvent(new StorageEvent("storage", { key: "cmx-board-unpinned:acct-1" }));
    expect([here.view.tab, shownOf(here.view), there.view.tab]).toEqual(["Watch", "Watch", "Reports"]);
  });

  it("takes a plugin's board off the strip at its ×, asking nothing and deleting nothing, and brings it back to its place from 看板和文件", async () => {
    const store = new Map<string, string>();
    const { view, backend } = strip([TASKS_TAB, "Restock", "Watch"], { plugins: ["Restock"], store });
    await view.read();
    view.showTab("Restock");
    const close = document.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!;
    expect([close.hidden, close.getAttribute("aria-label"), close.hasAttribute("title"), plugs().hidden, plugs().getAttribute("aria-label"), plugs().classList.contains("f-icon")]).toEqual([false, "Close “Restock”", false, false, "Boards and files", true]);
    close.click();
    expect([names(), view.tab, document.activeElement, backend.boardTab.mock.calls.length, document.querySelector("dialog[open], .board-ask:not([hidden])")]).toEqual([[TASKS_TAB, "Watch"], "Watch", tabNamed("Watch"), 0, null]);
    expect(JSON.parse(store.get("cmx-board-unpinned:acct-1")!)).toEqual(["Restock"]);
    // The board's own tabs keep the mark that deletes them, with its question.
    view.showTab(TASKS_TAB);
    expect(document.querySelector(".board-tab-wrap.on .tab-close")!.getAttribute("aria-label")).toBe(`Delete “${TASKS_TAB}”`);
    plugs().click();
    const rows = [...document.querySelectorAll<HTMLElement>(".board-plugin-menu [role=menuitem]")];
    expect([rows.map((one) => one.querySelector(".f-words")!.textContent), plugs().getAttribute("aria-expanded"), document.activeElement]).toEqual([[TASKS_TAB, "Restock", "Watch"], "true", rows[0]]);
    rows[1]!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect([names(), view.tab, document.activeElement, plugs().getAttribute("aria-expanded"), store.has("cmx-board-unpinned:acct-1")]).toEqual([[TASKS_TAB, "Restock", "Watch"], "Restock", tabNamed("Restock"), "false", false]);
  });

  it("says where boards come back when every tab is off the strip, and draws no 看板和文件 where no plugin draws a board", async () => {
    const { view } = strip(["Restock"], { plugins: ["Restock"] });
    await view.read();
    view.showTab("Restock");
    key(tabNamed("Restock"), "Delete");
    expect([document.querySelector<HTMLElement>(".board-tabs")!.hidden, [...document.querySelectorAll("#board-pending .board-empty > :is(h3, p)")].map((one) => one.textContent), document.activeElement]).toEqual([true, ["Open boards and files appear here", "Reopen one from Boards and files."], plugs()]);
    document.body.replaceChildren();
    const own = strip([TASKS_TAB, "Reports"]);
    await own.view.read();
    expect(plugs().hidden).toBe(true);
  });

  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  it("shows no board where every tab is off the strip: the door's mark and a board's unseen card stay, and an accepted show brings the tab back", async () => {
    const entries = new Map<string, BoardEntry[]>([["Restock", [entry("20261101-0900-a.md", "finding", 5)]]]);
    const { view } = strip(["Restock"], { plugins: ["Restock"], entries });
    await view.read();
    view.showTab("Restock");
    expect(view.visible).toBe("Restock");
    key(tabNamed("Restock"), "Delete");
    expect(view.visible).toBe(undefined);
    // The door marks it: drawn again, the mark stands, on its row and on 看板和文件.
    view.doorMarked("Restock");
    view.draw();
    const row = (): HTMLElement => { if (plugs().getAttribute("aria-expanded") !== "true") plugs().click(); return document.querySelector<HTMLElement>(".board-plugin-menu [role=menuitem]")!; };
    expect([row().querySelector<HTMLElement>(".tab-dot")!.hidden, row().getAttribute("aria-label"), plugs().getAttribute("aria-label")]).toEqual([false, "Restock, new", "Boards and files, new"]);
    key(document.querySelector(".board-plugin-menu")!, "Escape");
    // Shown again, as an accepted show does: back on the strip, seen, the mark gone.
    view.showTab("Restock");
    expect([names(), view.visible, row().querySelector<HTMLElement>(".tab-dot")!.hidden, plugs().getAttribute("aria-label")]).toEqual([["Restock"], "Restock", true, "Boards and files"]);
    key(document.querySelector(".board-plugin-menu")!, "Escape");
    // Off the strip again, it gains a card at the next read: its row and 看板和文件 carry the dot.
    key(tabNamed("Restock"), "Delete");
    entries.set("Restock", [entry("20261101-0900-a.md", "finding", 5), entry("20261101-1000-b.md", "finding", 9)]);
    await view.read();
    expect([row().querySelector<HTMLElement>(".tab-dot")!.hidden, plugs().getAttribute("aria-label")]).toEqual([false, "Boards and files, new"]);
  });

  it("puts no dot on 看板和文件 for a board's last count alone, and keeps the count beside the row's dot", async () => {
    const store = new Map<string, string>([["cmx-board-unpinned:acct-1", JSON.stringify(["Restock"])]]);
    const { view } = strip([TASKS_TAB, "Restock"], { plugins: ["Restock"], store, counts: { Restock: { n: 3 } } });
    await view.read();
    const row = (): HTMLElement => { if (plugs().getAttribute("aria-expanded") !== "true") plugs().click(); return listed("Restock"); };
    expect([row().querySelector(".page-count")!.textContent, row().querySelector<HTMLElement>(".tab-dot")!.hidden, plugs().getAttribute("aria-label")]).toEqual(["3", true, "Boards and files"]);
    view.doorMarked("Restock");
    expect([row().querySelector(".page-count")!.textContent, row().querySelector<HTMLElement>(".tab-dot")!.hidden, row().getAttribute("aria-label")]).toEqual(["3", false, "Restock, new"]);
  });

  it("draws the cards kept for the module's tab under the glass on a cold open with the computer off, though a page draws the tab, and the page it holds from this visit once it has one", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    const kept = new Map([[TASKS_TAB, [entry("a.md", "finding", 5), entry("b.md", "finding", 4)]]]);
    const off = { now: "off" as Off | undefined };
    const cold = strip([TASKS_TAB], { plugins: [TASKS_TAB], entries: kept, off, counts: { [TASKS_TAB]: { n: 85, words: "29 to answer, 56 to read" } } });
    cold.page.mockRejectedValue(new Error("/board/page answered 503 box_not_running"));
    await cold.view.read();
    await new Promise((resolve) => setTimeout(resolve, 0));
    cold.view.draw();
    const pending = document.querySelector<HTMLElement>("#board-pending")!;
    const frame = document.querySelector<HTMLElement>("#board-frame")!;
    expect([pending.hidden, pending.inert, cards(), frame.hidden, document.querySelector<HTMLElement>(".board-off .off-shape")!.hidden, cold.view.count]).toEqual([false, true, ["a.md", "b.md"], true, true, 85]);
    document.body.replaceChildren();
    // A page this visit holds stays what it drew under the glass.
    const warm = { now: undefined as Off | undefined };
    const held = strip([TASKS_TAB], { plugins: [TASKS_TAB], entries: kept, off: warm });
    await held.view.read();
    await new Promise((resolve) => setTimeout(resolve, 0));
    held.view.draw();
    warm.now = "off";
    held.view.draw();
    expect([document.querySelector<HTMLElement>("#board-pending")!.hidden, document.querySelector<HTMLElement>("#board-frame")!.hidden]).toEqual([true, false]);
    vi.unstubAllGlobals();
  });

  it("takes a plugin's board off the strip and brings it back while the computer is off; the base's own keep no × then", async () => {
    const off = { now: undefined as Off | undefined };
    const { view } = strip([TASKS_TAB, "Restock"], { plugins: ["Restock"], off });
    await view.read();
    off.now = "off";
    view.showTab("Restock");
    const close = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!;
    expect([close().hidden, plugs().hidden]).toEqual([false, false]);
    close().click();
    expect(names()).toEqual([TASKS_TAB]);
    expect(close().hidden).toBe(true);
    plugs().click();
    listed("Restock").click();
    expect([names(), view.tab]).toEqual([[TASKS_TAB, "Restock"], "Restock"]);
  });

  it("reads one order everywhere: the menu, the tab after a delete, a refused delete's place, and a key on the tab with the keyboard", async () => {
    const store = new Map<string, string>([["cmx-board-order:acct-1", JSON.stringify(["A", "C", "B", "Zed", "Ads"])], ["cmx-board-unpinned:acct-1", JSON.stringify(["Zed", "Ads"])]]);
    const { view, backend } = strip(["A", "Ads", "B", "C", "Zed"], { plugins: ["Ads", "Zed"], store });
    await view.read();
    expect(names()).toEqual(["A", "C", "B"]);
    // 看板和文件 lists the boards in the seller's order.
    plugs().click();
    expect([...document.querySelectorAll(".board-plugin-menu [role=menuitem] .f-words")].map((one) => one.textContent)).toEqual(["A", "C", "B", "Zed", "Ads"]);
    key(document.querySelector(".board-plugin-menu")!, "Escape");
    // Deleting A shows the tab after it on the strip, C.
    view.showTab("A");
    document.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
    document.querySelector<HTMLButtonElement>("dialog.tab-ask .tab-ask-acts button:last-child")!.click();
    await settle();
    expect([names(), view.tab, (backend.boardTab.mock.calls[0] as readonly unknown[] | undefined)?.[0]]).toMatchObject([["C", "B"], "C", { op: "delete", tab: "A" }]);
    // Its place goes with it: a new A stands where a new board does.
    expect(JSON.parse(store.get("cmx-board-order:acct-1")!)).not.toContain("A");
    // The keyboard on B, not shown: Control+Shift+Left moves B; Shift+Left alone chooses nothing.
    tabNamed("B").focus();
    key(tabNamed("B"), "ArrowLeft", { ctrlKey: true, shiftKey: true });
    expect([names(), view.tab, document.activeElement]).toEqual([["B", "C"], "C", tabNamed("B")]);
    key(tabNamed("C"), "ArrowLeft", { shiftKey: true });
    expect(view.tab).toBe("C");
  });

  it("puts a board the box refused to delete back in its place on the strip", async () => {
    const store = new Map<string, string>([["cmx-board-order:acct-1", JSON.stringify(["C", "A", "B"])]]);
    const { view } = strip(["A", "B", "C"], { store, refuse: true });
    await view.read();
    view.showTab("A");
    document.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
    document.querySelector<HTMLButtonElement>("dialog.tab-ask .tab-ask-acts button:last-child")!.click();
    await settle();
    expect([names(), view.tab]).toEqual([["C", "A", "B"], "A"]);
  });

  it("gives a tab not shown its × for a pointer that hovers: it works on that tab, the tab shown stays shown and gets the keyboard back", async () => {
    const off = { now: undefined as Off | undefined };
    const { view, backend } = strip([TASKS_TAB, "A", "B", "Ads"], { plugins: ["Ads"], off });
    await view.read();
    view.showTab("A");
    const wrap = (name: string): HTMLElement => tabNamed(name).parentElement!;
    const cross = (name: string): HTMLButtonElement => wrap(name).querySelector<HTMLButtonElement>(".tab-close")!;
    const marked = (): string[] => names().filter((name) => wrap(name).classList.contains("closes"));
    // The × of a tab not shown stays out of a touch screen's strip (its `hidden`), and the class lets a hovering pointer draw it.
    expect([marked(), cross("B").hidden, cross("A").hidden]).toEqual([[TASKS_TAB, "B", "Ads"], true, false]);
    const ask = (): HTMLDialogElement | null => document.querySelector<HTMLDialogElement>("dialog.tab-ask");
    cross("B").click();
    expect([ask()!.querySelector("h2")!.textContent, view.tab]).toEqual(["Delete “B”?", "A"]);
    key(ask()!, "Escape");
    expect([ask(), view.tab, document.activeElement]).toEqual([null, "A", tabNamed("A")]);
    cross("B").click();
    document.querySelector<HTMLButtonElement>("dialog.tab-ask .tab-ask-acts button:last-child")!.click();
    await settle();
    expect([names(), view.tab, document.activeElement, (backend.boardTab.mock.calls[0] as readonly unknown[] | undefined)?.[0]]).toMatchObject([[TASKS_TAB, "A", "Ads"], "A", tabNamed("A"), { op: "delete", tab: "B" }]);
    cross("Ads").click();
    expect([names(), view.tab, document.activeElement]).toEqual([[TASKS_TAB, "A"], "A", tabNamed("A")]);
    // The computer off: a plugin's board still leaves the strip, the base's own keep no ×, shown or not.
    plugs().click();
    listed("Ads").click();
    view.showTab("A");
    off.now = "off";
    view.draw();
    expect([marked(), cross("A").hidden]).toEqual([["Ads"], true]);
  });

  it("says no board is open where the board has none, and names the pane by its heading", async () => {
    const { view } = strip([]);
    await view.read();
    expect([[...document.querySelectorAll("#board-pending .board-empty > :is(h3, p)")].map((one) => one.textContent), document.querySelector("#board-pending")!.getAttribute("aria-labelledby"), document.getElementById("board-empty-title")?.textContent])
      .toEqual([[text("en", "board.noneOpenTitle"), text("en", "board.neverYet")], "board-empty-title", text("en", "board.noneOpenTitle")]);
  });

  it("ends a page's show of a card on a board a page draws as a press on its tab does, the keyboard on that tab's button", async () => {
    const { view } = strip([TASKS_TAB, "Restock"], { plugins: ["Restock"] });
    await view.read();
    view.showTab(TASKS_TAB);
    view.focusCard("Restock", "a.md", true);
    expect([view.tab, document.activeElement === tabNamed("Restock")]).toEqual(["Restock", true]);
  });

  it("keeps the page of a board put away out of sight as it stood and shows it again when it comes back", async () => {
    const { view } = strip([TASKS_TAB, "Restock"], { plugins: ["Restock"] });
    await view.read();
    const framed = (): string[] => [...document.querySelectorAll<HTMLIFrameElement>("#board-frame iframe")].map((one) => one.title);
    expect(framed()).toEqual(["Restock"]);
    const stood = document.querySelector("#board-frame iframe");
    view.showTab("Restock");
    key(tabNamed("Restock"), "Delete");
    await view.read();
    expect([names(), document.querySelector("#board-frame iframe") === stood]).toEqual([[TASKS_TAB], true]);
    view.showTab("Restock");
    expect([names(), framed(), document.querySelector("#board-frame iframe") === stood]).toEqual([[TASKS_TAB, "Restock"], ["Restock"], true]);
  });

  it("asks the computer for no page when a plugin's board is closed and put back while it is off, its page standing meanwhile", async () => {
    const off = { now: undefined as Off | undefined };
    const { view, page } = strip([TASKS_TAB, "Restock"], { plugins: ["Restock"], off });
    await view.read();
    const reads = page.mock.calls.length;
    expect(reads).toBe(1);
    off.now = "off";
    view.showTab("Restock");
    document.querySelector<HTMLButtonElement>(".board-tab-wrap.on .tab-close")!.click();
    expect(document.querySelectorAll("#board-frame iframe").length).toBe(1);
    plugs().click();
    document.querySelector<HTMLElement>(".board-plugin-menu [role=menuitem]")!.click();
    view.showTab("Restock");
    expect([names(), view.tab, page.mock.calls.length]).toEqual([[TASKS_TAB, "Restock"], "Restock", reads]);
    off.now = undefined;
    await view.read();
    expect(page.mock.calls.length).toBe(reads);
  });
});

describe("the module's tab, as its package declares it", () => {
  it("draws the read naming no tab as the tab cx-board-tasks draws its page on, reads it once, and shows it first", async () => {
    const asked: (string | undefined)[] = [];
    const inbox = { tab: "inbox", by: { kind: "ours", name: "cx-board-tasks", package: TASKS_PACKAGE } } as const;
    const backend = {
      board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => {
        asked.push(tab);
        return { ...read(true, tab === undefined ? [entry("restock.md", "finding", 5)] : [entry("week.md", "finding", 4)]), tabs: ["Reports", "inbox"], pages: [inbox] };
      }),
    };
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: (time) => `t${time}`, clock: (time) => `c${time}`, day: () => "Today", changed: () => {} }, () => "en");
    document.body.append(view.head, view.page);
    await view.read();
    expect([asked, view.tasksTab, view.tab, view.tabOf(TASKS_PACKAGE), view.tabOf("@comchatx/cx-subagents")]).toEqual([[undefined, "Reports"], "inbox", "inbox", "inbox", undefined]);
  });
});

describe("a page's rows", () => {
  const settled = async (): Promise<void> => { for (let n = 0; n < 10; n += 1) await new Promise((done) => setTimeout(done, 0)); };

  it("answers a part of a tab's rows with each file's text from the board's read, and a rows asked while a read is under way the tab after that read, not its first part", async () => {
    // In the module's order, by name, the last name first.
    const todo = Array.from({ length: 45 }, (_, k) => entry(`c${99 - k}.md`, "finding", 1_000 - k, { text: `# Card ${k}` }));
    const { view, backend } = world({ todo });
    await view.read();
    const first = await view.rows(TASKS_TAB, undefined, 20);
    expect([first.rows.length, first.rows[0], first.next]).toEqual([20, { file: "c99.md", modified: 1_000, text: "# Card 0" }, "1:c80.md"]);
    expect(await view.rows(TASKS_TAB, "1:c60.md", 20)).toEqual({ rows: todo.slice(40).map(({ file, modified, text }) => ({ file, modified, text })) });
    todo.unshift(entry("z-new.md", "finding", 2_000, { text: "# New" }));
    let release!: () => void;
    const held = new Promise<void>((done) => { release = done; });
    const answer = backend.board.getMockImplementation()!;
    backend.board.mockImplementation(async (before?: string) => { if (before !== undefined) await held; return await answer(before); });
    const reading = view.read();
    let got: unknown;
    const asked = view.rows(TASKS_TAB, undefined, 20).then((value) => { got = value; return value; });
    await settled();
    expect(got).toBeUndefined();
    release();
    await reading;
    expect([(await asked).rows[0], (await asked).rows.length, (await asked).next]).toEqual([{ file: "z-new.md", modified: 2_000, text: "# New" }, 20, "2:c81.md"]);
  });

  it("answers no row from before a change a page asked after: a read that fails since leaves the board as drawn and refuses the page's rows `changed`", async () => {
    const todo = [entry("a.md", "finding", 3, { text: "# Before" })];
    const { view, backend } = world({ todo });
    await view.read();
    expect((await view.rows(TASKS_TAB, undefined, 20)).rows).toEqual([{ file: "a.md", modified: 3, text: "# Before" }]);
    todo[0] = entry("a.md", "finding", 4, { text: "# After" });
    backend.board.mockRejectedValueOnce(new Error("/board answered 503"));
    void view.read();
    const reason = await view.rows(TASKS_TAB, undefined, 20).then(() => "answered", (error: unknown) => (error instanceof BoardRefused ? error.reason : "other"));
    expect(reason).toBe("changed");
    await view.read();
    expect((await view.rows(TASKS_TAB, undefined, 20)).rows).toEqual([{ file: "a.md", modified: 4, text: "# After" }]);
  });

  it("keeps a series of parts to one read: a part asked after a read since refuses `changed`, so no file comes twice and none is skipped", async () => {
    const todo = Array.from({ length: 45 }, (_, k) => entry(`c${99 - k}.md`, "finding", 1_000 - k));
    const { view } = world({ todo });
    await view.read();
    const first = await view.rows(TASKS_TAB, undefined, 20);
    // The cursor's own file goes, and a new file lands ahead of the next part: the next part of the old series would repeat or skip.
    todo.splice(19, 1);
    todo.splice(19, 0, entry("c79a.md", "finding", 5_000));
    await view.read();
    const reason = await view.rows(TASKS_TAB, first.next, 20).then(() => "answered", (error: unknown) => (error instanceof BoardRefused ? error.reason : "other"));
    expect(reason).toBe("changed");
    const files: string[] = [];
    for (let after: string | undefined, part = 0; part < 5; part += 1) { const one = await view.rows(TASKS_TAB, after, 20); files.push(...one.rows.map((row) => row.file)); if (one.next === undefined) break; after = one.next; }
    expect([files.length, new Set(files).size, files.includes("c79a.md"), files.includes("c80.md")]).toEqual([45, 45, true, false]);
  });

  it("gives the tab's files as each part found them, and the whole tab in the series read after the board's `files` word for a write, whether that word comes during the read or after it", async () => {
    const todo = Array.from({ length: 22 }, (_, k) => entry(`c${99 - k}.md`, "finding", 1_000 - k));
    const { view, backend } = world({ todo });
    // The box's parts newest first by time, each after the last one's time: a file written between two parts moves ahead of the cursor.
    let between: (() => void) | undefined;
    backend.board.mockImplementation(async (before?: string) => {
      if (before !== undefined) { const write = between; between = undefined; write?.(); }
      const all = [...todo].sort((a, b) => b.modified - a.modified || (b.file < a.file ? -1 : 1)).filter((one) => afterCursor(entryCursor(one), before === undefined ? undefined : readCursor(before), true));
      const part = all.slice(0, BOARD_PART);
      return read(true, part, BOARD_PART < all.length ? writeCursor(entryCursor(part.at(-1)!)) : undefined);
    });
    const promote = (file: string, at: number): void => { todo[todo.findIndex((one) => one.file === file)] = entry(file, "finding", at); };
    const series = async (): Promise<string[]> => {
      const files: string[] = [];
      for (let after: string | undefined, part = 0; part < 5; part += 1) { const one = await view.rows(TASKS_TAB, after, 20); files.push(...one.rows.map((row) => row.file)); if (one.next === undefined) break; after = one.next; }
      return files;
    };
    between = () => promote("c79.md", 5_000);
    await view.read();
    const found = await series();
    expect([found.length, found.includes("c79.md")]).toEqual([21, false]);
    // The write's word comes after the read: the page hears `files` and the board reads again.
    view.filesChanged();
    void view.read();
    const whole = await series();
    expect([whole.length, new Set(whole).size, whole[0]]).toEqual([22, 22, "c79.md"]);
    // The word comes while the read that misses the write is still out: it is read once more, not taken as read.
    between = () => { promote("c78.md", 6_000); view.filesChanged(); void view.read(); };
    void view.read();
    const after = await series();
    expect([after.length, new Set(after).size, after[0]]).toEqual([22, 22, "c78.md"]);
  });

  it("refuses a series from before a named read laid its files on the tab: the moved file is in the fresh series, never skipped", async () => {
    let notes = Array.from({ length: 22 }, (_, k) => entry(`n${String(k).padStart(2, "0")}.md`, "finding", 1_000 - k));
    const backend = {
      board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => ({ shown: true, tab: tab ?? TASKS_TAB, tabs: [TASKS_TAB, "Notes"], entries: tab === "Notes" ? [...notes] : [] })),
      boardNamed: vi.fn(async (_tab: string | undefined, files: readonly string[]): Promise<BoardRead> => read(true, notes.filter((one) => files.includes(one.file)))),
    };
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: String, clock: String, day: () => "Today", changed: vi.fn() }, () => "en");
    document.body.append(view.head, view.page);
    await view.read();
    const first = await view.rows("Notes", undefined, 20);
    expect(first.rows.map((row) => row.file).at(-1)).toBe("n19.md");
    // The oldest file is written again: its named read lays it at the head of the tab, before the series' cursor.
    notes = [entry("n21.md", "finding", 5_000), ...notes.filter((one) => one.file !== "n21.md")];
    await view.readNamed({ changed: [{ tab: "Notes", file: "n21.md", modified: 5_000 }], tabs: false });
    expect(backend.boardNamed).toHaveBeenCalledTimes(1);
    const reason = await view.rows("Notes", first.next, 20).then((part) => `answered ${[...first.rows, ...part.rows].length}`, (error: unknown) => (error instanceof BoardRefused ? error.reason : "other"));
    expect(reason).toBe("changed");
    const files: string[] = [];
    for (let after: string | undefined, part = 0; part < 5; part += 1) { const one = await view.rows("Notes", after, 20); files.push(...one.rows.map((row) => row.file)); if (one.next === undefined) break; after = one.next; }
    expect([files.length, new Set(files).size, files[0]]).toEqual([22, 22, "n21.md"]);
  });

  it("answers a page's rows with both files after a named read that failed and read the board whole, then a named read of another", async () => {
    let notes = [entry("a.md", "finding", 20, { text: "# A before" }), entry("b.md", "finding", 10, { text: "# B before" })];
    const backend = {
      board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => ({ shown: true, tab: tab ?? TASKS_TAB, tabs: [TASKS_TAB, "Notes"], entries: tab === "Notes" ? [...notes] : [] })),
      boardNamed: vi.fn(async (_tab: string | undefined, files: readonly string[]): Promise<BoardRead> => read(true, notes.filter((one) => files.includes(one.file)))),
    };
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: String, clock: String, day: () => "Today", changed: vi.fn() }, () => "en");
    document.body.append(view.head, view.page);
    const words = async (): Promise<(string | undefined)[]> => (await view.rows("Notes", undefined, 20)).rows.map((row) => row.text);
    await view.read();
    // A is written and its named read fails: the board is read whole once, and the page's rows carry A as it is now.
    notes = [entry("a.md", "finding", 30, { text: "# A after" }), notes[1]!];
    backend.boardNamed.mockRejectedValueOnce(new Error("/board answered 503"));
    const whole = backend.board.mock.calls.length;
    await view.readNamed({ changed: [{ tab: "Notes", file: "a.md", modified: 30 }], tabs: false });
    expect(backend.board.mock.calls.length).toBeGreaterThan(whole);
    expect(await words()).toEqual(["# A after", "# B before"]);
    // B is written and read by name: the rows carry both as they are now.
    notes = [entry("b.md", "finding", 40, { text: "# B after" }), notes[0]!];
    await view.readNamed({ changed: [{ tab: "Notes", file: "b.md", modified: 40 }], tabs: false });
    expect(await words()).toEqual(["# B after", "# A after"]);
  });

  it("refuses a page's rows while the board is not shown or the tab is not held, and while the computer sleeps, as a list is", async () => {
    const reason = (promise: Promise<unknown>): Promise<string> => promise.then(() => "answered", (error: unknown) => (error instanceof BoardRefused ? error.reason : "other"));
    const hidden = world({ todo: [entry("a.md", "finding", 3)] }, { shown: false });
    await hidden.view.read();
    expect(await reason(hidden.view.rows(TASKS_TAB, undefined, 20))).toBe("no_tab");
    const shown = world({ todo: [entry("a.md", "finding", 3)] });
    await shown.view.read();
    expect(await reason(shown.view.rows("Elsewhere", undefined, 20))).toBe("no_tab");
    shown.backend.board.mockImplementation(async () => ({ shown: true, keptAt: 5, entries: [entry("a.md", "finding", 3)] }));
    await shown.view.read();
    expect(await reason(shown.view.rows(TASKS_TAB, undefined, 20))).toBe("box_not_running");
  });
});

describe("the board's first part", () => {
  const maker = { kind: "ours", name: "cx-board-tasks", package: TASKS_PACKAGE } as const;
  const first = (more: Partial<BoardRead> = {}): BoardRead => ({
    shown: true, tab: TASKS_TAB, tabs: [TASKS_TAB, "Reports"], entries: [entry("first.md", "finding", 8), entry("second.md", "finding", 7)],
    pages: [{ tab: TASKS_TAB, by: maker }], counts: { [TASKS_TAB]: { n: 85, words: "29 to answer, 56 to read" } }, root: "board/the-root", ...more,
  });
  const held = <T>() => { let end!: (value: T) => void; const answer = new Promise<T>((done) => { end = done; }); return { end, answer }; };

  it("takes the board's count and its pages' root with its first part, while the rest of the board is still out; a page's rows wait for the whole read", async () => {
    for (const off of ["off", undefined] as const) {
      vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
      const roots: (string | undefined)[] = [];
      const show = BoardFrame.prototype.show;
      const spied = vi.spyOn(BoardFrame.prototype, "show").mockImplementation(function (this: BoardFrame, tab, by) { roots.push(this.ports.root?.()); show.call(this, tab, by); });
      const answered = held<BoardRead>(), other = held<BoardRead>();
      const board = vi.fn((_before?: string, tab?: string) => (tab === undefined ? answered.answer : other.answer));
      const view = new BoardView({
        backend: { board }, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: String, clock: String, day: () => "Today", changed: vi.fn(), inSight: () => true,
        frame: { origin: "https://pages.example", appOrigin: "https://app.example", read: vi.fn(async () => ({ html: "<p>A page</p>", by: maker })) },
        computer: { off: () => off, wake: vi.fn(), help: "mailto:help@example.invalid", floor: () => [] },
      }, () => "en");
      document.body.append(view.head, view.page);
      view.draw();
      const reading = view.read();
      answered.end(first(off === "off" ? { keptAt: 30 } : {}));
      await vi.waitFor(() => expect(board).toHaveBeenCalledWith(undefined, "Reports"));
      const rows = view.rows(TASKS_TAB, undefined, BOARD_PART);
      let rowsAnswered = false;
      void rows.then(() => { rowsAnswered = true; }, () => undefined);
      await new Promise((done) => setTimeout(done, 0));
      expect([off, view.count, roots.every((root) => root === undefined || root === "board/the-root"), off === undefined ? roots.at(-1) : "none shown", rowsAnswered]).toEqual([off, 85, true, off === undefined ? "board/the-root" : "none shown", false]);
      other.end({ shown: true, entries: [] });
      await reading;
      if (off === undefined) expect((await rows).rows.map((row) => row.file)).toEqual(["first.md", "second.md"]);
      spied.mockRestore();
      vi.unstubAllGlobals();
      document.body.replaceChildren();
    }
  });
});

describe("a tab a package's page draws, read by its first part", () => {
  const plugin = { kind: "third", name: "example-guard" } as const;
  // The box's list, newest first, a part at a time after a cursor, as the steward answers it.
  const paged = (tabs: Map<string, BoardEntry[]>, pages: NonNullable<BoardRead["pages"]>) => vi.fn(async (before?: string, tab = TASKS_TAB): Promise<BoardRead> => {
    const all = tabs.get(tab) ?? [];
    const cursor = before === undefined ? undefined : readCursor(before);
    const after = cursor === undefined ? all : all.filter((one) => one.modified < cursor.modified || (one.modified === cursor.modified && one.file < cursor.name));
    const part = after.slice(0, BOARD_PART);
    const last = part.at(-1);
    return { shown: true, tab, tabs: [...tabs.keys()].sort(), entries: part, pages, ...(after.length > BOARD_PART && last !== undefined ? { next: writeCursor({ modified: last.modified, name: last.file }) } : {}) };
  });
  const files = (n: number, from: number): BoardEntry[] => Array.from({ length: n }, (_, k) => entry(`helper-${String(from - k)}.md`, "finding", from - k, { text: `# Helper ${String(k)}` }));
  const board = (tabs: Map<string, BoardEntry[]>, pages: NonNullable<BoardRead["pages"]>, store = new Map<string, string>(), framed = true) => {
    const backend = { board: paged(tabs, pages), boardTab: vi.fn(async () => {}) };
    const storage = { keys: () => [...store.keys()], read: (key: string) => store.get(key) ?? null, write: (key: string, value: string) => { store.set(key, value); }, remove: (key: string) => { store.delete(key); } };
    const view = new BoardView({ backend, say: (key: StringKey, values) => text("en", key, values), now: () => 1_000, time: String, clock: String, day: () => "Today", changed: vi.fn(),
      ...(framed ? { frame: { origin: "https://pages.example", appOrigin: "https://app.example", read: vi.fn(async () => ({ html: "<p>page</p>", by: plugin })) } } : {}), store: storage, account: () => "acct-1", inSight: () => true }, () => "en");
    document.body.append(view.head, view.page);
    return { view, backend };
  };
  const asks = (backend: { board: ReturnType<typeof paged> }, tab: string): number => backend.board.mock.calls.filter(([, one]) => (one ?? TASKS_TAB) === tab).length;

  it("asks one part of a 600-file tab a package's page draws at a whole read, and every part of a tab cx draws and of a base tab", async () => {
    const tabs = new Map([[TASKS_TAB, []], ["Helpers", files(600, 100_000)], ["Notes", files(600, 50_000)], ["Reports", files(45, 10_000)]]);
    const { view, backend } = board(tabs, [{ tab: "Helpers", by: plugin }, { tab: "Notes", by: { kind: "cx" } }]);
    await view.read();
    expect([asks(backend, "Helpers"), asks(backend, "Notes"), asks(backend, "Reports"), backend.board.mock.calls.length]).toEqual([1, 30, 3, 35]);
  });

  it("reads a declared tab whole and draws all 45 of its files as cards where no page's frame is drawn", async () => {
    const tabs = new Map([[TASKS_TAB, []], ["Helpers", files(45, 100_000)]]);
    const { view, backend } = board(tabs, [{ tab: "Helpers", by: plugin }], new Map(), false);
    await view.read();
    view.showTab("Helpers");
    expect([asks(backend, "Helpers"), cards().length, new Set(cards()).size]).toEqual([3, 45, 45]);
  });

  it("hands a page its tab's rows from the box part by part to its end, and refuses `changed` a part asked after a read since", async () => {
    const tabs = new Map([[TASKS_TAB, []], ["Helpers", files(600, 100_000)]]);
    const { view, backend } = board(tabs, [{ tab: "Helpers", by: plugin }]);
    await view.read();
    const got: string[] = [];
    let part = await view.rows("Helpers", undefined, 20);
    got.push(...part.rows.map((row) => row.file));
    while (part.next !== undefined) { part = await view.rows("Helpers", part.next, 20); got.push(...part.rows.map((row) => row.file)); }
    expect([got.length, got[0], got.at(-1), new Set(got).size, asks(backend, "Helpers")]).toEqual([600, "helper-100000.md", "helper-99401.md", 600, 31]);
    // A part of seven: the next starts after its seventh row, which no part of the board's read holds.
    const seven = await view.rows("Helpers", undefined, 7);
    expect([(await view.rows("Helpers", seven.next, 7)).rows.map((row) => row.file)[0], seven.rows[0]]).toEqual(["helper-99993.md", { file: "helper-100000.md", modified: 100_000, text: "# Helper 0" }]);
    const first = await view.rows("Helpers", undefined, 20);
    await view.read();
    const reason = await view.rows("Helpers", first.next, 20).then(() => "answered", (error: unknown) => (error instanceof BoardRefused ? error.reason : "other"));
    expect(reason).toBe("changed");
  });

  it("dots the tab off the strip once a new file lands in it, from its first part's newest", async () => {
    const tabs = new Map([[TASKS_TAB, []], ["Helpers", files(600, 100_000)]]);
    const { view } = board(tabs, [{ tab: "Helpers", by: plugin }]);
    await view.read();
    view.showTab("Helpers");
    const tab = [...document.querySelectorAll<HTMLButtonElement>(".board-tabs [role=tab]")].find((one) => one.querySelector(".tab-label")!.textContent === "Helpers")!;
    tab.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    const plugs = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>(".board-plugins")!;
    const row = (): HTMLElement => { if (plugs().getAttribute("aria-expanded") !== "true") plugs().click(); return document.querySelector<HTMLElement>(".board-plugin-menu [role=menuitem]")!; };
    await view.read();
    expect(row().querySelector<HTMLElement>(".tab-dot")!.hidden).toBe(true);
    tabs.set("Helpers", [entry("helper-200000.md", "finding", 200_000), ...tabs.get("Helpers")!]);
    await view.read();
    view.draw();
    expect([row().querySelector<HTMLElement>(".tab-dot")!.hidden, row().getAttribute("aria-label")]).toEqual([false, "Helpers, new"]);
  });

  it("says a tab cx draws holds 45 cards before its delete: it is read whole, as a plugin's tab, which a seller cannot delete, is not", async () => {
    const tabs = new Map([[TASKS_TAB, []], ["Notes", files(45, 10_000)]]);
    const { view } = board(tabs, [{ tab: "Notes", by: { kind: "cx" } }]);
    await view.read();
    view.showTab("Notes");
    const tab = [...document.querySelectorAll<HTMLButtonElement>(".board-tabs [role=tab]")].find((one) => one.querySelector(".tab-label")!.textContent === "Notes")!;
    tab.parentElement!.querySelector<HTMLButtonElement>(".tab-close")!.click();
    expect(document.querySelector("dialog.tab-ask #board-del-what")!.textContent).toBe("Its 45 cards are deleted too.");
  });
});
