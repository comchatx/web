// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { HeldMessage, Me } from "./backend.js";
import type { StreamEvent } from "./stream-model.js";
import { MessageRows } from "./message-rows.js";
import { PlatformBackend } from "./platform-backend.js";
import { StreamView } from "./stream-view.js";
import { text } from "./strings.js";
import { Visit } from "./visit.js";

// Every tab of an account draws the messages cx's computer holds while cx works, from the computer's own queue, in its order: one sent
// in another tab, one sent behind it, and both in a tab opened meanwhile. When a close ends pi with its queue, the chat's record says
// what pi read: a message pi recorded is never given back, and one it only held goes back to its writer's message box once, whichever of
// the record and the computer's `off` reaches the tab first.

const EPOCH = "c".repeat(32);
const ME: Me = { kind: "signed_in", account: "acct", email: undefined, name: undefined, box: "provisioned", balance: { available: 1000, open_floor: 10, can_open: true }, money: { currency: "USD", unitsPerMinor: 1 }, spending: undefined };
type Stored = { readonly epoch: string; readonly seq: number; readonly entryId: string; readonly body: Readonly<Record<string, unknown>>; readonly read?: string };
type Row = { readonly id: string; readonly words: string; readonly at: number; taken?: true };
type Ear = { readonly hear: (event: StreamEvent) => void; readonly end: () => void; open: boolean };

