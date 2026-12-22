// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "navigation": { "disableChildFrameNavigation": true } } }
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { TASKS_TAB } from "../shared/board.js";
import type { BoardRead } from "./backend.js";
import { BoardView } from "./board-view.js";
import { text, type StringKey } from "./strings.js";

const PAGES = "https://pages.example";
const APP = "https://app.example";
type Posted = readonly [unknown, string];
const windows = new WeakMap<HTMLIFrameElement, { readonly posted: Posted[]; readonly postMessage: (data: unknown, origin: string) => void }>();
beforeAll(() => {
  Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
    configurable: true,
    get(this: HTMLIFrameElement) {
      let one = windows.get(this);
      if (one === undefined) { const posted: Posted[] = []; one = { posted, postMessage: (data, origin) => { posted.push([data, origin]); } }; windows.set(this, one); }
      return one;
    },
  });
});
afterEach(() => { document.body.replaceChildren(); });

const say = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("en", key, values);
const settle = async (): Promise<void> => { for (let n = 0; n < 20; n++) await Promise.resolve(); };
const memory = () => { const kept = new Map<string, string>(); return { read: (key: string) => kept.get(key) ?? null, write: (key: string, value: string) => { kept.set(key, value); }, remove: (key: string) => { kept.delete(key); }, keys: () => [...kept.keys()] }; };
const INBOX = { kind: "third", name: "example-inbox" } as const;

function world() {
  const answers: ((read: BoardRead) => void)[] = [];
  const backend = { board: vi.fn((_before?: string, tab = TASKS_TAB): Promise<BoardRead> => tab !== TASKS_TAB ? Promise.resolve({ shown: true, tab, entries: [] }) : new Promise((done) => { answers.push(done); })) };
  const page = vi.fn(async () => ({ html: "<p>inbox</p>", by: INBOX }));
  const asks = { draft: vi.fn(), send: vi.fn(() => "sent" as const), files: vi.fn(async () => []), read: vi.fn(async () => ""), write: vi.fn(), count: vi.fn(async () => undefined), show: vi.fn(), save: vi.fn(), pressed: vi.fn(), open: vi.fn() };
  const view = new BoardView({ backend, say, now: () => 1, time: String, clock: String, day: String, changed: () => {}, frame: { origin: PAGES, appOrigin: APP, read: page, asks }, store: memory(), account: () => "a", inSight: () => true }, () => "en");
  document.body.append(view.head, view.page);
  const first = (read: Partial<BoardRead>): void => answers.shift()!({ shown: true, tab: TASKS_TAB, tabs: [TASKS_TAB, "Inbox"], entries: [], ...read });
  const inbox = (): HTMLIFrameElement | undefined => [...document.querySelectorAll<HTMLIFrameElement>("#board-frame iframe")][0];
  const count = (n: number): void => { window.dispatchEvent(new MessageEvent("message", { origin: PAGES, source: inbox()!.contentWindow as unknown as Window, data: { cx: "ask", id: n, verb: "count", n } })); };
  return { view, first, inbox, count };
}

describe("a board read whose list leaves out a living page", () => {
  it("keeps a living page and its number through one list that leaves it out, and lets them go at the second in a row", async () => {
    const { view, first, inbox, count } = world();
    const one = view.read();
    first({ pages: [{ tab: "Inbox", by: INBOX }] });
    await one;
    await settle();
    const living = inbox();
    expect(living).toBeDefined();
    count(12);
    await settle();
    expect(view.count).toBe(12);
    // A starved box's module read ran out: its list names no page. The page a press may be in stays, with its number.
    const two = view.read();
    await settle();
    first({ pages: [] });
    await two;
    expect([inbox(), view.count]).toEqual([living, 12]);
    // A second list in a row without it: the package is out, and the page and its number go.
    const three = view.read();
    await settle();
    first({ pages: [] });
    await three;
    expect([inbox(), view.count]).toEqual([undefined, 0]);
  });
});
