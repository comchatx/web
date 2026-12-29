import { describe, expect, it } from "vitest";
import type { Blocked } from "./box-state.js";
import { ACT_WORDS, begins, kindOf, MINUTE_MS, scene, turnOf, type Card, type Kind, type SceneInput } from "./cx-scene.js";
import { EMPTY, type Block, type Item, type StreamState } from "./stream-model.js";
import { text } from "./strings.js";

const user = (words: string): Item => ({ kind: "user", key: "u", text: words, pending: false, at: undefined });
const answer = (blocks: readonly Block[], draft = true): Item => ({ kind: "assistant", key: "a", blocks, draft, stopReason: undefined, errorMessage: undefined });
const tool = (command: string, done = false): Block => ({ kind: "tool_call", id: "t", name: "bash", args: { command }, argsText: "", partial: undefined, result: done ? { text: "ok", isError: false } : undefined });
const at = (items: readonly Item[], turn: boolean | undefined = true): StreamState => ({ ...EMPTY, items, turn });
/** What the answer is doing when pi is at work exactly while the stream's turn runs. */
const turnIn = (stream: StreamState) => turnOf(stream, stream.turn === true);
const NOW = 1_000_000;
const awake: SceneInput = {
  pending: false, computer: "on", stream: at([], false), atWork: false, refusal: undefined, floor: false, unreachable: false, asking: false, low: false,
  typing: false, draft: 0, sleepDueAt: undefined, now: NOW,
};
const asleep: SceneInput = { ...awake, computer: "off" };
const working = (items: readonly Item[]): SceneInput => ({ ...awake, stream: at(items), atWork: true });
const refused = (reason: string): Blocked => ({ kind: "refused", reason });
const failed = (status: number | undefined, reason?: string, step: "box" | "session" = "box"): Blocked => ({ kind: "failed", step, status, reason });
const said = (card: Card, language: "en" | "zh" = "zh") => [text(language, card.title.key, card.title.values), ...card.acts.map((act) => text(language, ACT_WORDS[act]))];
const KINDS: readonly Kind[] = ["unknown", "off", "starting", "on", "working", "failed", "balance", "unreachable", "unreachableAsleep"];

describe("what the answer is doing, from the stream's last block", () => {
  it("is nothing while pi is not at work, whatever the stream holds", () => {
    expect(turnIn(at([user("hi"), answer([{ kind: "text", text: "draft" }])], false))).toBe("none");
    expect(turnOf({ ...EMPTY, items: [user("hi")], turn: undefined }, false)).toBe("none");
  });

  it("reads a message sent before the box has named its turn: pi is at work from the send", () => {
    expect(turnOf({ ...EMPTY, items: [user("hi")], turn: undefined }, true)).toBe("reading");
    expect(turnOf(at([user("hi")], false), true)).toBe("reading");
  });

  it("reads the message sent until something comes back, thinks, writes, and analyses while any step runs, whatever its command buys", () => {
    expect(turnIn(at([user("hi")]))).toBe("reading");
    expect(turnIn(at([user("hi"), answer([])]))).toBe("reading");
    expect(turnIn(at([user("hi"), answer([{ kind: "thinking", text: "hmm" }])]))).toBe("thinking");
    expect(turnIn(at([user("hi"), answer([{ kind: "thinking", text: "hmm" }, { kind: "text", text: "So" }])]))).toBe("writing");
    expect(turnIn(at([user("hi"), answer([tool("cx raw keepa --method GET --path /product")], false)]))).toBe("analysing");
    expect(turnIn(at([user("hi"), answer([tool("  cx raw keepa")])]))).toBe("analysing");
  });

  it("calls any other running tool, a tool done before the next message, and a landed thought analysing", () => {
    expect(turnIn(at([user("hi"), answer([tool("ls -la")], false)]))).toBe("analysing");
    expect(turnIn(at([user("hi"), answer([tool("cx rawer x")], false)]))).toBe("analysing");
    expect(turnIn(at([user("hi"), answer([tool("cx raw a", true)], false)]))).toBe("analysing");
    expect(turnIn(at([user("hi"), answer([{ kind: "thinking", text: "hmm" }], false)]))).toBe("analysing");
    expect(turnIn(at([user("hi"), { kind: "tool_result", key: "r", toolName: "bash", result: { text: "", isError: false } }]))).toBe("analysing");
  });
});

