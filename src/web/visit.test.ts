import { readFileSync } from "node:fs";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { NotRunning, type Backend, Refused, Unopened, type EarlierPart, type HeldMessage, type Me, type Opened } from "./backend.js";
import { NOTICE_MS, placeWord, working, type StreamEvent } from "./stream-model.js";
import { kindOf, turnOf } from "./cx-scene.js";
import { PlatformBackend } from "./platform-backend.js";
import { lineOf } from "./step-line.js";
import { FileUploads } from "./file-uploads.js";
import { MODEL_GONE } from "../shared/model-gone.js";
import { OPTION_FORM } from "../shared/option-form.js";
import { MESSAGE_ID, QUEUE_STOP, QUEUE_TAKE_BACK } from "../shared/waiting.js";
import { fitsOneCommand, FLOOR_MS, LIFE_WAIT_MS, OPEN_BOUND_MS, OPEN_RETRIES, STOP_WAIT_MS, TURN_WAIT_MS, Visit, WAIT_MS } from "./visit.js";
import type { BoardSaid } from "../shared/board.js";

const EPOCH = "a".repeat(32);
const ME: Me = { kind: "signed_in", account: "acct", email: undefined, name: undefined, box: "provisioned", balance: { available: 1000, open_floor: 10, can_open: true }, money: { currency: "USD", unitsPerMinor: 1 }, spending: undefined };
/** The account answering with no word on the computer, as the platform does when its read of the Machine fails. */
const NAMELESS = { ...ME, machine: undefined } as Me;
const entry = (seq: number, body: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> => ({ epoch: EPOCH, seq, entryId: `e${seq}`, body });
const said = (seq: number, content: string): Readonly<Record<string, unknown>> => entry(seq, { form: "message", role: "user", content });
const answered = (seq: number, text: string): Readonly<Record<string, unknown>> => entry(seq, { form: "message", role: "assistant", content: [{ form: "text", text }], stopReason: "stop" });
/** Eighty entries of a stored life: forty questions and their answers. */
const stored = Array.from({ length: 80 }, (_, at) => (at % 2 === 0 ? said(at + 1, `question ${at / 2}`) : answered(at + 1, `answer ${(at - 1) / 2}`)));

/** One pi that every page on the conversation sends to: its queue, in its kinds, and the messages its runs read, in the order read. */
type Pi = { running: boolean; readonly queued: { readonly text: string; readonly kind: "steering" | "followUp"; readonly id?: unknown }[]; readonly read: string[] };

type Connection = { readonly since: string | undefined; readonly hear: (event: StreamEvent) => void; readonly broken: () => void; closed: boolean };

/** The page's world, with the platform, the clock and the tab in the test's hands: every request the page makes is written down in order. */
function world(options: { readonly me?: Me; readonly kept?: string; readonly opens?: readonly Opened[]; readonly openAnswered?: Promise<void>; readonly silent?: boolean; closing?: () => Promise<void>; /** How the box answers a close; unset, it closes. */ readonly closeAnswer?: "closed" | "busy" | "unanswered"; /** How the platform answers a restart; unset, it restarts. */ readonly restartAnswer?: "fails"; readonly beforeSend?: () => Promise<void>; readonly hold?: (type: string) => Promise<void> | undefined; readonly glance?: () => void; readonly board?: (said: "board" | "life", named?: BoardSaid) => void; readonly history?: (epoch: string, before: number) => Promise<EarlierPart>; readonly handles?: string; readonly pi?: Pi; /** The platform keeps a message whose open failed or stayed between states, answering 202 with it, as the server does; unset, it gives it back. */ readonly keeps?: boolean } = {}) {
  const asked: string[] = [];
  const connections: Connection[] = [];
  const timers: { at: number; then: () => void; cancelled: boolean }[] = [];
  const given: string[] = [];
  /** Every command the page sent, whole. */
  const posted: Readonly<Record<string, unknown>>[] = [];
  /** The messages given back because the person took them back themselves. */
  const taken: string[] = [];
  /** What pi's queue holds as the box's clear finds it; unset, what it was sent under a turn and has not recorded. */
  let piHolds: readonly string[] | undefined;
  /** The page's id for each message, by its words, as the box keeps it beside pi's queue. */
  const idOf = new Map<string, unknown>();
  let queued: string[] = [];
  let turning = false;
  /** Whether cx's actions were offered at each draw the page was asked for. */
  const drawn: boolean[] = [];
  /** What each draw the page asked for covered. */
  const whats: ("piece" | "stream" | "all")[] = [];
  /** At each draw: the messages the page was told still wait. */
  const waiting: (readonly string[])[] = [];
  /** At each draw: whether the page would draw the computer switching on, and whether an open was refused or a message given back by then. */
  const switching: { readonly said: boolean; readonly refused: boolean; readonly given: number }[] = [];
  const opens = [...(options.opens ?? [])];
  let now = 0;
  let me = options.me ?? ME;
  let kept = options.kept ?? placeWord(ME.kind === "signed_in" ? ME.account : "", EPOCH) ?? null;
  let commandFails: boolean | readonly string[] = false;
  let goneFor: readonly string[] = [];
  /** The platform has opened the box for a message it kept, and passes what comes next to pi. */
  let boxUp = false;
  /** The open the platform asked for the messages it keeps, while it is under way: a message sent meanwhile joins it. */
  let platformOpen: Promise<Opened> | undefined;
  /** pi's refusal of every prompt, in its words (`""` for none given); unset, pi takes them. */
  let refusal: string | undefined;
  /** The reason given with each give-back the page was told of. */
  const whys: (string | undefined)[] = [];
  /** The messages the platform keeps for the box, as its row holds them, and the ids it took back. */
  let row: HeldMessage[] = me.kind === "signed_in" ? [...(me.held ?? [])] : [];
  let heldIds = 0;
  /** The next take-back's answer never reaches the page: `"out"`, the platform took the message out of the row first; `"kept"`, it never got there. */
  let takeBackLost: "out" | "kept" | undefined;
  let keepsNext = false;
  /** How far the page's clock is ahead of the platform's and the box's. */
  let ahead = 0;
  /** An account read under way answers, when it does, what the account was when it was asked. */
  let slowAccount: Promise<void> | undefined;
  /** The messages that reached pi, through the platform or straight. */
  const delivered: string[] = [];
  /** Fly's Machine as the account names it where the test's account names none: off once the box closed or its stream ended so, on when it opens. */
  let stopped = false;
  /** Opens under way, the page's or the platform's: the account reads the computer starting from the ask. */
  let opening = 0;
  /** Closes under way: routing writes the ask before it asks the box, and the account reads the computer closing from then. */
  let closeAsking = 0;
  /** The box said it is closing: the end of its stream that follows is its Machine stopping. */
  let closingSaid = false;
  /** A close asked from elsewhere, the row's last ask until an open is asked. */
  let closeElsewhere = false;
  // Where the test's account names no Machine, it says what the platform would, in every state: starting from an open's ask until it
  // answers, off once the box closed or routing found none, closing from a close's ask until the box is off, and on otherwise: a box
  // that closes with no close asked, by its own timer or a stop signal, is on to the account until its Machine stops.
  const account = (read: Me): Me => (read?.kind !== "signed_in" || "machine" in read ? read : { ...read, machine: opening > 0 ? "starting" : stopped ? "off" : closeAsking > 0 || closeElsewhere ? "closing" : "on" });
  /** The platform's word on every stream of the account's pages, as it writes a close's ask and as it takes one back. */
  const says = (state: "closing" | "on"): void => { if (options.silent !== true) connections.find((one) => !one.closed)?.hear({ event: "machine", data: { kind: "machine", state } }); };
  const visit = new Visit({
    backend: {
      open: async () => { asked.push("open"); closeElsewhere = false; opening++; try { await options.openAnswered; } finally { opening--; } const opened = opens.shift() ?? { kind: "open" }; if (opened.kind === "open" || opened.kind === "opening") stopped = false; return opened; },
      close: async () => { asked.push("close"); closeAsking++; says("closing"); try { await options.closing?.(); } finally { closeAsking--; } const answer = options.closeAnswer ?? "closed"; if (answer === "closed") stopped = true; if (answer === "busy") { says("on"); throw new Error("close answered 409"); } return answer; },
      restart: async () => { asked.push("restart"); if (options.restartAnswer === "fails") throw new Error("restart answered 503"); },
      stream: (since, hear, broken) => {
        asked.push(`stream ${since ?? "-"}`);
        const connection: Connection = { since, hear, broken, closed: false };
        connections.push(connection);
        return () => { connection.closed = true; };
      },
      history: async (epoch, before) => { asked.push(`history ${epoch}:${before}`); return options.history?.(epoch, before) ?? { epoch, entries: [], from: before, earlier: false }; },
      takeBack: async (id) => {
        asked.push(`take back ${id}`);
        if (takeBackLost !== undefined) { if (takeBackLost === "out") row = row.filter((one) => one.id !== id); takeBackLost = undefined; throw new Error("the take-back's answer was lost"); }
        // The platform takes it out of the row before it answers.
        const was = row.length;
        row = row.filter((one) => one.id !== id);
        const back = row.length < was;
        await options.hold?.("take back");
        return back ? "back" : "taken";
      },
      command: async (command, hold) => {
        const type = String(command["type"]);
        posted.push(command);
        const said = command["message"] === undefined ? "" : ` ${String(command["message"])}${command["streamingBehavior"] === undefined ? "" : ` ${String(command["streamingBehavior"])}`}`;
        asked.push(`${type}${said}${command["mode"] === undefined ? "" : ` ${String(command["mode"])}`}`);
        await options.hold?.(type);
        if (commandFails === true || (commandFails !== false && commandFails.includes(type))) throw new Error("command answered 503");
        if (goneFor.includes(type)) throw new Refused(MODEL_GONE);
        if (typeof command[MESSAGE_ID] === "string" && command["message"] !== undefined) idOf.set(String(command["message"]), command[MESSAGE_ID]);
        // The box's own step on pi's queue: cleared, a Stop's run aborted, and every message the clear took sent on but the ones it gives back.
        if (type === QUEUE_STOP || type === QUEUE_TAKE_BACK) {
          const named = (id: unknown): boolean => (type === QUEUE_TAKE_BACK ? id === command[MESSAGE_ID] : Array.isArray(command["back"]) && command["back"].includes(id));
          let took: readonly { readonly text: string; readonly id: unknown }[];
          const pi = options.pi;
          if (pi !== undefined) { took = pi.queued.splice(0).map((one) => ({ text: one.text, id: one.id })); if (type === QUEUE_STOP) pi.running = false; }
          else { took = (piHolds ?? queued).map((text) => ({ text, id: idOf.get(text) })); piHolds = undefined; queued = []; if (type === QUEUE_STOP) turning = false; }
          for (const { text, id } of took.filter((one) => !named(one.id))) {
            asked.push(`sent on ${text}`);
            delivered.push(text);
            if (pi !== undefined) {
              if (!pi.running) { pi.running = true; pi.read.push(text); } else pi.queued.push({ text, kind: "steering", id });
            } else if (turning) queued.push(text);
            else { turning = true; queued = []; }
          }
          const back = took.filter((one) => named(one.id));
          return { success: true, data: type === QUEUE_TAKE_BACK ? { taken: back.length > 0, ...(back[0] === undefined ? {} : { words: back[0].text }) } : { back: back.map((one) => ({ id: one.id, words: one.text })) } };
        }
        // The platform keeps a message the box was not there to take, opens the box for it as the page's own open would, and answers once that open is.
        let kept: HeldMessage | undefined;
        // A running box that holds a change to the plugins refuses the message, and the platform keeps it.
        if (type === "prompt" && keepsNext) {
          keepsNext = false;
          const held = { id: (++heldIds).toString(16).padStart(16, "0"), message: String(command["message"]), at: now - ahead };
          row = [...row, held];
          return { held };
        }
        if ((type === "prompt" || type === "steer") && !visit.awake && !boxUp) {
          const held = { id: hold ?? (++heldIds).toString(16).padStart(16, "0"), message: String(command["message"]), at: now - ahead };
          row = [...row, held];
          platformOpen ??= (async (): Promise<Opened> => { asked.push("platform open"); closeElsewhere = false; opening++; try { await options.openAnswered; } finally { opening--; } return opens.shift() ?? { kind: "open" }; })().finally(() => { platformOpen = undefined; });
          const opened = await platformOpen;
          // One taken back meanwhile is not sent: the platform answers that it kept it.
          if (!row.includes(held)) return { held };
          if (options.keeps === true && (opened.kind === "failed" || (opened.kind === "refused" && opened.reason === "lease_held"))) return { held };
          // An open admission refused leaves the message listed as ended, until the page takes it out.
          if (opened.kind === "refused") { row = row.map((one) => (one === held ? { ...held, refused: "" } : one)); throw new Unopened(opened); }
          row = row.filter((one) => one !== held);
          if (opened.kind === "failed") throw new Unopened(opened);
          // The box up, the platform sends what it kept and answers with pi's own answer, as below.
          boxUp = true;
          stopped = false;
          kept = held;
        }
        if (type === "prompt" || type === "steer") delivered.push(String(command["message"]));
        if (type === "prompt" && refusal !== undefined) {
          // One pi refused stays listed as ended, with pi's words.
          if (kept !== undefined) row = [...row, { ...kept, refused: refusal }];
          throw new Refused(refusal === "" ? undefined : refusal);
        }
        const pi = options.pi;
        if (pi !== undefined) {
          if (type === "abort") pi.running = false;
          // Steering mode `all`: a run pi starts reads its whole steering queue with the prompt.
          if (type === "prompt" && !pi.running) { pi.running = true; pi.read.push(String(command["message"]), ...pi.queued.filter((one) => one.kind === "steering").map((one) => one.text)); pi.queued.splice(0, pi.queued.length, ...pi.queued.filter((one) => one.kind !== "steering")); }
          else if (type === "prompt" || type === "steer") pi.queued.push({ text: String(command["message"]), kind: "steering", id: command[MESSAGE_ID] });
          return type === "prompt" || type === "steer" ? { sentAt: now } : {};
        }
        if (type === "prompt" && options.handles !== undefined && command["message"] === options.handles) return { success: true, data: { disposition: "handled" }, sentAt: now };
        if (type === "abort") turning = false;
        // Into the queue while a turn runs, or by steer; a prompt at rest starts a turn, which reads the queue with it.
        if (type === "steer" || (type === "prompt" && turning)) queued.push(String(command["message"]));
        else if (type === "prompt") { turning = true; queued = []; }
        return type === "prompt" || type === "steer" ? { sentAt: now } : {};
      },
    },
    account: async () => { asked.push("me"); const read = account(me); if (slowAccount !== undefined) await slowAccount; return read; },
    glance: () => { options.glance?.(); },
    now: () => now,
    later: (ms, then) => { const timer = { at: now + ms, then, cancelled: false }; timers.push(timer); return () => { timer.cancelled = true; }; },
    place: { read: () => kept, write: (word) => { kept = word; } },
    changed: (what) => { whats.push(what); drawn.push(visit.idle); waiting.push(visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending ? [item.text] : []))); switching.push({ said: visit.computer === "starting", refused: visit.blocked !== undefined, given: given.length }); },
    heard: () => { asked.push("heard"); },
    board: (said, named) => { options.board?.(said, named); },
    giveBack: (messages, how, why) => { given.push(...messages); whys.push(why); if (how === "asked") taken.push(...messages); },
    ...(options.beforeSend === undefined ? {} : { beforeSend: options.beforeSend }),
  });
  const settle = async (): Promise<void> => { for (let round = 0; round < 20; round++) await Promise.resolve(); };
  /** Time passes: every wait that falls due runs, in order, and what it starts settles. */
  const pass = async (ms: number): Promise<void> => {
    const until = now + ms;
    for (;;) {
      const due = timers.filter((timer) => !timer.cancelled && timer.at <= until).sort((a, b) => a.at - b.at)[0];
      if (due === undefined) break;
      due.cancelled = true;
      now = due.at;
      due.then();
      await settle();
    }
    now = until;
    await settle();
  };
  const live = (): Connection => {
    const open = connections.filter((connection) => !connection.closed);
    expect(open).toHaveLength(1);
    return open[0]!;
  };
  const hear = async (event: string, data: unknown): Promise<void> => {
    if (event === "sleep" && typeof data === "object" && data !== null && (data as Record<string, unknown>)["dueInMs"] === 0) closingSaid = true;
    if (event === "life") { closingSaid = false; stopped = false; }
    const told = typeof data === "object" && data !== null ? (data as Readonly<Record<string, unknown>>) : {};
    if (event === "turn") turning = told["running"] === true;
    for (const one of event === "entry" ? [told] : event === "entries" && Array.isArray(told["entries"]) ? told["entries"] : []) {
      const body = (one as { readonly body?: { readonly role?: unknown; readonly content?: unknown } }).body;
      const at = body?.role === "user" ? queued.indexOf(String(body.content)) : -1;
      if (at !== -1) queued.splice(at, 1);
    }
    live().hear({ event, data }); await settle();
  };
  const end = async (reason: string, status?: number, word?: string): Promise<void> => {
    if (reason === "box_ended" && closingSaid) stopped = true;
    if (reason === "box_unavailable" && status === 409) { if (word === "box_closing") closingSaid = true; else stopped = true; }
    if (reason === "box_ended" || reason === "box_unavailable") boxUp = false; const connection = live(); connection.closed = true; connection.hear({ event: "end", data: { reason, ...(status === undefined ? {} : { status }), ...(word === undefined ? {} : { word }) } }); await settle(); };
  return {
    visit, asked, posted, delivered, connections, given, taken, whys, drawn, whats, waiting, switching, settle, pass, live, hear, end,
    refuse: (words: string | undefined) => { refusal = words; },
    setMe: (next: Me) => { me = next; },
    /** A close asked from elsewhere, another tab's or the floor's: routing wrote its ask, so the account says closing until the box is off. */
    closeAsked: () => { closeElsewhere = true; },
    failCommands: (types?: readonly string[]) => { commandFails = types ?? true; },
    /** The box refuses these commands because the model the seller chose is gone, as the steward does. */
    goneFor: (types: readonly string[]) => { goneFor = types; },
    piHolds: (messages: readonly string[]) => { piHolds = messages; },
    kept: () => kept,
    /** The box took what the platform kept: its row is empty. */
    boxTook: () => { row = []; },
    /** What the platform's row holds. */
    row: () => row,
    /** The next prompt is kept by the platform for a box busy with the plugins: answered 202 with what it kept. */
    keepNext: () => { keepsNext = true; },
    loseTakeBack: (how: "out" | "kept" = "out") => { takeBackLost = how; },
    clockAhead: (ms: number) => { ahead = ms; now += ms; },
    /** The page's clock. */
    now: () => now,
    /** Account reads from now on wait until the returned function lets them answer. */
    slowAccount: (): (() => void) => { let answer = (): void => {}; slowAccount = new Promise<void>((done) => { answer = done; }); return () => { slowAccount = undefined; answer(); }; },
  };
}

/** Whether the computer is drawn switching on. */
const starting = (page: { readonly visit: Visit }): boolean => page.visit.computer === "starting";

/** A page opened on a box that sleeps: the store's copy of its life, then the relay's word that routing found the box not running. */
async function openedAsleep(options: Parameters<typeof world>[0] = {}) {
  const page = world(options);
  await page.visit.look();
  await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored });
  await page.end("box_unavailable", 409);
  return page;
}

/** A page whose box is awake and idle: it asked the account, the stream, the account again at the life, and heard it. */
async function openedAwake(options: Parameters<typeof world>[0] = {}) {
  const page = world(options);
  await page.visit.look();
  await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored });
  await page.hear("life", { kind: "life", epoch: EPOCH });
  await page.hear("turn", { kind: "turn", running: false });
  return page;
}

describe("a page opens on what the store holds, and on nothing else", () => {
  it("reads the account and asks the newest part of its kept life, draws the stored exchange from one read, and opens nothing", async () => {
    const page = await openedAsleep();
    // Routing's word that the box is not running has the account read once, which says it off.
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`, "me"]);
    expect(page.visit.stream.items).toHaveLength(80);
    expect([page.visit.stream.cursor, page.visit.link, page.visit.connection]).toEqual([`${EPOCH}:80`, "asleep", "idle"]);
    // A box asleep is not looked for again, and nothing opens it: an hour passes and the page asks nothing.
    await page.pass(60 * 60_000);
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`, "me"]);
  });

  it("asks for the newest part when it kept no place, for the store to say which life the box last named", async () => {
    const page = world({ kept: "" });
    await page.visit.look();
    expect(page.asked).toEqual(["me", "stream newest"]);
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored.slice(0, 4) });
    expect([page.visit.stream.epoch, page.kept()]).toEqual([EPOCH, placeWord("acct", EPOCH)]);
  });

  it("knows a box that runs by its life on the same connection, and only then reads what only a running box answers", async () => {
    const page = await openedAwake();
    // The life reads the account once: its answer, not the life, says the computer is on.
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`, "me", "heard"]);
    expect([page.visit.link, page.visit.running, page.visit.idle]).toEqual(["awake", false, true]);
  });

  it("sends pi nothing while the box is awake and idle: an hour passes, by the page's waits and by the window's timers, and no get_state goes out", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "setInterval"] });
    onTestFinished(() => { vi.useRealTimers(); });
    const page = await openedAwake();
    const before = page.posted.length;
    await page.pass(60 * 60_000);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(page.posted.slice(before).map((command) => command["type"])).toEqual([]);
  });

  it("has the board read again when the box says its files changed and when a life begins, and on no other frame", async () => {
    const board = vi.fn();
    const page = world({ board });
    await page.visit.look();
    await page.hear("turn", { kind: "turn", running: false });
    expect(board).not.toHaveBeenCalled();
    await page.hear("board", { kind: "board" });
    await page.hear("life", { kind: "life", epoch: EPOCH });
    // The files the box named are handed on with the event; an event that names none hands none.
    await page.hear("board", { kind: "board", changed: [{ tab: "Reports", file: "weekly.md", modified: 5 }], tabs: true });
    expect(board.mock.calls).toEqual([["board", undefined], ["life", undefined], ["board", { changed: [{ tab: "Reports", file: "weekly.md", modified: 5 }], tabs: true }]]);
  });

  it("waits on an account whose computer is being set up, and on a platform it cannot reach", async () => {
    const page = world({ me: { ...ME, box: "pending" } as Me });
    await page.visit.look();
    expect(page.asked).toEqual(["me"]);
    await page.pass(WAIT_MS);
    expect(page.asked).toEqual(["me", "me"]);
  });

  it("holds the computer off while the account says it is off or starting, and not before the account first answers or once it is on", async () => {
    const starting = world({ me: { ...ME, machine: "starting" } as Me });
    expect(starting.visit.off).toBe(false);
    await starting.visit.look();
    expect([starting.visit.machine, starting.visit.off]).toEqual(["starting", true]);
    const on = await openedAwake();
    expect([on.visit.machine, on.visit.off]).toEqual(["on", false]);
    const asleep = world({ me: { ...ME, machine: "off" } as Me });
    await asleep.visit.look();
    expect([asleep.visit.machine, asleep.visit.off]).toEqual(["off", true]);
  });

  it("holds the computer off when the account says starting after a press whose answer was lost on a page that heard its stream awake, and on when it says on", async () => {
    for (const [machine, off] of [["starting", true], ["on", false]] as const) {
      const page = await openedAwake();
      expect(page.visit.off).toBe(false);
      // The press answered 502 box_unreachable: the page reads the account again, which names the machine.
      page.setMe({ ...ME, machine } as Me);
      await page.visit.look();
      expect([page.visit.machine, page.visit.off], machine).toEqual([machine, off]);
    }
  });

  it("draws a start the account says is under way as one, its time unknown: the box's 'not there yet' draws no sleep, the account is read until it says on, and then the box is listened to", async () => {
    const page = world({ me: { ...ME, machine: "starting" } as Me });
    await page.visit.look();
    // The page listens once, for what is stored; the box is not up yet.
    expect([page.visit.computer, page.visit.startUntimed, page.asked]).toEqual(["starting", true, ["me", `stream ${EPOCH}:newest`]]);
    await page.end("box_unavailable", 409);
    expect([page.visit.computer, page.visit.startUntimed]).toEqual(["starting", true]);
    // While the account says it starts, the account alone is read.
    // Routing's 409 reads the account once; while it says it starts, the account alone is read.
    await page.pass(WAIT_MS);
    expect([page.visit.computer, page.asked]).toEqual(["starting", ["me", `stream ${EPOCH}:newest`, "me", "me"]]);
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.pass(WAIT_MS);
    expect([page.asked, page.visit.startUntimed]).toEqual([["me", `stream ${EPOCH}:newest`, "me", "me", "me", `stream ${EPOCH}:newest`], false]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(page.visit.link).toBe("awake");
  });

  it("reads the account until a start ends on a page that listens and is idle, whichever read said starting, and asks nothing more once it is on", async () => {
    for (const from of ["look", "another read"] as const) {
      const page = await openedAwake();
      await page.pass(3 * WAIT_MS);
      page.setMe({ ...ME, machine: "starting" } as Me);
      if (from === "look") await page.visit.look(); else page.visit.heardAccount({ ...ME, machine: "starting" } as Me, page.visit.asking());
      const reads = (): number => page.asked.filter((one) => one === "me").length;
      const before = reads();
      await page.pass(WAIT_MS);
      expect([page.visit.computer, page.visit.link, reads() - before], from).toEqual(["starting", "awake", 1]);
      page.setMe({ ...ME, machine: "on" } as Me);
      await page.pass(WAIT_MS);
      expect([page.visit.computer, reads() - before], from).toEqual(["on", 2]);
      await page.pass(6 * WAIT_MS);
      expect(reads() - before, from).toBe(2);
    }
  });

  it("draws a start the account read as off once the account says the computer is off", async () => {
    const page = world({ me: { ...ME, machine: "starting" } as Me });
    await page.visit.look();
    await page.end("box_unavailable", 409);
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(WAIT_MS);
    expect([page.visit.link, page.visit.startUntimed]).toEqual(["asleep", false]);
  });

  it("keeps a start it read as one of unknown beginning through an account read that fails: the line counts no time it does not know", async () => {
    const page = world({ me: { ...ME, machine: "starting" } as Me });
    await page.visit.look();
    await page.end("box_unavailable", 409);
    page.setMe(undefined as unknown as Me);
    await page.pass(WAIT_MS);
    const line = lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: page.visit.computer === "starting", untimed: page.visit.startUntimed });
    expect([page.visit.computer, page.visit.startUntimed, typeof line === "object" ? line.timed : line]).toEqual(["starting", true, false]);
    // The next true answer ends it.
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(WAIT_MS);
    expect([page.visit.link, page.visit.startUntimed]).toEqual(["asleep", false]);
  });

  it("stops reading the account for a start it read once the box is heard alive and the account says on with nothing held", async () => {
    const page = world({ me: { ...ME, machine: "starting", held: [{ id: "0000000000000001", message: "A held first message", at: 0 }] } as Me });
    await page.visit.look();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    page.setMe({ ...ME, machine: "on", held: [] } as Me);
    await page.pass(WAIT_MS);
    const reads = page.asked.filter((one) => one === "me").length;
    await page.pass(3 * WAIT_MS);
    expect([page.visit.link, page.visit.startUntimed, page.asked.filter((one) => one === "me").length]).toEqual(["awake", false, reads]);
    // The first look, the read the life asks, and the one the held message asked.
    expect(reads).toBe(3);
  });

  it("reads the account again slowly while the balance is under the floor, and still shows the stored exchange", async () => {
    const page = world({ me: { ...ME, balance: { available: 1, open_floor: 10, can_open: false } } as Me });
    await page.visit.look();
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`]);
    await page.pass(FLOOR_MS);
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`, "me"]);
    // A box known asleep has nothing to say: routing's 409 reads the account, and the next reads are of the account alone.
    await page.end("box_unavailable", 409);
    await page.pass(2 * FLOOR_MS);
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`, "me", "me", "me", "me"]);
    // Nothing the person does opens a box the floor keeps shut: the message goes back.
    await page.visit.send("hello");
    expect([page.asked.includes("open"), page.given]).toEqual([false, ["hello"]]);
  });
});

