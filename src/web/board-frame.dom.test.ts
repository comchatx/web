// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "navigation": { "disableChildFrameNavigation": true } } }
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BOARD_READ_MAX_BYTES, ENTRY_MAX_BYTES, TASKS_TAB, type BoardEntry, type PageMaker } from "../shared/board.js";
import { BoardRefused, type BoardPageRead, type BoardRead } from "./backend.js";
import { h } from "./dom.js";
import { ASK_AGAIN_MS, BoardFrame, FAILED_AFTER_MS, FIGURE_VALUES, FILM_VALUES, LOADING_AFTER_MS, QUOTE_MAX_BYTES, THEME_VALUES, type Who } from "./board-frame.js";
import { BoardView } from "./board-view.js";
import { renderMarkdown } from "./markdown.js";
import { FileNames } from "./paths.js";
import type { Off } from "./board-off.js";
import { text, type StringKey } from "./strings.js";

const PAGES = "https://pages.example";
const APP = "https://app.example";
type Posted = readonly [unknown, string];
/** Each frame's window as the page sees it: what was posted to it, and to which origin. */
const windows = new WeakMap<HTMLIFrameElement, { readonly posted: Posted[]; readonly postMessage: (data: unknown, origin: string) => void }>();
beforeAll(() => {
  // The stand-in DOM navigates no frame: the second site's answer is a browser's, proven in `board-frame.layout.ts`.
  Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
    configurable: true,
    get(this: HTMLIFrameElement) {
      let one = windows.get(this);
      if (one === undefined) { const posted: Posted[] = []; one = { posted, postMessage: (data, origin) => { posted.push([data, origin]); } }; windows.set(this, one); }
      return one;
    },
  });
});
afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); document.documentElement.removeAttribute("data-theme"); document.documentElement.removeAttribute("style"); });

const say = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("en", key, values);
const shownFrame = (): HTMLIFrameElement | null => document.querySelector<HTMLIFrameElement>("#board-frame iframe:not([hidden])");
const from = (frame: HTMLIFrameElement | null, data: unknown, origin = PAGES): void => { window.dispatchEvent(new MessageEvent("message", { origin, source: frame!.contentWindow, data })); };
const posted = (frame: HTMLIFrameElement | null): readonly Posted[] => windows.get(frame!)?.posted ?? [];
const settle = async (): Promise<void> => { for (let n = 0; n < 5; n++) await Promise.resolve(); };
const note = (): string | undefined => { const one = document.querySelector<HTMLElement>(".frame-note"); return one === null || one.hidden ? undefined : document.querySelector(".frame-words")!.textContent ?? ""; };

function framed(read: (tab: string) => Promise<BoardPageRead>, plugin?: (npm: string) => string | undefined) {
  const ports = { origin: PAGES, appOrigin: APP, read: vi.fn(read), say, ...(plugin === undefined ? {} : { plugin }) };
  const frame = new BoardFrame(ports);
  document.body.append(frame.element);
  return { frame, ports };
}

/** The address row's box as a seller reads it: whose, then which. */
const byLine = (): string => [...document.querySelectorAll(".frame-by .address-who, .frame-by .address-where")].map((one) => one.textContent).join(" | ");