describe("which of its kinds the corner is in", () => {
  it("is under the floor for an account without a computer, a start while one is asked, and unknown for a box not read, whatever else is known", () => {
    for (const computer of ["unknown", "off", "starting", "on", "closing"] as const) expect(kindOf({ ...awake, computer, pending: true })).toBe("balance");
    expect(kindOf({ ...asleep, computer: "starting", refusal: refused("volume_capacity"), floor: true, unreachable: true })).toBe("starting");
    // Off is never drawn for a computer the account has not named: not under the floor, not out of reach, not after a refusal.
    expect(kindOf({ ...asleep, computer: "unknown", refusal: refused("balance"), floor: true, unreachable: true })).toBe("unknown");
  });

  it("is on or working for a box heard awake, off for one asleep, closing wherever the account says so, and out of reach by what was last heard", () => {
    expect([kindOf(awake), kindOf(working([user("hi")])), kindOf(asleep), kindOf({ ...awake, computer: "closing" }), kindOf({ ...asleep, computer: "closing" })]).toEqual(["on", "working", "off", "closing", "closing"]);
    // A tab that pressed nothing draws the account's close as the switch-off it is: 正在关机, nothing to press.
    expect(scene({ ...awake, computer: "closing" }).cards.computer).toEqual({ title: { key: "cx.computer.closing" }, acts: [] });
    expect([kindOf({ ...awake, unreachable: true }), kindOf({ ...working([user("hi")]), unreachable: true }), kindOf({ ...asleep, unreachable: true })]).toEqual(["unreachable", "unreachable", "unreachableAsleep"]);
  });

  it("offers an organization's member no press that stops the work on the computer's card while it runs, cx's Stop kept, and its 关机 at rest", () => {
    const busy = scene({ ...working([user("hi")]), member: true });
    expect([busy.cards.computer.acts, busy.cards.cx.acts, scene({ ...awake, member: true }).cards.computer.acts, scene(working([user("hi")])).cards.computer.acts]).toEqual([[], ["stop"], ["off"], ["stopOff"]]);
  });

  it("offers 停止并关机 on the computer's card while anyone's work runs on it and this page's cx rests, to a person and an admin, never to a member", () => {
    const acts = (input: Partial<SceneInput>): readonly string[] => scene({ ...awake, ...input }).cards.computer.acts;
    expect([acts({ boxWorks: true }), acts({ boxWorks: false }), acts({ boxWorks: true, member: false }), acts({ boxWorks: true, member: true }), acts({ boxWorks: true, asking: true })])
      .toEqual([["stopOff"], ["off"], ["stopOff"], ["off"], []]);
    expect(scene({ ...awake, boxWorks: true }).cards.computer.title).toEqual(scene(awake).cards.computer.title);
  });

  it("draws cx at rest at its desk out of reach, whatever the turn last heard was doing", () => {
    const writing = working([user("hi"), { kind: "assistant", key: "a", blocks: [{ kind: "text", text: "Point 1." }], draft: true, stopReason: undefined, errorMessage: undefined }]);
    const drawn = (input: SceneInput): readonly unknown[] => { const one = scene(input); return [one.state, one.out, one.signals.reading, one.signals.thinking, one.signals.dot, one.mark]; };
    expect(scene(writing).out).toBe(true);
    for (const input of [writing, working([user("hi")]), awake]) expect(drawn({ ...input, unreachable: true })).toEqual(["ready", false, false, false, "heard", true]);
  });

  it("ends a start in the one kind its answer names: the balance, an account without a computer, no answer at all, and anything else a failure", () => {
    expect(["balance", "volume_capacity", "generation_exhausted", "not_provisioned"].map((reason) => kindOf({ ...asleep, refusal: refused(reason) })))
      .toEqual(["balance", "failed", "failed", "failed"]);
    expect(kindOf({ ...asleep, refusal: failed(409, "box_pending") })).toBe("balance");
    expect([kindOf({ ...asleep, refusal: failed(503, "indeterminate") }), kindOf({ ...asleep, refusal: failed(500, "box is closing", "session") })]).toEqual(["failed", "failed"]);
    expect(kindOf({ ...asleep, refusal: failed(undefined) })).toBe("unreachableAsleep");
    expect(kindOf({ ...asleep, floor: true, refusal: refused("volume_capacity") })).toBe("balance");
    // What an open came to is about a computer off: one the account says is on since is on.
    expect(kindOf({ ...awake, refusal: refused("volume_capacity"), floor: true })).toBe("on");
  });
});