describe("the box opens for a message, or for cx, and for nothing that only reads", () => {
  it("leaves the open to the platform for a message sent while the computer sleeps: the message goes as written, waits drawn, and the box is listened to once the platform keeps it", async () => {
    const page = await openedAsleep();
    const sending = page.visit.send("next question");
    await page.settle();
    expect(page.visit.stream.items.at(-1)).toMatchObject({ kind: "user", text: "next question", pending: true });
    await sending;
    expect([page.visit.link, page.asked.slice(3)]).toEqual(["opened", ["prompt next question steer", "platform open", `stream ${EPOCH}:80`]]);
    // Answered with pi's own answer once the platform sent it: the box's moment for it, as for any message the box took.
    expect([page.given, page.visit.stream.items.at(-1)]).toEqual([[], expect.objectContaining({ text: "next question", pending: true, sentAt: 0 })]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(page.visit.link).toBe("awake");
    // pi's record of it, which the platform sent, takes its place: drawn once, and sent by the page once.
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "next question", timestamp: 5 }));
    expect(page.visit.stream.items.filter((item) => item.kind === "user" && item.text === "next question")).toEqual([expect.objectContaining({ pending: false })]);
    expect(page.asked.filter((one) => one.startsWith("prompt"))).toHaveLength(1);
  });

  it("item 6: sends a message only once the person's queued picks have reached the platform, so it runs on their last choice", async () => {
    let picked: () => void = () => undefined;
    const picks = new Promise<void>((resolve) => { picked = resolve; });
    const page = await openedAwake({ beforeSend: () => picks });
    const sending = page.visit.send("on my new model");
    await page.settle();
    expect(page.asked.some((line) => line.startsWith("prompt"))).toBe(false);
    picked();
    await sending;
    expect(page.asked.at(-1)).toBe("prompt on my new model steer");
  });

  it("sends a message the platform keeps no second time, however long the box it opened is slow to speak", async () => {
    const page = await openedAsleep();
    await page.visit.send("next question");
    await page.pass(LIFE_WAIT_MS);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.pass(TURN_WAIT_MS);
    expect(page.asked.filter((one) => one.startsWith("prompt"))).toEqual(["prompt next question steer"]);
  });

  it("sends the messages written while the platform opens for the first one at once, in the order written, and the platform asks one open for them all", async () => {
    let answer: () => void = () => undefined;
    const page = await openedAsleep({ openAnswered: new Promise((resolve) => { answer = resolve; }) });
    void page.visit.send("one");
    await page.settle();
    void page.visit.send("two");
    const last = page.visit.send("three");
    await page.settle();
    // Each is with the platform before the open is answered, so a reload meanwhile finds every one of them there.
    expect(page.asked.filter((one) => one.startsWith("prompt"))).toEqual(["prompt one steer", "prompt two steer", "prompt three steer"]);
    answer();
    await last;
    expect(page.asked.filter((one) => one === "platform open")).toHaveLength(1);
    expect([page.asked.includes("open"), page.given, page.waiting.at(-1)]).toEqual([false, [], ["one", "two", "three"]]);
  });

  it("takes the platform's word for a message it kept though the box spoke while it opened, and lets messages after it go straight to that box", async () => {
    let answer: () => void = () => undefined;
    const page = world({ openAnswered: new Promise<void>((resolve) => { answer = resolve; }) });
    await page.visit.look();
    const sending = page.visit.send("now");
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    answer();
    await sending;
    expect(page.visit.stream.items.at(-1)).toMatchObject({ text: "now", pending: true });
    await page.visit.send("then");
    expect(page.asked.filter((one) => one.startsWith("prompt") || one.endsWith("open"))).toEqual(["prompt now steer", "platform open", "prompt then steer"]);
  });

  it("sends straight to a box that is awake, opening nothing", async () => {
    const page = await openedAwake();
    await page.visit.send("more");
    expect(page.asked.slice(4)).toEqual(["prompt more steer"]);
  });

  it("gives back every message the platform kept for an open that was refused, and draws what the open came to", async () => {
    const page = await openedAsleep({ opens: [{ kind: "refused", reason: "volume_capacity" }] });
    void page.visit.send("one");
    await page.visit.send("two");
    expect(page.given).toEqual(["one", "two"]);
    expect(page.visit.stream.items.some((item) => item.kind === "user" && item.pending)).toBe(false);
    expect([page.visit.link, page.visit.blocked]).toEqual(["asleep", { kind: "refused", reason: "volume_capacity" }]);
    expect(page.asked.filter((one) => one === "platform open" || one === "open")).toEqual(["platform open"]);
  });

  it("is a start from a message sent while the computer sleeps until it is heard awake, and never for a computer awake", async () => {
    const page = await openedAsleep();
    expect(starting(page)).toBe(false);
    const sending = page.visit.send("next question");
    await page.settle();
    expect([page.visit.link, starting(page)]).toEqual(["opened", true]);
    // Heard awake, the computer is on: the start ends with the computer, not with the message's turn.
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.link, page.visit.atWork, starting(page)]).toEqual(["awake", true, false]);
    await page.hear("turn", { kind: "turn", running: true });
    expect(starting(page)).toBe(false);
    // A message sent while that turn runs steers it: the computer is on, and nothing says otherwise when the turn ends before pi takes it.
    const steering = page.visit.send("and one more");
    page.live().hear({ event: "turn", data: { kind: "turn", running: false } });
    expect([page.visit.atWork, starting(page)]).toEqual([true, false]);
    await steering;
    // A message sent to a computer the account says is closing waits behind the close, drawn closing, and the account says its start.
    const closing = await openedAwake();
    closing.closeAsked();
    await closing.hear("sleep", { kind: "sleep", dueInMs: 0 });
    void closing.visit.send("before it sleeps");
    await closing.settle();
    expect([starting(closing), closing.visit.computer]).toEqual([false, "closing"]);
    // A message that starts no turn ends its wait with the wait for its turn.
    const quiet = await openedAsleep();
    const command = quiet.visit.send("/a-command");
    await quiet.settle();
    await quiet.hear("life", { kind: "life", epoch: EPOCH });
    await command;
    await quiet.pass(TURN_WAIT_MS);
    expect([quiet.visit.atWork, starting(quiet)]).toEqual([false, false]);
  });

  it("draws no start for a message sent before the page has read the computer, until something says it was not on", async () => {
    const page = world();
    await page.visit.look();
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored });
    expect(page.visit.link).toBe("unknown");
    const sending = page.visit.send("hello");
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.atWork, page.asked.includes("prompt hello steer"), page.switching.some((draw) => draw.said)]).toEqual([true, true, false]);
    // The connection finding the box gone is that word, and so is an open the box has to come up for.
    let answer = (): void => undefined;
    const gone = world({ openAnswered: new Promise((resolve) => { answer = resolve; }) });
    await gone.visit.look();
    const waiting = gone.visit.send("hello");
    await gone.settle();
    expect(gone.visit.link).toBe("unknown");
    await gone.end("box_unavailable", 409);
    expect(gone.visit.link).toBe("waking");
    answer();
    await gone.settle();
    await gone.hear("life", { kind: "life", epoch: EPOCH });
    await waiting;
    expect([gone.visit.link, gone.asked.includes("prompt hello steer")]).toEqual(["awake", true]);
  });

  it("ends a start with what a refused open came to, and gives the message back", async () => {
    let answer = (): void => undefined;
    const page = await openedAsleep({ opens: [{ kind: "refused", reason: "volume_capacity" }], openAnswered: new Promise((resolve) => { answer = resolve; }) });
    const sending = page.visit.send("one");
    await page.settle();
    expect([starting(page), page.visit.blocked]).toEqual([true, undefined]);
    answer();
    await sending;
    expect([starting(page), page.visit.blocked, page.given]).toEqual([false, { kind: "refused", reason: "volume_capacity" }, ["one"]]);
    // From the draw that holds the refusal on, none draws the computer switching on.
    const after = page.switching.slice(page.switching.findIndex((draw) => draw.refused));
    expect([page.switching.some((draw) => draw.said), after.length > 0, after.some((draw) => draw.said)]).toEqual([true, true, false]);
  });

  it("keeps a message that got no answer in the composer when the platform cannot be reached, says so, and draws no start", async () => {
    const page = await openedAsleep();
    page.failCommands();
    await page.visit.send("one");
    // Nothing reached the platform, so nothing was kept: the message is back where it was written, and the account is read to learn whether the platform is there.
    expect([page.given, page.visit.link, page.asked.includes("open"), page.asked.at(-1)]).toEqual([["one"], "asleep", false, "me"]);
    const after = page.switching.filter((draw) => draw.given > 0);
    expect([after.length > 0, after.some((draw) => draw.said)]).toEqual([true, false]);
  });

  it("asks a box between states again without end, at one, two and then every five seconds, a start for as long as it is so answered", async () => {
    const between: Opened = { kind: "refused", reason: "lease_held" };
    const page = await openedAsleep({ opens: [between, { kind: "refused", reason: "machine_busy" }, ...Array.from({ length: 40 }, () => between)] });
    const sending = page.visit.wake();
    await page.settle();
    expect(page.asked.filter((one) => one === "open")).toHaveLength(1);
    await page.pass(OPEN_RETRIES[0]);
    await page.pass(OPEN_RETRIES[1]);
    await page.pass(OPEN_RETRIES[2]);
    expect(page.asked.filter((one) => one === "open")).toHaveLength(4);
    // Long past the three waits it is still a start: nothing ends it, and nothing is said in its place.
    for (let round = 0; round < 38; round++) await page.pass(OPEN_RETRIES[2]);
    expect(page.asked.filter((one) => one === "open")).toHaveLength(42);
    expect([page.visit.link, page.visit.blocked, page.given, page.waiting.at(-1)]).toEqual(["waking", undefined, [], []]);
    await page.pass(OPEN_RETRIES[2]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.link, page.given, page.asked.at(-1)]).toEqual(["awake", [], "heard"]);
  });
  it("ends 「正在开机」 in 已开机 when the box it attached to is heard alive, however long its boot takes inside the bound", async () => {
    const page = await openedAsleep();
    const waking = page.visit.wake();
    await page.settle();
    // 11-27: the open attached to a Machine Fly's proxy started, whose box was still booting and said nothing for a while.
    await page.pass(LIFE_WAIT_MS);
    await waking;
    expect([page.visit.link, page.visit.computer]).toEqual(["opened", "starting"]);
    await page.pass(OPEN_BOUND_MS - LIFE_WAIT_MS - 1);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.link, page.visit.blocked]).toEqual(["awake", undefined]);
    await page.pass(OPEN_BOUND_MS);
    expect([page.visit.link, page.visit.blocked]).toEqual(["awake", undefined]);
  });

  it("keeps a start this tab pressed timed from its press through an account read that says starting, and lets the time go as the computer comes on", async () => {
    const page = await openedAsleep();
    await page.pass(5_000);
    const pressed = page.now();
    const waking = page.visit.wake();
    await page.settle();
    expect([page.visit.computer, page.visit.startUntimed, page.visit.startedAt]).toEqual(["starting", false, pressed]);
    // The computer's window opens meanwhile: its read of the account, asked after the press, says the computer is starting.
    await page.pass(3_000);
    page.visit.heardAccount({ ...ME, machine: "starting" } as Me, page.visit.asking());
    expect([page.visit.machine, page.visit.computer, page.visit.startUntimed, page.visit.startedAt]).toEqual(["starting", "starting", false, pressed]);
    await page.pass(LIFE_WAIT_MS);
    await waking;
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.pass(WAIT_MS);
    expect([page.visit.computer, page.visit.startUntimed, page.visit.startedAt]).toEqual(["on", false, undefined]);
  });

  it("keeps 「正在开机」 while the account says starting after the Machine started, and draws on at the box's life with no wait of its own", async () => {
    const pressed = await openedAsleep();
    const waking = pressed.visit.wake();
    await pressed.settle();
    // The platform says starting while its open of the box is under way, whatever Fly says of the Machine.
    pressed.visit.heardAccount({ ...ME, machine: "starting" } as Me, pressed.visit.asking());
    expect(pressed.visit.computer).toBe("starting");
    await pressed.pass(LIFE_WAIT_MS);
    await waking;
    // The open answered: its stream's life reads the account, which now says on, with no wait of the page's own.
    pressed.setMe({ ...ME, machine: "on" } as Me);
    await pressed.hear("life", { kind: "life", epoch: EPOCH });
    expect(pressed.visit.computer).toBe("on");
  });

  /** What the corner, the board's place and the Plugins line read the visit as, the one owner of the start. */
  const kindNow = (page: Awaited<ReturnType<typeof openedAsleep>>) =>
    kindOf({ pending: false, computer: page.visit.computer, atWork: page.visit.atWork, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });

  it.each([
    ["a failed open", { kind: "failed", step: "box", status: 503, reason: "startup_failed" } as Opened, "failed"],
    ["a refused open", { kind: "refused", reason: "volume_capacity" } as Opened, "failed"],
  ] as const)("ends a start an account read named starting meanwhile with %s, as it ends one no read named: untimed, the end what is drawn, a read asked before the end older than it", async (_, end, kind) => {
    const drawn: unknown[] = [];
    for (const read of [false, true]) {
      let answer = (): void => undefined;
      const page = await openedAsleep({ opens: [end], openAnswered: new Promise((resolve) => { answer = resolve; }) });
      const waking = page.visit.wake();
      await page.settle();
      if (read) page.visit.heardAccount({ ...ME, machine: "starting" } as Me, page.visit.asking());
      const late = page.visit.asking();
      expect([page.visit.computer, kindNow(page)]).toEqual(["starting", "starting"]);
      answer();
      await waking;
      if (read) page.visit.heardAccount({ ...ME, machine: "starting" } as Me, late);
      drawn.push([page.visit.computer, page.visit.startedAt, kindNow(page)]);
    }
    expect(drawn).toEqual([["off", undefined, kind], ["off", undefined, kind]]);
  });

  it("ends a start an account read named starting meanwhile at its deadline, as a failed start", async () => {
    const page = await openedAsleep();
    const waking = page.visit.wake();
    await page.settle();
    page.setMe({ ...ME, machine: "starting" } as Me);
    page.visit.heardAccount({ ...ME, machine: "starting" } as Me, page.visit.asking());
    await page.pass(LIFE_WAIT_MS);
    await waking;
    await page.pass(OPEN_BOUND_MS - LIFE_WAIT_MS);
    expect([page.visit.computer, page.visit.startedAt, kindNow(page)]).toEqual(["off", undefined, "failed"]);
  });

  it("ends a start an account read named starting meanwhile when a later read names the computer on or off, or it is switched off on another page", async () => {
    const ends: unknown[] = [];
    for (const end of ["on", "off", "shut"] as const) {
      const page = await openedAsleep({ openAnswered: new Promise(() => undefined) });
      void page.visit.wake();
      await page.settle();
      page.visit.heardAccount({ ...ME, machine: "starting" } as Me, page.visit.asking());
      if (end === "shut") page.visit.shutMeanwhile(); else page.visit.heardAccount({ ...ME, machine: end } as Me, page.visit.asking());
      ends.push([end, page.visit.computer, page.visit.startedAt]);
    }
    expect(ends).toEqual([["on", "on", undefined], ["off", "off", undefined], ["shut", "off", undefined]]);
  });

  it("leaves a start the account named first untimed for its whole life here: a press that joins it, a read after and a message sent give it no time", async () => {
    const page = world({ me: { ...ME, machine: "starting" } as Me, openAnswered: new Promise(() => undefined) });
    await page.visit.look();
    await page.end("box_unavailable", 409);
    void page.visit.wake();
    await page.settle();
    expect([page.visit.computer, page.visit.startUntimed, page.visit.startedAt]).toEqual(["starting", true, undefined]);
    await page.pass(3_000);
    page.visit.heardAccount({ ...ME, machine: "starting" } as Me, page.visit.asking());
    void page.visit.send("hello");
    await page.settle();
    await page.pass(2_000);
    expect([page.visit.computer, page.visit.startUntimed, page.visit.startedAt]).toEqual(["starting", true, undefined]);
  });

  it("times a start from the Send of the message that woke the computer, the one clock every line reads", async () => {
    const page = await openedAsleep();
    await page.pass(2_000);
    const sent = page.now();
    void page.visit.send("Good morning");
    await page.settle();
    await page.pass(4_000);
    expect([page.visit.computer, page.visit.startedAt]).toEqual(["starting", sent]);
  });

  it("ends 「正在开机」 in a refusal the seller can press again when the opened box is not heard alive within the bound", async () => {
    const page = await openedAsleep();
    page.setMe({ ...ME, machine: "starting" } as Me);
    const waking = page.visit.wake();
    await page.settle();
    await page.pass(LIFE_WAIT_MS);
    await waking;
    await page.pass(OPEN_BOUND_MS - LIFE_WAIT_MS);
    expect([page.visit.link, page.visit.blocked]).toEqual(["asleep", { kind: "failed", step: "box", status: 504, reason: "no_life" }]);
    expect(page.visit.canOpen).toBe(true);
    // Pressed again, it opens again.
    const opens = page.asked.filter((one) => one === "open").length;
    void page.visit.wake();
    await page.settle();
    expect(page.asked.filter((one) => one === "open")).toHaveLength(opens + 1);
  });

  it("ends an open answered between states in the same refusal once the bound from the press has passed", async () => {
    const between: Opened = { kind: "refused", reason: "box_closing" };
    const page = await openedAsleep({ opens: Array.from({ length: 100 }, () => between) });
    const waking = page.visit.wake();
    await page.pass(OPEN_BOUND_MS + OPEN_RETRIES[2]);
    await waking;
    expect([page.visit.link, page.visit.blocked]).toEqual(["asleep", { kind: "failed", step: "box", status: 504, reason: "no_life" }]);
  });

  it("ends a start whose open never answers at its deadline, lets that open go, and a press after it opens anew", async () => {
    const page = await openedAsleep({ openAnswered: new Promise<void>(() => undefined) });
    const waking = page.visit.wake();
    await page.settle();
    await page.pass(OPEN_BOUND_MS - 1);
    expect([page.visit.link, page.visit.blocked]).toEqual(["waking", undefined]);
    await page.pass(1);
    expect(await waking).toBe(false);
    expect([page.visit.link, page.visit.blocked]).toEqual(["asleep", { kind: "failed", step: "box", status: 504, reason: "no_life" }]);
    const opens = page.asked.filter((one) => one === "open").length;
    void page.visit.wake();
    await page.settle();
    expect([page.asked.filter((one) => one === "open").length, page.visit.link]).toEqual([opens + 1, "waking"]);
  });

  it("asks a refused start again until its deadline and not once after it", async () => {
    const page = await openedAsleep({ opens: Array.from({ length: 200 }, (): Opened => ({ kind: "refused", reason: "lease_held" })) });
    const waking = page.visit.wake();
    await page.settle();
    await page.pass(OPEN_BOUND_MS);
    expect(await waking).toBe(false);
    expect(page.visit.blocked).toEqual({ kind: "failed", step: "box", status: 504, reason: "no_life" });
    const opens = page.asked.filter((one) => one === "open").length;
    await page.pass(OPEN_BOUND_MS);
    expect(page.asked.filter((one) => one === "open")).toHaveLength(opens);
  });

  it("gives each start its own deadline: one ended by sleep cannot end a press that follows it", async () => {
    // The first press opens; the second meets a box between states, asked again across where the first's deadline fell.
    const page = await openedAsleep({ opens: [{ kind: "open" }, ...Array.from({ length: 10 }, (): Opened => ({ kind: "refused", reason: "lease_held" }))] });
    const first = page.visit.wake();
    await page.settle();
    // The first start's box is found not running: asleep, its start over.
    await page.end("box_unavailable", 409);
    await page.pass(LIFE_WAIT_MS);
    await first;
    expect(page.visit.link).toBe("asleep");
    await page.pass(OPEN_BOUND_MS - LIFE_WAIT_MS - 1_000);
    const second = page.visit.wake();
    await page.settle();
    // Past where the first start's deadline fell, the second is still under way, asked again.
    await page.pass(5_000);
    expect([page.visit.link, page.visit.blocked]).toEqual(["waking", undefined]);
    await page.pass(OPEN_RETRIES[2] * 10);
    expect(await second).toBe(true);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(page.visit.link).toBe("awake");
  });

  it("ends a start a message began at the same deadline when the platform never answers it", async () => {
    const page = await openedAsleep({ openAnswered: new Promise<void>(() => undefined) });
    void page.visit.send("hello");
    await page.settle();
    expect(page.visit.link).toBe("waking");
    await page.pass(OPEN_BOUND_MS);
    expect([page.visit.link, page.visit.blocked]).toEqual(["asleep", { kind: "failed", step: "box", status: 504, reason: "no_life" }]);
  });

  it("leaves the seller's next press alone when the answer to a message sent under an earlier start lands after it, and still gives that message back", async () => {
    const page = await openedAsleep();
    page.setMe({ ...ME, machine: "starting" } as Me);
    const reply = Promise.withResolvers<never>();
    const backend = page.visit.ports.backend as { command: unknown; open: unknown };
    backend.command = () => reply.promise;
    backend.open = () => new Promise<never>(() => undefined);
    void page.visit.send("one");
    await page.settle();
    await page.pass(OPEN_BOUND_MS);
    expect(page.visit.blocked).toMatchObject({ reason: "no_life" });
    let settled = false;
    const retry = page.visit.wake().then((woke) => { settled = true; return woke; });
    await page.settle();
    expect(page.visit.link).toBe("waking");
    // The first message's answer, late: the platform would not open for it.
    reply.reject(new Unopened({ kind: "refused", reason: "lease_held" }));
    await page.settle();
    expect([page.visit.link, page.visit.blocked, settled, page.given.flat()]).toEqual(["waking", undefined, false, ["one"]]);
    void retry;
  });

  it("asks again, as an open under way, when the open came back with a status and no word of the platform's: something between cut it", async () => {
    const cut: Opened = { kind: "failed", step: "box", status: 502, reason: undefined };
    const page = await openedAsleep({ opens: [cut, { kind: "failed", step: "session", status: 504, reason: undefined }] });
    const sending = page.visit.wake();
    await page.settle();
    expect([page.asked.filter((one) => one === "open").length, page.visit.link, page.visit.blocked]).toEqual([1, "waking", undefined]);
    await page.pass(OPEN_RETRIES[0]);
    await page.pass(OPEN_RETRIES[1]);
    // The third ask is answered as the open in flight ends: the box is open, and the page goes on to it.
    expect([page.asked.filter((one) => one === "open").length, page.visit.blocked]).toEqual([3, undefined]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.link, page.visit.blocked, page.visit.unreachable]).toEqual(["awake", undefined, false]);
  });

  it("asks again, as a start under way, when 开机 reaches a box still closing: the box refuses it until its close has ended, and no failure is drawn", async () => {
    // As the platform passes on the box's own 409 `box_closing` (`platform-backend.ts`, `unopened`).
    const closing: Opened = { kind: "failed", step: "box", status: 409, reason: "box_closing" };
    const page = await openedAsleep({ opens: [closing, closing] });
    const sending = page.visit.wake();
    await page.settle();
    expect([page.asked.filter((one) => one === "open").length, page.visit.link, page.visit.blocked]).toEqual([1, "waking", undefined]);
    await page.pass(OPEN_RETRIES[0]);
    await page.pass(OPEN_RETRIES[1]);
    expect([page.asked.filter((one) => one === "open").length, page.visit.blocked]).toEqual([3, undefined]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.link, page.visit.blocked]).toEqual(["awake", undefined]);
  });

  it("draws the open failed as before when the platform refused it with its word, and out of reach, asking nothing more, when nothing answered", async () => {
    const refused = await openedAsleep({ opens: [{ kind: "failed", step: "box", status: 503, reason: "indeterminate" }] });
    await refused.visit.wake();
    await refused.pass(10_000);
    expect([refused.asked.filter((one) => one === "open").length, refused.visit.link, refused.visit.blocked]).toEqual([1, "asleep", { kind: "failed", step: "box", status: 503, reason: "indeterminate" }]);
    const silent = await openedAsleep({ opens: [{ kind: "failed", step: "box", status: undefined, reason: undefined }] });
    silent.setMe(undefined as unknown as Me);
    void silent.visit.wake();
    await silent.settle();
    expect([silent.visit.blocked, silent.visit.unreachable]).toEqual([undefined, true]);
    await silent.pass(10_000);
    expect(silent.asked.filter((one) => one === "open")).toHaveLength(1);
  });

  it("reads the account once after an open that failed: where it says on the computer is drawn on with no press; where it says off the failure stands", async () => {
    const failed: Opened = { kind: "failed", step: "box", status: 503, reason: "management_unavailable" };
    const reads = (page: Awaited<ReturnType<typeof openedAsleep>>): number => page.asked.filter((one) => one === "me").length;
    const on = await openedAsleep({ opens: [failed] });
    on.setMe({ ...ME, machine: "on" } as Me);
    const before = reads(on);
    await on.visit.wake();
    await on.settle();
    expect([reads(on) - before, on.visit.machine, on.visit.blocked, on.asked.filter((one) => one === "open").length]).toEqual([1, "on", undefined, 1]);
    const off = await openedAsleep({ opens: [failed] });
    off.setMe({ ...ME, machine: "off" } as Me);
    const was = reads(off);
    await off.visit.wake();
    await off.settle();
    await off.pass(60_000);
    expect([reads(off) - was, off.visit.machine, off.visit.blocked]).toEqual([1, "off", failed]);
  });

  it("reads a session another ask is still opening as an open, asks nothing again, and learns pi is up from the life the box names", async () => {
    const page = await openedAsleep({ opens: [{ kind: "opening" }] });
    const sending = page.visit.wake();
    await page.settle();
    expect([page.visit.computer, page.visit.blocked, page.asked.filter((one) => one === "open")]).toEqual(["starting", undefined, ["open"]]);
    await page.pass(OPEN_RETRIES[0]);
    expect([page.visit.computer, page.given, page.asked.filter((one) => one === "open")]).toEqual(["starting", [], ["open"]]);
    expect(page.asked).not.toContain("heard");
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.link, page.asked.at(-1)]).toEqual(["awake", "heard"]);
  });
  it("gives a message back when the box took it in no answer, and keeps the rest going", async () => {
    const page = await openedAwake();
    page.failCommands();
    await page.visit.send("lost");
    expect(page.given).toEqual(["lost"]);
    expect(page.visit.stream.items.some((item) => item.kind === "user" && item.text === "lost")).toBe(false);
  });

  it("gives a message pi refused back with pi's own reason, and none with one that did not reach pi or that pi gave no words for", async () => {
    const page = await openedAwake();
    page.refuse("No API key found for the selected model.");
    await page.visit.send("refused");
    page.refuse("");
    await page.visit.send("wordless");
    page.refuse(undefined);
    page.failCommands();
    await page.visit.send("lost");
    expect([page.given, page.whys]).toEqual([["refused", "wordless", "lost"], ["No API key found for the selected model.", undefined, undefined]]);
  });

  it("reads a box that ends its stream while the page's own open is in flight as the box that open brings up, never as asleep", async () => {
    let answer: () => void = () => undefined;
    const page = world({ openAnswered: new Promise((resolve) => { answer = resolve; }) });
    await page.visit.look();
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored });
    const sending = page.visit.send("hello");
    await page.settle();
    // The relay found no box before the open was answered: the page connects again once the open is done.
    expect(page.visit.link).toBe("unknown");
    await page.end("box_unavailable", 409);
    expect([page.visit.link, page.visit.connection]).toEqual(["waking", "idle"]);
    answer();
    await page.settle();
    expect(page.asked.at(-1)).toBe(`stream ${EPOCH}:80`);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect(page.visit.link).toBe("awake");
  });

});

/** A press whose requests the test answers one at a time, with whether the start it waits on is over and how. */
async function pressedOn(options: Parameters<typeof world>[0] = {}) {
  const page = await openedAsleep(options);
  const requests: PromiseWithResolvers<Opened>[] = [];
  (page.visit.ports.backend as { open: unknown }).open = () => { const one = Promise.withResolvers<Opened>(); requests.push(one); return one.promise; };
  const says = (machine: "off" | "starting" | "on" | "closing"): void => page.setMe({ ...ME, machine } as Me);
  const came: boolean[] = [];
  const press = (): void => { void page.visit.wake().then((up) => came.push(up)); };
  const kind = (): string => kindOf({ pending: false, computer: page.visit.computer, atWork: false, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });
  says("starting");
  const pressed = page.now();
  press();
  await page.settle();
  return { page, requests, says, came, press, kind, pressed };
}

describe("a start is what the account says it is, whatever became of its request", () => {
  it.each([
    ["had no answer", (one: PromiseWithResolvers<Opened>) => one.reject(new TypeError("offline"))],
    ["was cut with no word", (one: PromiseWithResolvers<Opened>) => one.resolve({ kind: "failed", step: "box", status: 502, reason: undefined })],
    ["lost the box's reply", (one: PromiseWithResolvers<Opened>) => one.resolve({ kind: "failed", step: "box", status: 502, reason: "box_unreachable" })],
    ["never ends", () => undefined],
  ] as const)("keeps a start whose request %s at 60 s starting on its one clock until the account says on at 101 s, and lets the press go on once", async (_, lose) => {
    const { page, requests, says, came, kind, pressed } = await pressedOn();
    await page.pass(60_000);
    lose(requests[0]!);
    for (let at = 60; at < 101; at++) {
      await page.pass(1_000);
      expect([kind(), page.visit.startedAt, page.visit.blocked, came, requests.length]).toEqual(["starting", pressed, undefined, [], 1]);
    }
    says("on");
    await page.pass(WAIT_MS + OPEN_RETRIES[0]);
    // Asked again now that the computer is on, which answers at once and opens the person's session.
    expect(requests).toHaveLength(2);
    requests[1]!.resolve({ kind: "open" });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.pass(60_000);
    expect([kind(), came, requests.length]).toEqual(["on", [true], 2]);
  });

  it("keeps a start whose request is answered 401 at 104 s starting while the account says so, until it says on at 120 s, and lets the press go on once", async () => {
    const { page, requests, says, came, kind, pressed } = await pressedOn();
    await page.pass(104_000);
    const asked = page.asked.filter((one) => one === "me").length;
    requests[0]!.resolve({ kind: "failed", step: "box", status: 401, reason: "signed_out" });
    await page.settle();
    // The account is read at once, and it says the person is signed in and the start under way.
    expect(page.asked.filter((one) => one === "me").length).toBe(asked + 1);
    for (let at = 104; at < 120; at++) {
      expect([kind(), page.visit.startedAt, page.visit.blocked, came, requests.length]).toEqual(["starting", pressed, undefined, [], 1]);
      await page.pass(1_000);
    }
    says("on");
    await page.pass(WAIT_MS + OPEN_RETRIES[0]);
    expect(requests).toHaveLength(2);
    requests[1]!.resolve({ kind: "open" });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.pass(60_000);
    expect([kind(), came, requests.length]).toEqual(["on", [true], 2]);
  });

  it("ends a start whose request is answered 401 where the account answers 401 too, asks no more, and is signed out", async () => {
    const { page, requests, came } = await pressedOn();
    await page.pass(104_000);
    page.setMe({ kind: "signed_out" });
    requests[0]!.resolve({ kind: "failed", step: "box", status: 401, reason: "signed_out" });
    await page.settle();
    expect(page.visit.me).toEqual({ kind: "signed_out" });
    await page.pass(60_000);
    expect([came, requests.length, page.visit.startedAt, page.visit.connection]).toEqual([[false], 1, undefined, "idle"]);
  });

  it.each([["the account's read", "/me"], ["the balance's read", "/account/money"], ["the tab's token", "token"]])("comes right by itself where %s never answers while the computer starts: given up after 15 s, and asked again 10 s later", async (_, hangs) => {
    const body = { account: { id: "acct" }, tenant: { id: "t" }, box: { id: "b", state: "provisioned" }, balance: { available: 1000, open_floor: 10, can_open: true }, units_per_dollar: 1_000_000 };
    let me: Me = { ...ME, machine: "starting" } as Me, hung = false;
    const bounds: { readonly ms: number; readonly over: () => void }[] = [];
    const bound = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => { const one = new AbortController(); bounds.push({ ms, over: () => { one.abort(new DOMException("over", "TimeoutError")); } }); return one.signal; });
    onTestFinished(() => { bound.mockRestore(); });
    const never = (signal?: AbortSignal | null): Promise<never> => new Promise((_, no) => { signal?.addEventListener("abort", () => { no(signal.reason); }); });
    const platform = new PlatformBackend({
      fetch: ((path: string, init: RequestInit) => (hung && path.startsWith(hangs) ? never(init.signal) : Promise.resolve(Response.json(path.startsWith("/me") ? body : {})))) as typeof fetch,
      token: () => (hung && hangs === "token" ? never() : Promise.resolve("one")),
      eventSource: () => { throw new Error("no stream on this adapter"); }, clientId: "test", go: () => undefined, leaving: { set: () => undefined, take: () => false }, session: () => true,
    });
    const page = world({ me });
    // As the page reads it: the balance beside the account, and the account's answer once both have come or ended.
    vi.spyOn(page.visit.ports, "account").mockImplementation(async () => { const money = platform.accountMoney().catch(() => undefined); try { await platform.me(); await money; return me; } catch { return undefined; } });
    const came = async (): Promise<void> => { for (let n = 0; n < 6; n++) { await new Promise((done) => setTimeout(done, 0)); await page.settle(); } };
    void page.visit.look();
    await came();
    expect(page.visit.computer).toBe("starting");
    hung = true;
    await page.pass(WAIT_MS);
    await came();
    // The computer is on, and the read that would say so has no answer: no other is asked while it is out.
    me = { ...ME, machine: "on" } as Me;
    const asked = bounds.length;
    await page.pass(150_000);
    await came();
    expect([page.visit.computer, bounds.length, [...new Set(bounds.map((one) => one.ms))]]).toEqual(["starting", asked, [15_000]]);
    hung = false;
    for (const one of bounds) one.over();
    await came();
    await page.pass(WAIT_MS);
    await came();
    expect([page.visit.computer, page.visit.unreachable]).toEqual(["on", false]);
  });

  it("says the platform is out of reach while the account cannot be read, and takes the start up again on the same clock", async () => {
    const { page, requests, says, came, kind, pressed } = await pressedOn();
    await page.pass(20_000);
    page.setMe(undefined as unknown as Me);
    requests[0]!.reject(new TypeError("offline"));
    await page.pass(30_000);
    expect([kind(), page.visit.startedAt, page.visit.blocked, came, requests.length]).toEqual(["unreachableAsleep", undefined, undefined, [], 1]);
    says("starting");
    await page.pass(WAIT_MS);
    expect([kind(), page.visit.startedAt, came]).toEqual(["starting", pressed, []]);
  });

  it.each([[false], [true]])("asks again once, without spinning, where a read of the computer window's says on before the page's own read comes back; that read lost again: %s", async (again) => {
    const { page, requests, came, kind } = await pressedOn();
    await page.pass(20_000);
    page.setMe(undefined as unknown as Me);
    requests[0]!.reject(new TypeError("offline"));
    await page.pass(15_000);
    expect([kind(), requests.length]).toEqual(["unreachableAsleep", 1]);
    const ports = page.visit.ports as { later: Visit["ports"]["later"] }, later = ports.later;
    let waits = 0;
    ports.later = (ms, then) => { if (++waits > 50) throw new Error("the page spins"); return later(ms, then); };
    page.visit.heardAccount({ ...ME, machine: "on" } as Me, page.visit.asking());
    expect(kind()).toBe("on");
    if (again) page.visit.unreachable = true;
    await page.settle();
    expect([requests.length, waits < 5]).toEqual([2, true]);
    requests[1]!.resolve({ kind: "open" });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(came).toEqual([true]);
  });

  it("asks again where the computer is on at 6 s, before the account's first read, and the request never ends", async () => {
    const { page, requests, says, came } = await pressedOn();
    await page.pass(6_000);
    says("on");
    await page.pass(WAIT_MS - 6_000);
    expect(requests).toHaveLength(2);
    requests[1]!.resolve({ kind: "open" });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.pass(OPEN_BOUND_MS);
    expect([came, requests.length]).toEqual([[true], 2]);
  });

  it("ends a start the account says is off after it said starting as failed, lets the press go, and a press after it opens anew", async () => {
    const { page, requests, says, came, press, kind } = await pressedOn();
    await page.pass(20_000);
    requests[0]!.reject(new TypeError("offline"));
    says("off");
    await page.pass(WAIT_MS);
    expect([kind(), page.visit.link, came]).toEqual(["failed", "asleep", [false]]);
    press();
    await page.settle();
    expect([kind(), requests.length]).toEqual(["starting", 2]);
  });

  it("does not take the off between two asks of a box between states for a failed start", async () => {
    const { page, requests, says, came, kind } = await pressedOn();
    await page.pass(WAIT_MS);
    says("off");
    requests[0]!.resolve({ kind: "refused", reason: "machine_busy" });
    await page.pass(OPEN_RETRIES[0]);
    await page.pass(WAIT_MS);
    expect([kind() === "failed", came, requests.length]).toEqual([false, [], 2]);
  });

  it("draws a computer switched off from elsewhere while it started closing, then off, and says no failure", async () => {
    const { page, says, came, kind } = await pressedOn();
    await page.pass(WAIT_MS);
    says("closing");
    await page.pass(WAIT_MS);
    expect([kind(), page.visit.blocked, came]).toEqual(["closing", undefined, [false]]);
    says("off");
    await page.pass(WAIT_MS);
    expect([kind(), page.visit.blocked]).toEqual(["off", undefined]);
  });

  it("asks no close of a computer that is starting, and the start goes on", async () => {
    const { page, came, kind } = await pressedOn();
    expect(await page.visit.sleep()).toBe(false);
    expect([page.asked.includes("close"), kind(), came]).toEqual([false, "starting", []]);
  });

  it("lets a press go on when the box is heard alive before its request is answered", async () => {
    const { page, requests, says, came } = await pressedOn();
    page.visit.connect();
    says("on");
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([came, page.visit.link]).toEqual([[true], "awake"]);
    requests[0]!.reject(new TypeError("offline"));
    await page.pass(WAIT_MS);
    expect([came, page.visit.link, page.visit.blocked]).toEqual([[true], "awake", undefined]);
  });

  it("says a start with no word of on in its bound failed though the account still says starting, reads on, and draws the computer on at 310 s", async () => {
    const { page, says, came, kind } = await pressedOn();
    await page.pass(OPEN_BOUND_MS - 1);
    expect([kind(), came]).toEqual(["starting", []]);
    await page.pass(1);
    expect([kind(), came]).toEqual(["failed", [false]]);
    await page.pass(9_000);
    expect(kind()).toBe("failed");
    says("on");
    await page.pass(WAIT_MS);
    expect([kind(), page.visit.blocked, came]).toEqual(["on", undefined, [false]]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(page.visit.link).toBe("awake");
  });

  it("follows the account's word for a start another member began, joined by a press here whose request was lost", async () => {
    const page = world({ me: { ...ME, machine: "starting" } as Me, opens: [{ kind: "failed", step: "box", status: undefined, reason: undefined }] });
    await page.visit.look();
    await page.end("box_unavailable", 409);
    const came: boolean[] = [];
    void page.visit.wake().then((up) => came.push(up));
    await page.pass(60_000);
    expect([starting(page), page.visit.startUntimed, page.visit.blocked, came, page.asked.filter((one) => one === "open").length]).toEqual([true, true, undefined, [], 1]);
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.pass(WAIT_MS + OPEN_RETRIES[2]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.computer, came]).toEqual(["on", [true]]);
  });
});