/** One computer, its pi and the steward's word on pi's queue, as every tab's stream hears it; the clock is the test's. */
function computer() {
  let now = 1_000;
  let running = false;
  let machine: "on" | "closing" | "off" = "on";
  /** Another tab opens the computer as a page's read of the store after an off is under way; `holding`, its pi holds what the last one did. */
  let opensOnRead: { readonly holding: boolean } | undefined;
  /** The box closes under a step: each message it would send on is refused, and leaves pi's queue unrecorded. */
  let closingSteps = false;
  /** The chat's model is gone under a step: each message it would send on is refused, and named back in its answer. */
  let goneSteps = false;
  /** A computer started before the step: its steward hands the step to pi, which knows no such command; an abort stops pi's run. */
  let beforeStep = false;
  let overHttp = false;
  let stopRefused: { readonly status: number; readonly error: string } | undefined;
  const commands: string[] = [];
  const http: Array<{ readonly code: number; readonly command: string; readonly error: string }> = [];
  const rpc = new PlatformBackend({
    fetch: async (input, init) => {
      expect([input, init?.method]).toEqual(["/command", "POST"]);
      const sent = JSON.parse(String(init?.body)) as { command: { type: string } };
      const command = sent.command.type;
      const { status: code, error } = stopRefused ?? { status: 200, error: `Unknown command: ${command}` };
      http.push({ code, command, error });
      return code === 200 ? Response.json({ type: "response", command, success: false, error }) : Response.json({ error }, { status: code });
    },
    eventSource: () => { throw new Error("no live stream"); }, clientId: "review-tab", go: () => undefined,
    leaving: { set: () => undefined, take: () => false },
  });
  let before: Row[] = [];
  const log: Stored[] = [];
  let rows: Row[] = [];
  const ears: Ear[] = [];
  let made = 0;
  const tell = (event: string, data: Readonly<Record<string, unknown>>): void => { for (const ear of ears) if (ear.open) ear.hear({ event, data: { kind: event, ...data } }); };
  const told = (): readonly Omit<Row, "taken">[] => rows.map(({ id, words, at }) => ({ id, words, at }));
  const store = (body: Readonly<Record<string, unknown>>, read?: string): Stored => {
    const one = { epoch: EPOCH, seq: log.length + 1, entryId: `e${log.length + 1}`, body, ...(read === undefined ? {} : { read }) };
    log.push(one);
    return one;
  };
  const write = (body: Readonly<Record<string, unknown>>, read?: string): Stored => {
    const one = store(body, read);
    for (const ear of ears) if (ear.open) ear.hear({ event: "entry", id: `${EPOCH}:${one.seq}`, data: { kind: "entry", ...one } });
    return one;
  };
  /** pi's record of the waiting `row`, stamped `at`: the steward stores with it the row it read, then says the queue it left. */
  const read = (row: Row, at: number, words = row.words): void => {
    write(user(words, at), row.id);
    rows = rows.filter((other) => other.id !== row.id);
    tell("queue", { waiting: told() });
  };
  const user = (words: string, at: number): Readonly<Record<string, unknown>> => ({ form: "message", role: "user", content: words, timestamp: at });
  const box = {
    get now() { return now; },
    tick(ms: number) { now += ms; },
    get rows() { return rows; },
    set machine(state: typeof machine) { machine = state; },
    /** pi's loop takes what it holds: each stays a row until its record is told, then leaves. */
    take(): void {
      const taken = rows;
      rows = rows.map((row) => ({ ...row, taken: true as const }));
      for (const row of taken) read(row, row.at + 1);
    },
    /** pi's loop takes the first it holds and records it stamped `at`: pi stamps a message as it queues it, after its input hooks. */
    takeFirst(at: number, words?: string): void { read(rows[0]!, at, words); },
    opensOnRead(holding = false) { opensOnRead = { holding }; },
    closesUnderSteps() { closingSteps = true; },
    goneUnderSteps() { goneSteps = true; },
    startedBeforeStep(transport = false) { beforeStep = true; overHttp = transport; },
    refusedStop(status: number, error: string, transport = true) { stopRefused = { status, error }; overHttp = transport; },
    commands, http,
    /** The run answers and ends. */
    answer(words: string): void {
      write({ form: "message", role: "assistant", content: [{ form: "text", text: words }], stopReason: "stop", timestamp: now });
      running = false;
      tell("turn", { running: false });
    },
    /**
     * A close from elsewhere: pi's loop takes what it holds first, or pi goes with it unread. `heard` says which
     * tabs' streams hear the box's tail; the rest find it in the store. `meanwhile` runs as the account reads the computer closing.
     */
    async close(taken: boolean, heard: (ear: number) => boolean, meanwhile: () => Promise<void> = async () => {}): Promise<void> {
      ears.forEach((ear, at) => { if (!heard(at) && ear.open) { ear.open = false; ear.end(); } });
      tell("sleep", { dueInMs: 0 });
      machine = "closing";
      tell("machine", { state: "closing" });
      await meanwhile();
      if (taken) box.take();
      else if (rows.length > 0) { before = rows; rows = []; tell("queue", { waiting: [] }); }
      running = false;
      machine = "off";
      for (const ear of ears) if (ear.open) { ear.open = false; ear.end(); }
    },
  };
  /** One tab of the account: a page of its own, drawn. */
  const tab = (kept: { ids: readonly string[] } = { ids: [] }, held: () => readonly HeldMessage[] = () => []) => {
    const given: string[] = [];
    const heard: Ear[] = [];
    let changed = 0;
    const visit: Visit = new Visit({
      backend: {
        open: async () => ({ kind: "open" }),
        close: async () => "closed",
        restart: async () => undefined,
        history: async (epoch, before) => ({ epoch, entries: [], from: before, earlier: false }),
        takeBack: async () => "taken",
        stream: (since, hear, end) => {
          const ear: Ear = { hear, end, open: true };
          heard.push(ear);
          const after = since === undefined || !since.includes(":") ? 0 : Number(since.slice(since.indexOf(":") + 1)) || 0;
          queueMicrotask(() => {
            if (!ear.open) return;
            if (opensOnRead !== undefined && machine === "off") { if (opensOnRead.holding) rows = before; opensOnRead = undefined; machine = "on"; }
            hear({ event: "entries", data: { kind: "entries", epoch: EPOCH, entries: log.filter((one) => one.seq > after) } });
            // An off box's stream serves the store past its place and ends as the relay ends it.
            if (machine !== "on") { ear.open = false; hear({ event: "end", data: { reason: "box_unavailable", status: 409 } }); return; }
            ears.push(ear);
            hear({ event: "life", data: { kind: "life", epoch: EPOCH } });
            hear({ event: "turn", data: { kind: "turn", running } });
            hear({ event: "queue", data: { kind: "queue", waiting: told() } });
          });
          return () => { ear.open = false; };
        },
        command: async (command) => {
          commands.push(String(command["type"]));
          const words = String(command["message"] ?? "");
          // The box's own step: pi's queue cleared, a Stop's run aborted, and each message cleared sent on in order but the ones named.
          if ((beforeStep && (command["type"] === "cx_stop" || command["type"] === "cx_take_back")) || (command["type"] === "cx_stop" && stopRefused !== undefined)) {
            if (overHttp) return rpc.command(command);
            return { type: "response", command: command["type"], success: false, error: stopRefused?.error ?? `Unknown command: ${String(command["type"])}` };
          }
          if (beforeStep && command["type"] === "abort" && running) {
            running = false;
            write({ form: "message", role: "assistant", content: [], stopReason: "aborted", timestamp: now });
            tell("turn", { running: false });
            return { type: "response", command: "abort", success: true };
          }
          if (command["type"] === "cx_stop" || command["type"] === "cx_take_back") {
            const named = (row: Row): boolean => (command["type"] === "cx_take_back" ? row.id === command["messageId"] : Array.isArray(command["back"]) && command["back"].includes(row.id));
            const took = rows;
            if (command["type"] === "cx_stop" && running) {
              running = false;
              write({ form: "message", role: "assistant", content: [], stopReason: "aborted", timestamp: now });
              tell("turn", { running: false });
            }
            const refused: { id: string; words: string; error: string }[] = [];
            for (const row of took.filter((one) => !named(one))) {
              if (closingSteps) { rows = rows.filter((one) => one.id !== row.id); continue; }
              if (goneSteps) { rows = rows.filter((one) => one.id !== row.id); refused.push({ id: row.id, words: row.words, error: "model_gone" }); continue; }
              if (running) { rows = [...rows.filter((one) => one.id !== row.id), { ...row, at: now }]; tell("queue", { waiting: told() }); continue; }
              running = true;
              tell("turn", { running: true });
              read(row, now);
            }
            const back = took.filter(named);
            rows = rows.filter((one) => !named(one));
            tell("queue", { waiting: told() });
            return { type: "response", command: command["type"], success: true, data: { ...(command["type"] === "cx_take_back" ? { taken: back.length > 0 } : { back: back.map(({ id, words }) => ({ id, words })) }), ...(refused.length === 0 ? {} : { refused }) } };
          }
          if (command["type"] !== "prompt" && command["type"] !== "steer") return { type: "response", command: command["type"], success: true };
          const at = now;
          if (!running) {
            running = true;
            tell("turn", { running: true });
            write(user(words, at));
            return { type: "response", command: command["type"], success: true, data: { disposition: "started" }, sentAt: at };
          }
          rows = [...rows, { id: typeof command["messageId"] === "string" ? command["messageId"] : `box${++made}`, words, at }];
          tell("queue", { waiting: told() });
          return { type: "response", command: command["type"], success: true, data: { disposition: "queued" }, sentAt: at };
        },
      },
      account: async () => ({ ...ME, machine, held: held() } as Me),
      glance: () => {},
      now: () => now,
      later: () => () => {},
      place: { read: () => null, write: () => {} },
      changed: () => { changed++; },
      heard: () => {},
      giveBack: (messages) => { given.push(...messages); },
      sentHere: { read: () => kept.ids, write: (ids) => { kept.ids = ids; } },
    });
    /** The page loaded again: this one hears nothing more, and the next has only what the tab kept. */
    const reload = () => { for (const ear of heard) ear.open = false; return tab(kept); };
    const say = (key: Parameters<typeof text>[1], values?: Parameters<typeof text>[2]): string => text("en", key, values);
    const messageRows = new MessageRows({ say, clock: () => "10:12", fullDate: () => "", said: () => undefined, saidFar: async () => undefined, grew: () => undefined, quote: () => undefined, jump: () => undefined, copy: async () => true, cancel: () => undefined, sendNow: () => undefined, announce: () => undefined, later: () => undefined });
    const controls = { board: (pairs: Parameters<typeof messageRows.board>[0]) => messageRows.board(pairs), quoted: (quotes: Parameters<typeof messageRows.quoted>[0]) => messageRows.quoted(quotes), filed: (names: readonly string[]) => messageRows.filed(names), under: (message: Parameters<typeof messageRows.under>[0]) => messageRows.under(message), waiting: (message: Parameters<typeof messageRows.waiting>[0]) => messageRows.waiting(message) };
    const view = new StreamView({ say, now: () => now, day: () => "Today" });

    /** The person's messages as the tab draws them, `(waiting)` after one cx has not read, in the order drawn. */
    const drawn = (): readonly string[] => {
      view.update(visit.stream);
      return [...view.element.querySelectorAll(".item.user")].map((one) => `${(one.querySelector(".said, p")?.textContent ?? one.textContent ?? "").trim()}${one.classList.contains("waiting") ? " (waiting)" : ""}`);
    };
    /** The waiting messages this tab offers Send now on. */
    const sendable = (): readonly string[] => {
      const controlled = new StreamView({ say, now: () => now, day: () => "Today", rows: controls });
      controlled.update(visit.stream);
      return [...controlled.element.querySelectorAll(".item.user")].filter((one) => one.querySelector(".send-now") !== null).map((one) => (one.querySelector(".said, p")?.textContent ?? "").trim());
    };
    return { visit, given, drawn, sendable, kept, reload, get changed() { return changed; } };
  };
  return { box, tab };
}

