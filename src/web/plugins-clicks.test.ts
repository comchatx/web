import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Click, ClickEnd, PackageList } from "./backend.js";
import { Clicks, REREAD_MS } from "./plugins-clicks.js";

const KEEPA = "npm:cx-keepa";
const click = (id: string, op: Click["op"] = "install", source = KEEPA): Click => ({ id, op, source });
const end = (op: Click["op"], ok: boolean, more: Partial<ClickEnd> = {}): ClickEnd => ({ op, source: KEEPA, ok, at: 1, ...more });
const list = (waiting: readonly Click[] | undefined, ends: readonly ClickEnd[] | undefined): PackageList =>
  ({ packages: [], onImage: [], asleep: false, ...(waiting === undefined ? {} : { waiting }), ...(ends === undefined ? {} : { ends }) });

/** A watcher over a list the test moves: `answer` is what the next read says, and a function is called for each read. */
function watch(first: PackageList | (() => Promise<PackageList>)) {
  const world = { answer: first };
  const read = vi.fn(() => (typeof world.answer === "function" ? world.answer() : Promise.resolve(world.answer)));
  return { world, read, clicks: new Clicks(read) };
}
const outcome = (ended: Promise<"done" | "unsaid">): { said?: string } => {
  const told: { said?: string } = {};
  ended.then((how) => { told.said = how; }, (error: Error) => { told.said = `rejected ${error.message}`; });
  return told;
};

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("answers no clicks as done at once, and reads nothing for them", async () => {
  const { clicks, read } = watch(list([], []));
  expect(await clicks.ended([])).toBe("done");
  expect([read.mock.calls.length, clicks.reading]).toEqual([0, false]);
});