describe("a start that did not happen", () => {
  it("catches up once shown again on a box it last heard asleep, which another page or device woke meanwhile, and asks nothing until then", async () => {
    const page = await openedAsleep();
    const before = page.asked.length;
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.pass(3 * 60 * 60_000);
    expect(page.asked.slice(before)).toEqual([]);
    page.visit.show();
    await page.settle();
    expect(page.asked.slice(before)).toEqual(["me", expect.stringMatching(/^stream /)]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.link, page.visit.connection]).toEqual(["awake", "open"]);
    // A page that holds its stream heard everything meanwhile: shown again, it asks nothing.
    const held = page.asked.length;
    page.visit.show();
    await page.settle();
    expect(page.asked.slice(held)).toEqual([]);
  });

  it("has the account read again when the open was refused for the balance, so the page learns the floor the open met", async () => {
    const page = await openedAsleep({ opens: [{ kind: "refused", reason: "balance" }] });
    const before = page.asked.filter((one) => one === "me").length;
    page.setMe({ ...ME, balance: { available: 1, open_floor: 10, can_open: false } } as Me);
    await page.visit.send("one");
    await page.settle();
    expect(page.asked.filter((one) => one === "me")).toHaveLength(before + 1);
    expect([page.visit.canOpen, page.visit.link, page.given]).toEqual([false, "asleep", ["one"]]);
    // Any other refusal is the platform's own: nothing about the account changed.
    const full = await openedAsleep({ opens: [{ kind: "refused", reason: "volume_capacity" }] });
    const reads = full.asked.filter((one) => one === "me").length;
    await full.visit.send("one");
    await full.settle();
    expect(full.asked.filter((one) => one === "me")).toHaveLength(reads);
  });

  it("has the account read again when the open found its computer's disk gone, so the page offers the press that sets it up again", async () => {
    const page = await openedAsleep({ opens: [{ kind: "refused", reason: "not_provisioned" }] });
    const before = page.asked.filter((one) => one === "me").length;
    page.setMe({ ...ME, box: "pending" } as Me);
    await page.visit.send("one");
    await page.settle();
    expect(page.asked.filter((one) => one === "me")).toHaveLength(before + 1);
  });

  it("is out of reach, not a failure, when the open had no answer at all: the box stays as last heard and the account is read until the platform answers", async () => {
    const page = await openedAsleep({ opens: [{ kind: "failed", step: "box", status: undefined, reason: undefined }] });
    const before = page.asked.filter((one) => one === "me").length;
    page.setMe(undefined as unknown as Me);
    await page.visit.send("one");
    await page.settle();
    expect([page.visit.link, page.visit.blocked, page.visit.unreachable, page.given]).toEqual(["asleep", undefined, true, ["one"]]);
    expect(page.asked.filter((one) => one === "me")).toHaveLength(before + 1);
    page.setMe(ME);
    await page.pass(60_000);
    expect(page.visit.unreachable).toBe(false);
  });

  it("reads the account when the box says it closes and when its stream ends under that close, whoever asked, and draws what the account says", async () => {
    const fell = await openedAwake();
    fell.closeAsked();
    await fell.hear("sleep", { kind: "sleep", dueInMs: 0 });
    expect([fell.visit.link, (fell.visit.computer === "closing")]).toEqual(["awake", true]);
    await fell.end("box_ended");
    expect([fell.visit.link, (fell.visit.computer === "closing")]).toEqual(["asleep", false]);
    const asked = await openedAwake();
    const reads = asked.asked.filter((one) => one === "me").length;
    expect(await asked.visit.sleep()).toBe(true);
    // The close's reply reads the account: off, the stream the box left is let go.
    expect([asked.visit.link, asked.asked.filter((one) => one === "me").length, asked.connections.every((one) => one.closed)]).toEqual(["asleep", reads + 1, true]);
    // Nothing on to close: no close is asked, and none is taken.
    const closes = asked.asked.filter((one) => one === "close").length;
    expect([await asked.visit.sleep(), asked.asked.filter((one) => one === "close").length]).toEqual([false, closes]);
    // The box says it closes and its stream ends before the press is answered: the read the end asks, after the press, says off and ends
    // the press there, and the box's answer later asks nothing more.
    let closed = (): void => {};
    const early = await openedAwake({ closing: () => new Promise<void>((resolve) => { closed = resolve; }) });
    const off = early.visit.sleep();
    await early.settle();
    await early.hear("sleep", { kind: "sleep", dueInMs: 0 });
    await early.end("box_ended");
    expect(early.visit.link).toBe("asleep");
    const before = early.asked.filter((one) => one === "me").length;
    closed();
    await off;
    expect([early.visit.link, early.visit.failed, early.asked.filter((one) => one === "me").length]).toEqual(["asleep", undefined, before]);
  });

  it("ends a refusal for the balance when credit arrives: the computer is off again and can be switched on", async () => {
    const page = await openedAsleep({ opens: [{ kind: "refused", reason: "balance" }] });
    page.setMe({ ...ME, balance: { available: 1, open_floor: 10, can_open: false } } as Me);
    await page.visit.send("one");
    await page.settle();
    expect([page.visit.canOpen, page.visit.blocked]).toEqual([false, { kind: "refused", reason: "balance" }]);
    page.setMe(ME);
    await page.pass(60_000);
    expect([page.visit.canOpen, page.visit.blocked, page.visit.link]).toEqual([true, undefined, "asleep"]);
    // While the account still says it can open, the platform's refusal stands: it is what the page knows.
    const lagging = await openedAsleep({ opens: [{ kind: "refused", reason: "balance" }] });
    await lagging.visit.send("one");
    await lagging.settle();
    await lagging.pass(60_000);
    expect([lagging.visit.canOpen, lagging.visit.blocked]).toEqual([true, { kind: "refused", reason: "balance" }]);
  });


});

describe("what cx's cards ask of the computer", () => {
  it("says a switch-off did not finish when the box refuses it as busy, and keeps the computer on", async () => {
    const page = await openedAwake({ closeAnswer: "busy" });
    const taken = await page.visit.sleep();
    expect([taken, page.asked.includes("close"), page.visit.failed, page.visit.link]).toEqual([false, true, "close", "awake"]);
  });

  it("ends a switch-off whose request went unanswered at the account's word: closing is drawn closing and read again until it says off", async () => {
    const page = await openedAwake({ closeAnswer: "unanswered" });
    page.setMe({ ...ME, machine: "closing" } as Me);
    // A close with no answer is not refused: the platform's word is what ends the key's wait.
    expect(await page.visit.sleep()).toBe(true);
    const drawn = (): string => kindOf({ pending: false, computer: page.visit.computer, atWork: page.visit.atWork, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });
    expect([drawn(), page.visit.failed]).toEqual(["closing", undefined]);
    await page.pass(WAIT_MS);
    expect(drawn()).toBe("closing");
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(WAIT_MS);
    expect([drawn(), page.visit.link, (page.visit.computer === "closing")]).toEqual(["off", "asleep", false]);
  });

  it.each(["unanswered", "never answered"] as const)("ends a switch-off %s as one that failed once the account has gone on saying on, and takes the line away if it says closing after all", async (how) => {
    const page = await openedAwake({ silent: true, closeAnswer: "unanswered", ...(how === "never answered" ? { closing: () => new Promise<void>(() => undefined) } : {}) });
    page.setMe({ ...ME, machine: "on" } as Me);
    let taken: boolean | undefined;
    void page.visit.sleep().then((answer) => { taken = answer; });
    await page.settle();
    if (how === "never answered") await page.pass(WAIT_MS);
    await page.pass(8_000);
    expect([taken, page.visit.failed]).toEqual([undefined, undefined]);
    await page.pass(1_000);
    expect([taken, page.visit.failed, page.visit.computer, page.asked.filter((one) => one === "close").length]).toEqual([false, "close", "on", 1]);
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.visit.look();
    expect([page.visit.failed, page.visit.computer]).toEqual([undefined, "closing"]);
  });

  it("goes on with a switch-off that brought no answer where the account says closing at a later read", async () => {
    const page = await openedAwake({ silent: true, closeAnswer: "unanswered" });
    page.setMe({ ...ME, machine: "on" } as Me);
    const taken = page.visit.sleep();
    await page.pass(3_000);
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.pass(6_000);
    expect([await taken, page.visit.failed, page.visit.computer]).toEqual([true, undefined, "closing"]);
  });

  it("takes an answer that comes after the wait at once, the account still saying on", async () => {
    let answer = (): void => undefined;
    const page = await openedAwake({ silent: true, closing: () => new Promise<void>((resolve) => { answer = resolve; }) });
    page.setMe({ ...ME, machine: "on" } as Me);
    const taken = page.visit.sleep();
    await page.pass(WAIT_MS + 1_000);
    answer();
    expect([await taken, page.visit.failed]).toEqual([true, undefined]);
  });

  it("still says a switch-off refused late, the account having said closing meanwhile", async () => {
    let refuse = (): void => undefined;
    const page = await openedAwake({ silent: true, closing: () => new Promise<void>((_, reject) => { refuse = () => reject(new Error("close answered 409")); }) });
    page.setMe({ ...ME, machine: "closing" } as Me);
    const taken = page.visit.sleep();
    await page.pass(60_000);
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.pass(3_000);
    refuse();
    await page.settle();
    expect([await taken, page.visit.failed, page.visit.computer]).toEqual([false, "close", "on"]);
  });

  it("reads the account every three seconds while it says closing, so off is drawn at the first read after the platform reads it", async () => {
    const page = await openedAwake({ closeAnswer: "unanswered" });
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.visit.sleep();
    await page.pass(3_000);
    expect(page.visit.computer).toBe("closing");
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(3_000);
    expect([page.visit.computer, page.visit.link]).toEqual(["off", "asleep"]);
  });

  it("reads the account every three seconds while it says closing under the balance floor, ahead of the floor's own read", async () => {
    const low = { available: 1, open_floor: 10, can_open: false };
    const page = await openedAwake({ closeAnswer: "unanswered" });
    page.setMe({ ...ME, balance: low, machine: "closing" } as Me);
    await page.visit.sleep();
    await page.pass(3_000);
    expect(page.visit.computer).toBe("closing");
    page.setMe({ ...ME, balance: low, machine: "off" } as Me);
    await page.pass(3_000);
    expect(page.visit.computer).toBe("off");
  });

  it("reads the account again three seconds after a read that names no computer while it draws closing", async () => {
    const page = await openedAwake({ closeAnswer: "unanswered" });
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.visit.sleep();
    page.setMe({ ...ME, machine: undefined } as Me);
    await page.pass(3_000);
    expect(page.visit.computer).toBe("closing");
    const reads = page.asked.filter((one) => one === "me").length;
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(3_000);
    expect([page.visit.computer, page.asked.filter((one) => one === "me").length]).toEqual(["off", reads + 1]);
  });

  it("ends a switch-off whose request ended unanswered at once where the platform already reads the computer off", async () => {
    const page = await openedAwake({ closeAnswer: "unanswered" });
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.visit.sleep();
    expect([page.visit.link, page.visit.failed]).toEqual(["asleep", undefined]);
  });

  it("draws a switch-off the platform refused as not done where it reads the computer on, and the line about it goes with the next state drawn", async () => {
    let page!: Awaited<ReturnType<typeof openedAwake>>;
    // The box began its close and said so, then the platform answered that no close was made.
    page = await openedAwake({ closing: async () => { await page.hear("sleep", { kind: "sleep", dueInMs: 0 }); throw new Error("close answered 500"); } });
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.visit.sleep();
    // The press ended at the account's answer; the line comes with the platform's answer to the close, after the box's word.
    await page.settle();
    await page.settle();
    const drawn = (): string => kindOf({ pending: false, computer: page.visit.computer, atWork: page.visit.atWork, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });
    expect([drawn(), page.visit.failed]).toEqual(["on", "close"]);
    // The next state drawn takes the line with it: here the computer going off.
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.end("box_ended", 200);
    await page.pass(WAIT_MS);
    expect([page.visit.link, page.visit.failed]).toEqual(["asleep", undefined]);
  });

  it("keeps the line about a switch-off that failed while the account cannot be read, and takes it away once the account says off", async () => {
    const page = await openedAwake({ closing: async () => { throw new Error("close answered 502"); } });
    page.setMe(undefined as unknown as Me);
    await page.visit.sleep();
    expect([page.visit.failed, page.visit.link]).toEqual(["close", "awake"]);
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.end("box_ended");
    await page.pass(1_000);
    expect([page.visit.link, page.visit.failed]).toEqual(["asleep", undefined]);
    const starting = page.visit.wake();
    await page.settle();
    expect([page.visit.link, page.visit.computer]).toEqual(["opened", "starting"]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(await starting).toBe(true);
  });

  it("draws a switch-off whose request failed as done when the platform reads the computer off, with no line", async () => {
    let page!: Awaited<ReturnType<typeof openedAwake>>;
    page = await openedAwake({ closing: async () => { await page.hear("sleep", { kind: "sleep", dueInMs: 0 }); throw new Error("close answered 502"); } });
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.visit.sleep();
    expect([page.visit.link, (page.visit.computer === "closing"), page.visit.failed]).toEqual(["asleep", false, undefined]);
  });

  it.each(["busy", "fails"] as const)("ends each press the box answered %s at its read, the computer on with the line, and a press it closes ends off", async (outcome) => {
    let fails = outcome === "fails";
    const options: { closeAnswer: "closed" | "busy" | "unanswered"; closing: () => Promise<void> } = { closeAnswer: outcome === "busy" ? "busy" : "closed", closing: async () => { if (fails) throw new Error("close failed"); } };
    const page = await openedAwake(options);
    for (let press = 0; press < 10; press++) await page.visit.sleep();
    expect([page.visit.link, (page.visit.computer === "closing"), page.visit.failed, page.visit.idle]).toEqual(["awake", false, "close", true]);
    fails = false;
    options.closeAnswer = "closed";
    await page.visit.sleep();
    expect([page.visit.link, page.visit.failed]).toEqual(["asleep", undefined]);
  });

  it("opens a sleeping box by the same gate as a first message, and does nothing for a box already awake", async () => {
    const asleep = await openedAsleep();
    const waking = asleep.visit.wake();
    await asleep.settle();
    await asleep.hear("life", { kind: "life", epoch: EPOCH });
    expect([await waking, asleep.asked.slice(3)]).toEqual([true, ["open", `stream ${EPOCH}:80`, "me", "heard"]]);
    const awake = await openedAwake();
    expect(await awake.visit.wake()).toBe(true);
    expect(awake.asked.includes("open")).toBe(false);
  });

  it("opens a box heard awake once a command it was not there to take says so, the one open shared, and draws no start until something says it was off", async () => {
    const page = await openedAwake();
    const before = page.asked.length;
    page.visit.notThere(page.visit.found);
    expect([page.visit.awake, page.visit.link]).toEqual([false, "awake"]);
    const one = page.visit.wake();
    const two = page.visit.wake();
    await page.settle();
    expect([page.visit.link, starting(page)]).toEqual(["opened", false]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([await one, await two, page.visit.awake, page.asked.slice(before).filter((ask) => ask === "open" || ask.startsWith("stream"))]).toEqual([true, true, true, ["open", `stream ${EPOCH}:80`]]);
    // A box the page already does not hear as on is left as it is: its open is the one a wake asks.
    const asleep = await openedAsleep();
    asleep.visit.notThere(asleep.visit.found);
    expect([asleep.visit.link, asleep.asked.includes("open")]).toEqual(["asleep", false]);
  });

  it("drops a 关机 pressed while the box was not heard once its open is refused: the next start that comes up is not switched off", async () => {
    const page = await openedAwake({ opens: [{ kind: "refused", reason: "volume_capacity" }] });
    page.visit.notThere(page.visit.found);
    let over = false;
    void page.visit.sleep().then(() => { over = true; });
    expect(await page.visit.wake()).toBe(false);
    await page.settle();
    expect([over, page.visit.link]).toEqual([true, "asleep"]);
    const woke = page.visit.wake();
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([await woke, page.asked.includes("close")]).toEqual([true, false]);
  });

  /** Files the page uploads through the visit, each first begin refused for the box's state and answered when the test says. */
  const refusedUploads = (page: Awaited<ReturnType<typeof openedAwake>>) => {
    const refusals = new Map<string, () => void>();
    const ends = new Map<string, number>();
    const tries = new Map<string, number>();
    const uploads = new FileUploads({
      wake: () => page.visit.wake(), why: () => undefined, found: () => page.visit.found, notThere: (found) => page.visit.notThere(found), changed: () => undefined, tell: () => undefined,
      command: async (command) => {
        if (command["op"] === "begin") {
          const name = String(command["name"]);
          tries.set(name, (tries.get(name) ?? 0) + 1);
          if (tries.get(name) === 1) return new Promise((_, reject) => { refusals.set(name, () => reject(new NotRunning())); });
          return { data: { upload: name } };
        }
        if (command["op"] === "piece") return { data: { received: 3 } };
        if (command["op"] === "end") { const name = String(command["upload"]); ends.set(name, (ends.get(name) ?? 0) + 1); return { data: { name } }; }
        return {};
      },
    });
    const flush = async (): Promise<void> => { for (let n = 0; n < 8; n++) await new Promise((resolve) => setTimeout(resolve, 0)); };
    return { uploads, refusals, ends, flush, opens: () => page.asked.filter((one) => one === "open").length };
  };

  for (const late of [false, true]) {
    it(`opens the box once for three files refused together, however late an old refusal arrives (${late ? "the third after the box was heard again" : "all three before"})`, async () => {
      const page = await openedAwake();
      const { uploads, refusals, ends, flush, opens } = refusedUploads(page);
      uploads.add(["a.txt", "b.txt", "c.txt"].map((name) => new File(["abc"], name)));
      await flush();
      expect([[...refusals.keys()], opens()]).toEqual([["a.txt", "b.txt", "c.txt"], 0]);
      refusals.get("a.txt")!(); refusals.get("b.txt")!();
      if (!late) refusals.get("c.txt")!();
      await flush();
      expect(opens()).toBe(1);
      await page.hear("life", { kind: "life", epoch: EPOCH });
      await flush();
      // The third was sent before the box was found up again: its refusal is old news, and the file goes again without another open.
      if (late) { refusals.get("c.txt")!(); await flush(); }
      expect([uploads.cards.map((card) => card.state), [...ends.values()], opens()]).toEqual([["done", "done", "done"], [1, 1, 1], 1]);
    });
  }

  it("reads the account every WAIT_MS while cx works, so the balance beside the chat follows a turn's calls, and stops once it rests", async () => {
    const page = await openedAwake();
    const reads = (): number => page.asked.filter((one) => one === "me").length;
    const before = reads();
    await page.hear("turn", { kind: "turn", running: true });
    await page.pass(WAIT_MS);
    await page.pass(WAIT_MS);
    const working = reads() - before;
    await page.hear("turn", { kind: "turn", running: false });
    await page.pass(WAIT_MS);
    await page.pass(10 * WAIT_MS);
    expect([working, reads() - before]).toEqual([2, 3]);
  });

  it("cuts no stream that holds a running turn for a refused upload: the page is still drawn working, and the upload waits for the one open", async () => {
    const page = await openedAwake({ pi: { running: true, queued: [], read: [] } });
    await page.hear("turn", { kind: "turn", running: true });
    const before = page.live();
    const { uploads, refusals, flush, opens } = refusedUploads(page);
    uploads.add([new File(["abc"], "busy.txt")]);
    await flush();
    refusals.get("busy.txt")!();
    await flush();
    expect([before.closed, working(page.visit.stream), page.visit.running, page.visit.awake, opens(), page.connections.filter((one) => !one.closed).length]).toEqual([false, true, true, true, 1, 1]);
    expect(uploads.cards.map((card) => card.state)).toEqual(["done"]);
    // The next wake asks nothing: the open answered.
    expect([await page.visit.wake(), opens()]).toEqual([true, 1]);
  });

  /** The platform's own reader over canned answers: the open a page asks, read as the live page reads it. */
  const platformOver = (answer: () => Response): PlatformBackend => new PlatformBackend({
    fetch: (async () => answer()) as typeof fetch, eventSource: () => { throw new Error("no stream on this adapter"); }, clientId: "test",
    go: () => undefined, leaving: { set: () => undefined, take: () => false }, session: () => true,
  });
  const RECOVERY_ANSWERS = {
    "refused for management, 503": () => Response.json({ error: "management_unavailable", at: "control_unavailable" }, { status: 503 }),
    "refused for the balance, 409": () => Response.json({ kind: "refused", reason: "balance" }, { status: 409 }),
    "still opening": (n: number) => (n === 1 ? Response.json({}) : Response.json({ error: "session already opening" }, { status: 500 })),
  } as const;
  for (const [name, answer] of Object.entries(RECOVERY_ANSWERS)) {
    it(`keeps a running turn drawn working and stoppable when the open a refused upload asks is ${name}: the card alone takes the answer`, async () => {
      const page = await openedAwake({ pi: { running: true, queued: [], read: [] } });
      let requests = 0;
      const platform = platformOver(() => answer(++requests));
      vi.spyOn(page.visit.ports.backend, "open").mockImplementation(async () => { page.asked.push("open"); return platform.open(); });
      await page.hear("turn", { kind: "turn", running: true });
      const before = page.live();
      const { uploads, refusals, flush, opens } = refusedUploads(page);
      uploads.add([new File(["abc"], "busy.txt")]);
      await flush();
      refusals.get("busy.txt")!();
      await flush();
      const scene = kindOf({ pending: false, computer: page.visit.computer, atWork: page.visit.atWork, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });
      expect([before.closed, working(page.visit.stream), page.visit.running, page.visit.stoppable, page.visit.link, scene, opens()]).toEqual([false, true, true, true, "awake", "working", 1]);
      expect(uploads.cards.map((card) => card.state)).toEqual([name === "still opening" ? "done" : "failed"]);
    });
  }

  it("draws no line and no Stop once a run pi died in has its error message and the turn's end, the answer half heard before it", async () => {
    const page = await openedAwake();
    await page.visit.send("hello");
    await page.settle();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [said(81, "hello")] });
    await page.hear("delta", { kind: "delta", body: { form: "message_delta", event: "text_start", contentIndex: 0 } });
    await page.hear("delta", { kind: "delta", body: { form: "message_delta", event: "text_delta", contentIndex: 0, delta: "Working on" } });
    const answering = lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: false });
    expect([typeof answering === "object" ? answering.key : answering, page.visit.stoppable]).toEqual(["line.answering", true]);
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(82, { form: "message", role: "assistant", content: [], stopReason: "error", errorMessage: "pi exited during the run (ended by SIGKILL)" })] });
    // Until the turn's end is heard, the line stays on the answer under the red line, as the picture of it showed.
    const unheard = lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: false });
    expect([typeof unheard === "object" ? [unheard.key, unheard.target] : unheard, page.visit.stoppable]).toEqual([["line.answering", `${EPOCH}:82`], true]);
    await page.hear("turn", { kind: "turn", running: false });
    expect([lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: false }), page.visit.atWork, page.visit.stoppable]).toEqual([undefined, false, false]);
  });

  it("counts pi at work from a message sent until its turn ends, cx reading it meanwhile", async () => {
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const page = await openedAwake({ beforeSend: () => held });
    const sending = page.visit.send("price history");
    await page.settle();
    // Waiting on a pick, before the prompt is on its way: at work, and cx reads what was sent.
    expect([page.visit.atWork, page.visit.idle, turnOf(page.visit.stream, page.visit.atWork)]).toEqual([true, false, "reading"]);
    release();
    await sending;
    // The box took the prompt and has not yet named its turn.
    expect(page.visit.atWork).toBe(true);
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("turn", { kind: "turn", running: false });
    expect([page.visit.atWork, page.visit.idle]).toEqual([false, true]);
  });

  it("draws cx idle again once a message is given back, the switch offered, with no other event", async () => {
    const page = await openedAwake();
    page.failCommands();
    await page.visit.send("price history");
    expect([page.given, page.visit.atWork, page.drawn.at(-1)]).toEqual([["price history"], false, true]);
  });

  it("reads the account again when a message is refused, so a balance that ran out closes the composer", async () => {
    const page = await openedAwake();
    page.failCommands(["prompt"]);
    page.setMe({ ...ME, balance: { available: -1, open_floor: 10, can_open: false } } as Me);
    const before = page.asked.length;
    await page.visit.send("price history");
    await page.settle();
    expect(page.asked.slice(before)).toEqual(["prompt price history steer", "me"]);
    expect([page.given, page.visit.canOpen]).toEqual([["price history"], false]);
  });

  it("draws the whole page at a delivery's end only when pi is no longer at work", async () => {
    const page = await openedAwake();
    await page.visit.send("hello");
    expect([page.visit.atWork, page.whats.at(-1)]).toEqual([true, "stream"]);
  });

  it("frees cx's actions after a short wait for a message the box took that starts no turn", async () => {
    const page = await openedAwake();
    await page.visit.send("/an-extension-command");
    expect(page.visit.atWork).toBe(true);
    await page.pass(TURN_WAIT_MS);
    expect([page.visit.atWork, page.visit.idle]).toEqual([false, true]);
  });

  it("asks for no open while the balance is under the open floor, which is where the computer is not offered", async () => {
    const page = await openedAsleep({ me: { ...ME, balance: { available: 1, open_floor: 10, can_open: false } } as Me });
    expect(page.visit.canOpen).toBe(false);
    expect(await page.visit.wake()).toBe(false);
    expect(page.asked.includes("open")).toBe(false);
  });

  it("keeps switching off past the close's answer while the account says closing, and says off once the account reads it off", async () => {
    const page = await openedAwake({ closeAnswer: "closed" });
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.visit.sleep();
    // The press ends at its read; the card follows the account, which says the computer is still closing.
    expect([page.visit.link, (page.visit.computer === "closing"), page.visit.idle]).toEqual(["awake", true, false]);
    await page.pass(WAIT_MS / 2);
    expect((page.visit.computer === "closing")).toBe(true);
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(WAIT_MS);
    expect([page.visit.link, (page.visit.computer === "closing")]).toEqual(["asleep", false]);
  });

  it("never takes a read asked before the press's answer for the switch-off's end: the read asked after it is the one drawn", async () => {
    let closed = (): void => {};
    const page = await openedAwake({ closing: () => new Promise<void>((resolve) => { closed = resolve; }) });
    page.setMe({ ...ME, machine: "on" } as Me);
    const answer = page.slowAccount();
    const looking = page.visit.look();
    let done = false;
    const off = page.visit.sleep().then(() => { done = true; });
    await page.settle();
    // The box answers its close; the account says closing from now on, and the read asked before the press lands after the answer, saying on.
    page.setMe({ ...ME, machine: "closing" } as Me);
    closed();
    await page.settle();
    answer();
    await looking;
    await off;
    expect([done, (page.visit.computer === "closing"), page.visit.link]).toEqual([true, true, "awake"]);
  });

  it("gives the computer back on when the box refused the close at work: on is drawn on, and the switch-off can be pressed again", async () => {
    const page = await openedAwake({ closeAnswer: "busy" });
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.visit.sleep();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.link, (page.visit.computer === "closing"), page.visit.failed, page.visit.idle]).toEqual(["awake", false, "close", true]);
  });

  it("gives 开机 back when the account says off after the close, though Fly may run the Machine again, and opens nothing for it", async () => {
    const page = await openedAwake({ closeAnswer: "closed" });
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.visit.sleep();
    await page.pass(WAIT_MS * 3);
    const drawn = kindOf({ pending: false, computer: page.visit.computer, atWork: page.visit.atWork, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });
    expect([drawn, page.asked.includes("open")]).toEqual(["off", false]);
  });

  it("reads the account on routing's 409 whatever its word: closing is drawn closing until the account says off, not running is off", async () => {
    const closing = await openedAwake();
    closing.closeAsked();
    await closing.end("box_unavailable", 409, "box_closing");
    expect([closing.visit.link, (closing.visit.computer === "closing")]).toEqual(["awake", true]);
    // Still saving, the account says closing for as long as the save takes, and the page opens nothing and listens to nothing.
    await closing.pass(WAIT_MS * 3);
    expect([closing.visit.link, (closing.visit.computer === "closing"), closing.asked.includes("open"), closing.connections.filter((one) => !one.closed)]).toEqual(["awake", true, false, []]);
    closing.setMe({ ...ME, machine: "off" } as Me);
    await closing.pass(WAIT_MS);
    expect([closing.visit.link, (closing.visit.computer === "closing")]).toEqual(["asleep", false]);
    const stopped = await openedAwake();
    await stopped.end("box_unavailable", 409, "box_not_running");
    expect(stopped.visit.link).toBe("asleep");
  });

  it("leaves a switch-off whose close routing answered closing to the account: on is on at the platform's word", async () => {
    let closed = (): void => {};
    const page = await openedAwake({ closeAnswer: "busy", closing: () => new Promise<void>((resolve) => { closed = resolve; }) });
    page.setMe({ ...ME, machine: "closing" } as Me);
    const press = page.visit.sleep();
    await page.settle();
    await page.end("box_unavailable", 409, "box_closing");
    expect([(page.visit.computer === "closing"), page.visit.asked]).toEqual([true, undefined]);
    // The box refused the close at work: the platform gave the open back, and the account says on at its next read.
    page.setMe({ ...ME, machine: "on" } as Me);
    closed();
    await press;
    await page.pass(WAIT_MS);
    expect([(page.visit.computer === "closing"), page.visit.failed, page.asked.includes("open")]).toEqual([false, "close", false]);
  });

  it("puts an idle box to sleep by the box's own close, and asks nothing more of it", async () => {
    const page = await openedAwake();
    await page.visit.sleep();
    // The platform's word comes on the stream; the box's answer reads the account.
    expect(page.asked.slice(-2)).toEqual(["close", "me"]);
    expect([page.visit.link, page.connections.filter((one) => !one.closed)]).toEqual(["asleep", []]);
    await page.pass(60_000);
    expect(page.asked.slice(-2)).toEqual(["close", "me"]);
    expect(page.visit.link).toBe("asleep");
  });

  it("asks no compaction of a box the box says is at work, and no close of an organization's", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    expect(page.visit.idle).toBe(false);
    await page.visit.compact();
    expect(page.asked.slice(4)).toEqual([]);
    const shared = await openedAwake({ me: { ...ME, organization: { id: "org_1", role: "member" } } as unknown as Me });
    await shared.hear("turn", { kind: "turn", running: true });
    await shared.visit.sleep();
    expect(shared.asked).not.toContain("close");
  });

  it("compacts with pi's own command, and holds a message sent meanwhile until pi has answered", async () => {
    const page = await openedAwake();
    let answer: () => void = () => undefined;
    page.visit.ports.backend.command = (command) => {
      page.asked.push(String(command["type"]) + (command["message"] === undefined ? "" : ` ${String(command["message"])}`));
      return command["type"] === "compact" ? new Promise<void>((resolve) => { answer = resolve; }) : Promise.resolve();
    };
    const compacting = page.visit.compact();
    await page.settle();
    expect(page.visit.asked).toBe("compact");
    const sending = page.visit.send("after");
    await page.settle();
    expect(page.asked.slice(4)).toEqual(["compact"]);
    answer();
    await compacting;
    await sending;
    expect(page.asked.slice(4)).toEqual(["compact", "prompt after"]);
  });

  it("compacts on the person's last choice of model: the compaction waits for the picks still on their way, as a message does", async () => {
    let chosen = (): void => {};
    const picks = new Promise<void>((resolve) => { chosen = resolve; });
    const page = await openedAwake({ beforeSend: () => picks });
    const compacting = page.visit.compact();
    await page.settle();
    expect(page.asked.slice(4)).toEqual([]);
    chosen();
    await compacting;
    expect(page.asked.slice(4)).toEqual(["compact"]);
  });

  it("says a request that did not complete, and leaves the box as it was", async () => {
    const page = await openedAwake();
    page.failCommands();
    await page.visit.compact();
    expect([page.visit.failed, page.visit.asked, page.visit.link]).toEqual(["compact", undefined, "awake"]);
  });

  it("keeps a Summarise the box refused for a gone model as its own record with that word, gives the page nothing back, and lets the next answer replace it", async () => {
    const page = await openedAwake();
    page.goneFor(["compact"]);
    await page.visit.compact();
    expect([page.visit.failed, page.visit.failedWhy, page.visit.asked, page.given, page.whys]).toEqual(["compact", MODEL_GONE, undefined, [], []]);
    page.goneFor([]);
    page.failCommands(["compact"]);
    await page.visit.compact();
    expect([page.visit.failed, page.visit.failedWhy]).toEqual(["compact", undefined]);
  });

  it("asks nothing more while a compaction it asked is unanswered: a second ask is not sent", async () => {
    const page = await openedAwake();
    const answers: (() => void)[] = [];
    page.visit.ports.backend.command = (command) => {
      page.asked.push(String(command["type"]));
      return command["type"] === "compact" ? new Promise<void>((resolve) => { answers.push(resolve); }) : Promise.resolve();
    };
    const first = page.visit.compact();
    await page.settle();
    const later = [page.visit.compact(), page.visit.sleep()];
    await page.settle();
    expect([page.visit.asked, page.asked.slice(4)]).toEqual(["compact", ["compact"]]);
    for (const answer of answers) answer();
    await Promise.all([first, ...later]);
    expect([page.visit.asked, page.asked.slice(4), page.visit.link]).toEqual([undefined, ["compact"], "awake"]);
  });

  it("says no failure answered to a Summarise after a compaction ended: the summary it asked for is written", async () => {
    let release!: () => void;
    const wait = new Promise<void>((done) => { release = done; });
    const page = await openedAwake({ hold: (type) => (type === "compact" ? wait : undefined) });
    page.failCommands(["compact"]);
    const asking = page.visit.compact();
    await page.settle();
    await page.hear("compaction", { kind: "compaction", running: true });
    await page.hear("entry", entry(90, { form: "compaction", summary: "finished", firstKeptEntryId: "e1", tokensBefore: 90_000 }));
    await page.hear("compaction", { kind: "compaction", running: false });
    release();
    await asking;
    expect([page.visit.failed, page.visit.stream.tidying, page.visit.atWork]).toEqual([undefined, false, false]);
  });

  it("asks no second compaction while pi writes a summary, though no turn is said to run: cx's card offers none", async () => {
    const page = await openedAwake();
    await page.hear("compaction", { kind: "compaction", running: true });
    expect([page.visit.idle, page.visit.atWork]).toEqual([false, true]);
    await page.visit.compact();
    expect(page.asked.slice(4)).toEqual([]);
    await page.hear("compaction", { kind: "compaction", running: false });
    expect(page.visit.idle).toBe(true);
  });

  it("clears a compaction that did not finish once one ends, by its summary or by pi done writing one, and leaves nothing at work", async () => {
    const bySummary = await openedAwake();
    await bySummary.hear("turn", { kind: "turn", running: false });
    bySummary.failCommands(["compact"]);
    await bySummary.visit.compact();
    await bySummary.hear("compaction", { kind: "compaction", running: true });
    await bySummary.hear("turn", { kind: "turn", running: true });
    expect(bySummary.visit.failed).toBe("compact");
    await bySummary.hear("entry", entry(90, { form: "compaction", summary: "the story so far", firstKeptEntryId: "e1", tokensBefore: 90_000 }));
    expect(bySummary.visit.failed).toBeUndefined();
    await bySummary.hear("compaction", { kind: "compaction", running: false });
    await bySummary.hear("turn", { kind: "turn", running: false });
    expect([bySummary.visit.atWork, bySummary.visit.idle]).toEqual([false, true]);
    const byEnd = await openedAwake();
    byEnd.failCommands(["compact"]);
    await byEnd.visit.compact();
    await byEnd.hear("compaction", { kind: "compaction", running: true });
    expect(byEnd.visit.failed).toBe("compact");
    await byEnd.hear("compaction", { kind: "compaction", running: false });
    expect([byEnd.visit.failed, byEnd.visit.atWork]).toEqual([undefined, false]);
  });
});