describe("the two cards", () => {
  const cards = (input: SceneInput, language: "en" | "zh" = "zh") => { const drawn = scene(input).cards; return { cx: said(drawn.cx, language), computer: said(drawn.computer, language) }; };

  it("answer in every kind with one line of what each is doing now", () => {
    const inputs: readonly SceneInput[] = [
      { ...asleep, computer: "unknown" }, asleep, { ...asleep, computer: "starting" }, awake, working([user("hi")]),
      { ...asleep, refusal: failed(502) }, { ...asleep, floor: true }, { ...awake, unreachable: true }, { ...asleep, unreachable: true },
    ];
    expect(inputs.map((input) => scene(input).kind)).toEqual(KINDS);
    for (const input of inputs) for (const language of ["en", "zh"] as const) {
      const drawn = cards(input, language);
      for (const line of [...drawn.cx, ...drawn.computer]) expect(line, `${scene(input).kind} ${language}`).not.toMatch(/^$|^cx\.|\{|请稍后再试|try again later/i);
    }
  });

  it("title cx's card with the computer card's own words in every state where the computer is not on, and with nothing to press", () => {
    const notOn: readonly SceneInput[] = [
      asleep, { ...asleep, computer: "starting" }, { ...asleep, floor: true }, { ...asleep, refusal: refused("volume_capacity") }, { ...asleep, refusal: failed(502) },
      { ...asleep, unreachable: true }, { ...awake, restarting: true }, { ...awake, computer: "closing" },
    ];
    for (const input of notOn) for (const language of ["en", "zh"] as const) {
      const drawn = cards(input, language);
      expect(drawn.cx, `${scene(input).kind} ${language}`).toEqual([drawn.computer[0]]);
      expect(drawn.cx.join(" ")).not.toMatch(/休眠|唤醒|asleep|waking/);
    }
  });

  it("offer the switch where the computer is off, on the computer's card alone, and nothing where it cannot be switched on", () => {
    expect(cards(asleep)).toEqual({ cx: ["cx 的电脑已关机"], computer: ["cx 的电脑已关机", "开机"] });
    expect(cards(asleep, "en")).toEqual({ cx: ["cx's computer is off"], computer: ["cx's computer is off", "Switch on"] });
    // Under the floor neither card has an action or a word of money: the closed message box carries both.
    for (const input of [{ ...asleep, floor: true }, { ...asleep, refusal: refused("balance") }]) expect(cards(input)).toEqual({ cx: ["cx 的电脑已关机"], computer: ["cx 的电脑已关机"] });
    for (const language of ["en", "zh"] as const) expect(Object.values(cards({ ...asleep, floor: true }, language)).flat().join(" ")).not.toMatch(/余额|充值|balance|top up|\$/i);
  });

  it("say a start with nothing to press, and draw an account without a computer as under the floor", () => {
    expect(cards({ ...asleep, computer: "starting" })).toEqual({ cx: ["cx 的电脑正在开机"], computer: ["cx 的电脑正在开机"] });
    expect(cards({ ...awake, pending: true })).toEqual({ cx: ["cx 的电脑已关机"], computer: ["cx 的电脑已关机"] });
    expect(cards({ ...asleep, refusal: failed(409, "box_pending") })).toEqual({ cx: ["cx 的电脑已关机"], computer: ["cx 的电脑已关机"] });
  });

  it("offer Try again and then Get help on the computer's card where a start did not happen, and none on cx's: no control stands in both", () => {
    // Fly refusing a Machine past the organisation's ceiling answers the open `indeterminate` at the Machine's making: a start that failed.
    expect(cards({ ...asleep, refusal: failed(503, "indeterminate") })).toEqual({ cx: ["cx 的电脑开机失败"], computer: ["cx 的电脑开机失败", "重试", "获取帮助"] });
    expect(cards({ ...asleep, refusal: refused("volume_capacity") })).toEqual({ cx: ["cx 的电脑开机失败"], computer: ["cx 的电脑开机失败", "重试", "获取帮助"] });
    expect(cards({ ...asleep, refusal: failed(502) })).toEqual({ cx: ["cx 的电脑开机失败"], computer: ["cx 的电脑开机失败", "重试", "获取帮助"] });
    expect(cards({ ...asleep, refusal: failed(502) }, "en")).toEqual({ cx: ["cx's computer didn't switch on"], computer: ["cx's computer didn't switch on", "Try again", "Get help"] });
  });

  it("offer Stop on cx and Stop and switch off on its computer while cx works", () => {
    expect(cards(working([user("hi")]))).toEqual({ cx: ["cx 正在工作", "停止"], computer: ["cx 正在使用电脑", "停止并关机"] });
    expect(cards(working([user("hi")]), "en")).toEqual({ cx: ["cx is working", "Stop"], computer: ["cx is using its computer", "Stop and switch off"] });
  });

  it("say only that the page is reconnecting where it cannot know more, on both cards", () => {
    for (const input of [{ ...asleep, computer: "unknown" as const }, { ...awake, unreachable: true }]) expect(cards(input)).toEqual({ cx: ["正在重新连接"], computer: ["正在重新连接"] });
    expect(cards({ ...asleep, unreachable: true })).toEqual({ cx: ["正在重新连接"], computer: ["正在重新连接"] });
    expect(cards({ ...asleep, refusal: failed(undefined) }, "en")).toEqual({ cx: ["Reconnecting"], computer: ["Reconnecting"] });
  });

  it("say when the computer switches itself off in whole minutes rounded down, an hour and more in hours, the last minute in its own words, and no time where no sleep is due", () => {
    const title = (left: number | undefined, language: "en" | "zh" = "zh") => cards({ ...awake, sleepDueAt: left === undefined ? undefined : NOW + left }, language).computer;
    expect(title(10 * MINUTE_MS - 1)).toEqual(["cx 的电脑已开机，9 分钟后关机", "关机"]);
    expect(title(2 * MINUTE_MS)).toEqual(["cx 的电脑已开机，2 分钟后关机", "关机"]);
    expect([title(2 * MINUTE_MS - 1)[0], title(MINUTE_MS + 1)[0]]).toEqual(["cx 的电脑已开机，1 分钟后关机", "cx 的电脑已开机，1 分钟后关机"]);
    // A minute left is the yawn's minute: the card says 1 分钟内 from the moment cx is sleepy.
    expect([title(MINUTE_MS)[0], title(MINUTE_MS - 1)[0], title(0)[0], title(-5000)[0]]).toEqual(Array(4).fill("cx 的电脑已开机，1 分钟内关机"));
    expect([title(undefined), title(undefined, "en")]).toEqual([["cx 的电脑已开机", "关机"], ["cx's computer is on", "Switch off"]]);
    expect([title(9.5 * MINUTE_MS, "en")[0], title(1.5 * MINUTE_MS, "en")[0], title(1000, "en")[0]])
      .toEqual(["cx's computer is on for 9 more minutes", "cx's computer is on for 1 more minute", "cx's computer is on for under a minute more"]);
    // An hour and more, which a seller's own idle time reaches, is said in hours and minutes, as the computer's window says it.
    expect([title(60 * MINUTE_MS + 1)[0], title(90.5 * MINUTE_MS)[0], title(480 * MINUTE_MS, "en")[0], title(59.9 * MINUTE_MS)[0]])
      .toEqual(["cx 的电脑已开机，1 小时后关机", "cx 的电脑已开机，1 小时 30 分钟后关机", "cx's computer is on. Switches off in 8 hr", "cx 的电脑已开机，59 分钟后关机"]);
    expect(cards(awake).cx).toEqual(["cx 已就绪", "整理上下文"]);
    // On, with a pi that did not start: cx is not said to be ready, on its card or by a word of its own.
    expect(cards({ ...awake, unstarted: true })).toEqual({ ...cards(awake), cx: ["cx 的电脑已开机"] });
    expect(scene({ ...awake, unstarted: true }).speaks).toBe("working");
  });

  it("name a computer kept on with a new version waiting as on with it, and only one that is on", () => {
    expect([cards({ ...awake, newer: true }).computer, cards({ ...awake, newer: true }, "en").computer])
      .toEqual([["cx 的电脑已开机，有新版本", "关机"], ["cx's computer is on. New version available", "Switch off"]]);
    expect(cards({ ...asleep, newer: true }).computer).toEqual(cards(asleep).computer);
  });

  it("say a restart on both in the computer's words, whatever the computer was doing, with nothing offered", () => {
    expect([cards({ ...awake, restarting: true }), cards({ ...awake, restarting: true }, "en")]).toEqual([
      { cx: ["正在重启…"], computer: ["正在重启…"] }, { cx: ["Restarting…"], computer: ["Restarting…"] },
    ]);
  });

  it("say a switch-off on both: both in the computer's words, nothing offered, its power light a start's", () => {
    expect([cards({ ...awake, computer: "closing" }), cards({ ...awake, computer: "closing" }, "en")]).toEqual([
      { cx: ["cx 的电脑正在关机"], computer: ["cx 的电脑正在关机"] }, { cx: ["cx's computer is switching off"], computer: ["cx's computer is switching off"] },
    ]);
    const drawn = scene({ ...awake, computer: "closing" });
    expect([drawn.state, drawn.signals.dot, drawn.out]).toEqual(["sleeping", "starting", false]);
  });

  it("offer nothing on an idle computer while something asked from a card has not answered", () => {
    expect(cards({ ...awake, asking: true })).toEqual({ cx: ["cx 已就绪"], computer: ["cx 的电脑已开机"] });
  });
});

describe("what cx says as a kind begins", () => {
  it("says nothing of a start, which the line beside cx's desk says, and that the computer came up only after one", () => {
    for (const was of [undefined, "unknown", "off", "failed", "balance"] as const) expect(begins(was, "starting"), String(was)).toBeUndefined();
    expect(begins("starting", "on")).toEqual({ key: "cx.say.ready", stays: "moment" });
    for (const was of [undefined, "unknown", "off", "working", "unreachable"] as const) expect(begins(was, "on"), String(was)).toBeUndefined();
  });

  it("says a start that did not happen until the person acts", () => {
    expect((["failed", "balance"] as const).map((now) => begins("starting", now))).toEqual([
      { key: "cx.say.failed", stays: "act" }, { key: "cx.say.balance", stays: "act" },
    ]);
    expect((["cx.say.failed", "cx.say.balance", "cx.say.ready"] as const).map((key) => [text("zh", key), text("en", key)])).toEqual([
      ["开机失败", "Didn't switch on"], ["余额不足", "Balance too low"], ["已就绪", "Ready"],
    ]);
  });

  it("says out of reach for a moment, once across its two", () => {
    expect([begins("on", "unreachable"), begins("off", "unreachableAsleep")]).toEqual([{ key: "status.reconnecting", stays: "moment" }, { key: "status.reconnecting", stays: "moment" }]);
    expect([begins("unreachable", "unreachableAsleep"), begins("unreachableAsleep", "unreachable")]).toEqual([undefined, undefined]);
  });

  it("says nothing while cx works, as the computer goes off, before the first reading, or of a kind it was already in", () => {
    for (const was of [undefined, ...KINDS]) for (const now of ["working", "off", "unknown"] as const) expect(begins(was, now), `${was} ${now}`).toBeUndefined();
    for (const kind of KINDS) expect(begins(kind, kind), kind).toBeUndefined();
  });
});

describe("cx at its computer", () => {
  it("draws the computer asleep, coming on and on, with its light", () => {
    expect(scene(asleep)).toMatchObject({ kind: "off", state: "sleeping", signals: { dot: "asleep", reason: undefined, heard: false }, mark: false });
    expect(scene({ ...asleep, computer: "starting" })).toMatchObject({ kind: "starting", state: "waking", signals: { dot: "starting", reason: undefined } });
    expect(scene(awake)).toMatchObject({ kind: "on", state: "ready", signals: { dot: "ready", heard: false }, out: false, mark: false });
    expect(scene({ ...awake, pending: true })).toMatchObject({ kind: "balance", state: "sleeping", signals: { dot: "asleep", reason: "balance" } });
  });

  it("draws a box not read yet as a dark screen with cx at rest and the hollow light, never asleep and with no glyph", () => {
    const unread = scene({ ...asleep, computer: "unknown", floor: true, refusal: refused("balance"), unreachable: true, low: false });
    expect(unread).toMatchObject({ kind: "unknown", state: "ready", signals: { dot: "heard", heard: true, reason: undefined }, out: false, mark: false });
    // Out of reach before it was ever heard, it is drawn so and speaks as a break does after: 「正在重新连接」.
    expect([unread.speaks, scene({ ...asleep, computer: "unknown", low: false }).speaks]).toEqual(["unreachable", "unknown"]);
  });

  it("draws a start that did not happen by its glyph: the coin, the bang, and no signal", () => {
    expect(scene({ ...asleep, floor: true })).toMatchObject({ state: "sleeping", signals: { reason: "balance" } });
    expect(scene({ ...asleep, refusal: failed(500, undefined, "session") })).toMatchObject({ state: "sleeping", signals: { reason: "failed" } });
    expect(scene({ ...asleep, refusal: refused("generation_exhausted") }).signals.reason).toBe("failed");
    expect(scene({ ...asleep, unreachable: true })).toMatchObject({ state: "sleeping", signals: { reason: "unreachable", dot: "asleep" }, mark: false });
    // A refusal is about opening: an awake box under the floor keeps its screen lit.
    expect(scene({ ...awake, floor: true }).signals.reason).toBeUndefined();
  });

  it("holds the last-heard picture out of reach with the computer on: lit, cx at rest, the hollow light, and the page's own mark", () => {
    expect(scene({ ...awake, unreachable: true })).toMatchObject({ kind: "unreachable", state: "ready", signals: { dot: "heard", heard: false, reason: undefined }, mark: true });
  });

  it("types while the person types and keeps the draft on its screen, only while the computer is on and free", () => {
    expect(scene({ ...awake, typing: true, draft: 12 }).signals).toMatchObject({ typing: true, draft: 12 });
    expect(scene({ ...awake, draft: 12 }).signals).toMatchObject({ typing: false, draft: 12 });
    expect(scene({ ...asleep, typing: true, draft: 12 }).signals).toMatchObject({ typing: false, draft: 0 });
    expect(scene({ ...working([user("hi"), answer([{ kind: "text", text: "So" }])]), typing: true, draft: 12 }).signals).toMatchObject({ typing: false, draft: 0 });
  });

  it("reads the message sent at its desk, and is out beside the answer from the first thing back until nothing is at work", () => {
    expect(scene(working([user("price history")]))).toMatchObject({ kind: "working", state: "ready", signals: { reading: true, draft: 13, dot: "working" }, out: false });
    expect(scene({ ...awake, stream: { ...EMPTY, items: [user("price history")], turn: undefined }, atWork: true })).toMatchObject({ kind: "working", signals: { reading: true, draft: 13, dot: "working" } });
    expect(scene(working([user("hi"), answer([{ kind: "thinking", text: "hmm" }])]))).toMatchObject({ state: "ready", signals: { thinking: true }, out: true });
    expect(scene(working([user("hi"), answer([tool("cx raw a")], false)]))).toMatchObject({ state: "analysing", signals: { reading: false, thinking: false }, out: true });
    expect(scene(working([user("hi"), answer([{ kind: "text", text: "Four" }])]))).toMatchObject({ state: "writing", signals: { text: 4 }, out: true });
    expect(scene({ ...awake, stream: at([user("hi"), answer([{ kind: "text", text: "Four" }], false)], false) }).out).toBe(false);
  });

  it("keeps its pose when a message is sent while it works: the message waits below the answer", () => {
    const queued: Item = { kind: "user", key: "q", text: "and one more", pending: true, at: undefined, queued: true };
    const writing = [user("hi"), answer([{ kind: "text", text: "Four" }])];
    expect(scene(working([...writing, queued]))).toMatchObject({ state: "writing", signals: { text: 4, reading: false }, out: true });
    expect(turnIn(at([...writing, queued]))).toBe("writing");
    // Asleep or switching on, cx is at its desk however the message was sent.
    expect(scene({ ...working([user("hi")]), computer: "starting" }).out).toBe(false);
  });

  it("does not draw cx writing beside a finished answer while a compaction runs after it, and keeps it writing into the turn's end otherwise", () => {
    const finished = [user("hi"), answer([{ kind: "text", text: "Four" }], false)];
    const compacting = { ...at(finished), tidying: true };
    expect(scene({ ...working(finished), stream: compacting }).state).not.toBe("writing");
    expect(turnIn(compacting)).toBe("analysing");
    // Between the answer's entry and the turn's end nothing is analysed: cx does not turn to its rows for a moment before it rests.
    expect(turnIn(at(finished))).toBe("writing");
    expect(scene(working(finished)).state).toBe("writing");
  });

  it("yawns in the box's last minute before sleep, and not while the person types or a turn runs", () => {
    const due = (inMs: number, over: Partial<SceneInput> = {}) => scene({ ...awake, sleepDueAt: NOW + inMs, ...over });
    expect(due(MINUTE_MS + 1).signals.sleepy).toBe(false);
    expect(due(MINUTE_MS).signals.sleepy).toBe(true);
    expect(due(1000, { typing: true }).signals.sleepy).toBe(false);
    expect(due(1000, working([user("hi")])).signals.sleepy).toBe(false);
    expect(scene(awake).signals.sleepy).toBe(false);
  });

  it("keeps the coin on the screen while the balance is under one unit", () => {
    expect(scene({ ...awake, low: true }).signals.low).toBe(true);
    expect(scene(awake).signals.low).toBe(false);
  });
});
