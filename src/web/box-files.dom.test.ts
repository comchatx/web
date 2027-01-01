// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { eventually } from "../shared/eventually.js";
import { BoxFiles, type BoxFilesAsk, type BoxFilesDrawn } from "./box-files.js";

const ports = {
  say: (key: string) => key, wake: async () => true, why: () => undefined, found: () => 1, notThere: () => {}, tell: () => {}, pasted: () => "pasted.png",
  command: async (one: Readonly<Record<string, unknown>>) => (one["op"] === "begin" ? { data: { upload: String(one["name"]) } } : one["op"] === "end" ? { data: { name: one["upload"] } } : { data: { received: 1 } }),
};

it("keeps each box's files by its card and name, gives a card's message all of them once, and each box its own again where the message was taken back", async () => {
  const files = new BoxFiles(ports);
  const told = new Map<string, BoxFilesDrawn>(), page = {};
  const names = (box: string): readonly string[] | undefined => told.get(box)?.names;
  const ask = (card: string, box: string, op: "add" | "paste", name: string): BoxFilesDrawn => files.ask("inbox", card, box, { op, files: [new File(["x"], name)] }, page, (drawn) => { told.set(`${card} ${box}`, drawn); return true; });
  expect([files.ready("inbox", "a.md"), ask("a.md", "q1", "add", "a.csv").ready, files.ready("inbox", "a.md"), files.ready("inbox", "b.md")]).toEqual([true, false, false, true]);
  ask("a.md", "q2", "paste", "image.png"); ask("a.md.b", "q1", "add", "c.csv");
  await eventually(() => expect([names("a.md q1"), names("a.md q2"), names("a.md.b q1")]).toEqual([["a.csv"], ["pasted.png"], ["c.csv"]]));
  // A page drawn again asks for a box of the same name and finds what it holds.
  expect(files.ask("inbox", "a.md", "q1", { op: "read" }, page, (drawn) => { told.set("a.md q1", drawn); return true; })).toMatchObject({ names: ["a.csv"], ready: true });
  expect([files.take("inbox", "a.md"), files.take("inbox", "a.md.b"), names("a.md q1"), told.get("a.md q1")!.html]).toEqual([["a.csv", "pasted.png"], ["c.csv"], [], ""]);
  files.back("inbox", "a.md");
  expect([names("a.md q1"), names("a.md q2"), names("a.md.b q1")]).toEqual([["a.csv"], ["pasted.png"], []]);
  files.take("inbox", "a.md"); files.back("inbox", "a.md.b");
  expect([files.take("inbox", "a.md"), files.take("inbox", "a.md.b")]).toEqual([[], ["c.csv"]]);
});

it("tells every page that shows a box, until that page is gone: added, taken out, sent and given back in one, the others have the same", async () => {
  const files = new BoxFiles(ports), heard: Record<string, (readonly string[])[]> = { tab: [], own: [] }, here = new Set(["tab", "own"]), pages: Record<string, object> = { tab: {}, own: {} };
  const ask = (who: string, asked: BoxFilesAsk): BoxFilesDrawn => files.ask("inbox", "a.md", "q1", asked, pages[who]!, (drawn) => { if (!here.has(who)) return false; heard[who]!.push(drawn.names); return true; });
  const last = (): unknown => [heard["tab"]!.at(-1), heard["own"]!.at(-1)];
  ask("tab", { op: "add", files: [new File(["x"], "a.csv")] }); ask("own", { op: "read" });
  await eventually(() => expect(last()).toEqual([["a.csv"], ["a.csv"]]));
  ask("own", { op: "add", files: [new File(["x"], "b.csv")] });
  await eventually(() => expect(last()).toEqual([["a.csv", "b.csv"], ["a.csv", "b.csv"]]));
  ask("own", { op: "remove", id: /data-card="([^"]+)"/.exec(ask("own", { op: "read" }).html)![1]! });
  expect(last()).toEqual([["b.csv"], ["b.csv"]]);
  expect([files.take("inbox", "a.md"), last()]).toEqual([["b.csv"], [[], []]]);
  files.back("inbox", "a.md");
  expect(last()).toEqual([["b.csv"], ["b.csv"]]);
  // The card's own page closed: the tab's goes on hearing, and the one that is gone is told nothing.
  here.delete("own"); const before = heard["own"]!.length;
  files.take("inbox", "a.md");
  expect([last(), heard["own"]!.length]).toEqual([[[], ["b.csv"]], before]);
});