describe("how a stream ends", () => {
  it("keeps a running turn's Stop and its line across a stream that reached its age, until the box says the turn ended", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.end("max_age");
    // The new connection, before the box has said anything on it, and after its life: cx is still at work, and can be stopped.
    expect([page.visit.connection, page.visit.running, page.visit.stoppable, page.visit.atWork]).toEqual(["open", true, true, true]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.running, page.visit.stoppable, page.visit.atWork]).toEqual([true, true, true]);
    await page.hear("turn", { kind: "turn", running: false });
    expect([page.visit.running, page.visit.stoppable, page.visit.atWork]).toEqual([false, false, false]);
    // A stream that truly broke draws no Stop while it connects again, as before.
    const broke = await openedAwake();
    await broke.hear("turn", { kind: "turn", running: true });
    await broke.end("box_silent");
    expect([broke.visit.connection, broke.visit.stoppable]).toEqual(["reconnecting", false]);
  });

  it("holds how many helpers the box last said work on this connection, and none on a new one until the box says it again", async () => {
    const page = await openedAwake();
    const counts: number[] = [];
    counts.push(page.visit.helpers);
    await page.hear("helpers", { kind: "helpers", running: 2 });
    counts.push(page.visit.helpers);
    await page.hear("helpers", { kind: "helpers", running: 0 });
    counts.push(page.visit.helpers);
    await page.hear("helpers", { kind: "helpers", running: 1 });
    counts.push(page.visit.helpers);
    const before = page.connections.length;
    await page.end("box_silent");
    await page.pass(60_000);
    expect([counts, page.connections.length > before, page.visit.helpers]).toEqual([[0, 2, 0, 1], true, 0]);
  });

  it("holds whether anyone's work runs on the computer as the box last said it on this connection, and none on a new one until the box says it again", async () => {
    const page = await openedAwake();
    const said: boolean[] = [page.visit.boxWorks];
    for (const work of ["turn", "helper", "helper_end", "helper", "idle", "turn"]) {
      await page.hear("work", { kind: "work", work });
      said.push(page.visit.boxWorks);
    }
    const before = page.connections.length;
    await page.end("box_silent");
    await page.pass(60_000);
    expect([said, page.visit.atWork, page.connections.length > before, page.visit.boxWorks]).toEqual([[false, true, true, false, true, false, true], false, true, false]);
  });

  /** The line beside cx as the page chooses it, from what the visit holds. */
  const drawnLine = (page: { readonly visit: Visit }): string | undefined => {
    const said = lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: page.visit.computer === "starting", on: page.visit.computer === "on", helpers: page.visit.helpers });
    return said === undefined || said === "keep" ? undefined : said.key;
  };

  it("holds no helpers from the moment the page closes its stream itself at the account's word that the computer is off, before any reconnect", async () => {
    const page = await openedAwake();
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.hear("helpers", { kind: "helpers", running: 2 });
    const old = page.live();
    await page.hear("machine", { kind: "machine", state: "closing" });
    const closing = [page.visit.computer, page.visit.helpers];
    page.visit.heardAccount({ ...ME, machine: "off" } as Me, page.visit.asking());
    const off = [page.connections.length, old.closed, page.visit.computer, page.visit.helpers];
    old.hear({ event: "helpers", data: { kind: "helpers", running: 9 } });
    old.broken();
    expect([closing, off, page.visit.helpers]).toEqual([["closing", 2], [1, true, "off", 0], 0]);
  });

  it("says no helpers once an account read alone says the computer is off, nor for a frame that comes after it", async () => {
    const page = await openedAwake();
    await page.hear("helpers", { kind: "helpers", running: 2 });
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.visit.look();
    await page.settle();
    const off = drawnLine(page);
    page.live().hear({ event: "helpers", data: { kind: "helpers", running: 3 } });
    await page.settle();
    expect([page.visit.computer, off, drawnLine(page)]).toEqual(["off", undefined, undefined]);
  });

  it("holds no helpers once the stream ends, the computer off or closing, before any new connection", async () => {
    const counts: number[] = [];
    for (const [reason, status] of [["box_unavailable", 409], ["box_ended", undefined], ["box_silent", undefined]] as const) {
      const page = await openedAwake();
      await page.hear("helpers", { kind: "helpers", running: 2 });
      await page.end(reason, status);
      counts.push(page.visit.helpers);
    }
    const asleep = await openedAwake();
    await asleep.hear("helpers", { kind: "helpers", running: 2 });
    await asleep.hear("sleep", { kind: "sleep", dueInMs: 0 });
    await asleep.end("box_ended");
    await asleep.pass(60_000);
    counts.push(asleep.visit.helpers);
    expect([counts, asleep.visit.computer]).toEqual([[0, 0, 0, 0], "off"]);
  });

  it("draws a sleeping box's page asleep at the account's read when routing says the box is not running: one stream, and no word of reconnecting", async () => {
    const page = world();
    await page.visit.look();
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored });
    await page.end("box_unavailable", 409);
    expect([page.visit.link, page.visit.connection]).toEqual(["asleep", "idle"]);
    await page.pass(60_000);
    expect(page.asked).toEqual(["me", `stream ${EPOCH}:newest`, "me"]);
  });

  it("follows a running turn through a reconnect routing could not answer once: the account is read, the stream asked again, and the answer draws", async () => {
    const page = await openedAwake();
    await page.visit.send("a long question");
    await page.hear("turn", { kind: "turn", running: true });
    await page.end("max_age");
    const before = page.asked.length;
    // The reconnect's call to the box answers 503: routing could not say whether the box runs, so it is not taken as asleep.
    await page.end("box_unavailable", 503);
    expect([page.visit.link, page.visit.connection]).toEqual(["awake", "reconnecting"]);
    await page.pass(1_000);
    expect(page.asked.slice(before)).toEqual(["me", `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [
      entry(81, { form: "message", role: "user", content: "a long question", timestamp: 0 }),
      answered(82, "the long answer"),
    ] });
    await page.hear("turn", { kind: "turn", running: false });
    expect(page.visit.stream.items.at(-1)).toMatchObject({ kind: "assistant", blocks: [{ kind: "text", text: "the long answer" }] });
    expect([page.visit.link, page.visit.connection]).toEqual(["awake", "open"]);
  });

  it("takes a box stopped mid-turn, its sleep frame missed, as asleep when routing says it is not running, so a message sent then goes to the platform, which opens it", async () => {
    const page = await openedAwake();
    await page.visit.send("a long question");
    await page.hear("turn", { kind: "turn", running: true });
    await page.end("max_age");
    await page.end("box_unavailable", 409);
    // Off, and the message the box took has no record the page heard: the store is read past its place, and holds pi's record of it.
    expect([page.visit.link, page.visit.connection, page.asked.at(-1)]).toEqual(["asleep", "open", `stream ${EPOCH}:80`]);
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(81, { form: "message", role: "user", content: "a long question", timestamp: 0 })] });
    await page.end("box_unavailable", 409);
    expect([page.visit.link, page.visit.connection, page.given]).toEqual(["asleep", "idle", []]);
    const before = page.asked.length;
    const sending = page.visit.send("are you there");
    await page.settle();
    // The message goes to the platform, which opens the box for it; the page listens once it is answered.
    expect(page.asked.slice(before)).toEqual(["prompt are you there steer", "platform open", `stream ${EPOCH}:81`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect(page.asked.slice(before)).toEqual(["prompt are you there steer", "platform open", `stream ${EPOCH}:81`, "me", "heard"]);
  });

  it("follows a running turn through a stream the box's side broke: the stream is asked again, and the rest of the answer draws", async () => {
    const page = await openedAwake();
    await page.visit.send("a long question");
    await page.hear("turn", { kind: "turn", running: true });
    const before = page.asked.length;
    // The platform's read of the box broke mid-turn; the relay ends it box_ended, which says nothing of sleep.
    await page.end("box_ended");
    expect([page.visit.link, page.visit.connection]).toEqual(["awake", "reconnecting"]);
    await page.pass(1_000);
    expect(page.asked.slice(before)).toEqual(["me", `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [
      entry(81, { form: "message", role: "user", content: "a long question", timestamp: 0 }),
      answered(82, "the long answer"),
    ] });
    await page.hear("turn", { kind: "turn", running: false });
    expect(page.visit.stream.items.at(-1)).toMatchObject({ kind: "assistant", blocks: [{ kind: "text", text: "the long answer" }] });
    expect([page.visit.link, page.visit.connection]).toEqual(["awake", "open"]);
  });

  it("sends a message to the platform to keep for a box whose stream broke, since nothing has heard it since", async () => {
    const page = await openedAwake();
    await page.end("box_ended");
    const before = page.asked.length;
    const sending = page.visit.send("still there?");
    await page.settle();
    // The message goes to the platform, which opens the box for it; the page listens once it is answered.
    expect(page.asked.slice(before)).toEqual(["prompt still there? steer", "platform open", `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect(page.asked.slice(before)).toEqual(["prompt still there? steer", "platform open", `stream ${EPOCH}:80`, "me", "heard"]);
  });

  it("draws a box asleep once the platform says its Machine is off, instead of reconnecting to it for ever", async () => {
    const page = await openedAwake();
    page.setMe({ ...ME, machine: "off" });
    await page.end("box_ended");
    const before = page.asked.length;
    await page.pass(1_000);
    expect([page.visit.link, page.visit.connection, page.asked.slice(before)]).toEqual(["asleep", "idle", ["me"]]);
    await page.pass(60_000);
    expect(page.asked.slice(before)).toEqual(["me"]);
  });

  it("reads a box drawn asleep only because an open failed by what the platform says next, and listens to it when its Machine is on", async () => {
    const page = await openedAwake({ opens: [{ kind: "failed", step: "box", status: 503, reason: "indeterminate" }] });
    await page.end("box_ended");
    await page.pass(1_000);
    // The account read after the failed open names the computer off, so the failure stands.
    page.setMe({ ...ME, machine: "off" });
    await page.visit.send("hello");
    await page.settle();
    expect([page.visit.link, page.visit.blocked?.kind]).toEqual(["asleep", "failed"]);
    page.setMe({ ...ME, machine: "on" });
    const before = page.asked.length;
    // The stream to the box that runs ends as a broken one does, not as sleep: the failed open said nothing of the box.
    await page.end("box_ended");
    expect(page.visit.connection).toBe("reconnecting");
    await page.pass(2_000);
    expect(page.asked.slice(before)).toEqual(["me", `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.link, page.visit.blocked, page.visit.awake]).toEqual(["awake", undefined, true]);
  });

  it("stops reconnecting to a box drawn asleep only because an open failed once the platform says its Machine is off", async () => {
    const page = await openedAwake({ opens: [{ kind: "failed", step: "box", status: 503, reason: "indeterminate" }] });
    await page.end("box_ended");
    await page.pass(1_000);
    // The account read after the failed open names the computer off, so the failure stands.
    page.setMe({ ...ME, machine: "off" });
    await page.visit.send("hello");
    await page.settle();
    expect([page.visit.link, page.visit.blocked?.kind]).toEqual(["asleep", "failed"]);
    page.setMe({ ...ME, machine: "off" });
    const before = page.asked.length;
    await page.end("box_ended");
    expect(page.visit.connection).toBe("reconnecting");
    await page.pass(2_000);
    expect([page.visit.link, page.visit.connection, page.asked.slice(before)]).toEqual(["asleep", "idle", ["me"]]);
    await page.pass(60_000);
    expect([page.visit.connection, page.asked.slice(before)]).toEqual(["idle", ["me"]]);
  });

  it("takes a stream's word over the platform's: a Machine read off while the page holds a stream or opens leaves the box as heard", async () => {
    const held = await openedAwake();
    held.setMe({ ...ME, machine: "off" });
    await held.visit.look();
    expect([held.visit.link, held.visit.awake]).toEqual(["awake", true]);
  });

  it("asks once more after a box stopped mid-turn with its sleep frame missed, and draws it asleep on routing's 409", async () => {
    const page = await openedAwake();
    await page.visit.send("a long question");
    await page.hear("turn", { kind: "turn", running: true });
    const before = page.asked.length;
    await page.end("box_ended");
    await page.pass(1_000);
    await page.end("box_unavailable", 409);
    // Off, and the message the box took has no record the page heard: the store is read past its place, and holds pi's record of it.
    expect([page.visit.link, page.visit.connection]).toEqual(["asleep", "open"]);
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(81, { form: "message", role: "user", content: "a long question", timestamp: 0 })] });
    await page.end("box_unavailable", 409);
    expect([page.visit.link, page.visit.connection, page.given]).toEqual(["asleep", "idle", []]);
    await page.pass(60_000);
    // Asleep without the person's asking, the account is read once more: the balance may be why.
    expect(page.asked.slice(before)).toEqual(["me", `stream ${EPOCH}:80`, "me", `stream ${EPOCH}:80`, "me"]);
  });

  it("draws the answer to a message the platform opened the box for when the stream ends box_ended just after that open", async () => {
    const page = await openedAsleep();
    const sending = page.visit.send("wake up");
    await page.settle();
    const before = page.asked.length;
    // The platform answered once it opened the box, and the page connected for it; that stream stops before the box is heard.
    await page.end("box_ended");
    expect(page.visit.connection).toBe("reconnecting");
    await page.pass(1_000);
    expect(page.asked.slice(before)).toEqual(["me", `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    // The platform sent it once the box was up; the page sends it no second time.
    expect(page.asked.filter((one) => one.startsWith("prompt"))).toEqual(["prompt wake up steer"]);
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [
      entry(81, { form: "message", role: "user", content: "wake up", timestamp: 2_000 }),
      answered(82, "awake now"),
    ] });
    expect(page.visit.stream.items.at(-1)).toMatchObject({ kind: "assistant", blocks: [{ kind: "text", text: "awake now" }] });
  });

  it("takes a box that said it is going to sleep as asleep when its stream ends", async () => {
    const page = await openedAwake();
    page.closeAsked();
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    expect((page.visit.computer === "closing")).toBe(true);
    await page.end("box_ended");
    expect(page.visit.link).toBe("asleep");
  });

  it("holds when the sleep is due as the box says it, and copies no threshold of its own", async () => {
    const page = await openedAwake();
    await page.hear("sleep", { kind: "sleep", dueInMs: 600_000 });
    expect(page.visit.sleepDueAt).toBe(600_000);
    await page.hear("sleep", { kind: "sleep", dueInMs: null });
    expect(page.visit.sleepDueAt).toBeUndefined();
  });

  it("connects again at once when the stream ages out, keeping what it knows of the box, and later for a stream that broke", async () => {
    const page = await openedAwake();
    await page.end("max_age");
    // The end reads the account once, beside the stream asked again.
    expect([page.asked.slice(-2), page.visit.link]).toEqual([[`stream ${EPOCH}:80`, "me"], "awake"]);
    await page.end("box_silent");
    expect(page.visit.connection).toBe("reconnecting");
    await page.pass(1_000);
    expect(page.asked.at(-1)).toBe(`stream ${EPOCH}:80`);
    await page.end("life_conflict");
    await page.end("life_conflict");
    expect(page.visit.connection).toBe("held");
    await page.pass(60_000);
    page.visit.retry();
    expect(page.visit.connection).toBe("reconnecting");
  });
});

describe("a box opened again before its close ended", () => {
  // An open that overtakes a close finds the box still running: it opens again in the same process and answers at once. Its stream was
  // never ended, and a box names its life once on a stream: only a stream made after the open hears it.
  it("makes its stream again after an open that found the box closing, and is awake once the box names its life on it", async () => {
    const page = await openedAwake();
    // The box says it is going to sleep: its close is under way, asked in another tab.
    page.closeAsked();
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    const held = page.live();
    const before = page.asked.length;
    const woke = page.visit.wake();
    await page.settle();
    expect(page.asked.slice(before)).toEqual(["open", `stream ${EPOCH}:80`]);
    expect(held.closed).toBe(true);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(await woke).toBe(true);
    expect([page.visit.link, starting(page)]).toEqual(["awake", false]);
  });

  it("makes its stream again when Switch on, pressed while the page's own switch-off closes the box, opens it once the close answers", async () => {
    let closed = (): void => {};
    let opened = (): void => {};
    const page = await openedAwake({ closing: () => new Promise<void>((done) => { closed = done; }), openAnswered: new Promise<void>((done) => { opened = done; }) });
    const off = page.visit.sleep();
    await page.settle();
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    const on = page.visit.wake();
    await page.settle();
    closed();
    await off;
    await page.settle();
    opened();
    await page.settle();
    expect(page.asked.filter((one) => one.startsWith("stream"))).toEqual([`stream ${EPOCH}:newest`, `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect(await on).toBe(true);
    expect([page.visit.link, starting(page)]).toEqual(["awake", false]);
  });

  it("makes its stream again when the platform opens a closing box for a message, and is awake once the box names its life on it", async () => {
    const page = await openedAwake();
    page.closeAsked();
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    const before = page.asked.length;
    const sending = page.visit.send("still there?");
    await page.settle();
    expect(page.asked.slice(before)).toEqual(["prompt still there? steer", "platform open", `stream ${EPOCH}:80`]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await sending;
    expect([page.visit.link, starting(page)]).toEqual(["awake", false]);
  });
});

describe("what the person sent is drawn once, in pi's words", () => {
  it("takes pi's rewritten record of a message, when the store brings it back, and is not left at work", async () => {
    // An account with no stored life and a box asleep: the message is drawn before any life is known, and the platform opens the box for it.
    const page = world({ kept: "" });
    await page.visit.look();
    await page.end("box_unavailable", 409);
    await page.pass(1_000);
    const sending = page.visit.send("/skill foo");
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: false });
    await sending;
    expect(page.asked.filter((one) => one.startsWith("prompt"))).toEqual(["prompt /skill foo steer"]);
    const sentAt = 1_000;
    await page.hear("turn", { kind: "turn", running: true });
    // The skill ran; the store holds pi's record of the message in the skill's words, not the person's.
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [
      entry(1, { form: "message", role: "user", content: "Use the foo skill.", timestamp: sentAt + 40 }),
      answered(2, "done"),
    ] });
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: false });
    const users = page.visit.stream.items.filter((item) => item.kind === "user");
    expect(users.map((item) => item.kind === "user" && [item.text, item.pending])).toEqual([["Use the foo skill.", false]]);
    expect(working(page.visit.stream)).toBe(false);
  });
});

describe("the stream waits on nothing but the account", () => {
  it("reads what the page shows beside the account as it asks the stream, and not again for a reconnect", async () => {
    let glances = 0;
    const page = world({ glance: () => { glances++; } });
    await page.visit.look();
    expect([page.asked, glances]).toEqual([["me", `stream ${EPOCH}:newest`], 1]);
    await page.end("store_failed");
    await page.pass(60_000);
    expect([page.asked.filter((one) => one.startsWith("stream")).length > 1, glances]).toEqual([true, 1]);
  });

  it("reads nothing beside an account that is signed out", async () => {
    let glances = 0;
    const page = world({ me: { kind: "signed_out" }, glance: () => { glances++; } });
    await page.visit.look();
    expect(glances).toBe(0);
  });
});

describe("the part of the life before the one the page holds", () => {
  const newest = { kind: "entries", epoch: EPOCH, entries: stored.slice(40), from: 41, earlier: true };

  it("is read when asked, one read at a time, and put before what the page holds", async () => {
    let answer: (part: EarlierPart) => void = () => undefined;
    const page = world({ history: () => new Promise((resolve) => { answer = resolve; }) });
    await page.visit.look();
    await page.hear("entries", newest);
    expect([page.visit.answered, page.visit.stream.items]).toMatchObject([true, { length: 40 }]);
    const reading = page.visit.loadEarlier();
    void page.visit.loadEarlier();
    expect([page.asked.filter((one) => one.startsWith("history")), page.visit.loadingEarlier]).toEqual([[`history ${EPOCH}:41`], true]);
    answer({ epoch: EPOCH, entries: stored.slice(0, 40), from: 1, earlier: false });
    await reading;
    expect([page.visit.loadingEarlier, page.visit.stream.items.length, page.visit.stream.from, page.visit.stream.earlier]).toEqual([false, 80, 1, false]);
    // Nothing is stored before the first entry: nothing more is asked.
    await page.visit.loadEarlier();
    expect(page.asked.filter((one) => one.startsWith("history"))).toHaveLength(1);
  });

  it("asks a failed read four times more by itself, after 1, 2, 5 and 10 seconds, then says it failed and asks nothing until Try again", async () => {
    let fails = true;
    const page = world({ history: async (epoch) => { if (fails) throw new Error("/history answered 503"); return { epoch, entries: stored.slice(0, 40), from: 1, earlier: false }; } });
    const reads = (): number => page.asked.filter((one) => one.startsWith("history")).length;
    await page.visit.look();
    await page.hear("entries", newest);
    void page.visit.loadEarlier();
    await page.settle();
    const after: (readonly [number, boolean, boolean])[] = [[reads(), page.visit.loadingEarlier, page.visit.earlierFailed]];
    for (const ms of [1_000, 2_000, 5_000, 10_000, 60_000]) { await page.pass(ms); after.push([reads(), page.visit.loadingEarlier, page.visit.earlierFailed]); }
    expect(after).toEqual([[1, true, false], [2, true, false], [3, true, false], [4, true, false], [5, false, true], [5, false, true]]);
    fails = false;
    await page.visit.loadEarlier();
    expect([reads(), page.visit.loadingEarlier, page.visit.earlierFailed, page.visit.stream.items.length]).toEqual([6, false, false, 80]);
  });

  it("lets go of a failed read when a new life comes, which holds nothing earlier, and asks nothing more", async () => {
    const NEXT = "b".repeat(32);
    const page = world({ history: async () => { throw new Error("/history answered 503"); } });
    await page.visit.look();
    await page.hear("entries", newest);
    void page.visit.loadEarlier();
    await page.settle();
    for (const ms of [1_000, 2_000, 5_000, 10_000]) await page.pass(ms);
    expect(page.visit.earlierFailed).toBe(true);
    await page.hear("entries", { kind: "entries", epoch: NEXT, entries: stored.slice(0, 3), from: 1, earlier: false });
    await page.visit.loadEarlier();
    expect([page.visit.stream.epoch, page.visit.loadingEarlier, page.visit.earlierFailed, page.asked.filter((one) => one.startsWith("history")).length]).toEqual([NEXT, false, false, 5]);
  });

  it("is not asked by a page that holds the life from its start", async () => {
    const page = await openedAsleep();
    await page.visit.loadEarlier();
    expect(page.asked.some((one) => one.startsWith("history"))).toBe(false);
  });
});

describe("a waiting message taken back", () => {
  /** An awake box answering "one", with "two", "three" and "four" sent while it works: pi holds all three. */
  async function busy(options: Parameters<typeof world>[0] = {}) {
    const page = await openedAwake(options);
    await page.hear("turn", { kind: "turn", running: true });
    for (const message of ["two", "three", "four"]) { await page.visit.send(message); await page.pass(10); }
    page.piHolds(["two", "three", "four"]);
    return page;
  }
  type Page = Awaited<ReturnType<typeof busy>>;
  const sent = (page: Page): string[] => page.asked.filter((line) => /^(prompt|steer|clear_queue|abort|set_steering_mode|cx_stop|cx_take_back|sent on)/.test(line));
  const waits = (page: Page): readonly string[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending ? [`${item.text}${item.queued === true ? "" : " (first)"}`] : []));
  const idOf = (page: Page, words: string): string | undefined => { const item = page.visit.stream.items.find((one) => one.kind === "user" && one.text === words); return item?.kind === "user" ? item.id : undefined; };
  const keyOf = (page: Page, words: string): string => page.visit.stream.items.find((item) => item.kind === "user" && item.pending && item.text === words)!.key;
  /** pi's record of a message, stamped as pi stamps it: the moment it was queued. */
  const record = (page: Page, seq: number, content: string, timestamp: number) => page.hear("entry", entry(seq, { form: "message", role: "user", content, timestamp }));
  /** A wait the test ends. */
  const gate = (): { readonly wait: Promise<void>; readonly open: () => void } => { let open!: () => void; const wait = new Promise<void>((resolve) => { open = resolve; }); return { wait, open }; };

  it("is taken back from the platform while it opens the computer: it goes back as taken, the others go in their order, and pi is never sent it", async () => {
    const opening = gate();
    const page = await openedAsleep({ openAnswered: opening.wait });
    for (const message of ["one", "two", "three"]) void page.visit.send(message);
    await page.settle();
    expect(waits(page)).toEqual(["one (first)", "two", "three"]);
    await page.visit.withdraw(keyOf(page, "two"));
    expect([page.given, page.taken, waits(page)]).toEqual([["two"], ["two"], ["one (first)", "three"]]);
    expect(page.asked.filter((one) => one.startsWith("take back"))).toHaveLength(1);
    opening.open();
    await page.settle();
    expect(page.delivered).toEqual(["one", "three"]);
  });

  it("leaves the one behind it to start cx's turn when it was the first, and has pi sent nothing when it was the only one", async () => {
    const opening = gate();
    const page = await openedAsleep({ openAnswered: opening.wait });
    for (const message of ["one", "two"]) void page.visit.send(message);
    await page.settle();
    await page.visit.withdraw(keyOf(page, "one"));
    expect([page.taken, waits(page)]).toEqual([["one"], ["two (first)"]]);
    await page.visit.withdraw(keyOf(page, "two"));
    expect([page.taken, waits(page), page.visit.atWork]).toEqual([["one", "two"], [], true]);
    opening.open();
    await page.settle();
    await page.pass(TURN_WAIT_MS);
    expect([page.delivered, page.visit.atWork, page.given]).toEqual([[], false, ["one", "two"]]);
  });

  it("asks the box to take back the one message pi holds by its id, and the box sends the others on in their order", async () => {
    const page = await busy();
    const before = sent(page).length;
    const three = idOf(page, "three");
    await page.visit.withdraw(keyOf(page, "three"));
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual(["cx_take_back", "sent on two", "sent on four"]);
    expect(page.posted.find((one) => one["type"] === "cx_take_back")).toEqual({ type: "cx_take_back", messageId: three });
    expect([page.given, page.taken, waits(page)]).toEqual([["three"], ["three"], ["two", "four"]]);
  });

  it("gives nothing back that pi's loop took meanwhile and draws no ✕ on it again: the box answers which it took", async () => {
    const page = await busy();
    page.piHolds(["three", "four"]);
    const before = sent(page).length;
    await page.visit.withdraw(keyOf(page, "two"));
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual(["cx_take_back", "sent on three", "sent on four"]);
    expect([page.given, waits(page)]).toEqual([[], ["two", "three", "four"]]);
    expect(["two", "three", "four"].map((text) => page.visit.late(keyOf(page, text)))).toEqual([true, false, false]);
    await record(page, 81, "two", 0);
    expect(waits(page)).toEqual(["three", "four"]);
  });

  it("does nothing for a message pi has recorded, and gives nothing back when the box took none or did not answer", async () => {
    const page = await busy();
    const two = keyOf(page, "two");
    await record(page, 81, "two", 0);
    const before = sent(page).length;
    await page.visit.withdraw(two);
    expect(sent(page).slice(before)).toEqual([]);
    page.piHolds([]);
    await page.visit.withdraw(keyOf(page, "three"));
    await page.pass(10);
    expect([sent(page).slice(before), page.given, waits(page)]).toEqual([["cx_take_back"], [], ["three", "four"]]);
    page.failCommands(["cx_take_back"]);
    await page.visit.withdraw(keyOf(page, "four"));
    await page.pass(10);
    expect([sent(page).slice(before), page.given, waits(page)]).toEqual([["cx_take_back", "cx_take_back"], [], ["three", "four"]]);
  });

  it("waits for a message on its way to the box to be answered before it asks for it, so none is both given back and sent", async () => {
    const going = gate();
    let hold = false;
    const page = await busy({ hold: (type) => (hold && type === "prompt" ? going.wait : undefined) });
    hold = true;
    void page.visit.send("five");
    await page.settle();
    const before = sent(page).length;
    const taking = page.visit.withdraw(keyOf(page, "five"));
    await page.settle();
    expect([sent(page).slice(before), page.given]).toEqual([[], []]);
    hold = false;
    page.piHolds(["two", "three", "four", "five"]);
    going.open();
    await taking;
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual(["cx_take_back", "sent on two", "sent on three", "sent on four"]);
    expect([page.given, waits(page)]).toEqual([["five"], ["two", "three", "four"]]);
  });

  it("is not asked of the box while pi tidies mid-run, when its loop holds a message its queue still names: asked once the tidying is over", async () => {
    const page = await busy();
    const before = sent(page).length;
    await page.hear("compaction", { kind: "compaction", running: true });
    void page.visit.withdraw(keyOf(page, "three"));
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual([]);
    // pi's loop took "two" before it began to tidy and delivers it afterwards: its queue no longer names it once that is done.
    page.piHolds(["three", "four"]);
    await page.hear("compaction", { kind: "compaction", running: false });
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual(["cx_take_back", "sent on four"]);
    expect(page.taken).toEqual(["three"]);
  });

  it("follows a Stop pressed before it: the Stop sends the others on, and the take-back asks the box for the one it names", async () => {
    const page = await busy();
    const before = sent(page).length;
    const stopping = page.visit.stop();
    const taking = page.visit.withdraw(keyOf(page, "four"));
    await stopping;
    await taking;
    await page.pass(10);
    // The Stop's step started a run with the first it sent on, and pi's queue holds the rest when the take-back comes.
    expect(sent(page).slice(before)).toEqual(["cx_stop", "sent on two", "sent on three", "sent on four", "cx_take_back", "sent on three"]);
    expect([page.taken, waits(page)]).toEqual([["four"], ["two", "three"]]);
  });

  it("goes back when nobody holds it: pi at rest with an empty queue will never read it", async () => {
    const page = await busy();
    page.piHolds([]);
    await page.hear("turn", { kind: "turn", running: false });
    await page.visit.withdraw(keyOf(page, "three"));
    expect([page.taken, waits(page)]).toEqual([["three"], ["two", "four"]]);
  });
});