const settle = async (): Promise<void> => { for (let n = 0; n < 30; n++) await Promise.resolve(); };

describe("every tab draws the messages cx's computer holds", () => {
  /** Two tabs on a conversation cx works in, tab A having sent AAA while it does. */
  async function sentInA() {
    const { box, tab } = computer();
    const a = tab();
    const b = tab();
    await Promise.all([a.visit.look(), b.visit.look()]);
    await settle();
    void a.visit.send("Write the listing");
    await settle();
    box.tick(10);
    void a.visit.send("AAA");
    await settle();
    return { box, tab, a, b };
  }

  it("gives a record the place of the message pi read, by the id the steward names, however close the two tabs sent", async () => {
    const { box, a, b } = await sentInA();
    box.tick(10);
    void b.visit.send("BBB");
    await settle();
    // pi stamps AAA as it queues it, after its input hooks: later than the box passed BBB on.
    box.takeFirst(box.now + 5);
    expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA", "BBB (waiting)"], ["Write the listing", "AAA", "BBB (waiting)"]]);
    await box.close(false, () => true);
    await settle();
    await Promise.all([a.visit.look(), b.visit.look()]);
    await settle();
    expect([a.drawn(), b.drawn(), a.given, b.given]).toEqual([["Write the listing", "AAA"], ["Write the listing", "AAA"], [], ["BBB"]]);
  });

  it("gives a record the place of the message it read when both tabs replay it from the store, having missed it live", async () => {
    const { box, a, b } = await sentInA();
    box.tick(10);
    void b.visit.send("BBB");
    await settle();
    // Neither tab hears the box's tail: pi records AAA as the computer closes, and both read it from the store.
    await box.close(false, () => false, async () => {
      box.takeFirst(box.now + 5);
      await Promise.all([a.visit.look(), b.visit.look()]);
      await settle();
    });
    await Promise.all([a.visit.look(), b.visit.look()]);
    await settle();
    expect([a.drawn(), b.drawn(), a.given, b.given]).toEqual([["Write the listing", "AAA"], ["Write the listing", "AAA"], [], ["BBB"]]);
  });

  describe("either tab's Stop and take-back lose nothing of the other's", () => {
    /** Tab A with AAA and A2 waiting, tab B with BBB behind them, while cx works. */
    async function three() {
      const sent = await sentInA();
      sent.box.tick(10);
      void sent.a.visit.send("A2");
      await settle();
      sent.box.tick(10);
      void sent.b.visit.send("BBB");
      await settle();
      return sent;
    }
    const keyOf = (page: ReturnType<ReturnType<typeof computer>["tab"]>, words: string): string => page.visit.stream.items.find((item) => item.kind === "user" && item.pending && item.text === words)!.key;

    it("a Stop in one tab sends the other's message on, after its own, and gives none of it back", async () => {
      const { box, a, b } = await three();
      await a.visit.stop();
      await settle();
      expect([a.drawn(), b.drawn(), a.given, b.given]).toEqual([
        ["Write the listing", "AAA", "A2 (waiting)", "BBB (waiting)"], ["Write the listing", "AAA", "A2 (waiting)", "BBB (waiting)"], [], [],
      ]);
      box.take();
      expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA", "A2", "BBB"], ["Write the listing", "AAA", "A2", "BBB"]]);
    });

    it("a second Stop in one tab takes back its own message and leaves the other's to be read", async () => {
      const { box, a, b } = await three();
      await a.visit.stop();
      await settle();
      await a.visit.stop();
      await settle();
      expect([a.given, b.given, box.rows.map((row) => row.words)]).toEqual([["A2"], [], []]);
      expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA", "BBB"], ["Write the listing", "AAA", "BBB"]]);
    });

    it("a Stop whose messages the box cannot send on as it closes: once off, each tab gets its own back once, from the record's end", async () => {
      const { box, a, b } = await three();
      box.closesUnderSteps();
      await a.visit.stop();
      await settle();
      await box.close(false, () => true);
      await settle();
      for (let read = 0; read < 2; read++) { await Promise.all([a.visit.look(), b.visit.look()]); await settle(); }
      expect([a.given, b.given]).toEqual([["AAA", "A2"], ["BBB"]]);
      expect([a.drawn(), b.drawn()]).toEqual([["Write the listing"], ["Write the listing"]]);
    });

    it("a take-back whose other messages the box cannot send on, the model gone: the tab that took back gets its own back too, and the other tab none", async () => {
      const { box, a, b } = await three();
      box.goneUnderSteps();
      await a.visit.withdraw(keyOf(a, "A2"));
      await settle();
      expect([a.given, b.given, box.rows]).toEqual([["AAA", "A2"], [], []]);
      expect(a.drawn()).toEqual(["Write the listing"]);
    });

    it("a Stop beside a computer started before the step ends the run, and every message waits on in pi's queue; a take-back there takes nothing", async () => {
      const { box, a, b } = await three();
      box.startedBeforeStep(true);
      await a.visit.withdraw(keyOf(a, "A2"));
      await settle();
      expect([a.given, a.visit.stream.turn, box.rows.map((row) => row.words)]).toEqual([[], true, ["AAA", "A2", "BBB"]]);
      const at = box.commands.length;
      await a.visit.stop();
      await settle();
      expect(box.http).toEqual([{ code: 200, command: "cx_take_back", error: "Unknown command: cx_take_back" }, { code: 200, command: "cx_stop", error: "Unknown command: cx_stop" }]);
      expect([box.commands.slice(at), a.visit.stream.turn, b.visit.stream.turn, a.given, b.given, box.rows.map((row) => row.words)]).toEqual([["cx_stop", "abort"], false, false, [], [], ["AAA", "A2", "BBB"]]);
    });

    it.each([[409, "behind_packages"], [200, "model_gone"], [409, "box_closing"], [200, "step failed"], [500, "steward request failed"]] as const)("sends no abort on any other refusal of a Stop: %s %s", async (status, error) => {
      const { box, a, b } = await three();
      box.refusedStop(status, error);
      const at = box.commands.length;
      await a.visit.stop();
      await settle();
      expect([box.http[0], box.commands.slice(at), a.visit.stream.turn, b.visit.stream.turn, a.given]).toEqual([{ code: status, command: "cx_stop", error }, ["cx_stop"], true, true, []]);
    });

    it("sends no abort where the box takes the Stop in its step", async () => {
      const { box, a, b } = await three();
      const at = box.commands.length;
      await a.visit.stop();
      await settle();
      expect([box.commands.slice(at), a.given, b.given]).toEqual([["cx_stop"], [], []]);
      expect(b.drawn()).toContain("BBB (waiting)");
    });

    it("sends no abort on pi's refusal of another command, nor on an answer that never came through the backend", async () => {
      const { box, a } = await three();
      box.refusedStop(200, "Unknown command: compact", false);
      const at = box.commands.length;
      await a.visit.stop();
      expect(box.commands.slice(at)).toEqual(["cx_stop"]);
    });

    it("beside a computer started before the step, a take-back after the Stop gives back words pi still holds, which it reads with the next message too", async () => {
      const { box, a, b } = await three();
      box.startedBeforeStep(true);
      await a.visit.stop();
      await settle();
      const at = box.commands.length;
      await a.visit.withdraw(keyOf(a, "A2"));
      expect([a.given, b.given, a.visit.stream.turn, box.commands.slice(at), box.rows.map((row) => row.words)]).toEqual([["A2"], [], false, ["cx_take_back"], ["AAA", "A2", "BBB"]]);
      await a.visit.send("Next");
      box.take();
      await settle();
      expect([a.given, a.drawn().includes("A2"), b.drawn().includes("A2")]).toEqual([["A2"], true, true]);
    });

    it("a take-back in one tab gives back its own message and leaves the other's waiting once, in its place", async () => {
      const { a, b } = await three();
      await a.visit.withdraw(keyOf(a, "A2"));
      await settle();
      expect([a.given, b.given]).toEqual([["A2"], []]);
      expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA (waiting)", "BBB (waiting)"], ["Write the listing", "AAA (waiting)", "BBB (waiting)"]]);
      await b.visit.withdraw(keyOf(b, "BBB"));
      await settle();
      expect([a.given, b.given]).toEqual([["A2"], ["BBB"]]);
      expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA (waiting)"], ["Write the listing", "AAA (waiting)"]]);
    });
  });

  describe("a tab loaded again", () => {
    /** Tab A with AAA and A2 waiting and tab B with BBB between them, A loaded again since. */
    async function reloaded() {
      const { box, a, b } = await sentInA();
      for (const [one, words] of [[b, "BBB"], [a, "A2"]] as const) { box.tick(10); void one.visit.send(words); await settle(); }
      const again = a.reload();
      await again.visit.look();
      await settle();
      return { box, b, a: again };
    }
    const waiting = ["Write the listing", "AAA (waiting)", "BBB (waiting)", "A2 (waiting)"];

    it("draws its own messages in the computer's order, offers Send now on them alone, and keeps their ids and no words", async () => {
      const { a, b } = await reloaded();
      expect([a.drawn(), a.sendable(), b.sendable()]).toEqual([waiting, ["AAA", "A2"], ["BBB"]]);
      expect([a.kept.ids.length, JSON.stringify(a.kept.ids)]).toEqual([2, expect.stringMatching(/^\["[0-9a-f]{16}","[0-9a-f]{16}"\]$/)]);
    });

    it("the first Stop sends every message on, the second gives this tab its own back, once, and the other's is read", async () => {
      const { box, a, b } = await reloaded();
      await a.visit.stop();
      await settle();
      expect([a.given, b.given]).toEqual([[], []]);
      await a.visit.stop();
      await settle();
      expect([a.given, b.given]).toEqual([["A2"], []]);
      await box.close(false, () => true);
      await settle();
      for (let read = 0; read < 2; read++) { await Promise.all([a.visit.look(), b.visit.look()]); await settle(); }
      expect([a.given, b.given]).toEqual([["A2"], []]);
      // Read or given back, they are kept no more: the line the computer says next names none.
      await a.visit.send("Write another");
      await settle();
      const again = a.reload();
      await again.visit.look();
      await settle();
      expect([again.given, again.sendable()]).toEqual([[], []]);
    });

    it("its own switch-off with a stop gives both back, once", async () => {
      const { a, b } = await reloaded();
      void a.visit.sleep(true);
      await settle();
      expect([a.given, b.given]).toEqual([["AAA", "A2"], []]);
    });

    it("✕ on one of two gives that one back and leaves the other this tab's", async () => {
      const { a, b } = await reloaded();
      await a.visit.withdraw(a.visit.stream.items.find((item) => item.kind === "user" && item.pending && item.text === "A2")!.key);
      await settle();
      expect([a.given, b.given, a.drawn()]).toEqual([["A2"], [], waiting.slice(0, 3)]);
      const again = a.reload();
      await again.visit.look();
      await settle();
      expect(again.sendable()).toEqual(["AAA"]);
    });

    it("switched off elsewhere while it is open, each tab gets its own back, once", async () => {
      const { box, a, b } = await reloaded();
      await box.close(false, () => true);
      await settle();
      for (let read = 0; read < 2; read++) { await Promise.all([a.visit.look(), b.visit.look()]); await settle(); }
      expect([a.given, b.given]).toEqual([["AAA", "A2"], ["BBB"]]);
    });

    it("keeps no id of a message another tab sent, which the platform kept as the computer started and every tab draws", async () => {
      const { box, tab, a } = await sentInA();
      const id = a.kept.ids.at(-1)!;
      let kept: readonly HeldMessage[] = [{ id, message: "AAA", at: box.now }];
      const b = tab(undefined, () => kept);
      await b.visit.look();
      await settle();
      expect([b.drawn(), b.kept.ids]).toEqual([["Write the listing", "AAA (waiting)"], []]);
      // Handed to the computer since, and B loaded again as it waits there: A's still.
      kept = [];
      const again = b.reload();
      await again.visit.look();
      await settle();
      expect([again.drawn(), again.sendable(), a.sendable()]).toEqual([["Write the listing", "AAA (waiting)"], [], ["AAA"]]);
    });

    it("put away as a message goes out, before the computer's line named it, it knows that one too, and the ones before", async () => {
      const { a } = await reloaded();
      const again = a.reload();
      const looked = again.visit.look();
      while (again.visit.me === undefined) await Promise.resolve();
      expect(again.drawn()).toEqual([]);
      void again.visit.send("A3");
      const last = again.reload();
      await looked;
      await last.visit.look();
      await settle();
      expect([last.drawn(), last.sendable()]).toEqual([[...waiting, "A3 (waiting)"], ["AAA", "A2", "A3"]]);
    });
  });

  it("offers Send now on a tab's own waiting message alone", async () => {
    const { a, b } = await sentInA();
    expect([a.sendable(), b.sendable()]).toEqual([["AAA"], []]);
  });

  it("gives a message pi held back once the computer is off, though another tab opened it again as the page read the record", async () => {
    const { a, box } = await sentInA();
    await box.close(false, () => true);
    box.opensOnRead();
    await a.visit.look();
    await settle();
    expect([a.drawn(), a.given]).toEqual([["Write the listing"], ["AAA"]]);
  });

  it("leaves a message the new pi's queue holds, where the computer opened again as the page read the record: that queue is the truth", async () => {
    const { a, box } = await sentInA();
    await box.close(false, () => true);
    box.opensOnRead(true);
    await a.visit.look();
    await settle();
    expect([a.drawn(), a.given]).toEqual([["Write the listing", "AAA (waiting)"], []]);
  });

  it("draws a message typed with a slash as typed in the other tab while it waits, and pi's record of it, in pi's words, in its place", async () => {
    const { box, a, b } = await sentInA();
    void b.visit.send("/write go");
    await settle();
    expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA (waiting)", "/write go (waiting)"], ["Write the listing", "AAA (waiting)", "/write go (waiting)"]]);
    box.takeFirst(box.now + 1);
    box.takeFirst(box.now + 2, "Write a listing that sells: go");
    expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA", "Write a listing that sells: go"], ["Write the listing", "AAA", "Write a listing that sells: go"]]);
  });

  it("draws a message sent in one tab waiting in the other", async () => {
    const { a, b } = await sentInA();
    expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA (waiting)"], ["Write the listing", "AAA (waiting)"]]);
  });

  it("draws one sent behind it in the other tab behind it in both, in the computer's order, and each once, read, as pi reads them", async () => {
    const { box, a, b } = await sentInA();
    box.tick(10);
    void b.visit.send("BBB");
    await settle();
    expect([a.drawn(), b.drawn()]).toEqual([["Write the listing", "AAA (waiting)", "BBB (waiting)"], ["Write the listing", "AAA (waiting)", "BBB (waiting)"]]);
    box.take();
    box.answer("Done");
    await settle();
    expect([a.drawn(), b.drawn(), a.given, b.given]).toEqual([["Write the listing", "AAA", "BBB"], ["Write the listing", "AAA", "BBB"], [], []]);
  });

  it("draws both, in the same order, in a tab opened while they wait", async () => {
    const { box, tab, b } = await sentInA();
    box.tick(10);
    void b.visit.send("BBB");
    await settle();
    const c = tab();
    await c.visit.look();
    await settle();
    expect(c.drawn()).toEqual(["Write the listing", "AAA (waiting)", "BBB (waiting)"]);
  });

  describe("a message pi held as the computer was shut off from elsewhere", () => {
    async function held() {
      const { box, tab } = computer();
      const a = tab();
      const b = tab();
      await Promise.all([a.visit.look(), b.visit.look()]);
      await settle();
      void b.visit.send("Write the listing");
      await settle();
      box.tick(10);
      void a.visit.send("AAA");
      await settle();
      expect(a.drawn()).toEqual(["Write the listing", "AAA (waiting)"]);
      return { box, a, b };
    }

    it("is not given back when pi read it, its record reaching the tab before the computer's off", async () => {
      const { box, a } = await held();
      await box.close(true, () => true);
      await settle();
      await a.visit.look();
      await settle();
      expect([a.drawn(), a.given]).toEqual([["Write the listing", "AAA"], []]);
    });

    it("is not given back when pi read it, the computer's off reaching the tab before the record, which the store serves after", async () => {
      const { box, a } = await held();
      // Tab A's stream is gone before the box's tail: it reads the computer closing, then off, and the record from the store.
      await box.close(true, (ear) => ear !== 0, async () => { await a.visit.look(); await settle(); });
      await a.visit.look();
      await settle();
      expect([a.drawn(), a.given]).toEqual([["Write the listing", "AAA"], []]);
    });

    it.each([["before", () => true], ["after", (ear: number) => ear !== 0]] as const)("goes back to its writer's message box once, and nowhere else, when pi never read it, the box's tail reaching the tab %s the off", async (_, heard) => {
      const { box, a, b } = await held();
      await box.close(false, heard, async () => { await Promise.all([a.visit.look(), b.visit.look()]); await settle(); });
      await settle();
      await Promise.all([a.visit.look(), b.visit.look()]);
      await settle();
      await Promise.all([a.visit.look(), b.visit.look()]);
      await settle();
      expect([a.drawn(), a.given, b.drawn(), b.given]).toEqual([["Write the listing"], ["AAA"], ["Write the listing"], []]);
    });
  });
});
