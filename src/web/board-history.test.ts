import { expect, it } from "vitest";
import { BoardHistory, type BoardPlace } from "./board-history.js";

/** A browser's own entries: a push drops those after the one shown, as a browser's does. */
class Entries {
  readonly list: unknown[] = [null];
  at = 0;
  walked: () => void = () => undefined;
  get state(): unknown { return this.list[this.at]; }
  pushState(state: unknown): void { this.list.splice(this.at + 1, Infinity, state); this.at += 1; }
  replaceState(state: unknown): void { this.list[this.at] = state; }
  go(by: number): void { if (this.list[this.at + by] === undefined) return; this.at += by; this.walked(); }
  back(): void { this.go(-1); }
}
const at = (tab: string, whose = "a"): BoardPlace => ({ whose, tab });
const board = (entries = new Entries(), me = "a") => {
  const world = { now: null as BoardPlace | undefined, ready: true, tabs: new Set(["sales", "stock", "ads"]), reopened: [] as string[] };
  const held = new BoardHistory({
    place: () => world.now, ready: () => world.ready, stands: (place) => place !== null && world.tabs.has(place.tab),
    show: (place) => {
      if (place !== null && place.whose !== me) return;
      if (place !== null && !world.tabs.has(place.tab)) { if (!place.tab.startsWith("/")) return; world.reopened.push(place.tab); world.tabs.add(place.tab); }
      world.now = place;
      // What is drawn on the way is no step of the seller's.
      held.drawn();
    },
  }, entries);
  entries.walked = () => held.walked();
  return { entries, world, held, show: (place: BoardPlace, back = false) => { world.now = place; held.drawn(back); }, close: (tab: string, next: BoardPlace) => { world.tabs.delete(tab); world.now = next; held.drawn(); } };
};

it("makes an entry of each tab shown and of the board opened or closed, and walks them back and forward", () => {
  const { entries, world, held, show } = board();
  held.drawn();
  expect(entries.list).toHaveLength(1);
  show(at("sales")); show(at("sales")); show(at("stock")); show(null);
  expect(entries.list).toHaveLength(4);
  const seen = [-1, -1, -1, 1, 1, 1].map((by) => { entries.go(by); return world.now; });
  expect([seen, entries.list.length]).toEqual([[at("stock"), at("sales"), null, at("sales"), at("stock"), null], 4]);
});

it("leaves no entry of a tab closed or gone back from: where the entry before shows what stands now that one is gone back to, else the entry is written over", () => {
  const one = board();
  one.held.drawn(); one.world.tabs.add("/a.csv");
  one.show(at("sales")); one.show(at("/a.csv")); one.close("/a.csv", at("sales"));
  expect([one.entries.at, one.world.now]).toEqual([2 - 1, at("sales")]);
  // Forward opens it again.
  one.entries.go(1);
  expect([one.world.now, one.world.reopened]).toEqual([at("/a.csv"), ["/a.csv"]]);
  one.show(at("sales"), true);
  expect(one.entries.at).toBe(1);

  const other = board();
  other.held.drawn(); other.world.tabs.add("/a.csv");
  other.show(at("sales")); other.show(at("/a.csv")); other.close("/a.csv", at("ads"));
  expect([other.entries.at, other.entries.list.length, (other.entries.state as { board: BoardPlace }).board]).toEqual([2, 3, at("ads")]);
});

it("shows again after a reload what the entry says, once its board is read", () => {
  const entries = new Entries();
  const before = board(entries);
  before.held.drawn(); before.show(at("sales")); before.show(at("stock"));
  const after = board(entries);
  after.world.ready = false;
  after.held.drawn();
  expect(after.world.now).toBeNull();
  after.world.ready = true;
  after.held.drawn();
  expect([after.world.now, entries.list.length]).toEqual([at("stock"), 3]);
  entries.back();
  expect(after.world.now).toEqual(at("sales"));
});

it("shows nothing of another person's entry, nor of a tab that is gone: the entry takes what stands", () => {
  const entries = new Entries();
  const mine = board(entries);
  mine.held.drawn(); mine.show(at("sales")); mine.world.tabs.add("/secret.csv"); mine.show(at("/secret.csv"));
  const theirs = board(entries, "b");
  theirs.held.drawn();
  expect([theirs.world.now, theirs.world.reopened, entries.state]).toEqual([null, [], { board: null, before: at("sales") }]);
  entries.back();
  expect([theirs.world.now, entries.state]).toEqual([null, { board: null, before: null }]);

  const gone = board();
  gone.held.drawn(); gone.show(at("sales")); gone.show(at("stock")); gone.world.tabs.delete("sales");
  gone.entries.back();
  expect([gone.world.now, gone.entries.state]).toEqual([at("stock"), { board: at("stock"), before: null }]);
});

it("notes nothing while a window lies over the page, and keeps what else an entry holds", () => {
  const { entries, held, show } = board();
  held.drawn(); show(at("sales"));
  entries.pushState({ settingsWindow: { under: "#/", stepped: true } });
  show(undefined as unknown as BoardPlace);
  expect(entries.list[2]).toEqual({ settingsWindow: { under: "#/", stepped: true } });
  entries.replaceState({ other: 1 });
  show(at("sales"));
  expect(entries.state).toEqual({ other: 1, board: at("sales") });
});

it("puts what an address opened into the entry the browser made for it, so back from it goes where the person came from", () => {
  const { entries, world, held, show } = board();
  held.drawn(); show(at("sales"));
  // A link or a typed address: an entry of the browser's own, which holds nothing.
  entries.pushState(null);
  held.walked();
  show(at("stock"));
  expect([entries.list.length, entries.state]).toEqual([3, { board: at("stock"), before: at("sales") }]);
  entries.back();
  expect(world.now).toEqual(at("sales"));
});