describe("Stop keeps what the person sent", () => {
  /** An awake box answering "one", with the messages sent while it works: "two" and "three" unless others are named. */
  async function busy(messages: readonly string[] = ["two", "three"], options: Parameters<typeof world>[0] = {}) {
    const page = await openedAwake(options);
    await page.hear("turn", { kind: "turn", running: true });
    for (const message of messages) { await page.visit.send(message); await page.pass(10); }
    return page;
  }
  type Page = Awaited<ReturnType<typeof busy>>;
  const IN_AN_ORGANIZATION = { me: { ...ME, organization: { id: "org_1", role: "member" } } as unknown as Me };
  const sent = (page: Page): string[] => page.asked.filter((line) => /^(prompt|steer|abort|cx_stop|cx_take_back|sent on)/.test(line));
  const echoes = (page: Page) =>
    page.visit.stream.items.filter((item) => item.kind === "user" && item.pending).map((item) => item.kind === "user" && [item.text, item.queued === true]);
  /** A wait the test ends. */
  const gate = (): { readonly wait: Promise<void>; readonly open: () => void } => { let open!: () => void; const wait = new Promise<void>((resolve) => { open = resolve; }); return { wait, open }; };
  /** The page's id for the message `words`. */
  const idOf = (page: Page, words: string): string | undefined => { const item = page.visit.stream.items.find((one) => one.kind === "user" && one.text === words); return item?.kind === "user" ? item.id : undefined; };
  /** Each Stop the page asked of the box, whole. */
  const stops = (page: Page): readonly unknown[] => page.posted.filter((one) => one["type"] === "cx_stop");
  /** A Stop to its end: where the page's requests stood before it. */
  async function stopped(page: Page): Promise<number> {
    const before = sent(page).length;
    await page.visit.stop();
    await page.pass(10);
    return before;
  }
  /** pi's record of a message the person sent. */
  const recorded = (page: Page, seq: number, content: string) => page.hear("entry", entry(seq, { form: "message", role: "user", content, timestamp: 40 }));
  const said = (page: Page): readonly string[] => page.visit.stream.items.slice(80).flatMap((item) => (item.kind === "user" ? [`${item.text}${item.pending ? " (waits)" : ""}`] : []));

  it("asks the box to stop in one step, which sends on every message pi held, in order, each in its own bubble: the page sends none again and waits on no turn's end", async () => {
    const page = await busy();
    const before = await stopped(page);
    expect(sent(page).slice(before)).toEqual(["cx_stop", "sent on two", "sent on three"]);
    expect([stops(page), page.given, said(page)]).toEqual([[{ type: "cx_stop", back: [] }], [], ["two (waits)", "three (waits)"]]);
  });

  it("stops and asks nothing back once pi has recorded what the last Stop sent on: it is a first stop again", async () => {
    const page = await busy(["two"]);
    await stopped(page);
    await page.hear("turn", { kind: "turn", running: true });
    await recorded(page, 82, "two");
    const before = await stopped(page);
    expect([sent(page).slice(before), stops(page).at(-1), page.given, said(page)]).toEqual([["cx_stop"], { type: "cx_stop", back: [] }, [], ["two"]]);
  });

  it("holds a message typed during the stop until the box has sent on what pi held, then sends it after them", async () => {
    const answered = gate();
    const page = await busy(["two", "three"], { hold: (type) => (type === "cx_stop" ? answered.wait : undefined) });
    const before = sent(page).length;
    const stopping = page.visit.stop();
    await page.settle();
    const later = page.visit.send("four");
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual(["cx_stop"]);
    answered.open();
    await stopping;
    await later;
    await page.pass(10);
    expect(sent(page).slice(before)).toEqual(["cx_stop", "sent on two", "sent on three", "prompt four steer"]);
  });

  it("gives back, with its reason, a message of this page's the box could not send on after the stop, the chat's model gone meanwhile", async () => {
    const page = await busy(["two", "three"]);
    const two = idOf(page, "two");
    const backend = page.visit.ports.backend as { command: typeof page.visit.ports.backend.command };
    const command = backend.command.bind(backend);
    backend.command = async (body, hold) => {
      const answer = await command(body, hold);
      return body["type"] === "cx_stop" ? { ...(answer as object), data: { back: [], refused: [{ id: two, words: "two", error: MODEL_GONE }, { id: "f".repeat(16), words: "another tab's", error: MODEL_GONE }] } } : answer;
    };
    await stopped(page);
    expect([page.given, page.whys, echoes(page)]).toEqual([["two"], [MODEL_GONE], [["three", true]]]);
  });

  it("gives back, with its reason, a message of this page's a take-back could not send on, beside the one it took", async () => {
    const page = await busy(["two", "three"]);
    const two = idOf(page, "two");
    const backend = page.visit.ports.backend as { command: typeof page.visit.ports.backend.command };
    const command = backend.command.bind(backend);
    backend.command = async (body, hold) => (body["type"] === "cx_take_back" ? { type: "response", command: "cx_take_back", success: true, data: { taken: true, words: "three", refused: [{ id: two, words: "two", error: MODEL_GONE }] } } : command(body, hold));
    await page.visit.withdraw(page.visit.stream.items.find((item) => item.kind === "user" && item.text === "three")!.key);
    await page.pass(10);
    expect([page.given, page.whys, echoes(page)]).toEqual([["two", "three"], [MODEL_GONE, undefined], []]);
  });

  it("aborts and sends nothing again when the box does not answer the stop: the messages stay pi's", async () => {
    const page = await busy();
    page.failCommands();
    const before = await stopped(page);
    expect([sent(page).slice(before), page.given, echoes(page)]).toEqual([["cx_stop"], [], [["two", true], ["three", true]]]);
  });

  it("sends the messages the page had not sent at the stop after the ones the box sent on, in the order written", async () => {
    let hold: Promise<void> | undefined;
    let open!: () => void;
    const page = await busy(["two"], { beforeSend: async () => { await hold; } });
    hold = new Promise<void>((resolve) => { open = resolve; });
    void page.visit.send("three");
    void page.visit.send("four");
    await page.pass(10);
    expect(sent(page)).toEqual(["prompt two steer"]);
    await page.visit.stop();
    hold = undefined;
    open();
    await page.pass(10);
    expect(sent(page).slice(1)).toEqual(["cx_stop", "sent on two", "prompt three steer", "prompt four steer"]);
    expect([stops(page), page.given]).toEqual([[{ type: "cx_stop", back: [] }], []]);
  });

  describe("Stop and switch off", () => {
    it("stops the run in one step with the box, which gives the message that waited back where it was written and starts no run for it, and puts the computer to sleep", async () => {
      const page = await busy(["two"]);
      const two = idOf(page, "two");
      await page.visit.stopAndSleep();
      await page.pass(10);
      expect([sent(page), stops(page)]).toEqual([["prompt two steer", "cx_stop"], [{ type: "cx_stop", back: [two] }]]);
      expect([page.given, echoes(page), page.asked.filter((one) => one === "close"), page.visit.link]).toEqual([["two"], [], ["close"], "asleep"]);
    });

    it.each(["refused", "unanswered"])("closes in one press, plain or not, though the stop is %s and cx still works", async (how) => {
      for (const press of ["sleep", "stopAndSleep"] as const) {
        const page = await busy([], { hold: (type) => (how === "unanswered" && type === "cx_stop" ? new Promise<void>(() => undefined) : undefined) });
        if (how === "refused") page.failCommands(["cx_stop", "abort"]);
        const off = page.visit[press]();
        await page.settle();
        await page.pass(STOP_WAIT_MS);
        await off;
        expect([page.asked.filter((one) => one === "close"), page.visit.link, page.visit.failed], press).toEqual([["close"], "asleep", undefined]);
      }
    });

    it("stops the run at a plain press too, where it meets one", async () => {
      const page = await busy(["two"]);
      await page.visit.sleep();
      expect([sent(page), page.given, page.visit.link]).toEqual([["prompt two steer", "cx_stop"], ["two"], "asleep"]);
    });

    it("gives a message pi held back to its box once another tab's press has the computer off, once the store is read to its end with no record of it", async () => {
      const page = await busy(["two"]);
      await page.hear("machine", { kind: "machine", state: "closing" });
      page.setMe({ ...ME, machine: "off" } as Me);
      await page.pass(WAIT_MS);
      // Off and nothing said of the message: the store is read past the page's place.
      expect([page.given, page.asked.at(-1)]).toEqual([[], `stream ${EPOCH}:80`]);
      await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [] });
      await page.end("box_unavailable", 409);
      expect([page.given, echoes(page)]).toEqual([["two"], []]);
      await page.pass(WAIT_MS);
      expect(page.given).toEqual(["two"]);
    });

    /** The store past the page's place, read once the computer is off, ends as the relay ends an off box's stream. */
    // The next three are main's off-read cases by name: they assert at the end of the off read of the store, where main's asserted at the off.
    const storeRead = async (page: Page): Promise<void> => {
      expect([page.visit.connection, page.asked.includes(`stream ${EPOCH}:80`)]).toEqual(["open", true]);
      await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [] });
      await page.end("box_unavailable", 409);
    };

    it("says nothing of a stop or a failure on a member's page whose turn the admin's press cut: the computer reads closing, then off", async () => {
      const page = await busy(["two"], IN_AN_ORGANIZATION);
      await page.hear("sleep", { dueInMs: 0 });
      await page.hear("machine", { kind: "machine", state: "closing" });
      expect([page.visit.link, page.visit.failed, page.given]).toEqual(["awake", undefined, []]);
      page.setMe({ ...IN_AN_ORGANIZATION.me, machine: "off" } as Me);
      await page.pass(WAIT_MS);
      await storeRead(page);
      // No turn runs, the message pi held is back in the box as one taken back, and the page asked nothing of the computer.
      expect([page.visit.link, page.visit.failed, page.visit.blocked, page.visit.stream.turn, page.given, echoes(page)]).toEqual(["asleep", undefined, undefined, undefined, ["two"], []]);
      expect(sent(page).filter((one) => one.startsWith("abort") || one.startsWith("cx_"))).toEqual([]);
      expect(page.asked.includes("close")).toBe(false);
      // Read off again, nothing more goes back.
      await page.pass(3 * WAIT_MS);
      expect(page.given).toEqual(["two"]);
    });

    it.each([false, true])("gives a message pi held back to its box once when the computer is next read off, though the page never heard it close (the box's sleep heard: %s)", async (sleep) => {
      const page = await busy(["two"], IN_AN_ORGANIZATION);
      expect([page.visit.computer, echoes(page)]).toEqual(["on", [["two", true]]]);
      // The close was pushed to pages on another process: this one's stream ends, and the account's next answer is already off.
      page.setMe({ ...IN_AN_ORGANIZATION.me, machine: "off" } as Me);
      if (sleep) await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
      await page.end("box_ended");
      await page.pass(3 * WAIT_MS);
      await storeRead(page);
      await page.pass(3 * WAIT_MS);
      expect([page.visit.computer, page.visit.link, page.visit.failed, page.visit.stream.turn, page.asked.includes("close")]).toEqual(["off", "asleep", undefined, undefined, false]);
      expect([page.given, echoes(page)]).toEqual([["two"], []]);
    });

    it("keeps a message the platform holds for the next start drawn waiting when the computer reads off, and gives back only the one pi held", async () => {
      const page = await busy(["two"], IN_AN_ORGANIZATION);
      const before = sent(page);
      page.setMe({ ...IN_AN_ORGANIZATION.me, machine: "off", held: [{ id: "00000000000000c1", message: "kept", at: 1 }] } as Me);
      await page.end("box_ended");
      await page.pass(3 * WAIT_MS);
      await storeRead(page);
      await page.pass(3 * WAIT_MS);
      // Nothing is sent again: the words are the writer's to send. Drawn while pi's message still waited, the kept one is drawn behind it.
      expect([page.given, echoes(page), sent(page)]).toEqual([["two"], [["kept", true]], before]);
    });

    it("keeps a message pi held drawn waiting while the off read of the store fails, reads the store again, and gives it back once that read ends", async () => {
      const page = await busy(["two"], IN_AN_ORGANIZATION);
      page.setMe({ ...IN_AN_ORGANIZATION.me, machine: "off" } as Me);
      await page.end("box_ended");
      await page.pass(3 * WAIT_MS);
      expect([page.visit.connection, page.asked.filter((one) => one === `stream ${EPOCH}:80`).length]).toEqual(["open", 1]);
      const read = page.live();
      read.closed = true;
      read.broken();
      await page.settle();
      expect([page.given, echoes(page), page.visit.connection]).toEqual([[], [["two", true]], "reconnecting"]);
      await page.pass(20 * WAIT_MS);
      expect([page.given, echoes(page), page.visit.connection, page.asked.filter((one) => one === `stream ${EPOCH}:80`).length]).toEqual([[], [["two", true]], "open", 2]);
      await storeRead(page);
      expect([page.given, echoes(page)]).toEqual([["two"], []]);
    });

    it("keeps a message pi held drawn waiting while the off read of the store has not ended", async () => {
      const page = await busy(["two"], IN_AN_ORGANIZATION);
      page.setMe({ ...IN_AN_ORGANIZATION.me, machine: "off" } as Me);
      await page.end("box_ended");
      await page.pass(3 * WAIT_MS);
      await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [] });
      await page.pass(50 * WAIT_MS);
      expect([page.given, echoes(page), page.visit.connection, page.visit.computer]).toEqual([[], [["two", true]], "open", "off"]);
    });

    it("gives back nothing pi read: its record from the store takes the message's place", async () => {
      const page = await busy(["two"]);
      await page.hear("machine", { kind: "machine", state: "closing" });
      page.setMe({ ...ME, machine: "off" } as Me);
      await page.pass(WAIT_MS);
      await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(81, { form: "message", role: "user", content: "two", timestamp: 1e15 })] });
      await page.end("box_unavailable", 409);
      await page.pass(WAIT_MS);
      expect([page.given, echoes(page), page.visit.stream.items.filter((item) => item.kind === "user" && item.text === "two").length]).toEqual([[], [], 1]);
    });

    it("closes in one press where the box answers nothing and a message waits with pi: the words go back where they were written", async () => {
      const page = await busy(["two"], { hold: (type) => (type === "cx_stop" || type === "cx_take_back" || type === "abort" ? new Promise<void>(() => undefined) : undefined) });
      const off = page.visit.stopAndSleep();
      for (let n = 0; n < 4; n++) { await page.settle(); await page.pass(STOP_WAIT_MS); }
      await off;
      expect([page.given, echoes(page), page.asked.filter((one) => one === "close"), page.visit.link]).toEqual([["two"], [], ["close"], "asleep"]);
    });

    it("leaves an organization's computer on where the stop was not taken, and where the box does not answer for a message pi holds", async () => {
      const page = await busy([], IN_AN_ORGANIZATION);
      page.failCommands(["cx_stop", "abort"]);
      await page.visit.stopAndSleep();
      await page.pass(10);
      expect([page.asked.includes("close"), page.visit.link, page.visit.atWork]).toEqual([false, "awake", true]);
      const held = await busy(["two"], IN_AN_ORGANIZATION);
      await held.hear("turn", { kind: "turn", running: false });
      held.failCommands(["cx_stop", "cx_take_back"]);
      await held.visit.stopAndSleep();
      await held.pass(10);
      expect([held.given, echoes(held).map((one) => one && one[0]), held.asked.includes("close"), held.visit.failed]).toEqual([[], ["two"], false, "close"]);
    });

    it("closes an organization's computer at its admin's press as a person's: where the stop was not taken, and where pi answers nothing for a message it holds", async () => {
      const admin = { me: { ...ME, organization: { id: "org_1", role: "admin" } } as unknown as Me };
      const page = await busy([], admin);
      page.failCommands(["abort"]);
      await page.visit.stopAndSleep();
      await page.pass(10);
      expect([page.asked.includes("close"), page.visit.link]).toEqual([true, "asleep"]);
      const held = await busy(["two"], { ...admin, hold: (type) => (type === "abort" || type === "clear_queue" ? new Promise<void>(() => undefined) : undefined) });
      const off = held.visit.stopAndSleep();
      for (let n = 0; n < 4; n++) { await held.settle(); await held.pass(STOP_WAIT_MS); }
      await off;
      expect([held.given, echoes(held), held.asked.filter((one) => one === "close"), held.visit.link]).toEqual([["two"], [], ["close"], "asleep"]);
    });

    it("closes an organization's computer where the box took the stop, the turn's end heard after the box's answer", async () => {
      const page = await busy(["two"], IN_AN_ORGANIZATION);
      const off = page.visit.stopAndSleep();
      await page.settle();
      await page.hear("turn", { kind: "turn", running: false });
      await off;
      await page.pass(10);
      expect([sent(page), page.given, page.asked.filter((one) => one === "close"), page.visit.failed]).toEqual([["prompt two steer", "cx_stop"], ["two"], ["close"], undefined]);
    });

    it("asks the box for the message a stop it did not answer left with pi, gives it back, and only then closes", async () => {
      let refuse = true;
      const atClose: (readonly string[])[] = [];
      const page: Page = await busy(["two"], { hold: (type) => { if (type === "cx_stop" && refuse) { refuse = false; throw new Error("cx_stop answered 503"); } return undefined; }, closing: async () => { atClose.push([...page.given]); } });
      const two = idOf(page, "two");
      await page.visit.stopAndSleep();
      await page.pass(10);
      expect([sent(page), page.posted.filter((one) => one["type"] === "cx_take_back")]).toEqual([["prompt two steer", "cx_stop", "cx_take_back"], [{ type: "cx_take_back", messageId: two }]]);
      expect([page.given, echoes(page), page.asked.filter((one) => one === "close"), page.visit.link, atClose, page.visit.failed]).toEqual([["two"], [], ["close"], "asleep", [["two"]], undefined]);
    });

    it("gives a message back from the page's own copy where the box does not answer for it, and closes in the same press", async () => {
      const page = await busy(["two"]);
      page.failCommands(["cx_stop", "cx_take_back"]);
      await page.visit.stopAndSleep();
      await page.pass(10);
      expect(sent(page)).toEqual(["prompt two steer", "cx_stop", "cx_take_back"]);
      expect([page.given, echoes(page), page.asked.filter((one) => one === "close"), page.visit.link, page.visit.failed]).toEqual([["two"], [], ["close"], "asleep", undefined]);
    });

    it("lets a question of cx's go, unanswered, and closes", async () => {
      const page = await busy([]);
      await page.hear("ui_request", { kind: "ui_request", id: "d1", body: { form: "ui_request", id: "d1", method: "input", title: "Which?" } });
      expect(page.visit.stream.dialogs.map((one) => one.id)).toEqual(["d1"]);
      const off = page.visit.stopAndSleep();
      await page.settle();
      await page.hear("turn", { kind: "turn", running: false });
      await off;
      await page.pass(10);
      expect([page.posted.filter((one) => one["type"] === "extension_ui_response").map((one) => [one["id"], one["cancelled"]]), page.visit.stream.dialogs, page.asked.filter((one) => one === "close"), page.visit.link]).toEqual([[["d1", true]], [], ["close"], "asleep"]);
    });
  });

  describe("Restart, from Settings", () => {
    it("asks the platform's restart of a computer at rest, then opens and hears the box it brought back", async () => {
      const page = await openedAwake();
      const before = page.asked.length;
      const on = page.visit.restart();
      await page.settle();
      expect(page.visit.link).toBe("opened");
      await page.hear("life", { kind: "life", epoch: EPOCH });
      expect(await on).toBe(true);
      expect([page.asked.slice(before).filter((one) => one === "restart" || one === "open"), page.visit.link, sent(page)]).toEqual([["restart", "open"], "awake", []]);
    });

    it("stops cx's answer first, as Stop and switch off does: the message that waited goes back, and the restart follows", async () => {
      const page = await busy(["two"]);
      const on = page.visit.restart();
      await page.settle();
      await page.settle();
      await page.hear("life", { kind: "life", epoch: EPOCH });
      expect(await on).toBe(true);
      expect([sent(page), page.given, page.asked.filter((one) => one === "cx_stop" || one === "restart")]).toEqual([["prompt two steer", "cx_stop"], ["two"], ["cx_stop", "restart"]]);
    });

    it("restarts though the stop was not taken", async () => {
      const page = await busy([]);
      page.failCommands(["cx_stop", "abort"]);
      const on = page.visit.restart();
      await page.settle();
      await page.settle();
      await page.hear("life", { kind: "life", epoch: EPOCH });
      expect([await on, page.asked.filter((one) => one === "restart")]).toEqual([true, ["restart"]]);
    });

    it("says a restart did not finish where the platform fails the restart, or an organization's computer is at work, and leaves the computer on", async () => {
      const resting = await openedAwake({ restartAnswer: "fails" });
      expect(await resting.visit.restart()).toBe(false);
      expect([resting.asked.filter((one) => one === "restart"), resting.visit.link, resting.visit.failed]).toEqual([["restart"], "awake", "restart"]);
      const shared = await busy([], IN_AN_ORGANIZATION);
      shared.failCommands(["cx_stop", "abort"]);
      expect(await shared.visit.restart()).toBe(false);
      expect([shared.asked.includes("restart"), shared.visit.failed]).toEqual([false, "restart"]);
    });

    it.each([["came on since", 2_000, undefined], ["has been on since before the press", 1_000, "restart"]] as const)("reads a restart whose answer was lost from the account: one that %s", async (_, onSince, failed) => {
      const page = await openedAwake({ restartAnswer: "fails", me: { ...ME, machine: "on", onSince: 1_000 } as Me });
      page.setMe({ ...ME, machine: "on", onSince } as Me);
      void page.visit.restart();
      await page.settle();
      await page.settle();
      expect([page.asked.filter((one) => one === "restart").length, page.visit.failed]).toEqual([1, failed]);
    });
  });

  describe("a second Stop stops", () => {
    it("pressed before the first reaches the box: the messages pi holds start no run and go back where they were written, in the order sent", async () => {
      const page = await busy();
      const ids = [idOf(page, "two"), idOf(page, "three")];
      const first = page.visit.stop();
      const second = page.visit.stop();
      expect(second).toBe(first);
      await first;
      await page.hear("turn", { kind: "turn", running: false });
      await page.pass(10);
      expect([sent(page).slice(2), stops(page)]).toEqual([["cx_stop"], [{ type: "cx_stop", back: ids }]]);
      expect([page.given, page.taken, echoes(page), page.visit.stoppable, page.visit.atWork]).toEqual([["two", "three"], ["two", "three"], [], false, false]);
    });

    it("pressed while the first is with the box takes back, once its answer lands, what pi still holds of the page's, and a message typed under the first, which is never sent", async () => {
      const answered = gate();
      const page = await busy(["two", "three"], { hold: (type) => (type === "cx_stop" && page.posted.filter((one) => one["type"] === "cx_stop").length === 1 ? answered.wait : undefined) });
      const first = page.visit.stop();
      await page.settle();
      void page.visit.send("four");
      await page.settle();
      void page.visit.stop();
      answered.open();
      await first;
      await page.pass(10);
      await page.hear("turn", { kind: "turn", running: false });
      // The first's step started a run with "two" and queued "three": the second takes back what is still queued.
      expect([sent(page).slice(2), page.taken, echoes(page).map((one) => one && one[0])]).toEqual([["cx_stop", "sent on two", "sent on three", "cx_stop"], ["three", "four"], ["two"]]);
    });

    it("pressed while the messages the first sent on still wait asks the box for the page's own back by id: the ones pi's queue still held go back, the one the stopped run read stays, and none starts a run", async () => {
      const page = await busy(["two", "three"]);
      const ids = [idOf(page, "two"), idOf(page, "three")];
      await stopped(page);
      // The box's step started a run with "two" and queued "three" behind it.
      expect([page.visit.stoppable, said(page)]).toEqual([true, ["two (waits)", "three (waits)"]]);
      const before = await stopped(page);
      expect([sent(page).slice(before), stops(page).at(-1)]).toEqual([["cx_stop"], { type: "cx_stop", back: ids }]);
      await recorded(page, 82, "two");
      await page.hear("turn", { kind: "turn", running: false });
      expect([page.taken, said(page), page.visit.stoppable]).toEqual([["three"], ["two"], false]);
    });

    it("pressed while a message is on its way to the box waits for its answer before it asks the box, and asks that one back too", async () => {
      const answered = gate();
      let armed = false;
      const page = await busy(["two"], { hold: (type) => (armed && type === "prompt" ? answered.wait : undefined) });
      armed = true;
      void page.visit.send("three");
      await page.settle();
      const ids = [idOf(page, "two"), idOf(page, "three")];
      const before = sent(page).length;
      const first = page.visit.stop();
      await page.settle();
      expect(sent(page).slice(before)).toEqual([]);
      void page.visit.stop();
      answered.open();
      await first;
      await page.pass(10);
      expect([sent(page).slice(before), stops(page)]).toEqual([["cx_stop"], [{ type: "cx_stop", back: ids }]]);
      expect([page.taken, echoes(page)]).toEqual([["two", "three"], []]);
    });

    it("gives back what the page had not sent yet too, a message written after the first", async () => {
      let hold: Promise<void> | undefined;
      const page = await busy(["two"], { beforeSend: async () => { await hold; } });
      await stopped(page);
      hold = new Promise<void>(() => undefined);
      void page.visit.send("three");
      await page.settle();
      page.piHolds(["two"]);
      const before = await stopped(page);
      expect([sent(page).slice(before), page.taken, echoes(page)]).toEqual([["cx_stop"], ["two", "three"], []]);
      expect(page.asked.some((line) => line.startsWith("prompt three"))).toBe(false);
    });

    it("is never a waiting message's own Send now: pressed twice, or under a stop, it is the first stop still", async () => {
      const page = await busy();
      const before = sent(page).length;
      const first = page.visit.stop("now");
      expect(page.visit.stop("now")).toBe(first);
      await first;
      await page.pass(10);
      expect([sent(page).slice(before), stops(page), page.given]).toEqual([["cx_stop", "sent on two", "sent on three"], [{ type: "cx_stop", back: [] }], []]);
    });
  });

  it("asks back no command pi took and answered as done at a Stop that hands back: pi writes no record for it, and it is not a message that waits", async () => {
    const page = await busy(["/told", "three"], { handles: "/told" });
    const three = idOf(page, "three");
    await page.visit.stop("off");
    await page.pass(10);
    expect([sent(page).slice(2), stops(page), page.given, said(page)]).toEqual([["cx_stop"], [{ type: "cx_stop", back: [three] }], ["three"], ["/told"]]);
  });

  it("draws a message pi took as an extension's command as read once pi's answer to it lands, while a message sent beside it still waits", async () => {
    const page = await busy(["/told", "three"], { handles: "/told" });
    expect(page.visit.stream.items.slice(80).flatMap((item) => (item.kind === "user" ? [[item.text, item.pending, item.queued === true]] : []))).toEqual([["/told", false, false], ["three", true, true]]);
  });
});