it("reads at once for a click, then every two seconds on one timer, and stops reading the moment none is left", async () => {
  const { clicks, read, world } = watch(list([click("a"), click("b", "off", "npm:x")], []));
  const first = outcome(clicks.ended([click("a")]));
  const second = outcome(clicks.ended([click("b", "off", "npm:x")]));
  // The second click's read waits for the first's to come back.
  expect([read.mock.calls.length, clicks.reading]).toEqual([1, true]);
  await vi.advanceTimersByTimeAsync(0);
  expect(read).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(read).toHaveBeenCalledTimes(3);
  expect(first.said).toBeUndefined();
  world.answer = list([], [end("install", true), end("off", true, { source: "npm:x" })]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect([first.said, second.said, clicks.reading]).toEqual(["done", "done", false]);
  await vi.advanceTimersByTimeAsync(10 * REREAD_MS);
  expect(read).toHaveBeenCalledTimes(4);
});

it("keeps one read out: asked for behind it, by clicks, the page or the timer, it reads once more when that one comes back or fails", async () => {
  const out: { resolve: (answer: PackageList) => void; reject: (error: Error) => void }[] = [];
  let flying = 0;
  let most = 0;
  const { clicks, read } = watch(() => new Promise<PackageList>((resolve, reject) => {
    flying += 1; most = Math.max(most, flying);
    out.push({ resolve: (answer) => { flying -= 1; resolve(answer); }, reject: (error) => { flying -= 1; reject(error); } });
  }));
  const first = outcome(clicks.ended([click("a")]));
  const second = outcome(clicks.ended([click("b", "off", "npm:x")]));
  const page = clicks.read();
  expect(clicks.read()).toBe(page);
  await vi.advanceTimersByTimeAsync(3 * REREAD_MS);
  expect([read.mock.calls.length, flying]).toEqual([1, 1]);
  // The read that was out began before the second click and says nothing of it; the one kept behind it is one read for everyone who asked.
  out[0]!.resolve(list([], [end("install", true), end("off", true, { source: "npm:x" })]));
  await vi.advanceTimersByTimeAsync(0);
  expect([read.mock.calls.length, flying, first.said, second.said]).toEqual([2, 1, "done", undefined]);
  const later = clicks.read();
  out[1]!.reject(new Error("packages answered 502"));
  await expect(page).rejects.toThrow("packages answered 502");
  await vi.advanceTimersByTimeAsync(0);
  expect([read.mock.calls.length, flying]).toEqual([3, 1]);
  const answer = list([], [end("install", true), end("off", true, { source: "npm:x" })]);
  out[2]!.resolve(answer);
  expect(await later).toBe(answer);
  expect([second.said, clicks.reading, most]).toEqual(["done", false, 1]);
  await vi.advanceTimersByTimeAsync(10 * REREAD_MS);
  expect(read).toHaveBeenCalledTimes(3);
});

it("hears nothing of a click from a read that began before the click was answered", async () => {
  let early!: (answer: PackageList) => void;
  const { clicks, world } = watch(() => new Promise<PackageList>((resolve) => { early = resolve; }));
  const opening = clicks.read();
  world.answer = list([click("a")], []);
  const told = outcome(clicks.ended([click("a")]));
  // The opening's read says the row is empty, as it was before the click.
  early(list([], []));
  await opening;
  await vi.advanceTimersByTimeAsync(0);
  expect(told.said).toBeUndefined();
  world.answer = list([], [end("install", true)]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(told.said).toBe("done");
});

it("settles nothing from a list that carries no word of clicks", async () => {
  const { clicks, world } = watch(list(undefined, undefined));
  const told = outcome(clicks.ended([click("a")]));
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  world.answer = list([], undefined);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  world.answer = list(undefined, [end("install", true)]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect([told.said, clicks.reading]).toEqual([undefined, true]);
  world.answer = list([], [end("install", true)]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(told.said).toBe("done");
});

it("ends a click by the list's word for its source and its op: done, or failed with the end's reason", async () => {
  const done = watch(list([], [end("remove", true, { at: 7 })]));
  expect(await done.clicks.ended([click("a", "remove")])).toBe("done");
  expect([...done.clicks.said]).toEqual([`${KEEPA}\u00007`]);
  const failed = watch(list([], [end("install", false, { reason: "pi_failed", detail: "npm error E404", at: 8 })]));
  const refused = await failed.clicks.ended([click("a")]).catch((error: unknown) => error);
  expect(refused).toMatchObject({ message: "pi_failed", clicks: [{ reason: "pi_failed", detail: "npm error E404" }] });
  expect([...failed.clicks.said]).toEqual([`${KEEPA}\u00008`]);
  const wordless = watch(list([], [end("install", false)]));
  await expect(wordless.clicks.ended([click("a")])).rejects.toThrow(/^$/);
});

it("follows the entry another click folded over its own, and ends with that entry's end", async () => {
  // An off was sent; an on from elsewhere took its place in the row, as the row folds two switches.
  const { clicks, world } = watch(list([click("b", "on")], []));
  const told = outcome(clicks.ended([click("a", "off")]));
  await vi.advanceTimersByTimeAsync(0);
  expect(told.said).toBeUndefined();
  world.answer = list([], [end("on", true)]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(told.said).toBe("done");
  // An install does not fold over a switch: the click whose entry is gone has ended, and nothing says how.
  const other = watch(list([click("c", "install")], []));
  expect(await other.clicks.ended([click("a", "off")])).toBe("unsaid");
  // A remove written after the switch that took this click's place does not hide it: the click is out while that switch waits, and
  // ends with no word of how once it is gone, since the list keeps no end under an entry that still waits.
  const behind = watch(list([click("b", "on"), click("c", "remove")], []));
  const waits = outcome(behind.clicks.ended([click("a", "off")]));
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(waits.said).toBeUndefined();
  behind.world.answer = list([click("c", "remove")], []);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(waits.said).toBe("unsaid");
});

it("ends a click the list keeps no end for as unsaid, and claims nothing of it", async () => {
  const { clicks } = watch(list([], [end("remove", true), end("install", true, { source: "npm:other" })]));
  expect(await clicks.ended([click("a", "install")])).toBe("unsaid");
  expect(clicks.said.size).toBe(0);
});

it("settles several clicks together: failed if any failed, else unsaid if any was, else done", async () => {
  const A = "npm:a", B = "npm:b", C = "npm:c";
  const sent = [click("1", "install", A), click("2", "install", B), click("3", "install", C)];
  const { clicks, world } = watch(list([sent[2]!], [end("install", true, { source: A }), end("install", false, { source: B, reason: "timed_out" })]));
  const told = outcome(clicks.ended(sent));
  await vi.advanceTimersByTimeAsync(0);
  // One is still out: the two that ended keep what the list said of them then, whatever it says later.
  expect(told.said).toBeUndefined();
  world.answer = list([], [end("install", true, { source: C })]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(told.said).toBe("rejected timed_out");
  const quiet = watch(list([], [end("install", true, { source: A })]));
  expect(await quiet.clicks.ended([click("1", "install", A), click("2", "install", B)])).toBe("unsaid");
});

it("counts an end as said only once its clicks are answered together", async () => {
  const A = "npm:a", B = "npm:b";
  const sent = [click("1", "install", A), click("2", "install", B)];
  const failedA = end("install", false, { source: A, reason: "pi_failed", at: 7 });
  const { clicks, world } = watch(list([sent[1]!], [failedA]));
  const told = outcome(clicks.ended(sent));
  await vi.advanceTimersByTimeAsync(10 * REREAD_MS);
  // The first's failure is not said while the second still runs.
  expect([told.said, [...clicks.said]]).toEqual([undefined, []]);
  world.answer = list([], [end("install", true, { source: B, at: 9 }), failedA]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect([told.said, [...clicks.said].sort()]).toEqual(["rejected pi_failed", [`${A}\u00007`, `${B}\u00009`]]);
});

it("fails every click with the computer's own reason when it answers that it cannot list, and with no other failed read", async () => {
  const { clicks, world } = watch(() => Promise.reject(new Error("packages answered 503")));
  const told = outcome(clicks.ended([click("a")]));
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  // The platform's own words say nothing of how the computer would end a change.
  world.answer = () => Promise.reject(new Error("box_unreachable"));
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect([told.said, clicks.reading]).toEqual([undefined, true]);
  world.answer = () => Promise.reject(new Error("pi_failed"));
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect([told.said, clicks.reading]).toEqual(["rejected pi_failed", false]);
});

it("does not fail a click by a failed list read in the moment it was made", async () => {
  const { clicks, world } = watch(() => Promise.reject(new Error("pi_failed")));
  const told = outcome(clicks.ended([click("a")]));
  await vi.advanceTimersByTimeAsync(REREAD_MS - 1);
  expect(told.said).toBeUndefined();
  world.answer = list([], [end("install", true)]);
  await vi.advanceTimersByTimeAsync(1);
  expect(told.said).toBe("done");
});

it("reads a click until the list says its end, however long the change runs, and starts no read behind one in flight", async () => {
  const hung = watch(() => new Promise<PackageList>(() => undefined));
  const stuck = outcome(hung.clicks.ended([click("a")]));
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  expect([stuck.said, hung.read.mock.calls.length, hung.clicks.reading]).toEqual([undefined, 1, true]);

  const waiting = watch(list([click("a")], []));
  const out = outcome(waiting.clicks.ended([click("a")]));
  // An install from a slow registry runs past four minutes, and is read on: its end at twelve is heard.
  await vi.advanceTimersByTimeAsync(12 * 60_000);
  expect(out.said).toBeUndefined();
  waiting.world.answer = list([], [end("install", true)]);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect([out.said, waiting.clicks.reading]).toEqual(["done", false]);
});

it("hears an end on the page's own read as on the timer's", async () => {
  const { clicks, world } = watch(list([click("a")], []));
  const told = outcome(clicks.ended([click("a")]));
  await vi.advanceTimersByTimeAsync(0);
  world.answer = list([], [end("install", true)]);
  await clicks.read();
  await vi.advanceTimersByTimeAsync(0);
  expect([told.said, clicks.reading]).toEqual(["done", false]);
});