describe("a board's page in a frame", () => {
  it("gives a page exactly the values the ready-made elements read, each the app's own token of the same name, in both themes where it is a colour", () => {
    const kit = Object.keys(JSON.parse(readFileSync(join(process.cwd(), "src/web/testing/kit/theme.json"), "utf8")) as object);
    // `--settled` is the platform's beside `--warn` until the kit's copy names it.
    const kitNames = kit.filter((name) => name.startsWith("--"));
    const kitValues = kitNames.includes("--settled") ? kitNames : kitNames.flatMap((name) => (name === "--warn" ? [name, "--settled"] : [name]));
    expect(THEME_VALUES).toEqual([...kitValues, ...FILM_VALUES, ...FIGURE_VALUES]);
    // The figure's are names cx.js reads.
    const figure = readFileSync(join(process.cwd(), "src/web/cx.js"), "utf8");
    expect(FIGURE_VALUES.filter((name) => !figure.includes(`var(${name})`))).toEqual([]);
    // The rest the kit reads are the two data attributes the proxy sets on the page's root.
    expect(kit.filter((name) => !name.startsWith("--"))).toEqual(["data-theme", "data-locale"]);
    const theme = readFileSync(join(process.cwd(), "src/web/site/theme.css"), "utf8");
    const at = theme.indexOf("[data-theme=\"dark\"] {");
    const named = (block: string): Set<string> => new Set([...block.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gm)].map((one) => one[1]!));
    // Every name is the app's; every colour the light set holds, the dark set holds too.
    expect(THEME_VALUES.filter((name) => !named(theme.slice(0, at)).has(name))).toEqual([]);
    const light = named(theme.slice(theme.indexOf(":root, [data-theme=\"light\"] {"), at));
    expect(THEME_VALUES.filter((name) => light.has(name) && !named(theme.slice(at)).has(name))).toEqual([]);
  });

  it("draws the proxy from the second site, hands it the page once it is ready, sizes the frame as the page says, and says nothing of a page that comes at once", async () => {
    vi.useFakeTimers();
    const { frame, ports } = framed(async () => ({ html: "<p>运行中</p>", by: { kind: "cx" } }));
    document.documentElement.dataset["theme"] = "dark";
    document.documentElement.lang = "zh-Hans";
    document.documentElement.style.setProperty("--ink", "#ededed");
    frame.show("Helpers", { kind: "cx" });
    const one = shownFrame()!;
    expect([one.getAttribute("src"), one.getAttribute("sandbox"), one.getAttribute("referrerpolicy"), one.title]).toEqual([`${PAGES}/frame#origin=${encodeURIComponent(APP)}`, "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads", "no-referrer", "Helpers"]);
    expect([byLine(), document.querySelector(".frame-reload")!.getAttribute("aria-label")]).toEqual(["cx | Helpers/page.html", "Reload"]);
    await settle();
    expect(posted(one)).toEqual([]);
    from(one, { cx: "ready" });
    const [data, origin] = posted(one)[0]!;
    expect(origin).toBe(PAGES);
    expect(data).toMatchObject({ cx: "page", html: "<p>运行中</p>", context: { theme: "dark", locale: "zh", values: { "--ink": "#ededed" } } });
    expect("kit" in (data as object)).toBe(false);
    expect(Object.keys((data as { context: { values: object } }).context.values).every((name) => THEME_VALUES.includes(name))).toBe(true);
    vi.advanceTimersByTime(LOADING_AFTER_MS - 50);
    from(one, { cx: "shown" });
    from(one, { cx: "size", height: 812.4 });
    vi.advanceTimersByTime(FAILED_AFTER_MS * 2);
    expect([note(), one.style.height, ports.read.mock.calls]).toEqual([undefined, "813px", [["Helpers"]]]);
    // A page is as tall as it says it is.
    from(one, { cx: "size", height: 250_000 });
    expect(one.style.height).toBe("250000px");
  });

  it("posts a package's page with the parts it may place, and none where the platform named none", async () => {
    const parts = [{ owner: "@comchatx/needed", name: "needed-card", js: "// card" }];
    for (const [read, want] of [[{ html: "<p>a</p>", by: { kind: "ours", name: "host" }, parts }, parts], [{ html: "<p>a</p>", by: { kind: "ours", name: "host" } }, undefined]] as const) {
      const { frame } = framed(async () => read);
      frame.show("Host", undefined);
      const one = shownFrame()!;
      await settle();
      from(one, { cx: "ready" });
      expect(posted(one).map(([data]) => (data as { parts?: unknown }).parts)).toEqual([want]);
      document.body.replaceChildren();
    }
  });

  it("takes a message only from the second site and its own frame, and posts only to the second site", async () => {
    const { frame } = framed(async () => ({ html: "<p>a</p>", by: { kind: "cx" }, kit: { css: ".kit{}", js: "Kit={}" } }));
    frame.show("Helpers", undefined);
    const one = shownFrame()!;
    await settle();
    from(one, { cx: "ready" }, APP);
    window.dispatchEvent(new MessageEvent("message", { origin: PAGES, source: window, data: { cx: "ready" } }));
    window.dispatchEvent(new MessageEvent("message", { origin: PAGES, data: { cx: "size", height: 40 } }));
    from(one, "ready");
    expect([posted(one), one.style.height]).toEqual([[], ""]);
    from(one, { cx: "ready" });
    expect(posted(one).map(([data, origin]) => [(data as { kit?: unknown }).kit, origin])).toEqual([[{ css: ".kit{}", js: "Kit={}" }, PAGES]]);
  });

  it("names who made the page in the signed captions, by the maker the page was read as", async () => {
    const makers: PageMaker[] = [{ kind: "ours", name: "cx-board-tasks" }, { kind: "third", name: "restock-helper" }];
    const { frame } = framed(async () => ({ html: "", by: makers.shift()! }));
    frame.show("A", { kind: "cx" });
    await settle();
    expect(byLine()).toBe("Plugin | cx-board-tasks");
    frame.show("B", undefined);
    await settle();
    expect(byLine()).toBe("Third-party plugin | restock-helper");
  });

  it("gives cx's page its place in the tree where the board's list holds the page, else the tab's own address, and a plugin's page its name", () => {
    const names = new FileNames([{ path: "Reports/page.html", tree: "board/user_2abc/Reports/page.html", modified: 1 }, { path: "Watch/notes.md", tree: "board/user_2abc/Watch/notes.md", modified: 2 }]);
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async () => ({ html: "", by: { kind: "cx" } }), say, names: () => names });
    document.body.append(frame.element);
    frame.show("Reports", { kind: "cx" });
    const listed = byLine();
    frame.show("Watch", { kind: "cx" });
    const absent = byLine();
    frame.show("Ads", { kind: "ours", name: "cx-ads", package: "@comchatx/cx-ads" });
    expect([listed, absent, byLine()]).toEqual(["cx | board/user_2abc/Reports/page.html", "cx | Watch/page.html", "Plugin | cx-ads"]);
  });

  it("names a page of ours by its card's name where the page holds the package's record, and by its npm name where it holds none or the maker came without its package", async () => {
    const makers: PageMaker[] = [{ kind: "ours", name: "cx-board-tasks", package: "@comchatx/cx-board-tasks" }, { kind: "ours", name: "cx-helper", package: "@comchatx/cx-helper" }, { kind: "ours", name: "cx-board-tasks" }];
    const { frame } = framed(async () => ({ html: "", by: makers.shift()! }), (npm) => (npm === "@comchatx/cx-board-tasks" ? "Board Inbox" : undefined));
    const caption = async (tab: string): Promise<string | null> => { frame.show(tab, undefined); await settle(); return byLine(); };
    expect([await caption("A"), await caption("B"), await caption("C")]).toEqual(["Plugin | Board Inbox", "Plugin | cx-helper", "Plugin | cx-board-tasks"]);
  });

  it("says Loading for a page still on its way after a moment, that it did not load with Try again when it does not come, and loads it again on Try again", async () => {
    vi.useFakeTimers();
    let answer: (page: BoardPageRead) => void = () => {};
    const { frame, ports } = framed(() => new Promise((resolve) => { answer = resolve; }));
    frame.show("Helpers", { kind: "cx" });
    vi.advanceTimersByTime(LOADING_AFTER_MS - 1);
    expect(note()).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(note()).toBe("Loading");
    answer({ html: "<p>late</p>", by: { kind: "cx" } });
    await settle();
    vi.advanceTimersByTime(FAILED_AFTER_MS);
    const retry = document.querySelector<HTMLButtonElement>(".frame-note > button")!;
    expect([note(), retry.hidden, retry.textContent, shownFrame(), document.querySelectorAll("#board-frame iframe").length]).toEqual(["This page did not load.", false, "Try again", null, 1]);
    retry.focus();
    retry.click();
    expect([note(), ports.read.mock.calls.length, document.activeElement?.className]).toEqual([undefined, 2, "page-icon f-icon frame-reload"]);
    from(shownFrame(), { cx: "ready" });
    answer({ html: "<p>now</p>", by: { kind: "cx" } });
    await settle();
    from(shownFrame(), { cx: "shown" });
    vi.advanceTimersByTime(FAILED_AFTER_MS);
    expect(note()).toBeUndefined();
  });

  it("reads a refused page again every two seconds, Loading meanwhile, and draws it once an answer comes", async () => {
    vi.useFakeTimers();
    let ready = false;
    const { frame, ports } = framed(async () => { if (!ready) throw new Error("/board/page answered 503"); return { html: "<p>now</p>", by: { kind: "cx" } }; });
    frame.show("Helpers", { kind: "cx" });
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    await vi.advanceTimersByTimeAsync(ASK_AGAIN_MS * 2);
    expect([note(), ports.read.mock.calls.length, posted(one)]).toEqual(["Loading", 3, []]);
    ready = true;
    await vi.advanceTimersByTimeAsync(ASK_AGAIN_MS);
    expect([shownFrame(), posted(one).length]).toEqual([one, 1]);
    from(one, { cx: "shown" });
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    expect([note(), ports.read.mock.calls.length]).toEqual([undefined, 4]);
  });

  it("asks no more for a refused page once it is let go", async () => {
    vi.useFakeTimers();
    const { frame, ports } = framed(async () => { throw new Error("/board/page answered 503"); });
    frame.show("Helpers", { kind: "cx" });
    await settle();
    frame.keep(new Map());
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    expect(ports.read.mock.calls.length).toBe(1);
  });

  it("says it did not load where the page cannot be read in all that time, asks no more, and Reload reads it again", async () => {
    vi.useFakeTimers();
    const { frame, ports } = framed(async () => { throw new Error("/board/page answered 404"); });
    frame.show("Helpers", { kind: "cx" });
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    expect(note()).toBe("This page did not load.");
    const asked = ports.read.mock.calls.length;
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    expect([asked, ports.read.mock.calls.length]).toEqual([8, 8]);
    document.querySelector<HTMLButtonElement>(".frame-reload")!.click();
    expect([note(), ports.read.mock.calls.length]).toEqual([undefined, 9]);
  });

  it("leaves a page that did not load as it is at each read of the board: Try again reads it", async () => {
    vi.useFakeTimers();
    const { frame, ports } = framed(async () => { throw new Error("/board/page answered 404"); });
    frame.show("Helpers", { kind: "cx" });
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    for (let read = 0; read < 3; read++) frame.keep(new Map([["Helpers", { kind: "cx" } as const]]));
    await settle();
    expect([note(), ports.read.mock.calls.length]).toEqual(["This page did not load.", 8]);
    document.querySelector<HTMLButtonElement>(".frame-note > button")!.click();
    await settle();
    expect(ports.read.mock.calls.length).toBe(9);
  });

  it("puts a key the board gives at the start of the row of the view showing its tab, before Reload, in that view alone, and nowhere once given no tab", () => {
    const { frame } = framed(async () => ({ html: "<p>a</p>", by: { kind: "cx" } }));
    document.body.append(frame.beside);
    frame.show("Reports", undefined, 0);
    frame.show("Watch", undefined, 1);
    const rows = (): string[][] => [...document.querySelectorAll(".frame-head")].map((row) => [...row.children].map((one) => one.className));
    const empty = rows();
    expect(empty).toEqual([["page-icon f-icon frame-reload", "frame-by"], ["page-icon f-icon frame-reload", "frame-by"]]);
    const key = h("button", { type: "button", class: "frame-back" });
    frame.lead(key, "Watch");
    expect(rows()).toEqual([empty[0], ["frame-back", ...empty[1]!]]);
    frame.lead(key, "Reports");
    expect(rows()).toEqual([["frame-back", ...empty[0]!], empty[1]]);
    frame.lead(key, "Elsewhere");
    expect([rows(), key.isConnected]).toEqual([empty, false]);
    frame.lead(key, "Reports");
    frame.lead(key, undefined);
    expect([rows(), key.isConnected]).toEqual([empty, false]);
  });

  it("shows a blank page as its caption and Reload, nothing more", async () => {
    vi.useFakeTimers();
    const { frame } = framed(async () => ({ html: "", by: { kind: "cx" } }));
    frame.show("Blank", { kind: "cx" });
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    from(one, { cx: "shown" });
    from(one, { cx: "size", height: 0 });
    vi.advanceTimersByTime(FAILED_AFTER_MS);
    expect([note(), one.style.height, byLine(), document.querySelector<HTMLElement>(".frame-reload")!.hidden]).toEqual([undefined, "0px", "cx | Blank/page.html", false]);
  });

  it("tells the page who looks and who shares its board with the page, and again when the app reads them anew", async () => {
    let who: Who = { people: [] };
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: vi.fn(async () => ({ html: "<p>a</p>", by: { kind: "cx" as const } })), say, who: () => who });
    document.body.append(frame.element);
    frame.show("待办", { kind: "cx" });
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    await vi.waitFor(() => { expect(posted(one).find(([sent]) => (sent as { cx?: string }).cx === "page")?.[0]).toMatchObject({ context: { people: [] } }); });
    who = { person: "acct-b", people: [{ person: "acct-a", name: "Wang Wei", letter: "W" }, { person: "acct-b", name: "李娜", letter: "李" }] };
    frame.told();
    expect(posted(one).at(-1)?.[0]).toMatchObject({ cx: "context", context: who });
  });

  it("tells a page of the words cx works on that its own tab or one it reaches sent, and of another plugin's only that cx is at something else", async () => {
    const reads: Readonly<Record<string, BoardPageRead>> = {
      "Buy Box": { html: "<p>a</p>", by: { kind: "third", name: "guard" }, reaches: ["Inbox"] },
      Restock: { html: "<p>b</p>", by: { kind: "third", name: "restock" } },
    };
    let work: Who["work"] = [{ tab: "Buy Box", card: "floor.md" }, { tab: "Inbox", card: "secret.md" }];
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async (tab) => reads[tab]!, say, who: () => ({ people: [], ...(work === undefined ? {} : { work }) }) });
    document.body.append(frame.element);
    const told = async (tab: string): Promise<{ readonly work?: unknown }> => {
      frame.show(tab, reads[tab]!.by);
      await settle();
      const one = shownFrame()!;
      from(one, { cx: "ready" });
      return vi.waitFor(() => { const context = posted(one).map(([sent]) => (sent as { context?: { work?: unknown } }).context).filter((sent) => sent !== undefined).at(-1); expect(context).toBeDefined(); return context!; });
    };
    expect((await told("Buy Box")).work).toEqual([{ tab: "Buy Box", card: "floor.md" }, { tab: "Inbox", card: "secret.md" }]);
    const other = await told("Restock");
    expect(other.work).toEqual([]);
    expect(JSON.stringify(other)).not.toMatch(/Buy Box|Inbox|floor|secret/);
    work = undefined;
    frame.told();
    expect("work" in await told("Restock")).toBe(false);
    frame.element.remove();
  });

  it("tells the page whether the chat would retry, by the chat's rule, and again when it turns; a frame given no rule tells nothing", async () => {
    let may = false;
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: vi.fn(async () => ({ html: "<p>a</p>", by: { kind: "cx" as const } })), say, again: () => may });
    document.body.append(frame.element);
    frame.show("收件箱", { kind: "cx" });
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    await vi.waitFor(() => { expect(posted(one).find(([sent]) => (sent as { cx?: string }).cx === "page")?.[0]).toMatchObject({ context: { again: false } }); });
    may = true;
    frame.told();
    expect(posted(one).at(-1)?.[0]).toMatchObject({ cx: "context", context: { again: true } });
    frame.element.remove();
    const { frame: plain } = framed(async () => ({ html: "<p>a</p>", by: { kind: "cx" } }));
    plain.show("收件箱", { kind: "cx" });
    await settle();
    const other = shownFrame()!;
    from(other, { cx: "ready" });
    await vi.waitFor(() => { expect(posted(other).some(([sent]) => (sent as { cx?: string }).cx === "page")).toBe(true); });
    expect(posted(other).every(([sent]) => !("again" in ((sent as { context?: object }).context ?? {})))).toBe(true);
  });

  it("tells the page the theme and the language again when they change, out of sight too, and nothing once it is let go", async () => {
    const { frame } = framed(async () => ({ html: "<p>a</p>", by: { kind: "cx" } }));
    frame.show("Helpers", { kind: "cx" });
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    document.documentElement.dataset["theme"] = "dark";
    await vi.waitFor(() => { expect(posted(one).at(-1)?.[0]).toMatchObject({ cx: "context", context: { theme: "dark" } }); });
    // Hidden, the page lives on out of sight, and is told still.
    frame.hide();
    document.documentElement.dataset["theme"] = "light";
    await vi.waitFor(() => { expect(posted(one).at(-1)?.[0]).toMatchObject({ cx: "context", context: { theme: "light" } }); });
    expect([one.isConnected, one.hidden, shownFrame(), frame.element.hidden]).toEqual([true, true, null, true]);
    // A tab that no longer holds a page lets its page go: nothing is told it, and nothing it says is heard.
    const told = posted(one).length;
    frame.keep(new Map());
    document.documentElement.dataset["theme"] = "dark";
    from(one, { cx: "size", height: 99 });
    await settle();
    expect([posted(one).length, one.isConnected, frame.living, one.style.height]).toEqual([told, false, [], ""]);
  });
});

describe("a page's frame, named", () => {
  it("keeps the frame titled by the tab's name through every caption, and in the language the name is asked in", () => {
    let language: "zh" | "en" = "en";
    const names: Readonly<Record<string, { zh: string; en: string }>> = { Restock: { zh: "补货清单", en: "Restock list" } };
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async () => ({ html: "<p>x</p>", by: { kind: "third", name: "example-restock" } }), say, name: (tab) => names[tab]?.[language] ?? tab });
    document.body.append(frame.element);
    frame.show("Restock", { kind: "third", name: "example-restock" });
    const titles = (): string[] => [...document.querySelectorAll<HTMLIFrameElement>("iframe.frame-page")].map((one) => one.title);
    expect(titles()).toEqual(["Restock list"]);
    // Another page shown captions every living frame again; a page with no name is titled by its folder.
    frame.show("Notes", { kind: "cx" });
    expect(titles().sort()).toEqual(["Notes", "Restock list"]);
    language = "zh";
    frame.show("Restock", { kind: "third", name: "example-restock" });
    expect(titles().sort()).toEqual(["Notes", "补货清单"]);
  });
});