describe("a package's dialog is answered from the page", () => {
  const ask = (id: string, body: Record<string, unknown>) => ({ kind: "ui_request", id, body: { form: "ui_request", id, ...body } });
  const confirm = (id: string, extra: Record<string, unknown> = {}) => ask(id, { method: "confirm", title: "Overwrite?", message: "notes.md already exists.", ...extra });
  const held = (page: { readonly visit: Visit }): string[] => [...page.visit.stream.dialogs, ...page.visit.stream.notices].map((one) => one.id);
  /** The questions folded where they stood, by id, with what went. */
  const folds = (page: { readonly visit: Visit }): unknown[] => page.visit.stream.items.flatMap((item) => (item.kind === "asked" ? [[item.key.slice("asked-".length), item.answer]] : []));

  it("sends the answer as pi's command with the dialog's id, and lets the dialog go once the box took it", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1")); await page.hear("ui_request", ask("d-2", { method: "select", title: "Which?", options: ["a", "b"] })); await page.hear("ui_request", ask("d-3", { method: "input", title: "Name" }));
    const draws = page.drawn.length;
    expect(await page.visit.answer("d-1", { confirmed: true })).toBe(true);
    expect(await page.visit.answer("d-2", { value: "b" })).toBe(true);
    expect(await page.visit.answer("d-3", { cancelled: true })).toBe(true);
    expect(page.posted.slice(-3)).toEqual([{ type: "extension_ui_response", id: "d-1", confirmed: true }, { type: "extension_ui_response", id: "d-2", value: "b" }, { type: "extension_ui_response", id: "d-3", cancelled: true }]);
    expect([held(page), page.drawn.length - draws]).toEqual([[], 3]);
  });

  it("keeps a dialog whose answer did not get there, for another try", async () => {
    const page = await openedAwake();
    await page.hear("ui_request", confirm("d-1"));
    page.failCommands();
    expect(await page.visit.answer("d-1", { confirmed: false })).toBe(false);
    expect(held(page)).toEqual(["d-1"]);
    page.failCommands([]);
    expect(await page.visit.answer("d-1", { confirmed: false })).toBe(true);
    expect(held(page)).toEqual([]);
  });

  it("folds a dialog when the time pi gave it runs out, lets a notice go once it has stood, and keeps one with no time until the platform says it ended", async () => {
    const page = await openedAwake();
    await page.hear("ui_request", confirm("timed", { timeout: 10_000 })); await page.hear("ui_request", confirm("untimed")); await page.hear("ui_request", ask("n-1", { method: "notify", message: "fyi" }));
    await page.pass(NOTICE_MS - 1);
    expect(held(page)).toEqual(["timed", "untimed", "n-1"]);
    const draws = page.drawn.length;
    await page.pass(1);
    expect([held(page), page.drawn.length - draws]).toEqual([["timed", "untimed"], 1]);
    await page.pass(10_000 - NOTICE_MS);
    expect(held(page)).toEqual(["untimed"]);
    // The page keeps no clock for a dialog the package gave no time: past five minutes, and long past, its card stands.
    await page.pass(300_000);
    await page.pass(3_600_000);
    expect([held(page), folds(page)]).toEqual([["untimed"], [["timed", { cancelled: true }]]]);
    expect(page.posted.some((command) => command["type"] === "extension_ui_response")).toBe(false);
    // The platform's word that the box took its answer folds it: another life's word changes nothing.
    await page.hear("dialog_ended", { kind: "dialog_ended", epoch: "f".repeat(32), id: "untimed", answer: { cancelled: true } });
    expect(held(page)).toEqual(["untimed"]);
    await page.hear("dialog_ended", { kind: "dialog_ended", epoch: EPOCH, id: "untimed", answer: { cancelled: true } });
    expect([held(page), folds(page)]).toEqual([[], [["timed", { cancelled: true }], ["untimed", { cancelled: true }]]]);
  });

  it("folds an answered dialog where its card stood, with what went, and keeps one that did not get there as a card", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", ask("d-1", { method: "select", title: "Which?", options: ["a", "b"] })); await page.hear("ui_request", confirm("d-2"));
    await page.visit.answer("d-1", { value: "b" });
    page.failCommands();
    await page.visit.answer("d-2", { confirmed: true });
    expect([held(page), folds(page)]).toEqual([["d-2"], [["d-1", { value: "b" }]]]);
    expect(page.visit.stream.items.find((item) => item.kind === "asked")).toMatchObject({ title: "Which?", method: "select" });
  });

  it("folds an answer pi took by that answer however late the platform's acknowledgement comes: at 299,999 ms, acknowledged a millisecond later", async () => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const page = await openedAwake({ hold: (type) => (type === "extension_ui_response" ? gate : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", ask("d-1", { method: "select", title: "Which store?", options: ["US", "UK"] }));
    await page.pass(299_999);
    const answering = page.visit.answer("d-1", { value: "UK" });
    await page.settle();
    await page.pass(1);
    expect([held(page), folds(page)]).toEqual([["d-1"], []]);
    release();
    expect(await answering).toBe(true);
    expect([held(page), folds(page)]).toEqual([[], [["d-1", { value: "UK" }]]]);
    // The platform's word of the same end, after it, changes nothing.
    await page.hear("dialog_ended", { kind: "dialog_ended", epoch: EPOCH, id: "d-1", answer: { value: "UK" } });
    expect(folds(page)).toEqual([["d-1", { value: "UK" }]]);
  });







  it("keeps questions in the order asked whichever is answered first, the one still open where it was asked", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    for (const id of ["first", "second"]) await page.hear("ui_request", ask(id, { method: "select", title: id, options: ["UK"] }));
    const places = (): string[] => page.visit.stream.items.flatMap((item) => (item.kind === "asked" ? [`folded ${item.key}`] : item.kind === "asking" ? [`open ${item.key}`] : []));
    expect(places()).toEqual(["open asked-first", "open asked-second"]);
    await page.visit.answer("second", { value: "UK" });
    expect(places()).toEqual(["open asked-first", "folded asked-second"]);
    await page.visit.answer("first", { value: "UK" });
    expect(places()).toEqual(["folded asked-first", "folded asked-second"]);
  });

  it("a message from the chat's box lets each waiting question go unanswered, in the order asked, and then goes; with none waiting it only goes", async () => {
    const page = await openedAwake();
    await page.visit.send("first", true);
    expect(page.posted.filter((command) => command["type"] === "extension_ui_response")).toEqual([]);
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1")); await page.hear("ui_request", ask("d-2", { method: "select", title: "Which?", options: ["a"] }));
    const from = page.posted.length;
    await page.visit.send("instead", true);
    expect(page.posted.slice(from).map((command) => [command["type"], command["id"] ?? command["message"], command["cancelled"]])).toEqual([
      ["extension_ui_response", "d-1", true], ["extension_ui_response", "d-2", true], ["prompt", "instead", undefined]]);
    expect([held(page), folds(page)]).toEqual([[], [["d-1", { cancelled: true }], ["d-2", { cancelled: true }]]]);
    // The folded questions stand above the message, where the cards stood.
    expect(page.visit.stream.items.slice(-3).map((item) => item.kind)).toEqual(["asked", "asked", "user"]);
  });

  it("a message whose question's release did not reach the box leaves the card, and the message still goes", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1"));
    page.failCommands(["extension_ui_response"]);
    const from = page.posted.length;
    await page.visit.send("instead", true);
    expect(page.posted.slice(from).map((command) => command["type"])).toEqual(["extension_ui_response", "prompt"]);
    expect([held(page), folds(page)]).toEqual([["d-1"], []]);
  });

  it("a message that is not from the chat's box lets no question go: it waits behind it", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1"));
    const from = page.posted.length;
    await page.visit.send("from the board");
    expect(page.posted.slice(from).map((command) => command["type"])).toEqual(["prompt"]);
    expect(held(page)).toEqual(["d-1"]);
  });

  const typesOf = (commands: readonly Readonly<Record<string, unknown>>[]): unknown[] => commands.map((command) => command["type"] === "extension_ui_response" ? `${String(command["id"])} ${String(command["cancelled"])}` : command["type"]);

  it("Stop lets each waiting question go unanswered, one after another, and stops the turn beside them", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1")); await page.hear("ui_request", confirm("d-2"));
    const from = page.posted.length;
    const stopping = page.visit.stop();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    await stopping;
    expect(typesOf(page.posted.slice(from))).toEqual(["d-1 true", "cx_stop", "d-2 true"]);
    expect(folds(page)).toEqual([["d-1", { cancelled: true }], ["d-2", { cancelled: true }]]);
  });

  // pi's abort waits for a dialog the question tool holds, which it hands no signal, and takes what is queued in it into the turn after a
  // step the stop cut short: the stop waits on no question's answer, and the box clears pi's queue in the same step.
  it.each([false, true])("sends the stop with two questions held before any answer comes back, and the box's step leaves none of the page's messages in pi's queue (%s) for the stopped run to take", async (queued) => {
    const pi: Pi = { running: true, queued: [], read: [] };
    const page = await openedAwake({ pi, hold: (type) => (type === "extension_ui_response" ? new Promise<void>(() => {}) : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    if (queued) { await page.visit.send("two"); await page.pass(10); }
    expect(pi.queued.map((one) => one.text)).toEqual(queued ? ["two"] : []);
    await page.hear("ui_request", confirm("d-1")); await page.hear("ui_request", confirm("d-2"));
    const from = page.posted.length;
    void page.visit.stop();
    await page.settle();
    // What the clear took goes on after the abort, as the first message of a run of its own.
    expect([typesOf(page.posted.slice(from)), pi.queued, pi.read]).toEqual([["d-1 true", "cx_stop"], [], queued ? ["two"] : []]);
  });

  // The box takes the Skip a Stop sends before or after the turn's end; either way the fold stands where its card stood, above what
  // came after it: under a draft its entry replaced, first in a life, or after a row that stays.
  const OTHER = "b".repeat(32);
  const later = (seq: number, epoch = EPOCH) => ({ kind: "entries", epoch, entries: [{ epoch, seq, entryId: `e${seq}`, body: { form: "message", role: "assistant", content: [], stopReason: "aborted", timestamp: 0 } }] });
  const before = {
    draft: async (page: Awaited<ReturnType<typeof openedAwake>>) => {
      await page.hear("delta", { kind: "delta", body: { form: "message_delta", event: "text_start", contentIndex: 0 } });
      await page.hear("delta", { kind: "delta", body: { form: "message_delta", event: "text_delta", contentIndex: 0, delta: "Checking" } });
    },
    first: async (page: Awaited<ReturnType<typeof openedAwake>>) => { await page.hear("life", { kind: "life", epoch: OTHER }); await page.hear("turn", { kind: "turn", running: true }); },
    steady: async (page: Awaited<ReturnType<typeof openedAwake>>) => { await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [said(81, "hello")] }); },
  } as const;
  const after = {
    draft: async (page: Awaited<ReturnType<typeof openedAwake>>) => {
      await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(81, { form: "message", role: "assistant", content: [{ form: "text", text: "Checking" }], stopReason: "toolUse", timestamp: 0 })] });
      await page.hear("entries", later(82));
    },
    first: async (page: Awaited<ReturnType<typeof openedAwake>>) => { await page.hear("entries", later(1, OTHER)); },
    steady: async (page: Awaited<ReturnType<typeof openedAwake>>) => { await page.hear("entries", later(82)); },
  } as const;
  const rows = {
    draft: [`${EPOCH}:81`, "asked-d-1", `${EPOCH}:82`],
    first: ["asked-d-1", `${OTHER}:1`],
    steady: [`${EPOCH}:81`, "asked-d-1", `${EPOCH}:82`],
  } as const;
  it.each([["draft", false], ["draft", true], ["first", false], ["first", true], ["steady", false], ["steady", true]] as const)("folds a question skipped at Stop where its card stood (%s), above the row after it, whether the box takes the Skip after the turn's end (%s) or before", async (where, late) => {
    let answered!: () => void;
    const held = new Promise<void>((done) => { answered = done; });
    const page = await openedAwake({ hold: (type) => (type === "extension_ui_response" ? held : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    await before[where](page);
    await page.hear("ui_request", confirm("d-1"));
    const stopping = page.visit.stop();
    await page.settle();
    if (!late) { answered(); await page.settle(); }
    await after[where](page);
    await page.hear("turn", { kind: "turn", running: false });
    answered();
    await stopping;
    const keys = page.visit.stream.items.map((item) => item.key);
    const tail = keys.slice(keys.indexOf(rows[where][0]));
    expect([tail, folds(page), page.visit.stream.dialogs]).toEqual([rows[where], [["d-1", { cancelled: true }]], []]);
  });

  it("keeps no mark of an answer the box took after the computer was switched off and its card went", async () => {
    let answered!: () => void;
    const held = new Promise<void>((done) => { answered = done; });
    const page = await openedAwake({ hold: (type) => (type === "extension_ui_response" ? held : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1"));
    const answering = page.visit.answer("d-1", { confirmed: true });
    await page.settle();
    expect(page.visit.stream.answering.map((one) => one.id)).toEqual(["d-1"]);
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    answered();
    await answering;
    expect([page.visit.stream.answering, page.visit.stream.dialogs, folds(page)]).toEqual([[], [], []]);
  });

  it("draws no fold for a Skip the box refused after the turn's end, and leaves no card", async () => {
    let answered!: () => void;
    const held = new Promise<void>((done) => { answered = done; });
    const page = await openedAwake({ hold: (type) => (type === "extension_ui_response" ? held : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1"));
    page.failCommands(["extension_ui_response"]);
    const stopping = page.visit.stop();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    answered();
    await stopping;
    expect([folds(page), page.visit.stream.dialogs, page.visit.stream.items.filter((item) => item.kind === "asking")]).toEqual([[], [], []]);
  });

  it("draws nothing in a new life for a Skip the box takes after its life changed", async () => {
    let answered!: () => void;
    const held = new Promise<void>((done) => { answered = done; });
    const page = await openedAwake({ hold: (type) => (type === "extension_ui_response" ? held : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1"));
    const stopping = page.visit.stop();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    await page.hear("life", { kind: "life", epoch: OTHER });
    await page.hear("entries", { kind: "entries", epoch: OTHER, entries: [{ epoch: OTHER, seq: 1, entryId: "e1", body: { form: "message", role: "user", content: "anew", timestamp: 0 } }] });
    answered();
    await stopping;
    expect([page.visit.stream.items.map((item) => item.key), folds(page), page.visit.stream.dialogs]).toEqual([[`${OTHER}:1`], [], []]);
  });

  it("counts a dialog's time once, from when the page first held it: heard again or told open again, it goes when it would have", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("timed", { timeout: 10_000 }));
    await page.pass(6_000);
    await page.hear("ui_request", confirm("timed", { timeout: 10_000 }));
    await page.hear("dialogs", { kind: "dialogs", epoch: EPOCH, open: [confirm("timed", { timeout: 4_000 }), confirm("late", { timeout: 2_000 })] });
    expect(held(page)).toEqual(["timed", "late"]);
    await page.pass(2_000);
    expect(held(page)).toEqual(["timed"]);
    await page.pass(2_000);
    expect(held(page)).toEqual([]);
  });

  it("stops counting for a dialog that went another way: answered, or taken by the end of its turn", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("d-1", { timeout: 5_000 })); await page.hear("ui_request", confirm("d-2", { timeout: 5_000 }));
    await page.visit.answer("d-1", { confirmed: true });
    await page.hear("turn", { kind: "turn", running: false });
    expect(held(page)).toEqual([]);
    // The id the turn took unfolded, asked again, is a new dialog with its own time: a wait left over from the first would take it early.
    // The one the page folded stays folded: a frame naming it again is the recording's lag.
    await page.hear("ui_request", confirm("d-1", { timeout: 60_000 })); await page.hear("ui_request", confirm("d-2", { timeout: 60_000 }));
    const draws = page.drawn.length;
    const asked = page.asked.length;
    await page.pass(59_999);
    // The account read once after the turn, for its last call's charge, draws once; nothing of the dialogs does.
    expect([held(page), page.asked.slice(asked), page.drawn.length - draws]).toEqual([["d-2"], ["me"], 1]);
    await page.pass(1);
    expect(held(page)).toEqual([]);
  });

  it("lets every dialog go when it finds the box asleep without having heard it go: no answer would be taken", async () => {
    const page = await openedAwake();
    await page.hear("ui_request", confirm("d-1", { timeout: 60_000 })); await page.hear("ui_request", confirm("d-2")); await page.hear("ui_request", ask("n-1", { method: "notify", message: "fyi" }));
    await page.end("box_unavailable", 409);
    expect([page.visit.link, held(page)]).toEqual(["asleep", ["n-1"]]);
    // The same dialog asked on the box's next run counts its own time, not what was left of the first's.
    const draws = page.drawn.length;
    await page.pass(NOTICE_MS);
    expect([held(page), page.drawn.length - draws]).toEqual([[], 1]);
    await page.pass(60_000);
    expect(page.drawn.length - draws).toBe(1);
  });

  it("counts a timed question down as pi does", async () => {
    const page = await openedAwake();
    await page.hear("ui_request", confirm("timed", { timeout: 5_000 }));
    await page.pass(5_000);
    expect(held(page)).toEqual([]);
  });

  it("vector: only the four questions pi waits on are cards; a notice waits on nothing, and status, widget, title and editor text draw nothing [agegr extension-ui-queue blocking methods]", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    for (const method of ["setStatus", "setWidget", "setTitle", "set_editor_text"]) await page.hear("ui_request", ask(`x-${method}`, { method, title: "t", message: "m" }));
    await page.hear("ui_request", ask("s", { method: "select", title: "Which?", options: ["a"] })); await page.hear("ui_request", confirm("c"));
    await page.hear("ui_request", ask("i", { method: "input", title: "Name" })); await page.hear("ui_request", ask("e", { method: "editor", title: "Edit" }));
    await page.hear("ui_request", ask("n", { method: "notify", message: "fyi" }));
    expect([page.visit.stream.dialogs.map((one) => one.id), page.visit.stream.notices.map((one) => one.id)]).toEqual([["s", "c", "i", "e"], ["n"]]);
    // The notice goes by itself and nothing is said to pi for it.
    await page.pass(NOTICE_MS);
    expect(held(page)).toEqual(["s", "c", "i", "e"]);
    expect(page.posted.some((command) => command["type"] === "extension_ui_response")).toBe(false);
  });

  it("vector: dialogs open at once stand in the order asked, an answer to the first shows the next, and one to a waiting dialog takes only that one [agegr extension-ui-queue arrival order]", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    for (const id of ["a", "b", "c"]) await page.hear("ui_request", confirm(id));
    const before = page.visit.stream;
    expect(held(page)).toEqual(["a", "b", "c"]);
    await page.visit.answer("a", { confirmed: true });
    expect(held(page)).toEqual(["b", "c"]);
    await page.visit.answer("c", { confirmed: false });
    expect(held(page)).toEqual(["b"]);
    expect(before.dialogs.map((one) => one.id)).toEqual(["a", "b", "c"]);
  });

  it("vector: a dialog sent again, or named again by a reconnect's list, is neither doubled nor moved, and the card stays the same card [agegr extension-ui-queue reconnect replay]", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("a")); await page.hear("ui_request", confirm("b"));
    const cards = page.visit.stream.dialogs;
    await page.hear("ui_request", confirm("b")); await page.hear("ui_request", confirm("a", { title: "Asked another way" }));
    expect(page.visit.stream.dialogs).toBe(cards);
    await page.end("max_age");
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("dialogs", { kind: "dialogs", epoch: EPOCH, open: [confirm("b"), confirm("a")] });
    expect(page.visit.stream.dialogs).toBe(cards);
    expect(held(page)).toEqual(["a", "b"]);
  });

  it("vector: an answer to a dialog the page does not hold, or a second answer, changes none of the cards [agegr extension-ui-queue close of an id not queued]", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", confirm("a")); await page.hear("ui_request", confirm("b"));
    const cards = page.visit.stream.dialogs;
    expect(await page.visit.answer("missing", { confirmed: true })).toBe(true);
    expect(page.visit.stream.dialogs).toBe(cards);
    await page.visit.answer("a", { confirmed: true }); await page.visit.answer("a", { confirmed: true });
    expect(held(page)).toEqual(["b"]);
  });

  it("vector: the end of the turn the dialogs were asked under takes every one of them [agegr extension-ui-queue Stop clears every request]", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    for (const id of ["a", "b", "c"]) await page.hear("ui_request", confirm(id));
    await page.hear("turn", { kind: "turn", running: false });
    expect(held(page)).toEqual([]);
  });

  const option = (id: string, asking: string) => ask(id, { method: "input", title: "Restock?", placeholder: JSON.stringify({ form: OPTION_FORM, ask: asking, questions: [{ words: "Restock?", options: [{ name: "Yes" }] }] }) });
  /** A page whose computer went to sleep with two option cards standing, of two askings. */
  async function cardsAsleep(options: Parameters<typeof world>[0] = {}) {
    const page = await openedAwake(options);
    await page.hear("ui_request", option("o-1", "restock"));
    await page.hear("ui_request", option("o-2", "price"));
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    await page.end("box_ended");
    // No close was asked: the account says off at the read after the broken connection's wait, once the Machine stopped.
    await page.pass(1_000);
    expect([page.visit.link, held(page)]).toEqual(["asleep", ["o-1", "o-2"]]);
    return page;
  }

  it("switches the computer on once for option cards answered and a message sent while it starts", async () => {
    let started = (): void => {};
    const page = await cardsAsleep({ openAnswered: new Promise<void>((done) => { started = done; }) });
    const opens = page.asked.filter((one) => one === "open").length;
    const answers = [page.visit.answer("o-1", { value: "yes" }), page.visit.answer("o-2", { value: "no" })];
    const sent = page.visit.send("next question");
    await page.settle();
    expect(page.asked.filter((one) => one === "open").length - opens).toBe(1);
    started();
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("ui_request", option("o-3", "restock"));
    await page.hear("ui_request", option("o-4", "price"));
    expect(await Promise.all(answers)).toEqual([true, true]);
    await sent;
  });

  it("gives an option card's answer back as not sent once the computer it switched on sleeps again with its package not asking again", async () => {
    const page = await cardsAsleep();
    let given: boolean | undefined;
    void page.visit.answer("o-1", { value: "yes" }).then((taken) => { given = taken; });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: false });
    await page.pass(10 * 60_000);
    // The computer is on and its package has not asked again: the answer still waits for it.
    expect([page.visit.link, given]).toEqual(["awake", undefined]);
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    await page.end("box_ended");
    await page.pass(1_000);
    expect([page.visit.link, given, page.posted.filter((command) => command["type"] === "extension_ui_response")]).toEqual(["asleep", false, []]);
  });

  it("answers a plugin card whose install landed under the id pressed, for cx's computer to hand to the card pi asked since, and folds the card standing for the asking", async () => {
    const page = await openedAwake();
    const sent = (): unknown[] => page.posted.filter((command) => command["type"] === "extension_ui_response").map((command) => command["id"]);
    await page.hear("ui_request", option("o-1", "restock"));
    await page.hear("ui_request", option("o-2", "restock"));
    expect(await page.visit.answerAgain("restock", "o-1", { value: "yes" })).toBe(true);
    await page.hear("ui_request", option("o-3", "price"));
    expect(await page.visit.answerAgain("price", "o-3", { value: "no" })).toBe(true);
    expect([sent(), page.visit.stream.dialogs]).toEqual([["o-1", "o-3"], []]);
  });

  it("holds no live card for an asking whose package's answer record is in the conversation: a re-ask after the fold or after the record, and a reconnect's", async () => {
    const page = await openedAwake();
    const sent = (): unknown[] => page.posted.filter((command) => command["type"] === "extension_ui_response").map((command) => command["id"]);
    const held = (): string[] => page.visit.stream.dialogs.map((one) => one.id);
    const recorded = entry(90, { form: "custom_message", customType: "cx-ask-user-question", display: true, content: "The seller answered your questions:",
      details: { form: OPTION_FORM, ask: "restock", questions: [{ words: "Restock?" }], answers: [{ chosen: ["Yes"] }] } });
    await page.hear("ui_request", option("o-1", "restock"));
    await page.hear("ui_request", option("p-1", "price"));
    expect(await page.visit.answerAgain("restock", "o-1", { value: "yes" })).toBe(true);
    // The install's re-ask reaches the page after the fold, before the package's record: it stands until the record comes.
    await page.hear("ui_request", option("o-2", "restock"));
    expect(held()).toEqual(["p-1", "o-2"]);
    await page.hear("entry", recorded);
    expect(held()).toEqual(["p-1"]);
    // After the record, a re-ask and a reconnect's held cards of the asking draw nothing live; another asking stands.
    await page.hear("ui_request", option("o-3", "restock"));
    await page.hear("dialogs", { kind: "dialogs", epoch: EPOCH, open: [option("o-2", "restock"), option("o-3", "restock"), option("p-1", "price")] });
    expect([held(), sent()]).toEqual([["p-1"], ["o-1"]]);
  });

  /** The package's record of the answer to `asking`, as pi writes it. */
  const recordOf = (seq: number, asking: string) => entry(seq, { form: "custom_message", customType: "cx-ask-user-question", display: true, content: "The seller answered your questions:",
    details: { form: OPTION_FORM, ask: asking, questions: [{ words: "Restock?" }], answers: [{ chosen: ["Yes"] }] } });
  const records = (page: { readonly visit: Visit }, asking: string): string[] => page.visit.stream.items.flatMap((item) =>
    item.kind === "record" && (item.body["options"] as { ask?: unknown } | undefined)?.ask === asking ? ["record"] : item.kind === "asked" && item.form?.ask === asking ? ["folded"] : []);

  it("sends nothing and says nothing for a second Install landing on the re-asked card in the gap before the record, and leaves one fold once it comes", async () => {
    const page = await openedAwake();
    const sent = (): unknown[] => page.posted.filter((command) => command["type"] === "extension_ui_response").map((command) => command["id"]);
    await page.hear("ui_request", option("o-1", "restock"));
    expect(await page.visit.answerAgain("restock", "o-1", { value: "yes" })).toBe(true);
    // The install's re-ask reaches the page after the fold: it stands in the gap, and a second Install on it lands there.
    await page.hear("ui_request", option("o-2", "restock"));
    expect(await page.visit.answerAgain("restock", "o-2", { value: "other" })).toBeUndefined();
    await page.hear("entry", recordOf(90, "restock"));
    expect([sent(), page.visit.stream.dialogs, records(page, "restock")]).toEqual([["o-1"], [], ["record"]]);
  });

  it("sends nothing and says nothing for a second Install started before the record and landing after it", async () => {
    const page = await openedAwake();
    const sent = (): unknown[] => page.posted.filter((command) => command["type"] === "extension_ui_response").map((command) => command["id"]);
    await page.hear("ui_request", option("o-1", "restock"));
    expect(await page.visit.answerAgain("restock", "o-1", { value: "yes" })).toBe(true);
    await page.hear("ui_request", option("o-2", "restock"));
    await page.hear("entry", recordOf(90, "restock"));
    expect(await page.visit.answerAgain("restock", "o-2", { value: "other" })).toBeUndefined();
    expect([sent(), page.visit.stream.dialogs, records(page, "restock")]).toEqual([["o-1"], [], ["record"]]);
  });

  it("draws a reconnect's retained successor of an answered asking folded by its record, with no live card", async () => {
    const page = await openedAwake();
    await page.hear("entry", recordOf(90, "restock"));
    await page.hear("dialogs", { kind: "dialogs", epoch: EPOCH, open: [option("o-2", "restock"), option("p-1", "price")] });
    expect([page.visit.stream.dialogs.map((one) => one.id), records(page, "restock")]).toEqual([["p-1"], ["record"]]);
  });

  it("takes no landed plugin answer with no computer awake, and switches none on for it", async () => {
    const page = await openedAwake();
    await page.hear("ui_request", option("o-1", "restock"));
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    await page.end("box_ended");
    await page.pass(1_000);
    const opens = page.asked.filter((one) => one === "open").length;
    expect([page.visit.link, await page.visit.answerAgain("restock", "o-1", { value: "yes" })]).toEqual(["asleep", false]);
    await page.pass(1_000);
    expect([page.asked.filter((one) => one === "open").length, page.posted.filter((command) => command["type"] === "extension_ui_response")]).toEqual([opens, []]);
  });
});

describe("a Stop while a waking box hands this page's message to pi", () => {
  const gate = (): { readonly wait: Promise<void>; readonly open: () => void } => { let open!: () => void; const wait = new Promise<void>((done) => { open = done; }); return { wait, open }; };
  /** A page whose sleeping box the platform opens for its messages, pi already at work, the answer to `late`'s send held until let go. */
  async function waking(late: string, pi: Pi = { running: true, queued: [], read: [] }) {
    const stop = gate();
    const reply = gate();
    const opened = gate();
    const page = await openedAsleep({ pi, openAnswered: opened.wait, hold: (type) => (type === "cx_stop" ? stop.wait : undefined) });
    const command = page.visit.ports.backend.command.bind(page.visit.ports.backend);
    page.visit.ports.backend.command = async (body, hold) => { const answer = await command(body, hold); if (body["message"] === late) await reply.wait; return answer; };
    return { page, pi, stop, reply, opened };
  }
  const queue = (pi: Pi): string[] => pi.queued.map((one) => one.text);

  // The platform opens the box for both; pi starts a run with the first and queues the second, whose answer is still on its way.
  it.each([[false, ["first", "second"], []], [true, ["first"], ["second"]]] as const)("asks the box for the page's message back once the box answers for one it took on waking, the first recorded: one Stop (twice: %s) has it sent on to a run of its own, two hand it back, and neither leaves it in pi's queue", async (twice, read, given) => {
    const pi: Pi = { running: false, queued: [], read: [] };
    const { page, stop, reply, opened } = await waking("second", pi);
    void page.visit.send("first");
    await page.settle();
    void page.visit.send("second");
    await page.settle();
    // Both are the platform's to hand on while it opens the box, and it hands them in order once it has.
    opened.open();
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "first", timestamp: 0 }));
    expect([pi.read, queue(pi)]).toEqual([["first"], ["second"]]);
    const stopping = page.visit.stop();
    if (twice) void page.visit.stop();
    await page.settle();
    reply.open();
    await page.settle();
    stop.open();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    await stopping;
    await page.pass(10);
    expect([pi.read, queue(pi), page.given]).toEqual([read, [], given]);
  });
});

describe("pi's queue while it holds another page's message", () => {
  const busyPi = (): Pi => ({ running: true, queued: [], read: [] });
  /** A page on the conversation while cx works, sending to the one pi every page shares. */
  async function tab(pi: Pi) {
    const page = await openedAwake({ pi });
    await page.hear("turn", { kind: "turn", running: true });
    return page;
  }
  type Tab = Awaited<ReturnType<typeof tab>>;
  const acts = (page: Tab): string[] => page.asked.filter((line) => /^(prompt|steer|abort|cx_stop|cx_take_back|sent on)/.test(line));
  const queue = (pi: Pi): string[] => pi.queued.map((one) => `${one.kind} ${one.text}`);
  const waits = (page: Tab): string[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending ? [item.text] : []));
  const keyOf = (page: Tab, words: string): string => page.visit.stream.items.find((item) => item.kind === "user" && item.pending && item.text === words)!.key;
  async function says(page: Tab, message: string): Promise<void> { await page.visit.send(message); await page.pass(10); }

  it("takes back its own message by its id: the other page's stays queued once, and stays that page's", async () => {
    const pi = busyPi();
    const [a, b] = [await tab(pi), await tab(pi)];
    await says(a, "own");
    await says(b, "foreign");
    const before = acts(a).length;
    await a.visit.withdraw(keyOf(a, "own"));
    await a.pass(10);
    expect([acts(a).slice(before), queue(pi), a.given, waits(a), waits(b)]).toEqual([["cx_take_back", "sent on foreign"], ["steering foreign"], ["own"], [], ["foreign"]]);
  });

  it("tells two pages' same words apart by their ids: with the other page's copy queued beside its own, the page takes its own alone", async () => {
    const pi = busyPi();
    const [a, b] = [await tab(pi), await tab(pi)];
    await says(a, "same");
    await says(b, "same");
    const theirs = pi.queued[1]!.id;
    await a.visit.withdraw(keyOf(a, "same"));
    await a.pass(10);
    expect([pi.queued.map((one) => [one.text, one.id]), a.given, waits(a), waits(b)]).toEqual([[["same", theirs]], ["same"], [], ["same"]]);
  });

  it("has each page's Stop leave the other page's message with pi: each is sent on once, and no run reads one twice", async () => {
    const pi = busyPi();
    const [a, b] = [await tab(pi), await tab(pi)];
    await says(a, "mine-A");
    await says(b, "mine-B");
    const [atA, atB] = [acts(a).length, acts(b).length];
    await a.visit.stop();
    await a.pass(10);
    await b.visit.stop();
    await b.pass(10);
    // A's Stop started a run with the first and queued the other; B's ended that run and sent its own on into a run of its own.
    expect([acts(a).slice(atA), acts(b).slice(atB), queue(pi), pi.read]).toEqual([["cx_stop", "sent on mine-A", "sent on mine-B"], ["cx_stop", "sent on mine-B"], [], ["mine-A", "mine-B"]]);
    expect([a.given, b.given, waits(a), waits(b)]).toEqual([[], [], ["mine-A"], ["mine-B"]]);
  });
});

describe("messages sent while the platform opens the computer", () => {
  const gate = (): { readonly wait: Promise<void>; readonly open: () => void } => { let open!: () => void; const wait = new Promise<void>((resolve) => { open = resolve; }); return { wait, open }; };
  const OPENS = {
    open: [],
    fails: [{ kind: "failed", step: "box", status: 503, reason: undefined }],
    refused: [{ kind: "refused", reason: "volume_capacity" }],
  } as const satisfies Readonly<Record<string, readonly Opened[]>>;
  /** A page whose computer is off, and what the platform waits on to open it. */
  const off = async (kind: keyof typeof OPENS = "open") => {
    const opened = gate();
    const page = await openedAsleep({ openAnswered: opened.wait, opens: [...OPENS[kind]] });
    return { page, opened };
  };
  type Page = ReturnType<typeof world>;
  const waits = (page: Page): readonly string[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending ? [item.text] : []));
  const opens = (page: Page): number => page.asked.filter((line) => line === "platform open").length;
  const send = async (page: Page, ...messages: readonly string[]): Promise<void> => { for (const message of messages) { void page.visit.send(message); await page.settle(); } };
  const ended = async (page: Page, opened: { readonly open: () => void }): Promise<void> => { opened.open(); await page.settle(); await page.pass(10); };

  it("each go to pi once, in the order written", async () => {
    const { page, opened } = await off();
    await send(page, "A", "B", "C");
    await ended(page, opened);
    expect([page.delivered, page.given, waits(page)]).toEqual([["A", "B", "C"], [], ["A", "B", "C"]]);
  });

  it.each(["fails", "refused"] as const)("all come back where the open %s, and none of them asks another", async (kind) => {
    const { page, opened } = await off(kind);
    await send(page, "A", "B", "C");
    await ended(page, opened);
    expect([page.delivered, page.given, waits(page), opens(page)]).toEqual([[], ["A", "B", "C"], [], 1]);
  });

  it("are the platform's alone where it answers one that it keeps it", async () => {
    const { page, opened } = await off();
    await send(page, "A");
    page.keepNext();
    await send(page, "B");
    await ended(page, opened);
    expect([page.delivered, page.row().map((one) => one.message), waits(page)]).toEqual([["A"], ["B"], ["A", "B"]]);
  });

  it.each(["a Stop", "a take-back"] as const)("wait behind %s pressed before them, another's answer still out, and go once it is over", async (press) => {
    const [opened, answer, asked] = [gate(), gate(), gate()];
    let prompts = 0;
    const page = await openedAsleep({ openAnswered: opened.wait, hold: (type) => (type === "prompt" && ++prompts === 3 ? answer.wait : type === "cx_stop" || type === "cx_take_back" ? asked.wait : undefined) });
    await send(page, "A", "B", "X");
    opened.open();
    await page.pass(1_000);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: true });
    page.piHolds(["B"]);
    void (press === "a Stop" ? page.visit.stop() : page.visit.withdraw(page.visit.stream.items.find((item) => item.kind === "user" && item.text === "B")!.key));
    await page.settle();
    const before = page.asked.includes(press === "a Stop" ? "cx_stop" : "cx_take_back");
    await send(page, "C");
    const under = page.asked.includes("prompt C steer");
    asked.open();
    await page.hear("turn", { kind: "turn", running: false });
    answer.open();
    await page.pass(20_000);
    expect([before, under, page.asked.filter((line) => line === "prompt C steer").length]).toEqual([true, false, 1]);
  });

  it("keep their own rows where the platform keeps the second, typed with a slash, and pi's record of the first came before the first's answer", async () => {
    const [first, second] = [gate(), gate()];
    let prompts = 0;
    const page = await openedAsleep({ hold: (type) => (type !== "prompt" ? undefined : ++prompts === 1 ? first.wait : prompts === 2 ? second.wait : undefined) });
    await send(page, "A", "/B");
    page.visit.retry();
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "A", timestamp: 1_005 }));
    page.keepNext();
    second.open();
    await page.settle();
    const rows = page.visit.stream.items.flatMap((item) => (item.kind === "user" && ["A", "/B"].includes(item.text) ? [`${item.text}${item.pending ? " (waits)" : ""}`] : []));
    const kept = page.visit.stream.items.find((item) => item.kind === "user" && item.pending && item.text === "/B");
    first.open();
    await page.settle();
    void page.visit.withdraw(kept?.key ?? "");
    await page.pass(10);
    expect([[...rows].sort(), waits(page), page.given]).toEqual([["/B (waits)", "A", "A (waits)"], [], ["/B"]]);
  });

  it("come back where the computer is switched off while the platform holds them, over a broken stream", async () => {
    const [opened, back] = [gate(), gate()];
    const page = await openedAwake({ openAnswered: opened.wait, hold: (type) => (type === "take back" ? back.wait : undefined) });
    await send(page, "Q");
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "Q", timestamp: 5 }));
    page.live().broken();
    await page.settle();
    await send(page, "C");
    expect([page.asked.includes("platform open"), waits(page)]).toEqual([true, ["C"]]);
    const off = page.visit.stop("off");
    await page.settle();
    const taking = page.asked.filter((line) => line.startsWith("take back")).length;
    back.open();
    await off;
    opened.open();
    await page.pass(10);
    expect([taking, page.delivered.includes("C"), page.given, waits(page)]).toEqual([1, false, ["C"], []]);
  });

  it("come back where one was written under a Stop, another's answer still out, and a second Stop follows", async () => {
    const [opened, answer, stop] = [gate(), gate(), gate()];
    let prompts = 0;
    const page = await openedAsleep({ openAnswered: opened.wait, hold: (type) => (type === "prompt" && ++prompts === 2 ? answer.wait : type === "cx_stop" ? stop.wait : undefined) });
    await send(page, "A", "B");
    opened.open();
    await page.pass(1_000);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: true });
    void page.visit.stop();
    await page.settle();
    await send(page, "C");
    void page.visit.stop();
    stop.open();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    await page.pass(10);
    answer.open();
    await page.pass(20_000);
    expect([page.delivered, page.given, page.asked.includes("prompt C steer")]).toEqual([["A", "B"], ["C"], false]);
  });

  it("come back when the open fails under two Stops the box was not there to take: the second is a first again, and takes nothing out of the page's hands", async () => {
    const [opened, heard] = [gate(), gate()];
    const page = await openedAsleep({ opens: [{ kind: "failed", step: "box", status: 503, reason: "indeterminate" }], openAnswered: opened.wait });
    // The platform gave the message up with the open before its word of it reaches the page.
    const backend = page.visit.ports.backend as { command: typeof page.visit.ports.backend.command };
    const command = backend.command.bind(backend);
    backend.command = (body, hold) => command(body, hold).catch(async (error: unknown) => { await heard.wait; throw error; });
    await send(page, "A");
    await page.visit.stop();
    void page.visit.stop();
    opened.open();
    await page.settle();
    heard.open();
    await page.pass(1_000);
    expect([page.given, page.visit.stream.items.filter((item) => item.kind === "user" && item.pending).length]).toEqual([["A"], 0]);
  });

  it("stay the rows pi's records are for, the first taken and the second kept, and a Stop sends neither again", async () => {
    const { page, opened } = await off();
    await send(page, "A");
    page.keepNext();
    await send(page, "B");
    await page.pass(1_000);
    await ended(page, opened);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("turn", { kind: "turn", running: true });
    const rows = (): readonly unknown[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && !item.text.startsWith("question ") ? [[item.text, item.pending]] : []));
    const record = (seq: number, content: string) => page.hear("entry", entry(seq, { form: "message", role: "user", content, timestamp: 1_100 }));
    await record(81, "A");
    expect(rows()).toEqual([["A", false], ["B", true]]);
    const stopping = page.visit.stop();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    await stopping;
    await page.pass(10);
    expect([page.delivered, page.given]).toEqual([["A"], []]);
    await record(82, "B");
    expect(rows()).toEqual([["A", false], ["B", false]]);
  });

  it.each([[undefined], ["now"]] as const)("go once under a Stop (%s) pressed before the computer is heard", async (how) => {
    const { page, opened } = await off();
    await send(page, "A", "B");
    const stopping = how === undefined ? page.visit.stop() : page.visit.stop(how);
    await page.settle();
    await ended(page, opened);
    await stopping;
    expect([page.delivered, page.given]).toEqual([["A", "B"], []]);
  });

  it("go once or come back once, and ask one open, in 300 orders of sends, the open's end and a Stop before it", async () => {
    const wrong: string[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      let state = seed * 7_919;
      const pick = (below: number): number => { state = (state * 1_103_515_245 + 12_345) & 0x7fffffff; return Math.floor((state / 0x80000000) * below); };
      const kind = (["open", "fails", "refused"] as const)[pick(3)]!;
      const { page, opened } = await off(kind);
      const all = Array.from({ length: 1 + pick(4) }, (_, n) => `m${n}`);
      for (const message of all) { void page.visit.send(message); if (pick(2) === 0) await page.settle(); }
      await page.settle();
      if (pick(3) === 0) { void page.visit.stop(); await page.settle(); }
      await ended(page, opened);
      const expected = kind === "open" ? [all, [], 1] : [[], all, 1];
      const got = [page.delivered, page.given, opens(page)];
      if (JSON.stringify(got) !== JSON.stringify(expected)) wrong.push(`${seed} ${kind}: ${JSON.stringify(got)}`);
    }
    expect(wrong).toEqual([]);
  }, 30_000);
});

describe("what the platform keeps for a box that was not there", () => {
  it("no longer draws a kept message another tab took back, once the account is read again: nothing waits, and nothing is sent", async () => {
    const held = [{ id: "00000000000000a1", message: "taken back elsewhere", at: 1 }];
    const page = world({ me: { ...ME, machine: "starting", held } as Me });
    await page.visit.look();
    expect(page.visit.stream.items.filter((item) => item.kind === "user" && item.pending).map((item) => item.kind === "user" && item.text)).toEqual(["taken back elsewhere"]);
    page.setMe({ ...ME, machine: "starting", held: [] } as Me);
    page.boxTook();
    await page.visit.look();
    expect([page.visit.stream.items.filter((item) => item.kind === "user" && item.pending), page.visit.atWork, page.posted]).toEqual([[], false, []]);
  });

  const HELD: readonly HeldMessage[] = [{ id: "00000000000000a1", message: "first", at: 10 }, { id: "00000000000000a2", message: "second", at: 20 }];
  const held = (page: { readonly visit: Visit }): readonly string[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending && item.held === true ? [item.text] : []));

  it("draws the messages a reload reads from the platform waiting, once each however often the account is read, and sends none of them itself", async () => {
    const page = world({ me: { ...ME, machine: "starting", held: HELD } as Me });
    await page.visit.look();
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: stored });
    expect(held(page)).toEqual(["first", "second"]);
    await page.visit.look();
    expect(held(page)).toEqual(["first", "second"]);
    expect([page.asked.filter((one) => one.startsWith("prompt") || one.endsWith("open")), page.visit.atWork]).toEqual([[], true]);
    // The box takes them from the platform in the order written: each of pi's records takes its echo's place, drawn once.
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "first", timestamp: 30 }));
    await page.hear("entry", entry(82, { form: "message", role: "user", content: "second", timestamp: 30 }));
    expect(held(page)).toEqual([]);
    expect(page.visit.stream.items.slice(-2)).toEqual([expect.objectContaining({ text: "first", pending: false }), expect.objectContaining({ text: "second", pending: false })]);
  });

  it("keeps a held message drawn through a reload whose stored history holds an older message with pi's stamp, and gives it its own record", async () => {
    const page = world({ me: { ...ME, machine: "off", held: HELD } as Me });
    await page.visit.look();
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(1, { form: "message", role: "user", content: "earlier", timestamp: 9 }), answered(2, "done")] });
    expect(held(page)).toEqual(["first", "second"]);
    await page.hear("entries", { kind: "entries", epoch: EPOCH, entries: [entry(3, { form: "message", role: "user", content: "first", timestamp: 10 })] });
    expect([held(page), page.visit.stream.items.flatMap((item) => (item.kind === "user" && !item.pending ? [item.text] : []))]).toEqual([["second"], ["earlier", "first"]]);
  });

  it.each(["this tab's alone", "another tab's beside it"])("draws each kept message once, %s, when the seller's clock is ahead of the platform's and the box's: pi's record takes its own", async (others) => {
    const page = await openedAwake();
    page.clockAhead(60_000);
    page.keepNext();
    await page.visit.send("mine");
    const mine = { id: "0000000000000001", message: "mine", at: 1 };
    const theirs = others === "this tab's alone" ? [] : [{ id: "00000000000000b2", message: "theirs", at: 2 }];
    page.setMe({ ...ME, machine: "on", held: [mine, ...theirs] } as Me);
    await page.visit.look();
    expect(held(page)).toEqual(["mine", ...theirs.map((one) => one.message)]);
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "mine", timestamp: 20_000 }));
    expect([held(page), page.visit.stream.items.flatMap((item) => (item.kind === "user" && item.text === "mine" ? [item.pending] : []))]).toEqual([theirs.map((one) => one.message), [false]]);
  });

  it("takes a message the platform keeps back from it into the composer, and leaves one the box already took as sent", async () => {
    const page = world({ me: { ...ME, machine: "starting", held: HELD } as Me });
    await page.visit.look();
    const key = (words: string): string => page.visit.stream.items.find((item) => item.kind === "user" && item.text === words)!.key;
    await page.visit.withdraw(key("first"));
    expect([page.taken, held(page), page.asked.filter((one) => one.startsWith("take back"))]).toEqual([["first"], ["second"], ["take back 00000000000000a1"]]);
    // A tab that read the account before the box took it: the platform answers taken, and the message stays drawn as sent.
    const late = world({ me: { ...ME, machine: "starting", held: [{ id: "00000000000000b1", message: "gone", at: 1 }] } as Me });
    await late.visit.look();
    late.boxTook();
    await late.visit.withdraw(late.visit.stream.items.find((item) => item.kind === "user" && item.text === "gone")!.key);
    expect([late.taken, held(late)]).toEqual([[], ["gone"]]);
  });
});

describe("a message the platform kept that ended without pi taking it", () => {
  const kept: HeldMessage = { id: "00000000000000c1", message: "list my shoes", at: 10 };

  it("comes back to the composer as unsent, with pi's words, once however often the account is read, and leaves the platform", async () => {
    const page = world({ me: { ...ME, machine: "on", held: [{ ...kept, refused: "No API key found for openrouter" }] } as Me });
    await page.visit.look();
    await page.visit.look();
    expect([page.given, page.whys, page.taken]).toEqual([["list my shoes"], ["No API key found for openrouter"], []]);
    expect(page.visit.stream.items.some((item) => item.kind === "user" && item.pending)).toBe(false);
    expect(page.asked.filter((one) => one.startsWith("take back"))).toEqual(["take back 00000000000000c1"]);
  });

  it("is read again while the platform keeps a message, so an open page draws the end pi gave it: the message leaves the chat and its words come back", async () => {
    const page = world({ me: { ...ME, machine: "on", held: [kept] } as Me });
    await page.visit.look();
    expect(page.visit.stream.items.filter((item) => item.kind === "user" && item.pending).map((item) => item.kind === "user" && item.text)).toEqual(["list my shoes"]);
    page.setMe({ ...ME, machine: "on", held: [{ ...kept, refused: "" }] } as Me);
    await page.pass(WAIT_MS);
    expect([page.given, page.whys]).toEqual([["list my shoes"], [undefined]]);
    expect(page.visit.stream.items.some((item) => item.kind === "user" && item.pending)).toBe(false);
    expect(page.asked.filter((one) => one.startsWith("take back"))).toEqual(["take back 00000000000000c1"]);
  });

  it("is read for on the page that sent it from the moment the platform keeps it, so its words come back once when pi refuses it", async () => {
    const page = await openedAwake();
    page.keepNext();
    await page.visit.send("keep these words");
    await page.settle();
    const [kept] = page.row();
    expect(kept).toMatchObject({ message: "keep these words" });
    expect(page.visit.stream.items.filter((item) => item.kind === "user" && item.pending).map((item) => item.kind === "user" && item.text)).toEqual(["keep these words"]);
    page.setMe({ ...ME, machine: "on", held: [{ ...kept!, refused: "No API key" }] } as Me);
    await page.pass(3 * WAIT_MS);
    expect([page.given, page.whys]).toEqual([["keep these words"], ["No API key"]]);
    expect(page.visit.stream.items.some((item) => item.kind === "user" && item.pending)).toBe(false);
    expect(page.asked.filter((one) => one.startsWith("take back"))).toEqual([`take back ${kept!.id}`]);
  });

  /** A page that keeps reading for a held message's end gives its words back once, and takes it out of the platform once. */
  const givenBackOnce = async (page: Awaited<ReturnType<typeof openedAwake>>, words: string): Promise<void> => {
    const [kept] = page.row();
    page.setMe({ ...ME, machine: "on", held: [{ ...kept!, refused: "No API key" }] } as Me);
    await page.pass(3 * WAIT_MS);
    expect([page.given, page.whys]).toEqual([[words], ["No API key"]]);
    expect(page.asked.filter((one) => one.startsWith("take back"))).toEqual([`take back ${kept!.id}`]);
  };

  it("reads on for a held message kept while an older read of the account was under way, whose answer does not list it", async () => {
    const page = await openedAwake();
    const answer = page.slowAccount();
    const older = page.visit.look();
    page.keepNext();
    await page.visit.send("slow account words");
    await page.pass(WAIT_MS);
    answer();
    await older;
    await givenBackOnce(page, "slow account words");
  });

  it.each(["as sent", "as pi's record of it"])("draws a held message once when the platform hands it while a read of the account is under way, whose answer still lists it, drawn %s", async (drawn) => {
    let opened: () => void = () => undefined;
    const page = await openedAsleep({ openAnswered: new Promise((resolve) => { opened = resolve; }) });
    const sending = page.visit.send("handed words");
    await page.settle();
    const [kept] = page.row();
    page.setMe({ ...ME, machine: "starting", held: [kept!] } as Me);
    const answer = page.slowAccount();
    const reading = page.visit.look();
    await page.settle();
    opened();
    await sending;
    if (drawn === "as pi's record of it") await page.hear("entry", entry(81, { form: "message", role: "user", content: "handed words", timestamp: 9e15 }));
    answer();
    await reading;
    await page.settle();
    const copies = page.visit.stream.items.filter((item) => item.kind === "user" && item.text === "handed words");
    expect([copies.length, copies[0]?.kind === "user" && copies[0].pending]).toEqual([1, drawn === "as sent"]);
  });

  it("draws a held message's waiting row from a read under way when the answer to its send was lost, the platform still listing it unhanded", async () => {
    let lost: (error: Error) => void = () => undefined;
    const page = await openedAsleep({ openAnswered: new Promise((_, reject) => { lost = reject; }) });
    const sending = page.visit.send("uncertain words");
    await page.settle();
    page.setMe({ ...ME, machine: "off", held: [...page.row()] } as Me);
    const answer = page.slowAccount();
    const reading = page.visit.look();
    await page.settle();
    lost(new Error("the answer to the send was lost; the platform still keeps the message"));
    await sending;
    answer();
    await reading;
    await page.settle();
    expect([page.row().length, page.delivered, page.visit.stream.items.filter((item) => item.kind === "user" && item.text === "uncertain words" && item.pending).length]).toEqual([1, [], 1]);
  });

  it.each(["still held when the read answers", "sent after the read began", "still being sent when the read answers"] as const)("draws a held message %s once", async (when) => {
    let opened: () => void = () => undefined;
    const page = when === "still being sent when the read answers" ? await openedAsleep({ openAnswered: new Promise((resolve) => { opened = resolve; }) }) : await openedAwake();
    const words = `held ${when}`;
    if (when === "still held when the read answers") { page.keepNext(); await page.visit.send(words); }
    if (when === "still being sent when the read answers") { void page.visit.send(words); await page.settle(); }
    page.setMe({ ...ME, machine: "on", held: [...page.row()] } as Me);
    const answer = page.slowAccount();
    const reading = page.visit.look();
    await page.settle();
    if (when === "sent after the read began") { page.keepNext(); await page.visit.send(words); }
    answer();
    await reading;
    expect([page.visit.stream.items.filter((item) => item.kind === "user" && item.text === words && item.pending).length, page.row().length]).toEqual([1, 1]);
    opened();
  });

  it("gives a message pi refused at the platform's hand back once, from its own answer, and takes it out of the platform", async () => {
    const page = await openedAsleep();
    page.refuse("No API key found for openrouter");
    await page.visit.send("hello");
    await page.settle();
    expect([page.given, page.whys]).toEqual([["hello"], ["No API key found for openrouter"]]);
    expect(page.row()).toEqual([]);
    expect(page.asked.filter((one) => one.startsWith("take back"))).toHaveLength(1);
  });

  it("takes a message whose open admission refused out of the platform once its words are back", async () => {
    const page = await openedAsleep({ opens: [{ kind: "refused", reason: "volume_capacity" }] });
    await page.visit.send("one");
    await page.settle();
    expect(page.given).toEqual(["one"]);
    expect(page.row()).toEqual([]);
  });
});

describe("a summary of the chat asked for while a message waits", () => {
  it("says Summarising, with its time, and draws cx analysing while the summary runs; the message is at rest once it ends", async () => {
    const page = await openedAwake();
    // A turn answers, and a message is sent while it runs: pi queues it.
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "first", timestamp: 5 }));
    await page.hear("entry", answered(82, "Here it is."));
    await page.visit.send("queued");
    await page.pass(10);
    // The turn ends with the message unrecorded, and the page waits out its time for a turn to begin.
    await page.hear("turn", { kind: "turn", running: false });
    await page.pass(TURN_WAIT_MS);
    const read = (): readonly unknown[] => {
      const now = lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: false });
      const queuedStill = page.visit.stream.items.some((item) => item.kind === "user" && item.pending && item.queued === true);
      return [now === undefined || now === "keep" ? now : [now.key, now.timed], turnOf(page.visit.stream, page.visit.atWork), queuedStill];
    };
    expect([page.visit.idle, read()]).toEqual([true, [undefined, "none", true]]);
    // The summary the person asked for runs: the line says so with its time, and cx is at it, whatever waits.
    const compacting = page.visit.compact();
    await page.hear("compaction", { kind: "compaction", running: true });
    expect(read()).toEqual([["line.tidying", true], "analysing", true]);
    // Summarised, the message only waits again: the line says nothing and cx reads nothing.
    await page.hear("compaction", { kind: "compaction", running: false });
    await compacting;
    expect(read()).toEqual([undefined, "none", true]);
  });

  // A recorded answer that failed with nothing in it: an assistant entry with no blocks, as pi records an aborted request.
  const failedEmpty = (JSON.parse(readFileSync(new URL("./canned/stops/stream.jsonl", import.meta.url), "utf8").split("\n")[45]!) as { frame: { body: Readonly<Record<string, unknown>> } }).frame.body;
  it.each([["asked for", "a message waiting"], ["asked for", "nothing waiting"], ["pi's own", "a message waiting"], ["pi's own", "nothing waiting"]] as const)("draws cx analysing while a summary %s runs after an answer that failed empty, %s, and at rest once it ends", async (how, waits) => {
    expect([failedEmpty["role"], failedEmpty["content"], failedEmpty["stopReason"]]).toEqual(["assistant", [], "error"]);
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "first", timestamp: 5 }));
    await page.hear("entry", answered(82, "Here it is."));
    await page.hear("entry", entry(83, { form: "message", role: "user", content: "again", timestamp: 6 }));
    await page.hear("entry", entry(84, failedEmpty));
    if (waits === "a message waiting") await page.visit.send("queued");
    await page.pass(10);
    await page.hear("turn", { kind: "turn", running: false });
    await page.pass(TURN_WAIT_MS);
    const read = (): readonly unknown[] => {
      const now = lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: false });
      return [now === undefined || now === "keep" ? now : [now.key, now.timed], turnOf(page.visit.stream, page.visit.atWork)];
    };
    const resting = read();
    expect([page.visit.idle, resting[1]]).toEqual([true, "none"]);
    // Whatever the entry before it holds, the summary running is what cx is at.
    const compacting = how === "asked for" ? page.visit.compact() : undefined;
    await page.hear("compaction", { kind: "compaction", running: true });
    expect(read()).toEqual([["line.tidying", true], "analysing"]);
    await page.hear("compaction", { kind: "compaction", running: false });
    await compacting;
    expect(read()).toEqual(resting);
  });
});

describe("an option card holds nothing of cx's", () => {
  const FORM = { form: "comchatx.options/1", ask: "restock", questions: [{ words: "How should this lot ship?", options: [{ name: "By sea" }, { name: "By air" }] }] };
  const option = (id: string) => ({ kind: "ui_request", id, body: { form: "ui_request", id, method: "input", title: "How should this lot ship?", placeholder: JSON.stringify(FORM), timeout: 2 ** 31 - 1 } });
  const confirm = (id: string) => ({ kind: "ui_request", id, body: { form: "ui_request", id, method: "confirm", title: "Overwrite?", message: "" } });
  const VALUE = JSON.stringify({ form: "comchatx.options/1", answers: [{ chosen: ["By air"] }] });
  const held = (page: { readonly visit: Visit }): string[] => page.visit.stream.dialogs.map((one) => one.id);
  const answers = (page: { readonly posted: readonly Readonly<Record<string, unknown>>[] }): unknown[] => page.posted.filter((command) => command["type"] === "extension_ui_response").map((command) => [command["id"], command["value"] ?? command["cancelled"]]);

  it("stays past the turn it was asked in, past a message sent from the chat's box and past Stop, which let the question that holds cx go", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", option("o-1")); await page.hear("ui_request", confirm("d-1"));
    await page.visit.send("and price it", true);
    expect([answers(page), held(page)]).toEqual([[["d-1", true]], ["o-1"]]);
    await page.hear("turn", { kind: "turn", running: false });
    expect(held(page)).toEqual(["o-1"]);
    await page.hear("turn", { kind: "turn", running: true });
    const stopping = page.visit.stop();
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    await stopping;
    expect([answers(page), held(page)]).toEqual([[["d-1", true]], ["o-1"]]);
    expect(await page.visit.answer("o-1", { value: VALUE })).toBe(true);
    expect(answers(page).at(-1)).toEqual(["o-1", VALUE]);
  });

  it("keeps its card when an answer still on its way at the turn's end then fails, so the seller can send it again", async () => {
    let fail: (error: Error) => void = () => undefined;
    const page = await openedAwake({ hold: (type) => (type === "extension_ui_response" ? new Promise<void>((_, reject) => { fail = reject; }) : undefined) });
    await page.hear("turn", { kind: "turn", running: true });
    await page.hear("ui_request", option("o-1"));
    const sending = page.visit.answer("o-1", { value: VALUE });
    await page.settle();
    await page.hear("turn", { kind: "turn", running: false });
    fail(new Error("command answered 503"));
    expect(await sending).toBe(false);
    expect([held(page), page.visit.stream.items.some((item) => item.kind === "asked")]).toEqual([["o-1"], false]);
  });

  it("stands while the computer is off; answered then, the computer is switched on and the answer goes to the card its package asks again", async () => {
    const page = await openedAwake();
    await page.hear("ui_request", option("o-1"));
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    await page.end("box_ended");
    // No close was asked: the account says off at the read after the broken connection's wait, once the Machine stopped.
    await page.pass(1_000);
    expect([page.visit.link, held(page)]).toEqual(["asleep", ["o-1"]]);
    const answering = page.visit.answer("o-1", { value: VALUE });
    await page.settle();
    expect(page.asked).toContain("open");
    expect(answers(page)).toEqual([]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("ui_request", option("o-2"));
    expect(await answering).toBe(true);
    expect(answers(page)).toEqual([["o-2", VALUE]]);
    expect(page.visit.stream.items.at(-1)).toMatchObject({ kind: "asked", key: "asked-o-2", answer: { value: VALUE } });
  });
});

describe("a line cx says for the tutorial", () => {
  it("is drawn in the conversation without a word to the platform or the box, and says nothing of the connection", () => {
    const page = world();
    page.visit.receive({ event: "cx_says", data: { key: "t1", line: "T1", values: { name: "Ana" }, shown: 3 } });
    expect([page.asked, page.posted, page.visit.answered, page.whats.at(-1)]).toEqual([[], [], false, "stream"]);
    expect(page.visit.stream.items).toEqual([{ kind: "guide", key: "guide:t1", line: "T1", values: { name: "Ana" }, shown: 3 }]);
    page.visit.receive({ event: "cx_says", data: { key: "t1", line: "T10" } });
    expect(page.visit.stream.items).toHaveLength(1);
  });
});

describe("the page draws the account's last answer about the computer and keeps none of its own", () => {
  const drawn = (page: { readonly visit: Visit }): string => kindOf({ pending: false, computer: page.visit.computer, atWork: page.visit.atWork, refusal: page.visit.blocked, floor: false, unreachable: page.visit.unreachable });

  it("ends a 关机 press at the close's own reply though the account read asked after the press is held", async () => {
    const page = await openedAwake({ closeAnswer: "busy" });
    const answer = page.slowAccount();
    let ended = false;
    const press = page.visit.sleep().then(() => { ended = true; });
    await page.pass(2 * WAIT_MS);
    expect([ended, page.visit.asked, page.visit.failed]).toEqual([true, undefined, "close"]);
    answer();
    await press;
  });

  it("ends a 关机 press at the close's own reply though a look begun before the press is held", async () => {
    const page = await openedAwake({ closeAnswer: "busy" });
    const answer = page.slowAccount();
    void page.visit.look();
    await page.settle();
    let ended = false;
    const press = page.visit.sleep().then(() => { ended = true; });
    await page.pass(2 * WAIT_MS);
    expect([ended, page.visit.asked, page.visit.failed]).toEqual([true, undefined, "close"]);
    answer();
    await press;
  });

  it("listens again on routing's 409 only after the broken connection's wait while the account still says on, however long the two disagree", async () => {
    const page = await openedAwake();
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    const before = page.asked.length;
    const count = (): readonly number[] => { const since = page.asked.slice(before); return [since.filter((one) => one === "me").length, since.filter((one) => one.startsWith("stream")).length]; };
    // The box closes by a stop no close asked: routing answers every stream that it is closing, while the account says on.
    for (let round = 0; round < 50 && page.connections.some((one) => !one.closed); round++) await page.end("box_unavailable", 409, "box_closing");
    expect([count(), drawn(page)]).toEqual([[1, 0], "on"]);
    await page.pass(1_000);
    expect(count()).toEqual([2, 1]);
    await page.end("box_unavailable", 409, "box_closing");
    await page.pass(1_999);
    expect(count()).toEqual([3, 1]);
    await page.pass(1);
    expect(count()).toEqual([4, 2]);
  });

  it("draws a second 开机 as a start all through, where a read since the first said off before the platform saw that open", async () => {
    let opened = (): void => {};
    const page = await openedAsleep({ openAnswered: new Promise<void>((done) => { opened = done; }) });
    page.setMe({ ...ME, machine: "off" } as Me);
    const first = page.visit.wake();
    await page.settle();
    expect(drawn(page)).toBe("starting");
    // A return to the tab reads the account inside the open's round trip, before its grant is written: off, which is older than the press.
    page.visit.show();
    await page.settle();
    expect(drawn(page)).toBe("starting");
    const second = page.visit.wake();
    await page.settle();
    expect(drawn(page)).toBe("starting");
    page.setMe({ ...ME, machine: "on" } as Me);
    opened();
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([await first, await second, drawn(page)]).toEqual([true, true, "on"]);
  });

  it("connects again once by itself at a life conflict, saying nothing, and waits for the seller at one that comes back within a minute", async () => {
    const page = await openedAwake();
    const streams = (): number => page.asked.filter((one) => one.startsWith("stream")).length;
    const before = streams();
    await page.end("life_conflict");
    const once = [page.visit.connection, streams() - before];
    await page.pass(60_001);
    await page.end("life_conflict");
    const later = [page.visit.connection, streams() - before];
    await page.pass(59_000);
    await page.end("life_conflict");
    expect([once, later, [page.visit.connection, streams() - before]]).toEqual([["reconnecting", 1], ["reconnecting", 2], ["held", 2]]);
  });

  it("reads the account once at a life conflict held for the seller, and asks no stream", async () => {
    const page = await openedAwake();
    await page.end("life_conflict");
    const before = page.asked.length;
    await page.end("life_conflict");
    await page.pass(60_000);
    expect([page.visit.connection, page.asked.slice(before)]).toEqual(["held", ["me"]]);
  });

  it("sends no close for a computer the account does not say is on", async () => {
    const page = await openedAwake();
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.visit.look();
    await page.visit.sleep();
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.visit.look();
    await page.visit.sleep();
    expect(page.asked.filter((one) => one === "close")).toEqual([]);
  });

  it("reads the account as it sends a close from a page with no stream, where no word is pushed, and draws closing before the close answers", async () => {
    let answer = (): void => {};
    const page = await openedAwake({ silent: true, closing: () => new Promise<void>((resolve) => { answer = resolve; }) });
    await page.end("life_conflict");
    await page.end("life_conflict");
    await page.pass(60_000);
    const before = page.asked.length;
    const press = page.visit.sleep();
    await page.settle();
    expect([page.visit.connection, page.asked.slice(before), drawn(page)]).toEqual(["held", ["close", "me"], "closing"]);
    answer();
    await press;
  });

  it("draws closing in a tab opened while the computer is closing, and listens to nothing", async () => {
    const page = world({ me: { ...ME, machine: "closing" } as Me });
    await page.visit.look();
    expect([drawn(page), page.connections.length]).toEqual(["closing", 0]);
    await page.pass(WAIT_MS);
    expect([drawn(page), page.connections.length]).toEqual(["closing", 0]);
  });

  it("draws a 关机 from the platform's word though the close's own answer is held, and on where the account later says on", async () => {
    let answer = (): void => {};
    const page = await openedAwake({ closing: () => new Promise<void>((resolve) => { answer = resolve; }) });
    page.setMe({ ...ME, machine: "on" } as Me);
    const press = page.visit.sleep();
    await page.settle();
    expect(drawn(page)).toBe("closing");
    await page.pass(WAIT_MS);
    expect(drawn(page)).toBe("on");
    answer();
    await press;
  });

  it("keeps closing through an account read that names no computer: only an answer about the computer changes it", async () => {
    const page = await openedAwake();
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.visit.look();
    expect(drawn(page)).toBe("closing");
    page.setMe(NAMELESS);
    await page.pass(WAIT_MS);
    expect([page.asked.filter((one) => one === "me").length > 2, (page.visit.computer === "closing"), drawn(page)]).toEqual([true, true, "closing"]);
  });

  it("draws closing in a tab that saw the computer starting once the account says closing, though this tab asked nothing", async () => {
    const page = world({ me: { ...ME, machine: "starting" } as Me });
    await page.visit.look();
    await page.end("box_unavailable", 409);
    expect(drawn(page)).toBe("starting");
    page.setMe({ ...ME, machine: "closing" } as Me);
    await page.pass(WAIT_MS);
    await page.pass(WAIT_MS);
    expect([(page.visit.computer === "closing"), page.visit.asked, drawn(page)]).toEqual([true, undefined, "closing"]);
  });

  it("keeps a pressed 关机 closing through an account read that names no computer", async () => {
    let answer = (): void => {};
    const page = await openedAwake({ closing: () => new Promise<void>((resolve) => { answer = resolve; }) });
    page.setMe(NAMELESS);
    const press = page.visit.sleep();
    await page.settle();
    await page.pass(WAIT_MS);
    expect(drawn(page)).toBe("closing");
    answer();
    await press;
    expect(drawn(page)).toBe("closing");
  });

  // Each order below drew another state than the platform's word while the page kept a press of its own.
  it("keeps a pressed 关机 closing when an account read asked before the platform's word answers on after it", async () => {
    let answer = (): void => {};
    const page = await openedAwake({ closing: () => new Promise<void>((resolve) => { answer = resolve; }) });
    page.setMe({ ...ME, machine: "on" } as Me);
    const read = page.slowAccount();
    const look = page.visit.look();
    await page.settle();
    const press = page.visit.sleep();
    await page.settle();
    read();
    await look;
    await page.settle();
    expect(drawn(page)).toBe("closing");
    page.setMe(NAMELESS);
    answer();
    await press;
    expect(drawn(page)).toBe("closing");
  });

  it("draws closing in a tab that pressed nothing at the platform's word, with no read, and takes no word it does not know", async () => {
    const page = await openedAwake();
    const reads = page.asked.filter((one) => one === "me").length;
    await page.hear("machine", { kind: "machine", state: "off" });
    expect(drawn(page)).toBe("on");
    await page.hear("machine", { kind: "machine", state: "closing" });
    expect([drawn(page), page.asked.filter((one) => one === "me").length]).toEqual(["closing", reads]);
    await page.hear("machine", { kind: "machine", state: "on" });
    expect(drawn(page)).toBe("on");
  });

  it("stays on at a press until the platform has taken it", async () => {
    const page = await openedAwake({ silent: true, closing: () => new Promise<void>(() => undefined) });
    void page.visit.sleep();
    await page.settle();
    expect(drawn(page)).toBe("on");
    await page.hear("machine", { kind: "machine", state: "closing" });
    expect(drawn(page)).toBe("closing");
  });

  it("says no switch-off failed of a computer the account says is closing, though the box's reply came back busy", async () => {
    let answer = (): void => {};
    const page = await openedAwake({ closeAnswer: "busy", closing: () => new Promise<void>((resolve) => { answer = resolve; }) });
    page.setMe({ ...ME, machine: "closing" } as Me);
    const press = page.visit.sleep();
    await page.settle();
    answer();
    await press;
    await page.settle();
    expect([page.visit.failed, drawn(page)]).toEqual([undefined, "closing"]);
  });

  it("draws nothing from a passive tab's box saying it closes now: it reads the account, and draws what the account answers", async () => {
    const page = await openedAwake();
    page.setMe({ ...ME, machine: "on" } as Me);
    const answer = page.slowAccount();
    await page.hear("sleep", { kind: "sleep", dueInMs: 0 });
    expect([(page.visit.computer === "closing"), drawn(page)]).toEqual([false, "on"]);
    answer();
    await page.settle();
    expect([(page.visit.computer === "closing"), drawn(page)]).toEqual([false, "on"]);
  });
});