describe("a tab that holds a page, on the board", () => {
  const card = (file: string): BoardEntry => ({ file, place: "todo", modified: 1, readable: false, title: file, body: "" });
  function board(options: { readonly frame?: boolean; readonly pages?: BoardRead["pages"]; readonly off?: () => Off | undefined; readonly failPage?: boolean | (() => boolean) } = {}) {
    const backend = {
      board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => ({
        shown: true, tab: tab ?? TASKS_TAB, tabs: ["Helpers", "Reports", TASKS_TAB].sort(), entries: [card(`${tab ?? TASKS_TAB}.md`)],
        pages: options.pages ?? [{ tab: "Helpers", by: { kind: "cx" } }],
      })),
    };
    const read = vi.fn(async (): Promise<BoardPageRead> => { if (options.failPage === true || (typeof options.failPage === "function" && options.failPage())) throw new Error("box_not_running"); return { html: "<p>page</p>", by: { kind: "cx" } }; });
    const view = new BoardView({ backend, say, now: () => 1, time: String, clock: String, day: String, changed: () => {}, ...(options.frame === false ? {} : { frame: { origin: PAGES, appOrigin: APP, read } }),
      ...(options.off === undefined ? {} : { computer: { off: options.off, wake: () => {}, help: "mailto:help@example.com", floor: () => [] } }) }, () => "en");
    document.body.append(view.head, view.page);
    return { view, read };
  }
  const pane = (id: string): boolean => !document.querySelector<HTMLElement>(`#${id}`)!.hidden;

  it("keeps a page that lives drawn under the glass while cx's computer is off, out of reach and not loaded again, and shows it clear once it is on", async () => {
    const computer = { off: undefined as Off | undefined };
    const { view, read } = board({ off: () => computer.off });
    await view.read();
    view.showTab("Helpers");
    const page = shownFrame()!;
    const loads = read.mock.calls.length;
    computer.off = "off";
    view.draw();
    const frame = document.querySelector<HTMLElement>("#board-frame")!;
    expect([pane("board-frame"), frame.inert, frame.getAttribute("aria-hidden"), document.querySelector(".board-body")!.classList.contains("under-glass"), shownFrame()]).toEqual([true, true, "true", true, page]);
    computer.off = undefined;
    view.draw();
    expect([pane("board-frame"), frame.inert, frame.hasAttribute("aria-hidden"), shownFrame(), read.mock.calls.length]).toEqual([true, false, false, page, loads]);
  });

  it.each([["long after it failed", FAILED_AFTER_MS * 4], ["between its last refusal and its failure", FAILED_AFTER_MS - 500]])("reads a page that did not load while cx's computer was off once more as it comes on, %s, and not at the board's reads after", async (_when, wait) => {
    vi.useFakeTimers();
    const computer = { off: "off" as Off | undefined };
    const { view, read } = board({ off: () => computer.off, failPage: () => computer.off !== undefined });
    await view.read();
    view.showTab("Helpers");
    await vi.advanceTimersByTimeAsync(wait);
    const asked = read.mock.calls.length;
    computer.off = undefined;
    view.draw();
    await settle();
    expect([asked, note(), read.mock.calls.length, shownFrame() !== null]).toEqual([8, undefined, asked + 1, true]);
    from(shownFrame(), { cx: "ready" });
    from(shownFrame(), { cx: "shown" });
    await view.read();
    view.draw();
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    expect([note(), read.mock.calls.length]).toEqual([undefined, asked + 1]);
  });

  it("lays the board's shape under the glass for a page that did not come, as on a cold open with the computer off", async () => {
    const { view } = board({ off: () => "off", failPage: true });
    await view.read();
    view.showTab("Helpers");
    await settle();
    const place = document.querySelector<HTMLElement>(".board-off")!;
    expect([pane("board-frame"), document.querySelector(".board-body")!.classList.contains("under-glass"), place.classList.contains("glass"), place.querySelector<HTMLElement>(".off-shape")!.hidden]).toEqual([false, false, true, false]);
  });

  it("draws the page in place of the tab's cards, keeps it out of sight on a tab switch, and draws a tab without one as its cards", async () => {
    const { view, read } = board();
    await view.read();
    view.showTab("Helpers");
    expect([pane("board-frame"), pane("board-pending"), document.querySelector(".board-body")!.classList.contains("framed"), shownFrame() !== null]).toEqual([true, false, true, true]);
    expect([document.querySelector("#board-frame")!.getAttribute("aria-labelledby"), document.querySelector<HTMLElement>(".board-tab[aria-selected='true']")!.getAttribute("aria-controls")]).toEqual([document.querySelector<HTMLElement>(".board-tab[aria-selected='true']")!.id, "board-frame"]);
    view.showTab("Reports");
    expect([pane("board-frame"), pane("board-pending"), shownFrame(), document.querySelector(".board-body")!.classList.contains("framed")]).toEqual([false, true, null, false]);
    view.showTab(TASKS_TAB);
    expect([pane("board-frame"), pane("board-pending"), [...document.querySelectorAll<HTMLElement>("#board-pending .board-entry")].map((one) => one.dataset["file"])]).toEqual([false, true, [`${TASKS_TAB}.md`]]);
    // The page was loaded once, out of sight, when the read said its tab holds one; shown again, or read again, it stands as it is.
    view.showTab("Helpers");
    const one = shownFrame();
    await view.read();
    expect([shownFrame(), read.mock.calls.length]).toEqual([one, 1]);
  });

  it("draws 待办 as its page where it holds one, and every tab as its cards where no second site is named", async () => {
    const without = board({ pages: [{ tab: "Helpers", by: { kind: "cx" } }, { tab: TASKS_TAB, by: { kind: "ours", name: "cx-board-tasks", package: "@comchatx/cx-board-tasks" } }] });
    await without.view.read();
    without.view.showTab(TASKS_TAB);
    expect([pane("board-frame"), pane("board-pending")]).toEqual([true, false]);
    document.body.replaceChildren();
    const plain = board({ frame: false });
    await plain.view.read();
    plain.view.showTab("Helpers");
    expect([document.querySelector("#board-frame"), pane("board-pending"), [...document.querySelectorAll<HTMLElement>("#board-pending .board-entry")].map((one) => one.dataset["file"])]).toEqual([null, true, ["Helpers.md"]]);
  });
});