describe("pi's record of a message that lands before the answer to its send", () => {
  const gate = (): { readonly wait: Promise<void>; readonly open: () => void } => { let open!: () => void; const wait = new Promise<void>((resolve) => { open = resolve; }); return { wait, open }; };
  type Page = ReturnType<typeof world>;
  const record = (page: Page, seq: number, content: string, timestamp: number) => page.hear("entry", entry(seq, { form: "message", role: "user", content, timestamp }));
  const turn = (page: Page, running: boolean) => page.hear("turn", { kind: "turn", running });
  const rows = (page: Page): readonly string[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && !item.text.startsWith("question ") ? [`${item.text}${item.pending ? " (waits)" : ""}`] : []));
  /** The page's next prompt is answered only once the gate opens. */
  const late = () => {
    const answer = gate();
    let armed = true;
    return { answer, hold: (type: string): Promise<void> | undefined => { if (type !== "prompt" || !armed) return undefined; armed = false; return answer.wait; } };
  };
  /** A first Stop, to its end: what the page sends and what the box sends on, pi's queue holding `queued`. */
  const stops = async (page: Page, queued: readonly string[] = []): Promise<readonly string[]> => {
    page.piHolds(queued);
    const from = page.asked.length;
    await page.visit.stop();
    await page.pass(10);
    return page.asked.slice(from).filter((line) => /^(prompt|steer|abort|cx_stop|sent on)/.test(line));
  };

  it("is one row with it, and a Stop in a later message's turn sends neither again", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    void page.visit.send("A");
    await page.settle();
    await turn(page, true);
    await record(page, 81, "A", 1_005);
    answer.open();
    await page.settle();
    expect(rows(page)).toEqual(["A"]);
    await turn(page, false);
    await page.pass(60_000);
    void page.visit.send("Q");
    await page.settle();
    await turn(page, true);
    await record(page, 83, "Q", 61_005);
    expect([await stops(page), rows(page)]).toEqual([["cx_stop"], ["A", "Q"]]);
  });

  it("is one row with it where it was typed with a slash and pi records the skill's words, and a Stop sends neither again", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    void page.visit.send("/skill:a b");
    await page.settle();
    await turn(page, true);
    await record(page, 81, "the skill's own words", 1_005);
    answer.open();
    await page.settle();
    expect(rows(page)).toEqual(["the skill's own words"]);
    expect([await stops(page), rows(page)]).toEqual([["cx_stop"], ["the skill's own words"]]);
  });

  it("is not sent again by a Stop in its own turn", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    void page.visit.send("A");
    await page.settle();
    await turn(page, true);
    await record(page, 81, "A", 1_005);
    answer.open();
    await page.settle();
    expect([await stops(page), rows(page)]).toEqual([["cx_stop"], ["A"]]);
  });

  it("is one row where the platform opened the computer for it and answers after the record", async () => {
    const { answer, hold } = late();
    const page = await openedAsleep({ hold });
    await page.pass(1_000);
    void page.visit.send("A");
    await page.settle();
    void page.visit.wake();
    await page.settle();
    await page.pass(1_000);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await turn(page, true);
    await record(page, 81, "A", 2_500);
    answer.open();
    await page.settle();
    await page.pass(10);
    expect([rows(page), await stops(page)]).toEqual([["A"], ["cx_stop"]]);
  });

  it.each([["before", 0], ["after", 1]])("is not sent again by a Stop between its record and its answer, on the platform's road, pressed %s the turn's end", async (_when, over) => {
    const { answer, hold } = late();
    const page = await openedAsleep({ hold });
    await page.pass(1_000);
    void page.visit.send("A");
    await page.settle();
    void page.visit.wake();
    await page.settle();
    await page.pass(1_000);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await turn(page, true);
    await record(page, 81, "A", 2_500);
    if (over === 1) await turn(page, false);
    const sentAgain = await stops(page);
    const from = page.asked.length;
    answer.open();
    await page.settle();
    await page.pass(6_000);
    expect([sentAgain, page.asked.slice(from).filter((line) => /^(prompt|steer)/.test(line)), page.delivered, page.given, rows(page)]).toEqual([["cx_stop"], [], ["A"], [], ["A"]]);
  });

  it("takes no same words recorded before the platform kept it, as a page loaded since has them", async () => {
    const page = await openedAwake();
    await page.pass(1_000);
    await record(page, 81, "yes", 990);
    page.keepNext();
    await page.visit.send("yes");
    expect(rows(page)).toEqual(["yes", "yes (waits)"]);
  });

  it("is one row where the answer says the platform keeps it, so the next message's record is the next message's, and a Stop sends that one no second time", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    page.keepNext();
    void page.visit.send("B");
    await page.settle();
    await turn(page, true);
    await record(page, 81, "B", 1_005);
    answer.open();
    await page.settle();
    expect(rows(page)).toEqual(["B"]);
    // The platform's list, read before its row was told, still names it: it is drawn no second time.
    await page.visit.look();
    expect(rows(page)).toEqual(["B"]);
    page.boxTook();
    await turn(page, false);
    await page.pass(3_000);
    void page.visit.send("Q");
    await page.settle();
    await turn(page, true);
    await record(page, 82, "Q", 4_005);
    expect([rows(page), await stops(page)]).toEqual([["B", "Q"], ["cx_stop"]]);
  });

  it("is given back by no second Stop where the platform keeps it and still lists it: pi has it", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    page.keepNext();
    void page.visit.send("B");
    await page.settle();
    await turn(page, true);
    await record(page, 81, "B", 1_005);
    answer.open();
    await page.settle();
    const stopping = [page.visit.stop(), page.visit.stop()];
    await page.settle();
    await turn(page, false);
    await Promise.all(stopping);
    await page.pass(10);
    expect([page.given, rows(page)]).toEqual([[], ["B"]]);
  });

  it("is one row under a seller's clock ahead of the platform's and the box's, where the platform keeps it", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    page.clockAhead(60_000);
    page.keepNext();
    void page.visit.send("B");
    await page.settle();
    await record(page, 81, "B", 5_000);
    answer.open();
    await page.settle();
    expect(rows(page)).toEqual(["B"]);
  });

  it("takes neither the same words recorded before the send nor another tab's other words recorded under it", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    await turn(page, true);
    await record(page, 81, "yes", 990);
    void page.visit.send("yes");
    await page.settle();
    await record(page, 82, "theirs", 1_005);
    answer.open();
    await page.settle();
    expect(rows(page)).toEqual(["yes", "theirs", "yes (waits)"]);
  });

  it.each([["after", false], ["before", true]])("gives a record one message: the same words sent again in the same instant wait, the first's record landing %s its answer", async (_when, early) => {
    const { answer, hold } = late();
    const page = await openedAwake(early ? { hold } : {});
    await page.pass(1_000);
    await turn(page, true);
    void page.visit.send("yes");
    await page.settle();
    await record(page, 81, "yes", 1_000);
    answer.open();
    await page.settle();
    void page.visit.send("yes");
    await page.settle();
    expect(rows(page)).toEqual(["yes", "yes (waits)"]);
  });

  it("takes another tab's same words recorded under the send for its own: one row until pi records this one, which the page does not send again at a Stop: the box sends it on from pi's queue", async () => {
    const { answer, hold } = late();
    const page = await openedAwake({ hold });
    await page.pass(1_000);
    await turn(page, true);
    void page.visit.send("yes");
    await page.settle();
    await record(page, 81, "yes", 1_005);
    answer.open();
    await page.settle();
    expect([rows(page), await stops(page, ["yes"])]).toEqual([["yes"], ["cx_stop", "sent on yes"]]);
    await record(page, 82, "yes", 1_010);
    expect(rows(page)).toEqual(["yes", "yes"]);
  });

  it("sends no message again itself and draws none twice in 300 orders of sends, records and answers, and a Stop loses no unread one", async () => {
    const wrong: string[] = [];
    for (let seed = 1; seed <= 300; seed++) {
      let state = seed * 7_919;
      const pick = (below: number): number => { state = (state * 1_103_515_245 + 12_345) & 0x7fffffff; return Math.floor((state / 0x80000000) * below); };
      const answers: { readonly wait: Promise<void>; readonly open: () => void }[] = [];
      let stopping = false;
      const page = await openedAwake({ hold: (type) => { if (type !== "prompt" || stopping) return undefined; const answer = gate(); answers.push(answer); return answer.wait; } });
      await page.pass(1_000);
      const count = 2 + pick(3);
      const read: string[] = [];
      for (let n = 0; n < count; n++) {
        const message = `m${n}`;
        const last = n === count - 1;
        const takes = !last || pick(2) === 0;
        const kept = takes && pick(4) === 0;
        if (kept) page.keepNext();
        void page.visit.send(message);
        await page.settle();
        await turn(page, true);
        const records = async (): Promise<void> => { if (takes) { read.push(message); await record(page, 81 + n, message, 2_000 + n * 1_000); } };
        if (pick(3) === 0) { await records(); answers.at(-1)!.open(); await page.settle(); } else { answers.at(-1)!.open(); await page.settle(); await records(); }
        page.boxTook();
        if (!last) await turn(page, false);
        await page.pass(100);
      }
      const all = Array.from({ length: count }, (_, n) => `m${n}`);
      const unread = all.filter((message) => !read.includes(message));
      const drawn = rows(page).map((row) => row.replace(" (waits)", ""));
      stopping = true;
      const again = (await stops(page, unread)).filter((line) => /^(prompt|steer) /.test(line));
      const waiting = rows(page).filter((row) => row.endsWith(" (waits)")).map((row) => row.replace(" (waits)", ""));
      if (JSON.stringify([drawn, again, waiting]) !== JSON.stringify([all, [], unread])) wrong.push(`${seed}: ${drawn.join(" ")} | ${again.join(" ")} | waiting ${waiting.join(" ")} | unread ${unread.join(" ")}`);
    }
    expect(wrong).toEqual([]);
  }, 30_000);
});

describe("a message the platform keeps has an opening under way, or it is back in the box", () => {
  const FAILED: Opened = { kind: "failed", step: "box", status: 503, reason: "indeterminate" };
  const drawnWaiting = (page: { readonly visit: Visit }): readonly string[] => page.visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending ? [item.text] : []));
  const takeBacks = (page: { readonly asked: readonly string[] }): number => page.asked.filter((one) => one.startsWith("take back")).length;
  /** A page whose message the platform kept when its open failed: the account lists it, the computer off. */
  const keptAsleep = async (options: Parameters<typeof world>[0] = {}) => {
    const page = await openedAsleep({ keeps: true, opens: [FAILED], ...options });
    void page.visit.send("hello");
    await page.settle();
    page.setMe({ ...ME, machine: "off", held: [...page.row()] } as Me);
    return page;
  };

  it("waits drawn while younger than a start's bound, then goes back into the box, taken out of the platform first", async () => {
    const page = await keptAsleep();
    await page.pass(OPEN_BOUND_MS - WAIT_MS);
    expect([drawnWaiting(page), page.given, takeBacks(page)]).toEqual([["hello"], [], 0]);
    await page.pass(2 * WAIT_MS);
    expect([page.given, page.whys, page.taken, page.row(), drawnWaiting(page), takeBacks(page)]).toEqual([["hello"], [undefined], [], [], [], 1]);
  });

  it("goes back when the platform's answer that it kept it lands after the start's deadline", async () => {
    const answer = Promise.withResolvers<void>();
    const page = await keptAsleep({ openAnswered: answer.promise });
    await page.pass(OPEN_BOUND_MS);
    answer.resolve();
    await page.settle();
    page.setMe({ ...ME, machine: "off", held: [...page.row()] } as Me);
    await page.pass(WAIT_MS);
    expect([page.given, page.row(), drawnWaiting(page)]).toEqual([["hello"], [], []]);
  });

  it("goes back, with no open asked, on a page that reads it with the computer off once it is older than a start's bound", async () => {
    const page = world({ me: { ...ME, machine: "off", held: [{ id: "00000000000000d1", message: "kept for the box", at: 0 }] } as Me });
    await page.visit.look();
    await page.settle();
    expect([page.given, drawnWaiting(page)]).toEqual([[], ["kept for the box"]]);
    await page.pass(OPEN_BOUND_MS + WAIT_MS);
    expect([page.asked.includes("open"), page.given, page.row()]).toEqual([false, ["kept for the box"], []]);
  });

  it("puts the words in the box once where a read asked after the take-back lists it no more, before the platform's slow answer of given back", async () => {
    const answer = Promise.withResolvers<void>();
    let slow = false;
    const page = await keptAsleep({ hold: (type) => (type === "take back" && slow ? answer.promise : undefined) });
    slow = true;
    await page.pass(OPEN_BOUND_MS + WAIT_MS);
    expect([takeBacks(page), page.row(), page.given]).toEqual([1, [], []]);
    page.setMe({ ...ME, machine: "off", held: [] } as Me);
    await page.pass(WAIT_MS);
    expect([page.given, drawnWaiting(page)]).toEqual([["hello"], []]);
    answer.resolve();
    await page.pass(WAIT_MS);
    expect([page.given, drawnWaiting(page)]).toEqual([["hello"], []]);
  });

  it("leaves the message the platform's where its take-back fails before the row is touched, and asks again at the next read that lists it", async () => {
    const second = Promise.withResolvers<void>();
    let asks = 0;
    const page = await keptAsleep({ hold: (type) => (type === "take back" && ++asks === 1 ? second.promise : undefined) });
    page.loseTakeBack("kept");
    await page.pass(OPEN_BOUND_MS + 2 * WAIT_MS);
    // The first ask failed with the row whole; the second, asked at a read that still listed it, has taken it out and not answered.
    expect([page.given, drawnWaiting(page), takeBacks(page)]).toEqual([[], ["hello"], 2]);
    second.resolve();
    await page.settle();
    expect([page.given, drawnWaiting(page), page.row()]).toEqual([["hello"], [], []]);
  });

  it("settles nothing from an account read whose held list the platform could not read, and asks the message out at the next read that lists it", async () => {
    const page = await keptAsleep();
    page.loseTakeBack("kept");
    await page.pass(OPEN_BOUND_MS - WAIT_MS);
    while (takeBacks(page) === 0) await page.pass(WAIT_MS);
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(WAIT_MS);
    expect([page.given, drawnWaiting(page), page.row().length, takeBacks(page)]).toEqual([[], ["hello"], 1, 1]);
    page.setMe({ ...ME, machine: "off", held: [...page.row()] } as Me);
    await page.pass(WAIT_MS);
    expect([page.given, drawnWaiting(page), page.row(), takeBacks(page)]).toEqual([["hello"], [], [], 2]);
  });

  it("puts the words in the box at the next read that lists the message no more where the answer is lost after the row was taken out", async () => {
    const page = await keptAsleep();
    page.loseTakeBack("out");
    await page.pass(OPEN_BOUND_MS + WAIT_MS);
    expect([page.given, drawnWaiting(page), page.row()]).toEqual([[], ["hello"], []]);
    page.setMe({ ...ME, machine: "off", held: [] } as Me);
    await page.pass(WAIT_MS);
    await page.pass(WAIT_MS);
    expect([page.given, drawnWaiting(page)]).toEqual([["hello"], []]);
  });

  it("stays in the chat, and nothing comes back, where pi's record of it lands before the platform answers that it was taken", async () => {
    const answer = Promise.withResolvers<void>();
    let slow = false;
    const page = await keptAsleep({ hold: (type) => (type === "take back" && slow ? answer.promise : undefined) });
    slow = true;
    const [kept] = page.row();
    page.boxTook();
    page.setMe({ ...ME, machine: "off", held: [kept!] } as Me);
    await page.pass(OPEN_BOUND_MS + WAIT_MS);
    expect(takeBacks(page)).toBe(1);
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "hello", timestamp: 5 }));
    answer.resolve();
    page.setMe({ ...ME, machine: "off", held: [] } as Me);
    await page.pass(WAIT_MS);
    expect([page.given, page.visit.stream.items.filter((item) => item.kind === "user" && item.text === "hello").map((item) => item.kind === "user" && item.pending)]).toEqual([[], [false]]);
  });

  it("goes back into the box at the seller's 关机, taken out of the platform before the close", async () => {
    const page = await openedAwake();
    page.keepNext();
    await page.visit.send("behind the plugins");
    await page.settle();
    expect(await page.visit.sleep()).toBe(true);
    expect([page.given, page.row(), drawnWaiting(page)]).toEqual([["behind the plugins"], [], []]);
    expect(page.asked.indexOf("close")).toBeGreaterThan(page.asked.findIndex((one) => one.startsWith("take back")));
  });

  it("opens nothing after the seller's 关机 whose take-back failed: the message goes back once it is older than a start's bound", async () => {
    const page = await openedAwake();
    page.keepNext();
    await page.visit.send("behind the plugins");
    await page.settle();
    const [kept] = page.row();
    page.loseTakeBack("kept");
    expect(await page.visit.sleep()).toBe(true);
    page.setMe({ ...ME, machine: "off", held: [kept!] } as Me);
    await page.pass(WAIT_MS);
    expect([page.asked.includes("open"), page.given, drawnWaiting(page)]).toEqual([false, [], ["behind the plugins"]]);
    await page.pass(OPEN_BOUND_MS);
    expect([page.asked.includes("open"), page.given, page.row()]).toEqual([false, ["behind the plugins"], []]);
  });

  it("waits drawn behind the plugins' changes of a box that is on, however long they take", async () => {
    const page = await openedAwake();
    page.keepNext();
    await page.visit.send("behind the plugins");
    await page.pass(2 * OPEN_BOUND_MS);
    expect([page.given, drawnWaiting(page), takeBacks(page)]).toEqual([[], ["behind the plugins"], 0]);
  });
});

describe("a start that is refused for as long as it lasts ends drawn failed, whoever asked for it", () => {
  const BUSY: Opened = { kind: "refused", reason: "lease_held" };
  const UNHEARD = { kind: "failed", step: "box", status: 504, reason: "no_life" };
  const opens = (page: { readonly asked: readonly string[] }): number => page.asked.filter((one) => one === "open").length;
  const drawn = (page: { readonly visit: Visit }) => [page.visit.computer, page.visit.blocked, page.visit.atWork];
  /** A page whose message the platform tries for `tries` milliseconds and then keeps, the account saying off all the while; `then` answers the page's own asks. */
  const refusedFor = async (tries: number, first: Opened, then: readonly Opened[]) => {
    const answer = Promise.withResolvers<void>();
    const page = await openedAsleep({ keeps: true, openAnswered: answer.promise, opens: [first, ...then] });
    page.setMe({ ...ME, machine: "off" } as Me);
    void page.visit.send("hello");
    await page.settle();
    page.setMe({ ...ME, machine: "off", held: [...page.row()] } as Me);
    await page.pass(tries);
    return { page, kept: async () => { answer.resolve(); await page.settle(); } };
  };

  it("by a message: drawn starting while the platform tries and past its last try, then failed at the start's bound, its words back in the box once", async () => {
    const { page, kept } = await refusedFor(WAIT_MS + 1_000, BUSY, Array.from({ length: 200 }, () => BUSY));
    // The account's first off, read while the platform asks for the message, is older than the start and moves nothing.
    expect([...drawn(page), opens(page)]).toEqual(["starting", undefined, true, 0]);
    await page.pass(119_000 - WAIT_MS - 1_000);
    const streams = page.asked.filter((one) => one.startsWith("stream")).length;
    await kept();
    expect([...drawn(page), opens(page)]).toEqual(["starting", undefined, true, 1]);
    // That the platform keeps the message does not say the computer is open: nothing is listened to yet.
    expect(page.asked.filter((one) => one.startsWith("stream"))).toHaveLength(streams);
    await page.pass(OPEN_BOUND_MS - 119_000 - 1);
    expect([...drawn(page), page.given]).toEqual(["starting", undefined, true, []]);
    await page.pass(1);
    expect([...drawn(page), page.given, page.row()]).toEqual(["off", UNHEARD, false, ["hello"], []]);
    const asked = opens(page);
    await page.pass(OPEN_BOUND_MS);
    expect([opens(page), page.given, page.visit.blocked]).toEqual([asked, ["hello"], UNHEARD]);
  });

  it("by a message to a computer the page last read as on: the off read meanwhile ends no start, and the end is the same", async () => {
    const answer = Promise.withResolvers<void>();
    const page = await openedAsleep({ me: { ...ME, machine: "on" } as Me, keeps: true, openAnswered: answer.promise, opens: Array.from({ length: 200 }, () => BUSY) });
    void page.visit.send("hello");
    await page.settle();
    page.setMe({ ...ME, machine: "off", held: [...page.row()] } as Me);
    await page.pass(119_000);
    answer.resolve();
    await page.pass(OPEN_BOUND_MS - 119_000);
    expect([...drawn(page), page.given]).toEqual(["off", UNHEARD, false, ["hello"]]);
  });

  it("by the button: the same end at the same bound", async () => {
    const page = await openedAsleep({ opens: Array.from({ length: 200 }, () => BUSY) });
    page.setMe({ ...ME, machine: "off" } as Me);
    void page.visit.wake();
    await page.pass(OPEN_BOUND_MS - 1);
    expect(drawn(page)).toEqual(["starting", undefined, false]);
    await page.pass(1);
    expect(drawn(page)).toEqual(["off", UNHEARD, false]);
  });

  it("a refusal that ends in time goes through: the message is sent once and nothing is drawn failed", async () => {
    const { page, kept } = await refusedFor(119_000, BUSY, [BUSY, BUSY, { kind: "open" }]);
    await kept();
    await page.pass(OPEN_RETRIES[0] + OPEN_RETRIES[1]);
    page.boxTook();
    page.setMe({ ...ME, machine: "on", held: [] } as Me);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.hear("entry", entry(81, { form: "message", role: "user", content: "hello", timestamp: 5 }));
    await page.pass(OPEN_BOUND_MS);
    expect([page.visit.computer, page.visit.blocked, opens(page), page.given]).toEqual(["on", undefined, 3, []]);
    expect(page.asked.filter((one) => one.startsWith("prompt"))).toEqual(["prompt hello steer"]);
    expect(page.visit.stream.items.filter((item) => item.kind === "user" && item.text === "hello")).toHaveLength(1);
  });

  it("a start that failed on the way and fails again is drawn failed at once, its words back in the box", async () => {
    const failed: Opened = { kind: "failed", step: "box", status: 503, reason: "indeterminate" };
    const { page, kept } = await refusedFor(1_000, failed, [failed]);
    await kept();
    expect([...drawn(page), opens(page), page.given, page.row()]).toEqual(["off", failed, false, 1, ["hello"], []]);
  });

  /** The platform's tries as the account tells them: starting while one runs, off in the wait before the next. `good` is the try that opens the computer. */
  const tried = async (road: "message" | "button", from: "off" | "closing" | "on", good: number | undefined) => {
    const TRY_MS = 1_100, TRIES = 25, CLOSED_MS = 5_000;
    const answer = Promise.withResolvers<void>();
    const page = await openedAsleep({ ...(from === "on" ? { me: { ...ME, machine: "on" } as Me } : {}), keeps: true, openAnswered: answer.promise, opens: [good === undefined ? BUSY : { kind: "open" }] });
    if (from === "closing") page.visit.heardAccount({ ...ME, machine: "closing" } as Me, page.visit.asking());
    let clock = 0, under: { readonly at: number; readonly done: (opened: Opened) => void } | undefined, asks = 0;
    page.visit.ports.backend.open = () => new Promise<Opened>((done) => { asks++; under = { at: clock, done }; });
    const starts = Array.from({ length: TRIES }, (_, n) => Array.from({ length: n }, (__, k) => TRY_MS + OPEN_RETRIES[Math.min(k, OPEN_RETRIES.length - 1)]!).reduce((sum, ms) => sum + ms, 0));
    const over = starts[(good ?? TRIES) - 1]! + TRY_MS;
    const seen: unknown[] = [];
    if (road === "message") void page.visit.send("hello"); else void page.visit.wake();
    let on = false, answered = false, lives = false;
    for (; clock < OPEN_BOUND_MS + WAIT_MS; clock += 100) {
      if (under !== undefined && clock >= under.at + TRY_MS) { const { done } = under; under = undefined; on ||= road === "button" && asks === good; done(on ? { kind: "open" } : BUSY); }
      if (road === "message" && !answered && clock >= over) { answered = true; on = good !== undefined; if (on) page.boxTook(); answer.resolve(); }
      const trying = under !== undefined || (road === "message" && !answered && starts.some((at) => clock >= at && clock < at + TRY_MS));
      page.setMe({ ...ME, machine: on ? "on" : clock < CLOSED_MS && from === "closing" ? "closing" : trying ? "starting" : "off", held: [...page.row()] } as Me);
      await page.settle();
      if (on && !lives && page.visit.link === "opened") { lives = true; await page.hear("life", { kind: "life", epoch: EPOCH }); }
      await page.pass(100);
      const now = `${page.visit.computer}${page.visit.blocked === undefined ? "" : " failed"}`;
      if (seen.at(-1) !== now) seen.push(now);
    }
    return { seen, given: page.given };
  };
  for (const road of ["message", "button"] as const) for (const from of ["off", "closing", "on"] as const) {
    const before = from === "off" ? [] : [from];
    it(`by a ${road}, the computer read ${from}: starting without a break while the account says starting and off by turns, until it is on at the ninth try`, async () => {
      expect(await tried(road, from, 9)).toEqual({ seen: [...before, "starting", "on"], given: [] });
    });
    it(`by a ${road}, the computer read ${from}: the same where no try opens it, until the start's bound ends it failed`, async () => {
      expect(await tried(road, from, undefined)).toEqual({ seen: [...before, "starting", "off failed"], given: road === "message" ? ["hello"] : [] });
    });
  }

  it("a switch-off from elsewhere under a message's start is no failure", async () => {
    const { page } = await refusedFor(1_000, BUSY, []);
    for (const machine of ["starting", "closing", "off"] as const) {
      page.setMe({ ...ME, machine, held: [...page.row()] } as Me);
      await page.pass(WAIT_MS);
    }
    expect([page.visit.computer, page.visit.blocked]).toEqual(["off", undefined]);
  });
});

describe("a computer that answered an open is not asked open again by that press", () => {
  const LOST: Opened = { kind: "failed", step: "session", status: undefined, reason: undefined };
  const UNSAID: Opened = { kind: "failed", step: "session", status: 503, reason: "management_unavailable" };
  /** A page whose open is the platform's two asks, each answered by the test: the computer, then the session. */
  const pressed = async () => {
    const page = await openedAsleep();
    page.setMe({ ...ME, machine: "off" } as Me);
    const boxes: PromiseWithResolvers<Opened | undefined>[] = [];
    const sessions: PromiseWithResolvers<Opened>[] = [];
    (page.visit.ports.backend as { open: Backend["open"] }).open = async (_carrying, computer) => {
      if (computer?.on !== true) {
        const box = Promise.withResolvers<Opened | undefined>();
        boxes.push(box);
        const said = await box.promise;
        if (said !== undefined) return said;
        computer?.came();
      }
      const session = Promise.withResolvers<Opened>();
      sessions.push(session);
      return session.promise;
    };
    void page.visit.wake();
    await page.settle();
    page.setMe({ ...ME, machine: "starting" } as Me);
    return { page, boxes, sessions };
  };
  const reads = async (page: Awaited<ReturnType<typeof openedAsleep>>, machine: "on" | "closing" | "off"): Promise<void> => { page.setMe({ ...ME, machine } as Me); await page.pass(WAIT_MS); };

  it.each([300, 2_000])("switched off elsewhere %i ms after the answer, its session answered 503: off, nothing asked again and no failure drawn", async (after) => {
    const { page, boxes, sessions } = await pressed();
    boxes[0]!.resolve(undefined);
    await page.settle();
    // The account's on, read while the session is still asked, is no answer lost.
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.pass(after);
    page.setMe({ ...ME, machine: "closing" } as Me);
    sessions[0]!.resolve(UNSAID);
    await page.settle();
    await page.end("box_unavailable", 409);
    expect([page.visit.computer, page.visit.blocked]).toEqual(["closing", undefined]);
    await reads(page, "off");
    await page.pass(2 * OPEN_BOUND_MS);
    expect([page.visit.computer, page.visit.blocked, page.visit.failed, boxes.length]).toEqual(["off", undefined, undefined, 1]);
    // A message sent after it is the seller's newer word: it opens the computer, once.
    void page.visit.send("later");
    await page.settle();
    await page.pass(LIFE_WAIT_MS);
    page.setMe({ ...ME, machine: "on" } as Me);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    await page.pass(2 * WAIT_MS);
    expect([page.visit.computer, page.asked.filter((one) => one === "platform open").length, boxes.length]).toEqual(["on", 1, 1]);
  });

  it("on, read by the account while the session is asked, asks nothing again", async () => {
    const { page, boxes, sessions } = await pressed();
    boxes[0]!.resolve(undefined);
    await reads(page, "on");
    await page.pass(WAIT_MS);
    expect([boxes.length, sessions.length, page.visit.computer]).toEqual([1, 1, "on"]);
    sessions[0]!.resolve({ kind: "open" });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.link, page.visit.blocked]).toEqual(["awake", undefined]);
  });

  it("a session whose answer was lost is asked again, the computer not; switched off meanwhile, neither", async () => {
    const { page, boxes, sessions } = await pressed();
    boxes[0]!.resolve(undefined);
    await page.settle();
    sessions[0]!.resolve(LOST);
    page.setMe({ ...ME, machine: "on" } as Me);
    for (let second = 0; second < 3; second++) await page.pass(1_000);
    expect([boxes.length, sessions.length]).toEqual([1, 2]);
    sessions[1]!.resolve(LOST);
    await page.settle();
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.pass(WAIT_MS);
    const asked = sessions.length;
    for (const one of sessions) one.resolve(LOST);
    await page.pass(OPEN_BOUND_MS);
    expect([boxes.length, sessions.length, page.visit.computer, page.visit.blocked]).toEqual([1, asked, "off", undefined]);
  });

  it.each([[502, "box_unreachable"], [401, "signed_out"]])("a session the platform lost the reply of, answered %i %s, is asked again, the computer not", async (status, reason) => {
    const { page, boxes, sessions } = await pressed();
    boxes[0]!.resolve(undefined);
    await page.settle();
    sessions[0]!.resolve({ kind: "failed", step: "session", status, reason });
    page.setMe({ ...ME, machine: "on" } as Me);
    for (let second = 0; second < 3; second++) await page.pass(1_000);
    expect([boxes.length, sessions.length]).toEqual([1, 2]);
  });

  it("switched off before its life is heard, and pressed on at once: the computer is asked again", async () => {
    const { page, boxes, sessions } = await pressed();
    boxes[0]!.resolve(undefined);
    await page.settle();
    sessions[0]!.resolve({ kind: "open" });
    await page.settle();
    page.setMe({ ...ME, machine: "off" } as Me);
    await page.end("box_unavailable", 409);
    await page.settle();
    expect(page.visit.computer).toBe("off");
    void page.visit.wake();
    await page.settle();
    expect([boxes.length, page.visit.computer]).toEqual([2, "starting"]);
  });

  it("a message the platform keeps though it opened the computer asks no open: switched off elsewhere, it stays off", async () => {
    const page = await openedAsleep();
    page.setMe({ ...ME, machine: "off" } as Me);
    const answer = Promise.withResolvers<void>();
    const held = { id: "00000000000000e1", message: "hello", at: 0 };
    const backend = page.visit.ports.backend as { command: unknown; takeBack: Backend["takeBack"] };
    backend.command = async () => { await answer.promise; return { held, opened: true }; };
    backend.takeBack = async () => "back";
    void page.visit.send("hello");
    await page.pass(2_000);
    answer.resolve();
    await page.settle();
    page.setMe({ ...ME, machine: "off", held: [held] } as Me);
    await page.end("box_unavailable", 409);
    await page.pass(2 * OPEN_BOUND_MS);
    expect([page.visit.computer, page.visit.blocked, page.asked.includes("open"), page.given]).toEqual(["off", undefined, false, ["hello"]]);
  });

  it("an open asked while a run is still heard leaves that stream alone", async () => {
    const page = await openedAwake();
    await page.hear("turn", { kind: "turn", running: true });
    page.visit.notThere(page.visit.found);
    const session = Promise.withResolvers<Opened>();
    (page.visit.ports.backend as { open: Backend["open"] }).open = (_carrying, computer) => { computer?.came(); return session.promise; };
    const streams = page.asked.filter((one) => one.startsWith("stream")).length;
    void page.visit.wake();
    await page.settle();
    expect(page.visit.link).toBe("awake");
    session.resolve({ kind: "open" });
    await page.settle();
    expect([page.visit.awake, page.asked.filter((one) => one.startsWith("stream")).length]).toEqual([true, streams]);
  });

  it("an open whose answer was lost is asked again, and comes on", async () => {
    const { page, boxes, sessions } = await pressed();
    await reads(page, "on");
    expect(boxes).toHaveLength(2);
    boxes[1]!.resolve(undefined);
    await page.settle();
    sessions[0]!.resolve({ kind: "open" });
    await page.settle();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.link, page.visit.computer, boxes.length]).toEqual(["awake", "on", 2]);
  });
});

describe("fitsOneCommand", () => {
  // The body the platform reads for a message: its page's name and the two ids at the lengths the page gives them, around the words.
  const room = 900_000 - new TextEncoder().encode(JSON.stringify({ client_id: `web-${"0".repeat(36)}`, command: { type: "prompt", message: "", streamingBehavior: "steer", messageId: "0".repeat(16) }, hold_id: "0".repeat(16) })).length;

  it("holds a message whose whole command is 900,000 bytes, and not one of 900,001", () => {
    expect([fitsOneCommand("a".repeat(room)), fitsOneCommand("a".repeat(room + 1))]).toEqual([true, false]);
  });

  it("counts a character by its bytes in UTF-8, and a tab or a line end by what JSON makes of it", () => {
    for (const [one, bytes] of [["表", 3], ["\t", 2], ["\n", 2], ["\"", 2]] as const) {
      const most = Math.floor(room / bytes);
      expect([fitsOneCommand(one.repeat(most)), fitsOneCommand(one.repeat(most + 1))], one).toEqual([true, false]);
    }
  });
});

describe("a computer whose pi did not start for a plugin", () => {
  const unloaded = { path: "/tenant/cx-hello/extensions/say-hello.ts", words: "broken on purpose" };
  const DEAD: Opened = { kind: "failed", step: "session", status: 500, reason: "session process exited during start (code 1)", unloaded };
  const kept = { id: "00000000000000d1", message: "What needs me today?", at: 0 };
  const waiting = async (opens: readonly Opened[]) => {
    const page = world({ me: { ...ME, machine: "on", held: [kept] } as Me, opens });
    const { backend } = page.visit.ports;
    const { open } = backend;
    // The computer answers before its session does.
    (backend as { open: Backend["open"] }).open = async (carrying, computer) => { computer?.came(); return open(carrying, computer); };
    await page.visit.look();
    return page;
  };

  it("is asked why by a page loaded with a message that waits, once, and is not drawn at work until pi is heard", async () => {
    const page = await waiting([DEAD]);
    expect([page.asked.includes("open"), page.visit.atWork, page.visit.unloaded]).toEqual([false, true, undefined]);
    for (let second = 0; second < 40; second++) await page.pass(1_000);
    expect([page.asked.filter((one) => one === "open").length, page.visit.atWork, page.visit.unloaded]).toEqual([1, false, unloaded]);
    expect(lineOf({ stream: page.visit.stream, atWork: page.visit.atWork, starting: false, on: true })).toBeUndefined();
    await page.hear("life", { kind: "life", epoch: EPOCH });
    expect([page.visit.atWork, page.visit.unloaded]).toEqual([true, undefined]);
  });

  it("is said no more once the computer is off", async () => {
    const page = await waiting([DEAD]);
    for (let second = 0; second < 15; second++) await page.pass(1_000);
    expect(page.visit.unloaded).toEqual(unloaded);
    page.setMe({ ...ME, machine: "off", held: [kept] } as Me);
    await page.end("box_unavailable", 409);
    expect(page.visit.unloaded).toBeUndefined();
  });

  it("asks nothing of a computer whose pi is heard, though a message waits on it", async () => {
    const page = await waiting([]);
    await page.hear("life", { kind: "life", epoch: EPOCH });
    for (let second = 0; second < 30; second++) await page.pass(1_000);
    expect(page.asked).not.toContain("open");
  });
});