describe("what a page asks of the board", () => {
  const asks = () => ({
    draft: vi.fn(), send: vi.fn((): "sent" | "drafted" => "sent"), count: vi.fn(), show: vi.fn(), pressed: vi.fn(),
    files: vi.fn(async () => [{ file: "a.json", modified: 2, size: 3 }]),
    read: vi.fn(async () => "结果"),
    write: vi.fn(async (_tab: string, _file: string, words: string, _at?: number) => ({ modified: 5, size: words.length })),
    save: vi.fn(async (): Promise<"saved"> => "saved"),
    command: vi.fn(async (_tab: string, _by: string, _name: string, _text: string): Promise<void> => undefined),
  });
  async function asking<A extends Omit<ReturnType<typeof asks>, "draft"> = ReturnType<typeof asks>>(page = "Restock", made: Pick<BoardPageRead, "by" | "reaches" | "opened"> = { by: { kind: "third", name: "example-restock" } }, given?: A) {
    const answered = given ?? asks();
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async () => ({ html: "<p>page</p>", ...made }), say, asks: answered, names: () => new FileNames([{ path: "reports/w46.md", tree: "board/acct-1/reports/w46.md", modified: 1 }]) });
    document.body.append(frame.element);
    frame.show(page, undefined);
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    const ask = async (id: number, data: Record<string, unknown>) => { from(one, { cx: "ask", id, ...data }); await settle(); return posted(one).find(([sent]) => (sent as { cx?: string; id?: number }).cx === "answer" && (sent as { id: number }).id === id); };
    return { frame, one, asks: answered, ask };
  }

  it("holds a card's answer for as long as its page asks, and takes it back; refused with no card or past the bound", async () => {
    const holding = { ...asks(), hold: vi.fn(async (): Promise<"held" | "sent" | "drafted"> => "held"), unsend: vi.fn(async () => true) };
    const { ask } = await asking("Restock", undefined, holding);
    expect((await ask(1, { verb: "send", text: "Yes", card: "a.md", hold: 10_000 }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: "held" });
    expect((await ask(2, { verb: "unsend", card: "a.md" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true, value: true });
    expect([holding.hold.mock.calls, holding.unsend.mock.calls, holding.send.mock.calls]).toEqual([[["Restock", "Yes", "a.md", 10_000]], [["Restock", "a.md"]], []]);
    for (const [at, data] of [{ hold: 10_000 }, { card: "a.md", hold: 30_001 }, { card: "a.md", hold: 0 }].entries()) expect((await ask(3 + at, { verb: "send", text: "Yes", ...data }))?.[0]).toMatchObject({ ok: false, reason: "malformed" });
  });

  it("sends an answer at once where the board can hold none, and has none to take back", async () => {
    const plain = await asking();
    expect((await plain.ask(1, { verb: "send", text: "Yes", card: "a.md", hold: 10_000 }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: "sent" });
    expect((await plain.ask(2, { verb: "unsend", card: "a.md" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true, value: false });
  });

  it("answers each ask by its id, to the second site alone, for the tab whose page asks", async () => {
    const { asks: answered, ask } = await asking();
    expect(await ask(1, { verb: "draft", text: "停止后台任务“补货”。" })).toEqual([{ cx: "answer", id: 1, ok: true, value: "drafted" }, PAGES]);
    expect(answered.draft).toHaveBeenCalledWith("Restock", "停止后台任务“补货”。");
    expect((await ask(2, { verb: "send", text: "按我的回答继续" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true, value: "sent" });
    expect(answered.send).toHaveBeenCalledWith("Restock", "按我的回答继续", undefined);
    expect((await ask(3, { verb: "list" }))?.[0]).toEqual({ cx: "answer", id: 3, ok: true, value: [{ file: "a.json", modified: 2, size: 3 }] });
    expect((await ask(4, { verb: "read", file: "out/result.txt" }))?.[0]).toEqual({ cx: "answer", id: 4, ok: true, value: "结果" });
    expect(answered.read).toHaveBeenCalledWith("Restock", "out/result.txt");
    expect((await ask(5, { verb: "write", file: "ask.json", text: "{}" }))?.[0]).toEqual({ cx: "answer", id: 5, ok: true, value: { file: "ask.json", modified: 5, size: 2 } });
    // A write over the time the page read is handed on with it; refused `moved`, the page is answered the file as it is now.
    await ask(51, { verb: "write", file: "ask.json", text: "{}", at: 4.5 });
    expect(answered.write).toHaveBeenLastCalledWith("Restock", "ask.json", "{}", 4.5);
    answered.write.mockRejectedValueOnce(new BoardRefused("moved", undefined, { modified: 9, text: "cx 改过" }));
    expect((await ask(52, { verb: "write", file: "ask.json", text: "{}", at: 4.5 }))?.[0]).toEqual({ cx: "answer", id: 52, ok: false, value: { modified: 9, text: "cx 改过" }, reason: "moved" });
    expect((await ask(53, { verb: "write", file: "ask.json", text: "{}", at: -1 }))?.[0]).toMatchObject({ cx: "answer", id: 53, ok: false });
    expect((await ask(6, { verb: "count", n: 6, words: " 6 条待处理 " }))?.[0]).toEqual({ cx: "answer", id: 6, ok: true });
    expect(answered.count).toHaveBeenCalledWith("Restock", 6, "6 条待处理");
    await ask(7, { verb: "count", n: 0 });
    expect(answered.count).toHaveBeenLastCalledWith("Restock", 0, undefined);
    expect((await ask(8, { verb: "show", name: "新的补货建议" }))?.[0]).toEqual({ cx: "answer", id: 8, ok: true });
    expect(answered.show).toHaveBeenCalledWith("Restock", "新的补货建议");
  });

  it("answers a page's rows from the board's read, at most twenty a part, after the file it names, and refuses a malformed one", async () => {
    const { asks: answered, ask } = await asking();
    const rows = vi.fn(async (_tab: string, _after: string | undefined, _n: number) => ({ rows: [{ file: "a.md", modified: 2, text: "# A" }], next: "3:a.md" }));
    Object.assign(answered, { rows });
    expect((await ask(1, { verb: "rows" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: { rows: [{ file: "a.md", modified: 2, text: "# A" }], next: "3:a.md" } });
    await ask(2, { verb: "rows", after: "3:a.md", n: 500 });
    await ask(3, { verb: "rows", n: 5 });
    expect(rows.mock.calls).toEqual([["Restock", undefined, 20], ["Restock", "3:a.md", 20], ["Restock", undefined, 5]]);
    for (const [at, data] of [{ verb: "rows", after: "../b.md" }, { verb: "rows", after: "3:../b.md" }, { verb: "rows", after: "a.md" }].entries()) expect((await ask(10 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "malformed" });
  });

  it("answers the files a page names from one request, at most twenty, each by its path inside the tab, and refuses any other plainly", async () => {
    const { asks: answered, ask } = await asking();
    const rows = vi.fn(async (_tab: string, _after: string | undefined, _n: number, files?: readonly string[]) => ({ rows: (files ?? []).slice(0, 1).map((file) => ({ file, modified: 2, text: "# A" })) }));
    Object.assign(answered, { rows });
    const twenty = Array.from({ length: 20 }, (_, n) => `done/${n}.md`);
    expect((await ask(1, { verb: "rows", files: twenty }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: { rows: [{ file: "done/0.md", modified: 2, text: "# A" }] } });
    expect(rows.mock.calls).toEqual([["Restock", undefined, 20, twenty]]);
    expect((await ask(2, { verb: "rows", files: [...twenty, "one-more.md"] }))?.[0]).toEqual({ cx: "answer", id: 2, ok: false, reason: "too_many" });
    for (const [at, data] of [{ files: [] }, { files: "a.md" }, { files: ["a.md", "../b.md"] }, { files: ["a.md", 3] }, { files: ["a.md"], n: 5 }, { files: ["a.md"], after: "3:a.md" }].entries()) expect((await ask(10 + at, { verb: "rows", ...data }))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "malformed" });
    expect(rows).toHaveBeenCalledTimes(1);
    // The computer off is said once; until the board's next word a page that asks again sends nothing out.
    rows.mockRejectedValueOnce(new BoardRefused("box_not_running"));
    for (const id of [20, 21]) expect((await ask(id, { verb: "rows", files: ["a.md"] }))?.[0]).toEqual({ cx: "answer", id, ok: false, reason: "box_not_running" });
    expect(rows).toHaveBeenCalledTimes(2);
  });

  it("answers a page's model card with what was chosen, as a press; put away unchanged it is an answer and no press", async () => {
    const { asks: answered, ask } = await asking();
    expect((await ask(1, { verb: "modelCard", text: "{}" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: false, reason: "unavailable" });
    const modelCard = vi.fn(async (_frame: HTMLElement, _facts: string): Promise<unknown> => ({ model: "anthropic/one" }));
    Object.assign(answered, { modelCard });
    expect((await ask(2, { verb: "modelCard", text: '{"name":"A"}' }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true, value: { model: "anthropic/one" }, pressed: true });
    expect(modelCard).toHaveBeenCalledWith(shownFrame(), '{"name":"A"}');
    modelCard.mockResolvedValueOnce({});
    expect((await ask(3, { verb: "modelCard", text: "{}" }))?.[0]).toEqual({ cx: "answer", id: 3, ok: true, value: {}, pressed: true });
    modelCard.mockResolvedValueOnce(undefined);
    expect((await ask(4, { verb: "modelCard", text: "{}" }))?.[0]).toEqual({ cx: "answer", id: 4, ok: true });
  });

  it("tells a page drawn for one file of its tab which file, with the page and again with each context", async () => {
    const opened = { path: "board/acct-1/待办/a.md", name: "a.md", size: 3, modified: 4, text: "# A", tab: "待办", file: "a.md" };
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async () => ({ html: "<p>inbox</p>", by: { kind: "ours", name: "cx-board-tasks", package: "@comchatx/cx-board-tasks" }, opened }), say, asks: asks() });
    document.body.append(frame.element);
    frame.show("file:board/acct-1/待办/a.md", undefined);
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    frame.told();
    const contexts = posted(one).map(([sent]) => sent as { cx: string; context?: { opened?: unknown } }).filter((sent) => sent.context !== undefined);
    expect(contexts.map((sent) => [sent.cx, sent.context!.opened])).toEqual([["page", { tab: "待办", file: "a.md" }], ["context", { tab: "待办", file: "a.md" }]]);
  });

  it("reads one named file of another tab of the board at a press, and shows another tab at a card, but writes, lists and reaches no other tab nor another person's board", async () => {
    const { asks: answered, ask } = await asking();
    const card = vi.fn();
    Object.assign(answered, { card });
    expect((await ask(1, { verb: "read", tab: "待办", file: "listings/B0C1.md", pressed: true }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: "结果" });
    expect(answered.read).toHaveBeenCalledWith("待办", "listings/B0C1.md");
    expect((await ask(2, { verb: "show", tab: "待办", file: "listings/B0C1.md" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true });
    expect(card).toHaveBeenCalledWith("待办", "listings/B0C1.md");
    // A write or a list of a tab the page does not reach is refused, and a read of one with no press.
    for (const [at, data] of [{ verb: "write", tab: "待办", file: "listings/B0C1.md", text: "x" }, { verb: "list", tab: "待办" }, { verb: "rows", tab: "待办" }, { verb: "rows", tab: "待办", files: ["a.md"] }, { verb: "read", tab: "待办", file: "a.md" }, { verb: "read", tab: "待办", file: "a.md", pressed: false }].entries()) {
      expect((await ask(30 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 30 + at, ok: false, reason: data.verb === "read" ? "no_press" : "no_reach" });
    }
    // No other ask names another tab; nor does a tab out of the board, as another person's is.
    for (const [at, data] of [
      { verb: "count", tab: "待办", n: 1 }, { verb: "save", tab: "待办", file: "a.md" }, { verb: "open", tab: "待办", file: "a.md" },
      { verb: "read", tab: "../acct-2/待办", file: "a.md" }, { verb: "read", tab: ".pi", file: "a.md" }, { verb: "read", tab: "待办" }, { verb: "read", tab: 3, file: "a.md" },
      { verb: "show", tab: "待办" }, { verb: "show", tab: "acct-2/待办", file: "a.md" },
    ].entries()) expect((await ask(10 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "malformed" });
    expect([answered.write, answered.files, answered.count].map((one) => one.mock.calls.length)).toEqual([0, 0, 0]);
    expect([answered.read.mock.calls.length, card.mock.calls.length]).toEqual([1, 1]);
  });

  it("lets a page list, read and write a tab it reaches, the reach the platform named with the page, and tells the page the tabs it reaches", async () => {
    const { one, asks: answered, ask } = await asking("Buy Box", { by: { kind: "ours", name: "cx-featured-offer", package: "@comchatx/cx-featured-offer" }, reaches: ["帮手", "后台任务"] });
    const quote = vi.fn();
    Object.assign(answered, { quote });
    const told = posted(one).map(([sent]) => sent as { cx: string; context?: { reaches?: unknown } }).find((sent) => sent.cx === "page");
    expect(told?.context?.reaches).toEqual(["帮手", "后台任务"]);
    expect((await ask(1, { verb: "list", tab: "帮手" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: [{ file: "a.json", modified: 2, size: 3 }] });
    expect(answered.files).toHaveBeenLastCalledWith("帮手");
    const rows = vi.fn(async (): Promise<{ rows: [] }> => ({ rows: [] }));
    Object.assign(answered, { rows });
    await ask(40, { verb: "rows", tab: "帮手", files: ["jobs/a.md"] });
    await ask(41, { verb: "rows", tab: "帮手", n: 5 });
    expect(rows.mock.calls).toEqual([["帮手", undefined, 20, ["jobs/a.md"]], ["帮手", undefined, 5]]);
    expect((await ask(2, { verb: "read", tab: "后台任务", file: "jobs/a.md" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true, value: "结果" });
    expect(answered.read).toHaveBeenLastCalledWith("后台任务", "jobs/a.md");
    expect((await ask(3, { verb: "write", tab: "帮手", file: "jobs/a.md", text: "x" }))?.[0]).toEqual({ cx: "answer", id: 3, ok: true, value: { file: "jobs/a.md", modified: 5, size: 1 } });
    expect(answered.write).toHaveBeenLastCalledWith("帮手", "jobs/a.md", "x");
    // A tab it does not reach stays as for any page; its own tab stays its own.
    expect((await ask(4, { verb: "list", tab: "定时任务" }))?.[0]).toEqual({ cx: "answer", id: 4, ok: false, reason: "no_reach" });
    expect((await ask(5, { verb: "list" }))?.[0]).toMatchObject({ ok: true });
    expect(answered.files).toHaveBeenLastCalledWith("Buy Box");
    // A send or a quote names one of its cards as the page names its own: its message and its quote come from that tab's card.
    expect((await ask(6, { verb: "send", text: "看一下这个帮手", tab: "帮手", card: "jobs/a.md" }))?.[0]).toEqual({ cx: "answer", id: 6, ok: true, value: "sent" });
    expect(answered.send).toHaveBeenLastCalledWith("帮手", "看一下这个帮手", "jobs/a.md");
    expect((await ask(7, { verb: "quote", text: "补货 200 件", tab: "帮手", card: "jobs/a.md", title: "补货" }))?.[0]).toEqual({ cx: "answer", id: 7, ok: true, value: "quoted" });
    expect(quote).toHaveBeenLastCalledWith("帮手", { text: "补货 200 件", card: "jobs/a.md", title: "补货", whole: false });
    for (const [at, data] of [{ verb: "send", text: "x", tab: "定时任务", card: "a.md" }, { verb: "quote", text: "x", tab: "定时任务", card: "a.md" }].entries()) {
      expect((await ask(20 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 20 + at, ok: false, reason: "no_reach" });
    }
    for (const [at, data] of [{ verb: "send", text: "x", tab: "帮手" }, { verb: "quote", text: "x", tab: "帮手" }, { verb: "open", tab: "帮手", file: "a.md" }].entries()) {
      expect((await ask(25 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 25 + at, ok: false, reason: "malformed" });
    }
    // Nothing but a list, a read and a write names a tab it reaches, besides a send's or a quote's card.
    for (const [at, data] of [{ verb: "count", tab: "帮手", n: 1 }, { verb: "save", tab: "帮手", file: "a.md" }, { verb: "open", tab: "帮手", file: "a.md" }, { verb: "write", tab: "帮手", text: "x" }].entries()) {
      expect((await ask(10 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "malformed" });
    }
  });

  it("tells every page that saw the wait of its refusal before the wait disappears, and no other page", async () => {
    const by = { kind: "third", name: "inbox" } as const;
    const answer = { tab: "Inbox", card: "a.md", words: "Restock", until: 10_000 };
    let held = [answer];
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, say, who: () => ({ people: [], held }),
      read: async (tab) => ({ html: "<p>page</p>", by, reaches: tab === "List" ? ["Inbox"] : [],
        ...(tab === "~card" ? { opened: { path: "board/acct-1/a.md", name: "a.md", size: 1, modified: 1, tab: "Inbox", file: "a.md" } } : {}) }) });
    document.body.append(frame.element);
    const pages: HTMLIFrameElement[] = [];
    for (const tab of ["Inbox", "List", "~card", "Other"]) {
      frame.show(tab, by); await settle();
      const one = shownFrame()!; pages.push(one);
      from(one, { cx: "ready" }); await settle(); from(one, { cx: "shown" });
    }
    frame.told();
    frame.refused("Inbox", "a.md");
    held = [];
    frame.told();
    for (const [at, one] of pages.entries()) {
      const events = posted(one).map(([data]) => data as { cx: string; context?: { held: unknown[] } })
        .filter(({ cx }) => cx === "context" || cx === "refused").map((one) => one.context?.held ?? one);
      expect(events.slice(at === 3 ? -2 : -3)).toEqual(at === 3 ? [[], []] : [[answer], { cx: "refused", tab: "Inbox", card: "a.md" }, []]);
    }
    frame.element.remove();
  });

  it("tells the one page whose press put the words in the message box that they went, so its words are in the card, and the tab's own page once that one is gone or loaded again", async () => {
    const reads: Readonly<Record<string, BoardPageRead>> = {
      "Buy Box": { html: "<p>a</p>", by: { kind: "third", name: "guard" }, reaches: ["Inbox"] },
      Inbox: { html: "<p>b</p>", by: { kind: "third", name: "inbox" } },
    };
    const answered = { ...asks(), send: vi.fn((): "sent" | "drafted" => "drafted") };
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async (tab) => reads[tab]!, say, asks: answered });
    document.body.append(frame.element);
    const open = async (tab: string): Promise<HTMLIFrameElement> => { frame.show(tab, reads[tab]!.by); await settle(); const one = shownFrame()!; from(one, { cx: "ready" }); await settle(); from(one, { cx: "shown" }); return one; };
    const heard = (one: HTMLIFrameElement): readonly unknown[] => posted(one).map(([sent]) => sent).filter((sent) => (sent as { cx?: string }).cx === "sent");
    const inbox = await open("Inbox"), guard = await open("Buy Box");
    const press = async (id: number): Promise<void> => { from(guard, { cx: "ask", id, verb: "send", text: "降到 19.99", tab: "Inbox", card: "floor.md" }); await settle(); };
    await press(1);
    frame.sent("Inbox", "floor.md");
    // Each page that hears it marks the card: the one pressed with the seller's words, the Inbox, which kept none, without.
    let id = 10;
    for (const [one, words] of [[guard, "answered: 降到 19.99"], [inbox, "answered"]] as const) for (const _ of heard(one)) from(one, { cx: "ask", id: id++, verb: "write", ...(one === guard ? { tab: "Inbox" } : {}), file: "floor.md", text: words });
    await settle();
    expect(heard(guard)).toEqual([{ cx: "sent", tab: "Inbox", card: "floor.md" }]);
    expect(answered.write.mock.calls.map((call) => call.slice(0, 3))).toEqual([["Inbox", "floor.md", "answered: 降到 19.99"]]);
    // Told once: a later send of the box, not from that press, is the Inbox's.
    frame.sent("Inbox", "floor.md");
    expect([heard(guard).length, heard(inbox)]).toEqual([1, [{ cx: "sent", card: "floor.md" }]]);
    // Another card's words are not the pressed page's.
    await press(2);
    frame.sent("Inbox", "other.md");
    expect([heard(guard).length, heard(inbox).length]).toEqual([1, 2]);
    // Words that went at the press were never in the box.
    answered.send.mockReturnValueOnce("sent");
    await press(3);
    frame.sent("Inbox", "floor.md");
    expect([heard(guard).length, heard(inbox).length]).toEqual([1, 3]);
    await press(4);
    frame.renew(["Buy Box"]);
    await settle();
    frame.sent("Inbox", "floor.md");
    expect([heard(guard).length, heard(inbox).length]).toEqual([1, 4]);
    frame.element.remove();
  });

  it("tells the tab's own page, not the card's open file beside it, of words no living page put in the message box, and the open file while that page is not drawn yet or is gone", async () => {
    const reads: Readonly<Record<string, BoardPageRead>> = {
      Inbox: { html: "<p>a</p>", by: { kind: "third", name: "inbox" } },
      "~other": { html: "<p>b</p>", by: { kind: "third", name: "inbox" }, opened: { path: "board/acct-1/other.md", name: "other.md", size: 1, modified: 1, tab: "Inbox", file: "other.md" } },
      "~floor": { html: "<p>c</p>", by: { kind: "third", name: "inbox" }, opened: { path: "board/acct-1/floor.md", name: "floor.md", size: 1, modified: 1, tab: "Inbox", file: "floor.md" } },
    };
    let arrive!: () => void;
    const late = new Promise<void>((done) => { arrive = done; });
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async (tab) => { if (tab === "Inbox") await late; return reads[tab]!; }, say });
    document.body.append(frame.element);
    const frames: HTMLIFrameElement[] = [];
    // The open files stand first, so the order they were opened in decides nothing.
    for (const tab of ["~other", "~floor", "Inbox"]) { frame.show(tab, reads[tab]!.by); await settle(); const one = shownFrame()!; frames.push(one); from(one, { cx: "ready" }); await settle(); if (tab !== "Inbox") from(one, { cx: "shown" }); }
    const heard = (): readonly number[] => frames.map((one) => posted(one).filter(([sent]) => (sent as { cx?: string }).cx === "sent").length);
    // The Inbox's frame is ready, its page still being read: nobody in it would hear.
    frame.sent("Inbox", "floor.md");
    expect(heard()).toEqual([0, 1, 0]);
    arrive();
    await settle();
    from(frames[2]!, { cx: "shown" });
    frame.sent("Inbox", "floor.md");
    expect(heard()).toEqual([0, 1, 1]);
    frame.keep(new Map(["~other", "~floor"].map((tab) => [tab, reads[tab]!.by] as const)));
    frame.sent("Inbox", "floor.md");
    expect(heard().slice(0, 2)).toEqual([0, 2]);
    frame.element.remove();
  });

  it("gives a page cx wrote the reach its read named, and a viewer none", async () => {
    const cx = await asking("Notes", { by: { kind: "cx" }, reaches: ["帮手"] });
    expect(posted(cx.one).map(([sent]) => sent as { cx: string; context?: { reaches?: unknown } }).find((sent) => sent.cx === "page")?.context?.reaches).toEqual(["帮手"]);
    expect((await cx.ask(1, { verb: "list", tab: "帮手" }))?.[0]).toMatchObject({ cx: "answer", id: 1, ok: true });
    expect((await cx.ask(2, { verb: "read", tab: "收件箱", file: "a.md" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: false, reason: "no_press" });
    cx.frame.element.remove();
    const viewer = await asking("~md", { by: { kind: "ours", name: "cx-viewer", package: "@comchatx/cx-viewer" }, reaches: ["帮手"], opened: { path: "board/acct-1/a.md", name: "a.md", size: 1, modified: 1, text: "a" } });
    for (const [at, data] of [{ verb: "list", tab: "帮手" }, { verb: "read", tab: "帮手", file: "a.md", pressed: true }, { verb: "write", tab: "帮手", file: "a.md", text: "x" }].entries()) {
      expect((await viewer.ask(10 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "no_tab" });
    }
    expect([viewer.asks.files.mock.calls.length, viewer.asks.read.mock.calls.length, viewer.asks.write.mock.calls.length]).toEqual([0, 0, 0]);
  });

  it("tells a page of each change in a tab it reaches, with that tab, and of its own as before, and nothing of a tab it does not reach", async () => {
    const { frame, one } = await asking("Buy Box", { by: { kind: "ours", name: "cx-featured-offer", package: "@comchatx/cx-featured-offer" }, reaches: ["帮手"] });
    frame.files([{ tab: "Buy Box", file: "a.md", modified: 1 }, { tab: "帮手", file: "jobs/b.md", modified: 2 }, { tab: "后台任务", file: "c.md", modified: 3 }]);
    expect(posted(one).map(([sent]) => sent).filter((sent) => (sent as { cx: string }).cx === "files")).toEqual([{ cx: "files", files: [{ file: "a.md", modified: 1 }, { tab: "帮手", file: "jobs/b.md", modified: 2 }] }]);
    frame.files([{ tab: "后台任务", file: "c.md", modified: 4 }]);
    expect(posted(one).filter(([sent]) => (sent as { cx: string }).cx === "files").length).toBe(1);
  });

  it("refuses a tab shown at a card where the app takes no such ask", async () => {
    const { ask } = await asking();
    expect((await ask(1, { verb: "show", tab: "待办", file: "a.md" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: false, reason: "unavailable" });
  });

  it("quotes a page's words with the card they were in, or the card whole, and tells the page whether a chat stands to take them", async () => {
    const quote = vi.fn();
    const answered = { ...asks(), quote };
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async () => ({ html: "<p>page</p>", by: { kind: "ours", name: "cx-board-tasks", package: "@comchatx/cx-board-tasks" } }), say, asks: answered });
    document.body.append(frame.element);
    frame.show("待办", undefined);
    await settle();
    const one = shownFrame()!;
    from(one, { cx: "ready" });
    await settle();
    expect((posted(one).find(([sent]) => (sent as { cx?: string }).cx === "page")?.[0] as { context: { quote: boolean } }).context.quote).toBe(true);
    const ask = async (id: number, data: Record<string, unknown>) => { from(one, { cx: "ask", id, ...data }); await settle(); return posted(one).find(([sent]) => (sent as { cx?: string; id?: number }).cx === "answer" && (sent as { id: number }).id === id)?.[0]; };
    expect(await ask(1, { verb: "quote", text: "退货率 12%", card: "inbox/returns.md", title: " 退货报告 " })).toEqual({ cx: "answer", id: 1, ok: true, value: "quoted" });
    expect(quote).toHaveBeenLastCalledWith("待办", { text: "退货率 12%", card: "inbox/returns.md", title: "退货报告", whole: false });
    await ask(2, { verb: "quote", text: "退货报告\n\n退货率 12%", card: "inbox/returns.md", title: "退货报告", whole: true });
    expect(quote).toHaveBeenLastCalledWith("待办", { text: "退货报告\n\n退货率 12%", card: "inbox/returns.md", title: "退货报告", whole: true });
    await ask(3, { verb: "quote", text: "竞品的价格" });
    expect(quote).toHaveBeenLastCalledWith("待办", { text: "竞品的价格", whole: false });
    for (const [at, data] of [{ verb: "quote", text: "" }, { verb: "quote", text: "x", card: "../x" }, { verb: "quote", text: "x", title: 3 }, { verb: "quote", text: "x", whole: "yes" }].entries())
      expect(await ask(10 + at, data), JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "malformed" });
    // A quote is not a draft: a long card is quoted whole, its long title with it, as far as the card's own read holds, and no further.
    const long = `${"退货率 12%，比上月高。".repeat(160)}`;
    expect(long.length).toBeGreaterThan(2_000);
    expect(await ask(14, { verb: "quote", text: long, card: "inbox/returns.md", title: "退".repeat(200), whole: true })).toEqual({ cx: "answer", id: 14, ok: true, value: "quoted" });
    expect(quote).toHaveBeenLastCalledWith("待办", { text: long, card: "inbox/returns.md", title: "退".repeat(200), whole: true });
    expect(await ask(15, { verb: "quote", text: "a".repeat(QUOTE_MAX_BYTES - 1), title: "bb" })).toEqual({ cx: "answer", id: 15, ok: false, reason: "too_large" });
    expect(quote).toHaveBeenCalledTimes(4);
    // At no press, the app refuses, and the page hears why.
    quote.mockImplementationOnce(() => { throw new BoardRefused("no_press"); });
    expect(await ask(20, { verb: "quote", text: "x" })).toEqual({ cx: "answer", id: 20, ok: false, reason: "no_press" });
  });

  it("refuses a quote where no chat stands beside the board, and says so in what the page is told", async () => {
    const { one, ask } = await asking();
    expect((posted(one).find(([sent]) => (sent as { cx?: string }).cx === "page")?.[0] as { context: { quote: boolean } }).context.quote).toBe(false);
    expect((await ask(1, { verb: "quote", text: "x" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: false, reason: "unavailable" });
  });

  it("refuses a draft where no message box stands beside the board, and says so in what the page is told", async () => {
    const told = (one: HTMLIFrameElement): { draft?: boolean } => (posted(one).find(([sent]) => (sent as { cx?: string }).cx === "page")?.[0] as { context: { draft?: boolean } }).context;
    expect(told((await asking()).one).draft).toBe(true);
    document.body.replaceChildren();
    const { draft: _, ...windowed } = asks();
    const { one, ask } = await asking("Restock", undefined, windowed);
    expect(told(one).draft).toBe(false);
    expect((await ask(1, { verb: "draft", text: "开始" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: false, reason: "unavailable" });
  });

  it("runs a command its tab's page calls, answered handled, and says why one was refused; a name or words of the wrong shape never leave the frame", async () => {
    const { asks: answered, ask } = await asking();
    expect((await ask(1, { verb: "command", name: "cron", text: "disable 3f2a" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: "handled" });
    expect(answered.command).toHaveBeenCalledWith("Restock", "example-restock", "cron", "disable 3f2a");
    answered.command.mockRejectedValueOnce(new BoardRefused("command_error: Task not found: 3f2a"));
    expect((await ask(2, { verb: "command", name: "cron", text: "run 3f2a" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: false, reason: "command_error: Task not found: 3f2a" });
    for (const [at, data] of [{ verb: "command", name: "/cron", text: "" }, { verb: "command", name: "cron x", text: "" }, { verb: "command", name: "cron" }, { verb: "command", name: "cron", text: "x".repeat(2_001) }].entries()) {
      expect((await ask(10 + at, data))?.[0], JSON.stringify(data).slice(0, 60)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "malformed" });
    }
    expect(answered.command).toHaveBeenCalledTimes(2);
  });

  it("names the member whose pi a command runs on where the page gives one, and never one that is not a board's id", async () => {
    const { asks: answered, ask } = await asking();
    expect((await ask(1, { verb: "command", name: "cron", text: "run 3f2a", person: "acct-a" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true, value: "handled" });
    expect(answered.command).toHaveBeenLastCalledWith("Restock", "example-restock", "cron", "run 3f2a", "acct-a");
    for (const [at, person] of ["../x", "", 1].entries()) expect((await ask(10 + at, { verb: "command", name: "cron", text: "", person }))?.[0]).toMatchObject({ ok: false, reason: "malformed" });
    expect(answered.command).toHaveBeenCalledTimes(1);
  });

  it("asks a command for the maker of the page it has loaded: cx's as cx, a new maker listed loads the page again, and the page loaded says who it is", async () => {
    const answered = asks();
    let by: PageMaker = { kind: "cx" };
    const read = vi.fn(async () => ({ html: `<p>${by.kind}</p>`, by }));
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read, say, asks: answered });
    document.body.append(frame.element);
    frame.show("Restock", by);
    await settle();
    const ask = async (one: HTMLIFrameElement | null, id: number) => { from(one, { cx: "ready" }); from(one, { cx: "ask", id, verb: "command", name: "cron", text: "run" }); await settle(); return posted(one).find(([sent]) => (sent as { id?: number }).id === id)?.[0]; };
    const first = shownFrame();
    expect(await ask(first, 1)).toEqual({ cx: "answer", id: 1, ok: true, value: "handled" });
    expect(answered.command).toHaveBeenLastCalledWith("Restock", "cx", "cron", "run");
    // The tab is a package's now; the box still answers the read with the page it had, so that page asks as what it is.
    frame.keep(new Map([["Restock", { kind: "third", name: "example-restock" } as PageMaker]]));
    await settle();
    expect([read.mock.calls.length, shownFrame() === first]).toEqual([2, false]);
    expect(await ask(shownFrame(), 2)).toEqual({ cx: "answer", id: 2, ok: true, value: "handled" });
    expect(answered.command).toHaveBeenLastCalledWith("Restock", "cx", "cron", "run");
    by = { kind: "third", name: "example-restock" };
    frame.reload();
    await settle();
    expect(await ask(shownFrame(), 3)).toEqual({ cx: "answer", id: 3, ok: true, value: "handled" });
    // Package A's page loaded, package B listed and read: B's page asks as B.
    by = { kind: "ours", name: "cx-schedule", package: "@comchatx/cx-schedule" };
    frame.keep(new Map([["Restock", by]]));
    await settle();
    expect(await ask(shownFrame(), 4)).toEqual({ cx: "answer", id: 4, ok: true, value: "handled" });
    expect(answered.command.mock.calls.map((call) => call[1])).toEqual(["cx", "cx", "example-restock", "@comchatx/cx-schedule"]);
    // The same maker listed again loads nothing.
    frame.keep(new Map([["Restock", by]]));
    await settle();
    expect(read).toHaveBeenCalledTimes(4);
  });

  it("refuses an ask of the wrong shape, says why a refused read or write was refused, and hears no ask from another frame or origin", async () => {
    const { asks: answered, ask, one } = await asking();
    const refusals = [
      { verb: "draft", text: "" }, { verb: "draft", text: "x".repeat(2_001) }, { verb: "send", text: 1 }, { verb: "read", file: "../x" }, { verb: "write", file: ".x", text: "a" },
      { verb: "write", file: "a" }, { verb: "count", n: -1 }, { verb: "count", n: 1.5 }, { verb: "count", n: 100_000 }, { verb: "count", n: 1, words: "x".repeat(81) },
      { verb: "show", name: "" }, { verb: "show", name: 3 }, { verb: "fetch" },
    ];
    for (const [at, data] of refusals.entries()) expect((await ask(100 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 100 + at, ok: false, reason: "malformed" });
    expect([answered.draft, answered.send, answered.read, answered.write, answered.count, answered.show].map((one) => one.mock.calls.length)).toEqual([0, 0, 0, 0, 0, 0]);
    answered.write.mockRejectedValueOnce(new BoardRefused("box_not_running"));
    answered.read.mockRejectedValueOnce(new Error("network"));
    expect([(await ask(200, { verb: "write", file: "a.txt", text: "x" }))?.[0], (await ask(201, { verb: "read", file: "a.txt" }))?.[0]]).toEqual([
      { cx: "answer", id: 200, ok: false, reason: "box_not_running" }, { cx: "answer", id: 201, ok: false, reason: "unreadable" },
    ]);
    const before = posted(one).length;
    from(one, { cx: "ask", id: 300, verb: "draft", text: "x" }, "https://elsewhere.example");
    window.dispatchEvent(new MessageEvent("message", { origin: PAGES, source: window, data: { cx: "ask", id: 301, verb: "draft", text: "x" } }));
    await settle();
    expect([posted(one).length, answered.draft.mock.calls.length]).toEqual([before, 0]);
  });

  it("draws a card's words for a page by the chat's own pipeline, up to a card's bound, and hands the app a file to save by the page's name for it", async () => {
    const { asks: answered, ask } = await asking();
    const words = "**Restock** by Friday:\n\n- 200 kettles\n\n| SKU | Units |\n|---|---|\n| B01 | 3 |\n\n[Report](https://example.com/r) <b>raw</b>";
    expect(await ask(1, { verb: "markdown", text: words })).toEqual([{ cx: "answer", id: 1, ok: true, value: renderMarkdown(words, undefined).innerHTML }, PAGES]);
    const drawn = (await ask(2, { verb: "markdown", text: words }))![0] as { value: string };
    expect(["<strong>Restock</strong>", "<li>200 kettles</li>", '<td style="white-space: nowrap;">B01</td>', 'target="_blank"', "&lt;b&gt;raw&lt;/b&gt;"].map((one) => drawn.value.includes(one))).toEqual([true, true, true, true, true]);
    // A path in the words is the kit's file box, its press the page's own script's to take.
    const boxed = (await ask(50, { verb: "markdown", text: "See `reports/w46.md`." }))![0] as { value: string };
    const holder = document.createElement("div");
    holder.innerHTML = boxed.value;
    const box = holder.querySelector<HTMLButtonElement>("button[data-cx-file]");
    expect([box?.dataset["cxFile"], box?.getAttribute("aria-label"), box?.textContent]).toEqual(["board/acct-1/reports/w46.md", "w46.md, show on the board", "w46.md"]);
    const card = "字".repeat(Math.floor(ENTRY_MAX_BYTES / 3));
    expect([(await ask(3, { verb: "markdown", text: card }))?.[0], (await ask(4, { verb: "markdown", text: `${card}xxx` }))?.[0]]).toEqual([
      { cx: "answer", id: 3, ok: true, value: renderMarkdown(card, undefined).innerHTML }, { cx: "answer", id: 4, ok: false, reason: "too_large" },
    ]);
    expect([(await ask(5, { verb: "save", name: "top100.csv", text: "sku,units" }))?.[0], (await ask(6, { verb: "save", file: "exports/top100.csv" }))?.[0], (await ask(7, { verb: "save", file: "a.csv", name: "b.csv" }))?.[0]]).toEqual([
      { cx: "answer", id: 5, ok: true, value: "saved" }, { cx: "answer", id: 6, ok: true, value: "saved" }, { cx: "answer", id: 7, ok: true, value: "saved" },
    ]);
    expect(answered.save.mock.calls).toEqual([["Restock", "top100.csv", { text: "sku,units" }], ["Restock", "top100.csv", { file: "exports/top100.csv" }], ["Restock", "b.csv", { file: "a.csv" }]]);
    const refusals = [
      { verb: "markdown" }, { verb: "markdown", text: 1 }, { verb: "save", text: "x" }, { verb: "save", name: "a/b.csv", text: "x" }, { verb: "save", name: ".hidden", text: "x" },
      { verb: "save", name: "a.csv", text: "x", file: "b.csv" }, { verb: "save", file: "../x" }, { verb: "save", file: "a.csv", name: "" }, { verb: "save" },
    ];
    for (const [at, data] of refusals.entries()) expect((await ask(100 + at, data))?.[0], JSON.stringify(data)).toEqual({ cx: "answer", id: 100 + at, ok: false, reason: "malformed" });
    answered.save.mockRejectedValueOnce(new BoardRefused("no_press"));
    answered.save.mockRejectedValueOnce(new BoardRefused("too_large"));
    expect([(await ask(200, { verb: "save", name: "a.csv", text: "x" }))?.[0], (await ask(201, { verb: "save", file: "big.csv" }))?.[0]]).toEqual([
      { cx: "answer", id: 200, ok: false, reason: "no_press" }, { cx: "answer", id: 201, ok: false, reason: "too_large" },
    ]);
    expect(answered.save.mock.calls).toHaveLength(5);
  });

  it("hands the app a file of the tree to show at an open the proxy passed on, a path out of the tree refused, and refuses every open where the app takes none", async () => {
    const { asks: answered, ask } = await asking();
    const open = vi.fn();
    Object.assign(answered, { open });
    expect((await ask(1, { verb: "open", path: "reports/ads-week-46.md" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: true });
    expect((await ask(2, { verb: "open", path: ".pi/notes.txt" }))?.[0]).toEqual({ cx: "answer", id: 2, ok: true });
    // A box the page's words drew for a file the board lists hands back the file's path in the tree, as any other.
    expect((await ask(3, { verb: "open", path: "board/acct-1/reports/w46.md" }))?.[0]).toEqual({ cx: "answer", id: 3, ok: true });
    expect(open.mock.calls).toEqual([["Restock", "reports/ads-week-46.md"], ["Restock", ".pi/notes.txt"], ["Restock", "board/acct-1/reports/w46.md"]]);
    for (const [at, path] of ["../x.md", "/reports/w46.md", "/etc/passwd", "a//b.md", "", 3].entries()) expect((await ask(100 + at, { verb: "open", path }))?.[0], String(path)).toEqual({ cx: "answer", id: 100 + at, ok: false, reason: "malformed" });
    expect(open).toHaveBeenCalledTimes(3);
    document.body.replaceChildren();
    const { ask: without } = await asking("Other");
    expect((await without(1, { verb: "open", path: "a.md" }))?.[0]).toEqual({ cx: "answer", id: 1, ok: false, reason: "unavailable" });
  });

  it("hands a viewer its file once its page is shown and again when it is read anew, hands an HTML file's page nothing, and gives a viewer no tab of its own", async () => {
    const opened = { path: "reports/sales.csv", name: "sales.csv", size: 9, modified: 7, text: "sku,units" };
    const answered = { ...asks(), quote: vi.fn() };
    const pages: Record<string, BoardPageRead> = {
      "file:reports/sales.csv": { html: "<p>table</p>", by: { kind: "ours", name: "cx-board" }, opened },
      "file:out/report.html": { html: "<p>report</p>", by: { kind: "cx" }, opened: { path: "out/report.html", name: "report.html", size: 13, modified: 8 } },
    };
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read: async (tab) => pages[tab]!, say, asks: answered });
    document.body.append(frame.element);
    frame.show("file:reports/sales.csv", undefined);
    await settle();
    const one = shownFrame()!;
    const files = (): readonly unknown[] => posted(one).map(([sent]) => sent).filter((sent) => (sent as { cx?: string }).cx === "file");
    from(one, { cx: "ready" });
    await settle();
    expect(files()).toEqual([]);
    from(one, { cx: "shown" });
    expect(files()).toEqual([{ cx: "file", file: opened }]);
    expect(posted(one).every(([, origin]) => origin === PAGES)).toBe(true);
    frame.file("file:reports/sales.csv", { ...opened, text: "sku,units\nB01,3", size: 15, modified: 9 });
    expect(files()).toEqual([{ cx: "file", file: opened }, { cx: "file", file: { ...opened, text: "sku,units\nB01,3", size: 15, modified: 9 } }]);
    const ask = async (id: number, data: Record<string, unknown>) => { from(one, { cx: "ask", id, ...data }); await settle(); return posted(one).find(([sent]) => (sent as { cx?: string; id?: number }).cx === "answer" && (sent as { id: number }).id === id)?.[0]; };
    for (const [at, data] of [{ verb: "list" }, { verb: "rows" }, { verb: "read", file: "a.txt" }, { verb: "write", file: "a.txt", text: "x" }, { verb: "count", n: 1 }, { verb: "save", file: "a.txt" }, { verb: "draft", text: "x" }, { verb: "send", text: "x" }, { verb: "show", name: "x" }].entries()) expect(await ask(10 + at, data), JSON.stringify(data)).toEqual({ cx: "answer", id: 10 + at, ok: false, reason: "no_tab" });
    // Its words are quoted as the file's, never as a card's: a file has no cards.
    expect(await ask(40, { verb: "quote", text: "B01,3" })).toEqual({ cx: "answer", id: 40, ok: true, value: "quoted" });
    expect(answered.quote).toHaveBeenLastCalledWith("file:reports/sales.csv", { text: "B01,3", whole: false });
    expect(await ask(41, { verb: "quote", text: "B01,3", card: "a.md" })).toEqual({ cx: "answer", id: 41, ok: false, reason: "malformed" });
    expect([answered.files, answered.read, answered.write, answered.count, answered.save].map((each) => each.mock.calls.length)).toEqual([0, 0, 0, 0, 0]);
    // Words it makes it hands the seller, as a page with a tab does.
    expect(await ask(30, { verb: "save", name: "a.csv", text: "x" })).toEqual({ cx: "answer", id: 30, ok: true, value: "saved" });
    expect(answered.save.mock.calls.at(-1)?.slice(1)).toEqual(["a.csv", { text: "x" }]);
    // A viewer draws its own file through the chat's pipeline up to a read's bound, past a card's.
    const long = "x".repeat(ENTRY_MAX_BYTES * 4);
    expect(await ask(20, { verb: "markdown", text: long })).toEqual({ cx: "answer", id: 20, ok: true, value: renderMarkdown(long, undefined).innerHTML });
    expect(await ask(21, { verb: "markdown", text: "x".repeat(BOARD_READ_MAX_BYTES + 1) })).toEqual({ cx: "answer", id: 21, ok: false, reason: "too_large" });
    frame.show("file:out/report.html", undefined);
    await settle();
    const page = shownFrame()!;
    from(page, { cx: "ready" });
    from(page, { cx: "shown" });
    await settle();
    expect(posted(page).map(([sent]) => (sent as { cx: string }).cx)).toEqual(["page"]);
  });

  it("sets a page's frame to its size and, while the card it was handed is held, puts the board's scroll so the card stands in view, until the seller's own move, another card or another tab", async () => {
    const { frame, one } = await asking();
    const body = document.createElement("div");
    body.className = "board";
    body.style.overflowY = "auto";
    frame.element.before(body);
    body.append(frame.element);
    let scrolled = 0;
    Object.defineProperty(body, "scrollTop", { configurable: true, get: () => scrolled, set: (value: number) => { scrolled = value; } });
    body.getBoundingClientRect = () => ({ top: 100, bottom: 800 }) as DOMRect;
    one.getBoundingClientRect = () => ({ top: 127 - scrolled }) as DOMRect;
    from(one, { cx: "shown" });
    await settle();
    const at = (top: number, file = "a.md") => ({ cx: "size", height: 4081, at: { file, top, height: 120 } });
    // No card asked for: the size alone.
    from(one, at(2862));
    expect([one.style.height, scrolled]).toEqual(["4081px", 0]);
    frame.focus("Restock", "a.md");
    // The frame's height first, then the board's scroll, in one step, whichever way the windows inside grew.
    from(one, at(2862));
    expect([one.style.height, scrolled]).toEqual(["4081px", 2862 + 127 + 120 - 800]);
    // Standing in view, nothing moves; a place said for another card is not taken.
    from(one, at(2862 - 200));
    from(one, at(100, "b.md"));
    expect(scrolled).toBe(2309);
    // The seller's own move on the board ends the hold.
    frame.element.dispatchEvent(new Event("wheel", { bubbles: true }));
    from(one, at(9000));
    expect(scrolled).toBe(2309);
    // Another card is held anew; another tab ends it.
    frame.focus("Restock", "b.md");
    from(one, at(100, "b.md"));
    expect(scrolled).toBe(127);
    frame.show("Other", undefined);
    from(one, at(9000, "b.md"));
    expect(scrolled).toBe(127);
  });

  it("puts the card where its page asked, within the column's scroll padding, as the browser would: start, center, end, or the nearest way, which moves nothing in view", async () => {
    const { frame, one, board, place } = await onBoard();
    board.style.scrollPaddingTop = "24px";
    board.style.scrollPaddingBottom = "32px";
    from(one, { cx: "shown" });
    await settle();
    const asked = (block: string | undefined, top = 2862) => { frame.focus("Restock", "a.md"); from(one, { cx: "size", height: 4081, at: { file: "a.md", top, height: 120, ...(block === undefined ? {} : { block }) } }); return place.scrolled; };
    // The board from 100 to 800, padded to 124 and 768; the frame's top at 127 less the scroll, the card 120 tall.
    expect([asked("start"), asked("center"), asked("end"), asked("nearest", 2862), asked(undefined, 2862)]).toEqual([2865, 2603, 2341, 2341, 2341]);
    place.scrolled = 0;
    expect(asked("nearest", 300)).toBe(0);
  });

  it("counts the board's top from the foot of the page's address row where it keeps to the top, as with a way back, for start, center and the nearest way up to a card above", async () => {
    const { frame, one, board, place } = await onBoard();
    board.style.scrollPaddingTop = "16px";
    const head = frame.element.querySelector<HTMLElement>(":scope > .frame-head")!;
    head.style.position = "sticky";
    head.getBoundingClientRect = () => ({ top: 100, bottom: 143, height: 43 }) as DOMRect;
    from(one, { cx: "shown" });
    await settle();
    const asked = (block: string | undefined) => { frame.focus("Restock", "a.md"); from(one, { cx: "size", height: 4081, at: { file: "a.md", top: 1800, height: 120, ...(block === undefined ? {} : { block }) } }); return 127 - place.scrolled + 1800; };
    // The card's top in the window after each: under the row's foot at 143 and the padding, 159; centred between 159 and 800; at the end, at the foot; and the nearest way to a card above, at 159.
    expect([asked("start"), asked("center"), asked("end")]).toEqual([159, 159 + (800 - 159) / 2 - 60, 680]);
    place.scrolled = 0;
    asked("start");
    place.scrolled += 1000;
    expect(asked(undefined)).toBe(159);
  });

  /** A shown page's frame on a board that scrolls, a message box beside it, and its sizes saying where card "a.md" stands. */
  async function onBoard() {
    let sizedBy: ((entries: readonly { target: Element; contentRect: { width: number } }[]) => void) | undefined;
    vi.stubGlobal("ResizeObserver", class { constructor(said: typeof sizedBy) { sizedBy = said; } observe(): void {} disconnect(): void {} });
    const { frame, one } = await asking();
    vi.unstubAllGlobals();
    const board = document.createElement("aside");
    board.className = "board";
    board.style.overflowY = "auto";
    frame.element.before(board);
    board.append(frame.element);
    const box = document.createElement("textarea");
    document.body.append(box);
    const place = { scrolled: 0 };
    Object.defineProperty(board, "scrollTop", { configurable: true, get: () => place.scrolled, set: (value: number) => { place.scrolled = value; } });
    board.getBoundingClientRect = () => ({ top: 100, bottom: 800 }) as DOMRect;
    one.getBoundingClientRect = () => ({ top: 127 - place.scrolled }) as DOMRect;
    const at = (top: number) => ({ cx: "size", height: 4081, at: { file: "a.md", top, height: 120 } });
    const told = () => posted(one).filter(([sent]) => (sent as { cx?: string }).cx === "focus").length;
    return { frame, one, board, box, place, at, told, width: (width: number) => sizedBy?.([{ target: frame.element, contentRect: { width } }]) };
  }

  it("keeps a card asked for before its page shows while the seller writes to cx: the board goes there when it can", async () => {
    const { frame, one, box, place, at, told } = await onBoard();
    frame.focus("Restock", "a.md");
    box.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    from(one, { cx: "shown" });
    await settle();
    from(one, at(2862));
    expect([told(), place.scrolled]).toEqual([1, 2309]);
    box.remove();
  });

  it("drops a card still to be told at the seller's press on the board before its page shows", async () => {
    const { frame, one, board, box, place, at, told } = await onBoard();
    frame.focus("Restock", "a.md");
    board.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    from(one, { cx: "shown" });
    await settle();
    from(one, at(2862));
    expect([told(), place.scrolled]).toEqual([0, 0]);
    box.remove();
  });

  it("ends the hold at the window's size, the column's width and a wheel in the page, as at the seller's move on the board", async () => {
    const { frame, one, box, place, at, width } = await onBoard();
    from(one, { cx: "shown" });
    await settle();
    width(480);
    const held = async (): Promise<void> => { place.scrolled = 0; frame.focus("Restock", "a.md"); from(one, at(2862)); expect(place.scrolled).toBe(2309); };
    await held();
    window.dispatchEvent(new Event("resize"));
    from(one, at(3200));
    expect(place.scrolled).toBe(2309);
    await held();
    width(400);
    from(one, at(3200));
    expect(place.scrolled).toBe(2309);
    await held();
    from(one, { cx: "moved" });
    from(one, at(3200));
    expect(place.scrolled).toBe(2309);
    // A press in the page, passed on by the proxy, ends it as well.
    await held();
    from(one, { cx: "pressed" });
    from(one, at(3200));
    expect(place.scrolled).toBe(2309);
    box.remove();
  });

  it("tells the app of a press the proxy passed on, and of the keyboard going into the page", async () => {
    const { asks: answered, one } = await asking();
    from(one, { cx: "pressed" });
    expect(answered.pressed).toHaveBeenLastCalledWith("Restock");
    Object.defineProperty(document, "activeElement", { configurable: true, get: () => one });
    window.dispatchEvent(new Event("blur"));
    delete (document as { activeElement?: unknown }).activeElement;
    expect(answered.pressed).toHaveBeenCalledTimes(2);
  });

  it("keeps every tab's page loaded out of sight, lets go a page whose tab no longer holds one, and tells each that lives of new files", async () => {
    const read = vi.fn(async (): Promise<BoardPageRead> => ({ html: "<p>page</p>", by: { kind: "cx" } }));
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read, say });
    document.body.append(frame.element);
    const tabs = Array.from({ length: 10 }, (_, n) => `t${n}`);
    frame.keep(new Map(tabs.map((tab) => [tab, { kind: "cx" } as const])));
    await settle();
    expect([frame.living.length, read.mock.calls.length, shownFrame()]).toEqual([10, 10, null]);
    const frames = [...document.querySelectorAll<HTMLIFrameElement>("#board-frame iframe")];
    expect(frames.every((one) => one.hidden)).toBe(true);
    for (const one of frames.slice(0, 2)) from(one, { cx: "ready" });
    frame.files();
    expect(frames.map((one) => posted(one).some(([sent]) => (sent as { cx: string }).cx === "files"))).toEqual([true, true, false, false, false, false, false, false, false, false]);
    frame.show("t9", undefined);
    expect([frame.living.length, read.mock.calls.length, shownFrame()?.title]).toEqual([10, 10, "t9"]);
    frame.keep(new Map([["t9", { kind: "cx" }]]));
    expect([frame.living, frames.filter((one) => one.title !== "t9").every((one) => !one.isConnected)]).toEqual([["t9"], true]);
    frame.clear();
    expect([frame.living, frame.element.hidden]).toEqual([[], true]);
  });

  it("tells each living page the files of the tab it reads that an event named — a page opened at a file reads that file's tab — and one whose tab holds none nothing", async () => {
    const read = vi.fn(async (tab: string): Promise<BoardPageRead> => ({ html: "<p>page</p>", by: { kind: "cx" }, ...(tab === "card" ? { opened: { path: "board/acct-1/Reports/a.md", name: "a.md", size: 1, modified: 5, tab: "Reports", file: "a.md" } } : {}) }));
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read, say });
    document.body.append(frame.element);
    frame.keep(new Map((["Restock", "Notes", "card"] as const).map((tab) => [tab, { kind: "cx" } as const])));
    await settle();
    const frames = new Map([...document.querySelectorAll<HTMLIFrameElement>("#board-frame iframe")].map((one) => [one.title, one] as const));
    for (const one of frames.values()) from(one, { cx: "ready" });
    frame.files([{ tab: "Restock", file: "ask.json", modified: 7 }, { tab: "Reports", file: "a.md", modified: null }, { tab: "Gone", file: "x.md", modified: 1 }]);
    const told = (tab: string) => posted(frames.get(tab)!).flatMap(([sent]) => ((sent as { cx: string }).cx === "files" ? [sent] : []));
    expect([told("Restock"), told("Notes"), told("card")]).toEqual([[{ cx: "files", files: [{ file: "ask.json", modified: 7 }] }], [], [{ cx: "files", files: [{ file: "a.md", modified: null }] }]]);
  });

  it("loads again, read afresh, each living page of the tabs named, shown or out of sight, and loads none that does not live", async () => {
    const read = vi.fn(async (_tab: string): Promise<BoardPageRead> => ({ html: "<p>page</p>", by: { kind: "cx" } }));
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read, say });
    document.body.append(frame.element);
    frame.keep(new Map(["a", "b", "c"].map((tab) => [tab, { kind: "cx" } as const])));
    frame.show("a", undefined);
    await settle();
    const before = [...document.querySelectorAll<HTMLIFrameElement>("#board-frame iframe")];
    read.mockClear();
    frame.renew(["a", "b", "z"]);
    await settle();
    expect(read.mock.calls.map(([tab]) => tab).sort()).toEqual(["a", "b"]);
    expect([before.filter((one) => one.isConnected).map((one) => one.title), frame.living.slice().sort(), shownFrame()?.title, frame.tab]).toEqual([["c"], ["a", "b", "c"], "a", "a"]);
    expect(document.querySelector<HTMLIFrameElement>("#board-frame iframe[title='b']")!.hidden).toBe(true);
  });
});

describe("a page drawn, read again", () => {
  it("stays drawn where its read again fails, with no failure said, and is drawn anew at the next read that answers; a page never drawn says it failed", async () => {
    vi.useFakeTimers();
    let fails = false;
    const read = vi.fn(async (_tab: string): Promise<BoardPageRead> => { if (fails) throw new Error("/board/page answered 503"); return { html: "<p>page</p>", by: { kind: "cx" } }; });
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read, say });
    document.body.append(frame.element);
    frame.keep(new Map([["a", { kind: "cx" } as const]]));
    frame.show("a", undefined);
    await settle();
    const drawn = shownFrame()!;
    from(drawn, { cx: "ready" });
    from(drawn, { cx: "shown" });
    // The plugin updated while the computer finishes: the read fails, and the page drawn a moment before stays, nothing said over it.
    fails = true;
    frame.renew(["a"]);
    await settle();
    expect([shownFrame(), note(), frame.failed]).toEqual([drawn, undefined, []]);
    // The next read that answers draws it anew.
    fails = false;
    frame.renew(["a"]);
    await settle();
    expect([drawn.isConnected, shownFrame() !== null && shownFrame() !== drawn]).toEqual([false, true]);
    // A page that has not drawn says its read failed.
    fails = true;
    frame.renew(["a"]);
    await vi.advanceTimersByTimeAsync(FAILED_AFTER_MS);
    expect([note(), frame.failed]).toEqual([say("frame.failed"), ["a"]]);
  });
});

describe("a tab's page rewritten while it stands open", () => {
  /** A page drawn and one out of sight, their reads answered by hand in the order asked. */
  const open = async () => {
    const asked: { readonly tab: string; readonly answer: (html: string) => void }[] = [];
    const read = (tab: string): Promise<BoardPageRead> => new Promise((done) => asked.push({ tab, answer: (html) => done({ html, by: { kind: "cx" } }) }));
    const frame = new BoardFrame({ origin: PAGES, appOrigin: APP, read, say });
    document.body.append(frame.element);
    frame.keep(new Map([["a", { kind: "cx" } as const], ["b", { kind: "cx" } as const]]));
    frame.show("a", undefined);
    const drawn = (tab: string): HTMLIFrameElement => document.querySelector<HTMLIFrameElement>(`#board-frame iframe[title='${tab}']`)!;
    const words = (tab: string): unknown => { from(drawn(tab), { cx: "ready" }); return (posted(drawn(tab)).map(([sent]) => sent as { cx: string; html?: string }).findLast((sent) => sent.cx === "page"))?.html; };
    for (const one of asked.splice(0)) one.answer("old");
    await settle();
    for (const tab of ["a", "b"]) { words(tab); from(drawn(tab), { cx: "shown" }); }
    return { frame, asked, drawn, words };
  };
  const change = (tab: string, file: string, modified: number | null = 1) => ({ tab, file, modified });

  it("draws the new page once at a change of the tab's own page file, shown or out of sight, the file gone too, and at no other change", async () => {
    const { frame, asked, words } = await open();
    frame.files([change("a", "data.json"), change("a", "deep/page.html"), change("z", "page.html")]);
    frame.files();
    expect(asked).toEqual([]);
    frame.files([change("a", "page.html"), change("a", "data.json"), change("b", "page.html", null)]);
    expect(asked.map((one) => one.tab)).toEqual(["a", "b"]);
    for (const one of asked) one.answer("new");
    await settle();
    expect([words("a"), words("b"), asked.length]).toEqual(["new", "new", 2]);
    frame.element.remove();
  });

  it("ends on the last of two changes, whichever read answers first", async () => {
    for (const order of [[0, 1], [1, 0]] as const) {
      const { frame, asked, words } = await open();
      for (const _ of order) frame.files([change("a", "page.html")]);
      for (const at of order) { asked[at]!.answer(at === 0 ? "first" : "last"); await settle(); }
      expect([order, words("a")]).toEqual([order, "last"]);
      frame.element.remove();
    }
  });
});

describe("a page's number on the board", () => {
  const card = (file: string): BoardEntry => ({ file, place: "todo", modified: 1, readable: false, title: file, body: "" });
  it("counts a page's number on the icon and on its tab, the base's own boards counting nothing, kept on the account until two reads in a row leave its page out", async () => {
    const held = new Map<string, string>();
    const store = { keys: () => [...held.keys()], read: (key: string) => held.get(key) ?? null, write: (key: string, value: string) => { held.set(key, value); }, remove: (key: string) => { held.delete(key); } };
    let pages: BoardRead["pages"] = [{ tab: "Restock", by: { kind: "third", name: "example-restock" } }];
    // The platform's keeping: a page's number written back, answered with a first part for a tab that holds a page.
    const kept = new Map<string, { n: number; words?: string }>();
    const backend = {
      board: vi.fn(async (_before?: string, tab?: string): Promise<BoardRead> => ({
        shown: true, tab: tab ?? TASKS_TAB, tabs: ["Notes", "Restock"], entries: tab !== undefined ? [card(`${tab}-1.md`), card(`${tab}-2.md`)] : [], ...(pages === undefined ? {} : { pages }),
        counts: Object.fromEntries([...kept].filter(([one]) => (pages ?? []).some((page) => page.tab === one))),
      })),
      boardCount: vi.fn(async (tab: string, n: number, words: string | undefined) => { if (n === 0) kept.delete(tab); else kept.set(tab, words === undefined ? { n } : { n, words }); }),
    };
    const asks = { draft: vi.fn(), send: vi.fn((): "sent" => "sent"), files: vi.fn(), read: vi.fn(), write: vi.fn(), show: vi.fn(), save: vi.fn(), pressed: vi.fn(), count: vi.fn() };
    const make = () => new BoardView({ backend, say, now: () => 1, time: String, clock: String, day: String, changed: () => {}, store, account: () => "acct-1", frame: { origin: PAGES, appOrigin: APP, read: async () => ({ html: "<p>x</p>", by: { kind: "cx" } }), asks } }, () => "en");
    const view = make();
    document.body.append(view.head, view.page);
    await view.read();
    // The base counts nothing: before the page gives a number, the icon carries none.
    expect([view.count, view.countName]).toEqual([0, "Board"]);
    const frame = shownOrLiving();
    from(frame, { cx: "ready" });
    from(frame, { cx: "ask", id: 1, verb: "count", n: 6, words: "6 条补货建议" });
    await settle();
    // The number is the board's to keep: the app's own port hears nothing of it.
    expect(asks.count).not.toHaveBeenCalled();
    view.draw();
    const tab = [...document.querySelectorAll<HTMLElement>(".board-tab")].find((one) => one.id.includes("Restock"))!;
    expect([view.count, view.countName, tab.querySelector(".page-count")!.textContent, tab.getAttribute("aria-label")]).toEqual([6, "Board, 6 条补货建议", "6", "Restock, 6 条补货建议"]);
    // Kept on the account, the number stands before the page runs again, in this browser or another.
    document.body.replaceChildren();
    const again = make();
    await again.read();
    expect(again.count).toBe(6);
    // A tab whose page went takes its number with it, and its files are counted by no one: at the second read in a row that leaves it
    // out, as one alone may be a starved computer's that named no page.
    pages = [];
    await again.read();
    expect(again.count).toBe(6);
    await again.read();
    expect([again.count, [...held.keys()].filter((key) => key.startsWith("cmx-board-counts:")), backend.boardCount.mock.calls]).toEqual([0, [], [["Restock", 6, "6 条补货建议"]]]);
  });
});

const shownOrLiving = (): HTMLIFrameElement => document.querySelector<HTMLIFrameElement>("#board-frame iframe")!;
