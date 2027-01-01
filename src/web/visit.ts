import { isMember, Refused, Unanswered, Unopened, type Backend, type HeldMessage, type Me, type Opened, type Size, type Unloaded } from "./backend.js";
import { takesMessages, type Blocked, type Computer, type Link } from "./box-state.js";
import { afterEnd, readAgain, type Next } from "./reconnect.js";
import { answering, answeredAsk, anothers, closed, CX_SAYS, cxSays, EMPTY, earlier, landedFirst, letGo, NEWEST, NOTICE_MS, ownAgain, placeWord, readCxSays, readPlace, reconnected, reduce, sent, stamped, unanswered, waitingIn, waitsForBox, withdrawn, working, type Item, type StreamEvent, type StreamState } from "./stream-model.js";
import { MAX_COMMAND_BYTES, MESSAGE_ID, QUEUE_STOP, QUEUE_TAKE_BACK, readWaiting } from "../shared/waiting.js";
import { DIALOG_ANSWER, isOptionCard, type Dialog, type DialogAnswer } from "../shared/dialog.js";
import { MODEL_GONE } from "../shared/model-gone.js";
import { readBoardSaid, type BoardSaid } from "../shared/board.js";

/** A disagreement of the store and the box that comes back within this long of the page's own try is left to the person. */
const MENDED_MS = 60_000;

/** `idle` holds no stream — the box asleep, or the stream let go until an open answers; `held` waits for the person after the store and the box disagreed. */
export type Connection = "idle" | "open" | "reconnecting" | "held";

/** What the person asked of the box from cx's card, until it answers. */
export type Asked = "compact" | "close" | "restart";

export type VisitPorts = {
  readonly backend: Pick<Backend, "open" | "close" | "restart" | "stream" | "command" | "history" | "takeBack">;
  /** Reads the account, `/me`; undefined when the platform could not be reached. A lapsed session is renewed from its 401. */
  readonly account: () => Promise<Me | undefined>;
  /** Reads what the page shows beside the account — sources, models, keys, the card's choices — and draws it as it arrives. */
  readonly glance: () => void;
  /**
   * The box said the board's files changed, with the files of the person's own board that did where it named them, or a life began, whose
   * board may differ from the one read: what changed is read again.
   */
  readonly board?: (said: "board" | "life", named?: BoardSaid) => void;
  readonly now: () => number;
  /** Runs `then` after `ms`; the return cancels it. */
  readonly later: (ms: number, then: () => void) => () => void;
  /** The page's kept place across a reload: the word `placeWord` writes, per origin. */
  readonly place: { readonly read: () => string | null; readonly write: (word: string) => void };
  /** Something the page draws changed; `stream` when only what the stream holds did. */
  readonly changed: (what: "piece" | "stream" | "all") => void;
  /** The box was heard after the page last held it as not awake: what only a running box answers can be asked now. */
  readonly heard: () => void;
  /** An awake box announced another life than the one drawn: a new conversation, whose state is its own. */
  readonly life?: () => void;
  /** The box said its plugins changed, by an entry of the account's list or by cx itself: what the list says of them can be read now. */
  readonly spoke?: () => void;
  /** Awaited before each message goes out, so it follows what the person chose before sending it. */
  readonly beforeSend?: () => Promise<void>;
  /** Messages that did not reach the session go back where they were written; `asked` when the person took one back themselves. */
  readonly giveBack: (messages: readonly string[], how?: "asked" | "unanswered", why?: string, id?: string) => void;
  /** The ids of this tab's messages that wait, kept across a reload: the words are the computer's line's alone. */
  readonly sentHere?: { readonly read: () => readonly string[]; readonly write: (ids: readonly string[]) => void };
};

/** How often a page asks again while it waits on the platform: unreachable, or the person's computer still being set up. */
export const WAIT_MS = 10_000;
/** How often a page asks again right after a payment or a sign-in, for what the platform has within seconds. */
export const SOON_MS = 1_000;
/** How often a page reads the account while it says closing: 已关机 follows Fly's read of the Machine stopped within this. */
export const CLOSING_WAIT_MS = 3_000;
/** How often a page under the balance floor reads the account again, to see credit arrive. */
export const FLOOR_MS = 30_000;
/** How long a message waits for the box it opened to be heard, so its answer is seen arriving; after it, the message goes regardless. */
export const LIFE_WAIT_MS = 3_000;
/**
 * How long 「正在开机」 lasts from the press before it ends in a refusal the seller can press again: past a
 * close's save (129 s on 11-27), a start and the box's first word, each of which the platform bounds at a minute or more.
 */
export const OPEN_BOUND_MS = 300_000;
/** The preview's alone: a shorter bound, so a start that never answers is seen to end. */
export const preview = { bound: OPEN_BOUND_MS };
const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** An echo pi will take as a prompt, not hold behind an answer. */
const unqueued = (item: Extract<Item, { kind: "user" }>): Item => {
  const { queued: _, ...rest } = item;
  return rest;
};
/** An echo pi is done with though it records no message for it. */
const read = (item: Extract<Item, { kind: "user" }>): Item => {
  const { sentAt: _, queued: __, ...rest } = item;
  return { ...rest, pending: false };
};

/**
 * A box between states — stopping after its sleep, or another open of it under way — is asked again after these waits, the last one from
 * then on, until the start's deadline.
 */
export const OPEN_RETRIES = [1_000, 2_000, 5_000] as const;
/**
 * How long a message the box took counts pi at work before the box's turn frame says so. pi's turn begins as it takes the prompt, so the
 * frame follows at once; a message that starts no turn — an extension's command — frees cx's actions after this.
 */
export const TURN_WAIT_MS = 3_000;
/**
 * How long a Stop pi answered waits for the box to say the turn is over. pi's abort ends the turn at once and the frame follows; a turn
 * still said to run after this is pi at work, and the Stop is over: what it would have kept goes on as any message does.
 */
export const STOP_WAIT_MS = 5_000;
/**
 * A message of the person's on its way to pi, under its id, which the platform keeps it by while the box is not there and pi's queue
 * names it by.
 */
type Waiting = { readonly key: string; readonly message: string; readonly id: string };
type Echo = Extract<Item, { kind: "user" }>;
/** The platform's word that it keeps a message for a box that was not there: what it keeps it as. */
const heldOf = (body: unknown): HeldMessage | undefined => {
  const held = record(body) ? body["held"] : undefined;
  return record(held) && typeof held["id"] === "string" ? held as HeldMessage : undefined;
};
/**
 * The page's id for a message: the platform keeps one sent to a box that was not there under it, so it can be taken back while the box
 * starts, and the box names it so in pi's queue.
 */
export const holdId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
/** The name a page gives itself to the platform, one for each page load. */
export const clientId = (): string => `web-${crypto.randomUUID()}`;
/** A message's command to the box. */
export const prompt = (message: string, id: string): Readonly<Record<string, unknown>> => ({ type: "prompt", message, streamingBehavior: "steer", [MESSAGE_ID]: id });
/** Whether a message goes in one command: the body the platform reads, with ids as long as those the page sends, within its bound. */
export const fitsOneCommand = (message: string): boolean =>
  new TextEncoder().encode(JSON.stringify({ client_id: clientId(), command: prompt(message, holdId()), hold_id: holdId() })).length <= MAX_COMMAND_BYTES;
/** pi's own word that it did not do what a command asked. */
const refused = (body: unknown): boolean => record(body) && body["success"] === false;
/** A Stop pi was handed: a steward from before the step passes it on, and pi's refusal reaches the page as the backend's `Refused`. */
const unknownStop = (error: unknown): boolean => error instanceof Refused && error.words === `Unknown command: ${QUEUE_STOP}`;
const BETWEEN_STATES: readonly string[] = ["lease_held", "machine_busy", "box_closing"];
const failedOpen: Opened = { kind: "failed", step: "box", status: undefined, reason: undefined };
type Timer = "look" | "connect" | "turn" | "start";
/**
 * One start, from the press or the message that began it to life, a refusal, sleep or its deadline: whatever waits on it is let go at
 * its end, told whether the box came up. `seen` once the account has said it under way; `on` is called when it says on.
 */
type Start = { readonly ended: Promise<boolean>; readonly end: (up: boolean) => void; seen: boolean; on: () => void };
/** An open that ran out of `OPEN_BOUND_MS`: the box was not heard alive in it. */
const unheard: Extract<Opened, { kind: "failed" }> = { kind: "failed", step: "box", status: 504, reason: "no_life" };
/** A start the account said was under way and then said was off, with no switch-off between. */
const notStarted: Extract<Opened, { kind: "failed" }> = { ...unheard, reason: "off" };

/**
 * One visit's life with the person's computer, free of the page it is drawn on. The page opens on what the store holds and nothing else:
 * the box opens for the first message sent, or for Switch on in a card, and for nothing that only reads. A page goes on the same
 * whether or not anyone looks at it; shown again with no stream, as after its box was heard asleep, it reads the account once and
 * takes what it has not seen from its place in one read.
 */
export class Visit {
  me: Me | undefined;
  unreachable = false;
  stream: StreamState = EMPTY;
  connection: Connection = "idle";
  /** Whether the connection reaches the box: where a message goes, and nothing that is drawn. */
  link: Link = "unknown";
  /** The account's last answer that named the computer, of the reads in the order they were asked. */
  machine: Extract<Me, { readonly kind: "signed_in" }>["machine"];
  /** What the last open came to, while it was not an open. */
  blocked: Blocked | undefined;
  /** When the box will sleep if nothing happens, as the box last said; the page holds no threshold of its own. */
  sleepDueAt: number | undefined;
  /** How many of the person's helpers work, as the box said it on the connection it came on. */
  #helpers: { readonly on: object; readonly running: number } | undefined;
  /**
   * The helpers at work as the attached connection's box last said: none until it says, and none once that connection is no longer the
   * one listened to, however it went. A box on an older image never says it.
   */
  get helpers(): number { return this.#helpers !== undefined && this.#helpers.on === this.#listening ? this.#helpers.running : 0; }
  /** Whether anyone's work runs on the computer, as the listened connection's box last said: a turn, a helper or an extension's job. */
  #boxWork: { readonly on: object; readonly running: boolean } | undefined;
  get boxWorks(): boolean { return this.#boxWork !== undefined && this.#boxWork.on === this.#listening && this.#boxWork.running; }
  asked: "compact" | undefined;
  /** What the person last asked from cx's card and did not complete, and the box's word for why where it gave one. */
  #failed: { readonly what: Asked; readonly why?: typeof MODEL_GONE } | undefined;
  get failed(): Asked | undefined { return this.#failed?.what; }
  set failed(what: Asked | undefined) { this.#failed = what === undefined ? undefined : { what }; }
  /** `model_gone` where the box refused what `failed` names because the model the seller chose is gone. */
  get failedWhy(): typeof MODEL_GONE | undefined { return this.#failed?.why; }
  #listening: object | undefined;
  #closeStream: (() => void) | undefined;
  readonly #timers = new Map<Timer, () => void>();
  /** The wait that lets each timed dialog and each notice go, by its id. */
  readonly #closing = new Map<string, () => void>();
  /**
   * Option cards answered while the computer was off, by their asking: pi went with the computer, so the answer waits in this tab for
   * the card its package asks again once the computer is on, and goes to it.
   */
  readonly #heldAnswers = new Map<string, { readonly id: string; readonly answer: DialogAnswer; readonly done: (taken: boolean) => void }>();
  #looking: Promise<void> | undefined;
  #opening: Promise<boolean> | undefined;
  /** The start under way, if any: one at a time, its deadline its own. */
  #start: Start | undefined;
  /**
   * A start the seller pressed or sent for, drawn from then until the platform's next word names the computer. `at` is the reads asked before it.
   */
  #press: { readonly at: number } | undefined;
  /**
   * When this tab's press began the start drawn: kept until the computer is drawn other than starting, so an account read that says the
   * computer is starting meanwhile leaves the start this tab's own, with its time.
   */
  #pressedAt: number | undefined;
  /** The stream was let go since the page last heard the box awake: the box may have slept meanwhile, so nothing goes to it unopened. */
  #unheardSince = false;
  /** Account reads asked, and the one whose named answer the page holds: an older answer landing later is not taken. */
  #reads = 0;
  #namedAt = 0;
  /** The last stream broke without saying the box slept, and no connection has reached the box since. */
  #broken = false;
  #failures = 0;
  #kept: string | undefined;
  readonly #queue: Waiting[] = [];
  /**
   * The computer went off with these messages of this page's pi held: the store's record is read to its end, and what it lacks given
   * back. Where a computer opened meanwhile attaches on that read, the new pi's queue, as the box first says it, is the truth beside it.
   */
  #offRead: ReadonlySet<string> | undefined;
  /** A pi's life attached on the off read: the queue the box says next is that pi's. */
  #offLife = false;
  /** The platform's id for each message it keeps for the box, by the key the page drew it under. */
  readonly #heldIds = new Map<string, string>();
  /** The platform's ids of the messages that ended without pi taking them whose words the page gave back, and the ones it has taken out of the platform since. */
  readonly #givenBack = new Set<string>();
  readonly #cleared = new Set<string>();
  /**
   * The held messages the page asked the platform to take out, by key, with their words and the account read count at the ask. They stay
   * drawn as the platform's until its row is known gone: answered given back, or a read asked after the ask lists them no more.
   */
  readonly #withdrawing = new Map<string, { readonly id: string; readonly text: string; readonly after: number; answered: boolean }>();
  /** How many compactions the page has heard end. */
  #compactions = 0;
  /** How many compactions the page has heard end: cx's card reads the context again after each. */
  get compactions(): number { return this.#compactions; }
  /** Messages on their way to a box that was not there: the platform answers each once the open it asked is answered. */
  readonly #holding = new Set<Promise<void>>();
  /** The keys of those messages. */
  readonly #posting = new Set<string>();
  /** The platform opened a box last heard on for a message: heard again, it is heard as one that came up. */
  #reheard = false;
  /** The messages the last Stop kept for pi, until the run that reads them is over: a Stop pressed meanwhile is the second one. */
  #saved: readonly string[] = [];
  /** A Stop was pressed while one was in flight. */
  #again = false;
  /** The box answered the last Stop's step: pi was at rest under it. */
  #stepTaken = false;
  /** A Stop waits on the message going out: nothing more of it is sent. */
  #cut = false;
  #delivering: Promise<void> | undefined;
  /** A message's commands are with the box and not yet answered: until they are, nobody can say whether pi or the page holds it. */
  #going: Promise<void> | undefined;
  /** The message, with what it carries, whose commands are with the box: it is no longer the page's alone. */
  #passing: Waiting | undefined;
  /** Stops and messages being taken back, one behind another: nothing goes out until the page knows which messages are its own again. */
  #serial: Promise<void> | undefined;
  /** Waits on pi's tidying being over. */
  #tidied: (() => void)[] = [];
  /** A message the box took and whose turn the box has not yet named. */
  #awaitingTurn = false;
  #lifeWaiters: readonly { readonly done: () => void }[] = [];
  /** The part of the life before the one the view holds is being read: its line stands until the read answers, fails, or the life ends. */
  loadingEarlier = false;
  /** The part before the one the view holds could not be read: said where it would stand, with a way to ask again. */
  earlierFailed = false;
  #readingEarlier = false;
  /** A stream has said something to this page — an event, or its end: until then the view has nothing of the conversation to draw. */
  answered = false;
  /** What the store holds of the conversation has reached the view whole: the box names its life, or is found not there, only after it. */
  served = false;
  #answered: (() => void)[] = [];
  /** The questions waiting being let go, unanswered, for a message from the chat's box or a Stop. */
  #releasing: Promise<void> | undefined;
  /** A Stop in flight, until it has said where each waiting message goes. */
  #stopping: Promise<void> | undefined;
  /** Waits on a box not heard since its stream was let go being read again. */
  #reread: ((heard: boolean) => void)[] = [];

  constructor(readonly ports: VisitPorts) {}

  /** The box awake, heard since its stream was last let go, and not going to sleep: a message goes straight to it. */
  get #usable(): boolean { return this.link === "awake" && this.machine !== "closing" && !this.#unheardSince && !this.#broken; }

  /** The box answers now: the card draws the model pi says it is on, not the last one recorded in the conversation. */
  get awake(): boolean { return this.#usable; }
  /**
   * The account says the computer is not on — off, starting or closing — so nothing it holds can be changed now. A page before the
   * account's first answer, or a computer on that does not answer, is not off.
   */
  get off(): boolean { return this.machine === "off" || this.machine === "starting" || this.machine === "closing"; }
  /** The box awake and not going to sleep, but not heard since its stream was let go. */
  get unheard(): boolean { return this.link === "awake" && this.machine !== "closing" && this.#unheardSince; }

  /** A turn runs on a box that is awake. */
  get running(): boolean { return this.#usable && working(this.stream); }

  /**
   * A Stop has something to stop: a turn that runs, a Stop in flight, or the messages a Stop kept on their way to the run that reads
   * them. What stops cx is offered through all three, so a second Stop is never pressed on nothing.
   */
  get stoppable(): boolean {
    if (this.running || this.#stopping !== undefined) return true;
    const onTheirWay = this.#going !== undefined || this.#awaitingTurn || this.#queue.some((one) => this.#saved.includes(one.key));
    return onTheirWay && this.#saved.some((key) => this.#waits(key));
  }

  /**
   * pi is at work for the person: from the moment a message is sent — waiting, opening the box or on its way — until its turn ends, and
   * while any turn runs. What cx offers and what its clicks do both read this, so nothing is offered that the box would refuse as busy.
   */
  get atWork(): boolean { return this.unloaded === undefined && (this.#queue.length > 0 || this.#delivering !== undefined || this.#awaitingTurn || working(this.stream) || this.stream.tidying || this.stream.items.some((item) => item.kind === "user" && item.pending && item.held === true)); }

  /** The computer is on and its pi did not start for a plugin, as the last session's open said: nothing is at work until pi is heard. */
  unloaded: Unloaded | undefined;
  /** An open can be asked for now: the person signed in, their computer set up and the balance above the open floor. */
  get canOpen(): boolean {
    const me = this.me;
    return me?.kind === "signed_in" && takesMessages(me.box, me.balance);
  }

  /**
   * What the page draws of the computer: the seller's press until the account's next answer names it, else that answer. A start goes on
   * undrawn while the account cannot be read, which is said in its place, and one past its bound is drawn failed until the account says on.
   */
  get computer(): Computer {
    if ((this.#start !== undefined && this.unreachable) || (this.machine === "starting" && this.blocked === unheard)) return "off";
    if (this.#press !== undefined) return "starting";
    return this.machine ?? "unknown";
  }

  /** A start the page read from the account and no press of this tab's began: when it began is not known. */
  get startUntimed(): boolean { return this.computer === "starting" && this.#pressedAt === undefined; }

  /**
   * When the start drawn began, one clock for every line that times it: a message waiting for the computer counts from its Send, else
   * from this tab's press. None for a start the account said first, nor while the computer is not starting.
   */
  get startedAt(): number | undefined {
    const pressed = this.computer === "starting" ? this.#pressedAt : undefined;
    if (pressed === undefined) return undefined;
    const sent = this.stream.items.flatMap((item) => (item.kind === "user" && item.pending && item.at !== undefined ? [item.at] : []));
    return Math.min(pressed, ...sent);
  }

  /**
   * A press of this tab's draws the computer starting, its time from the first press of the start. A press that joins a start the account
   * named first leaves it untimed: when it began is still not known.
   */
  #pressed(): void {
    const joins = this.startUntimed;
    this.#press = { at: this.#reads };
    if (!joins) this.#pressedAt ??= this.ports.now();
  }

  /** A start that is over and no longer drawn lets its time go with it. */
  #startOver(): void {
    if (this.#start === undefined && this.computer !== "starting") this.#pressedAt = undefined;
  }

  /** An account read about to be asked: its number orders its answer against the others. */
  asking(): number { return ++this.#reads; }

  /**
   * An account answer, from any read: one that names the computer and was asked after the one the page holds is what the computer is,
   * and ends a press asked before it. A read that failed or named no computer changes nothing.
   */
  heardAccount(me: Me | undefined, at: number, draw = true): void {
    const machine = me?.kind === "signed_in" ? me.machine : undefined;
    if (me !== undefined) this.unreachable = false;
    if (machine !== undefined) this.#named(machine, at, draw);
  }

  /** The platform's word for the computer, from an account read or pushed on the stream: pushed, it is newer than any read already asked. */
  #named(machine: NonNullable<Visit["machine"]>, at: number, draw: boolean): void {
    if (at <= this.#namedAt) return;
    this.#namedAt = at;
    const was = this.machine;
    this.machine = machine;
    const press = this.#press;
    // An open under way, the page's own or the platform's for a message, until it is answered open: what the account says of the computer
    // settles it, whatever became of the request.
    const asked = (this.#opening !== undefined || this.#holding.size > 0) && this.link !== "opened";
    const own = asked ? this.#start : undefined;
    // An answer asked before the press is older than it. The platform tries a start again and again, and the account says off before the
    // first try and between two: that is no answer to the start, which stays drawn starting until its own answer, or its bound, ends it.
    // Switched off elsewhere during a message's start and read only as off, it is drawn starting up to that bound; nothing is lost.
    const between = own !== undefined && machine === "off" && (!own.seen || this.#opening === undefined);
    const after = !between && (press === undefined || at > press.at);
    if (between && press === undefined) this.#pressed();
    else if (after) this.#press = undefined;
    if (own !== undefined && after) {
      if (machine === "starting") own.seen = true;
      else if (machine === "on") own.on();
      // Switched off from elsewhere is no failure: it is drawn, and nothing is said.
      else if (own.seen && machine === "closing") this.#endStart();
      else if (own.seen && machine === "off") { this.#notOpened(notStarted, "asleep"); return; }
    }
    this.#startOver();
    // What a press came to is moot once the computer is named so: a refused open once it is on or closing, a failed close once it is
    // closing or off. A start read meanwhile may be the refused open's own, asked before its answer.
    if (machine === "on" || machine === "closing") this.blocked = undefined;
    if ((machine === "closing" || machine === "off") && (this.failed === "close" || this.failed === "restart")) this.failed = undefined;
    if (machine === "closing") { this.#cancel("connect"); this.#failures = 0; this.#broken = false; if (this.connection === "reconnecting") this.connection = "idle"; this.#after("look", CLOSING_WAIT_MS, () => this.#lookAgain(false)); }
    // Drawn starting, by whatever read said so, the account is asked again until it says on or off.
    if (machine === "starting" && !this.#timers.has("look")) this.#after("look", WAIT_MS, () => this.#lookAgain());
    // An open that answered and whose box's stream ended since is over too: off is what it came to.
    if (machine === "off" && after && !asked) {
      // Off after a close, the box's stream that may still be attached is a life that is over; pi went with the computer. Off, there is
      // nothing to reconnect to until it is opened.
      if (this.#listening !== undefined && was === "closing") this.#stop();
      if (this.#listening === undefined) { this.#cancel("connect"); this.#failures = 0; if (this.connection === "reconnecting") this.connection = "idle"; if (this.link !== "asleep") this.#asleep(); }
    }
    if (machine === "off" && after) this.#queueGone();
    if (draw) this.ports.changed("all");
  }

  /** Whether cx's card may ask the box for anything now: awake, pi not at work and nothing asked of it already. */
  get idle(): boolean { return this.#usable && this.asked === undefined && !this.atWork; }


  /**
   * The start of a visit: the account read once, then the stream from the page's place and what the page shows beside it, together —
   * the stream waits on nothing but the account. A page goes on the same whether or not anyone looks at it.
   */
  look(): Promise<void> {
    return this.#looking ?? this.#run(false, true);
  }

  /**
   * The page's own look again: the account read, and a stream only to a box not known to sleep. A reconnect reads the account alone;
   * what the page shows beside it was read when the page was opened or shown again.
   */
  #lookAgain(glance = true): void {
    // A read asked once a look has had its answer is a read of its own: it runs as that look ends.
    if (this.#looking !== undefined) { this.#lookAfter = true; return; }
    void this.#run(true, glance);
  }
  #lookAfter = false;

  #run(again: boolean, glance: boolean): Promise<void> {
    return this.#looking = this.#look(again, glance).finally(() => {
      this.#looking = undefined;
      if (this.#lookAfter) { this.#lookAfter = false; this.#lookAgain(false); }
    });
  }

  async #look(again: boolean, glance = true): Promise<void> {
    this.#cancel("look");
    const under = this.me?.kind === "signed_in" && this.me.balance?.can_open === false;
    // What the page drew as kept before it asked: the account's answer says which of them the platform still keeps.
    const kept = [...this.#heldIds].filter(([key]) => !this.#posting.has(key));
    const knew = [...this.#heldIds];
    const at = this.asking();
    const me = await this.ports.account();
    this.me = me ?? this.me;
    this.unreachable = me === undefined;
    this.heardAccount(me, at, false);
    const signedIn = me?.kind === "signed_in" ? me : undefined;
    // Credit that arrives under a refusal for the balance ends it: the computer is off, and can be switched on.
    if (under && signedIn !== undefined && signedIn.balance?.can_open !== false && this.blocked?.kind === "refused" && this.blocked.reason === "balance") this.blocked = undefined;
    // Nothing asked of a box not yet read outlasts a platform out of reach.
    if (me === undefined) for (const read of this.#reread.splice(0)) read(false);
    if (signedIn !== undefined && glance) this.ports.glance();
    // While the page draws closing or starting its next read is that one's, whatever else this answer said or left out.
    if (this.machine === "closing") this.#after("look", CLOSING_WAIT_MS, () => this.#lookAgain(false));
    else if (me === undefined || signedIn?.box === "pending" || this.machine === "starting") this.#after("look", WAIT_MS, () => this.#lookAgain());
    else if (signedIn?.balance?.can_open === false) this.#after("look", FLOOR_MS, () => this.#lookAgain());
    if (me?.kind === "signed_out") { this.#stop(); this.connection = "idle"; }
    const ready = signedIn !== undefined && signedIn.box !== "pending";
    if (signedIn?.held !== undefined) this.#drawHeld(signedIn.held, kept, knew);
    if (signedIn?.held !== undefined) this.#settleWithdrawn(at, new Set(signedIn.held.map((one) => one.id)));
    // Held older than a start's bound, the computer off and nothing opening it, a message is past the platform's tries: back into the box.
    // Its age is the platform's time of writing it against the page's clock.
    if (ready && this.machine === "off" && this.#start === undefined) {
      const old = new Set((signedIn?.held ?? []).filter((one) => one.refused === undefined && one.at + preview.bound <= this.ports.now()).map((one) => one.id));
      void this.#backToBox([...this.#heldIds].filter(([key, id]) => old.has(id) && !this.#posting.has(key)).map(([key]) => key));
    }
    // A message the page draws as held may end without pi taking it, and nothing but the account's answer says so: the account is read
    // while the page draws one, whatever this answer, read before a later one was kept, listed. While cx works the account is read too:
    // each call of a turn is charged as it ends, and the balance beside the chat follows.
    if ((this.#heldIds.size > 0 || working(this.stream)) && !this.#timers.has("look")) this.#after("look", WAIT_MS, () => this.#lookAgain());
    // A start is followed by the account's word, and one past its bound until that word is on or off.
    if ((this.#start !== undefined || (this.blocked === unheard && signedIn?.machine !== "off")) && !this.#timers.has("look")) this.#after("look", WAIT_MS, () => this.#lookAgain(false));
    // On, with a message kept for it and no life heard since the page was loaded: its session is asked for, whose answer says why.
    if (again && this.machine === "on" && this.link !== "awake" && this.link !== "opened" && this.#heldIds.size > 0 && this.#start === undefined) void this.#wake();
    // A first look listens, for what the store holds; after it, a computer the account says is on is listened to, and one off or closing
    // is not: it has nothing to say until it is opened. An open under way makes its own stream once it answers. After routing's 409 the
    // stream waits out its wait (`connection` idle with the connect timer set), though the account says on.
    const listen = !again || this.machine === "on" || (this.machine === undefined && this.link !== "asleep");
    if (ready && listen && this.machine !== "closing" && !(this.connection === "idle" && this.#timers.has("connect")) && this.#listening === undefined && this.#opening === undefined && this.connection !== "held") { this.connect(); return; }
    this.ports.changed("all");
  }

  /** A card's deadline can refresh the account outside a visit's look. Both reads return the same words only once. */
  returnRefused(one: HeldMessage): void {
    if (one.refused === undefined) return;
    const key = [...this.#heldIds].find(([, id]) => id === one.id)?.[0];
    if (key !== undefined && this.#posting.has(key)) return;
    if (!this.#givenBack.has(one.id)) {
      this.#givenBack.add(one.id);
      if (key !== undefined) { this.#heldIds.delete(key); this.stream = withdrawn(this.stream, key); }
      this.ports.giveBack([one.message], undefined, one.refused === "" ? undefined : one.refused);
    }
    this.#clearGiven(one.id);
  }

  /**
   * The messages the platform keeps for the box, drawn waiting once each: a reload or another tab reads them from there. One the page drew
   * as kept that the platform no longer lists was taken back in another tab, or taken by the box, whose record then lands as its own: no
   * longer drawn waiting. One that ended without pi taking it comes back to the message box as unsent, with pi's words, once, and the page
   * takes it out of the platform; one on its way there comes back with its own answer.
   */
  #drawHeld(held: readonly HeldMessage[], kept: readonly (readonly [string, string])[], knew: readonly (readonly [string, string])[]): void {
    for (const one of held) this.returnRefused(one);
    const listed = new Set(held.map((one) => one.id));
    for (const [key, id] of kept) {
      if (listed.has(id) || this.#heldIds.get(key) !== id || this.#posting.has(key) || this.#withdrawing.has(key)) continue;
      this.#heldIds.delete(key);
      this.stream = withdrawn(this.stream, key);
    }
    // One the page held as the read began and has since seen handed — its own message still drawn, as sent or as pi's record of it — is
    // not drawn again from that read. One whose words came back, its send unanswered, is still the platform's, and the read draws it.
    const handed = knew.filter(([key]) => this.stream.items.some((item) => item.kind === "user" && (item.key === key || item.echo === key)));
    const drawn = new Set([...this.#heldIds.values(), ...handed.map(([, id]) => id)]);
    for (const one of held) {
      if (drawn.has(one.id) || one.refused !== undefined || this.#givenBack.has(one.id)) continue;
      const key = `sent-${this.stream.sent}`;
      this.stream = waitsForBox(sent(this.stream, one.message, one.at, one.id), key, one.at);
      this.#heldIds.set(key, one.id);
    }
  }

  /** A message whose words came back takes its entry out of the platform, once unless the platform could not be reached. */
  #clearGiven(id: string): void {
    if (this.#cleared.has(id)) return;
    this.#cleared.add(id);
    void this.ports.backend.takeBack(id).catch(() => { this.#cleared.delete(id); });
  }


  /**
   * A new connection from the cursor: the view's life and its place in it; with no place yet, the newest part of the kept life, or of the
   * one the platform names.
   */
  connect(): void {
    this.#stop();
    this.#cancel("connect");
    const me = this.me;
    if (this.stream.cursor === undefined && me?.kind === "signed_in") {
      const epoch = readPlace(this.ports.place.read(), me.account);
      if (epoch !== undefined) { this.stream = { ...this.stream, epoch, cursor: `${epoch}:${NEWEST}` }; this.#kept = epoch; }
    }
    this.stream = reconnected(this.stream);
    this.#untidy();
    if (this.connection !== "reconnecting") this.connection = "open";
    const token = {};
    this.#listening = token;
    this.#closeStream = this.ports.backend.stream(this.stream.cursor ?? NEWEST, (event) => { if (this.#listening === token) this.receive(event); }, () => { if (this.#listening === token) this.#ended(undefined); });
    this.ports.changed("all");
  }

  /**
   * The part of the life stored before the one the view holds, put before it: asked when the person reaches the top, one read at a time.
   * One that goes on failing is said where it would stand, with a key that asks again.
   */
  async loadEarlier(): Promise<void> {
    const { epoch, from } = this.stream;
    if (this.#readingEarlier || !this.stream.earlier || epoch === undefined || from === undefined) return;
    this.#readingEarlier = this.loadingEarlier = true;
    this.earlierFailed = false;
    this.ports.changed("stream");
    const answer = await readAgain(() => this.ports.backend.history(epoch, from), () => this.stream.epoch === epoch, (ms) => this.#pause(ms));
    this.#readingEarlier = false;
    this.loadingEarlier = false;
    if (answer === undefined) { this.earlierFailed = this.stream.epoch === epoch; this.ports.changed("stream"); return; }
    this.stream = earlier(this.stream, answer);
    this.ports.changed("stream");
  }

  /** The bound on the wait for a taken message's turn: the box names it, or after this long none began. */
  #armTurn(): void {
    this.#after("turn", TURN_WAIT_MS, () => {
      this.#awaitingTurn = false;
      // No turn was named: none began, so nothing waits on its end.
      if (!working(this.stream)) this.#rested();
      this.ports.changed("all");
    });
  }

  /** The stream let go: what the box says meanwhile is heard once the page connects again. */
  #letGo(): void {
    this.#stop();
    if (this.link === "awake") this.#unheardSince = true;
    if (this.connection !== "held") this.connection = "idle";
  }

  /**
   * The page is looked at again. One that holds its stream heard everything meanwhile; one that holds none, as after its box was heard
   * asleep, looks again as it did when opened, so a box another page or device woke meanwhile is heard. `anew`: shown after a while away, or
   * the network back, when a stream that counts as open may have gone silent with no error: it is asked again since the place the page has.
   * One gone silent while the page is in front is heard of only when the browser ends it.
   */
  show(anew = false): void {
    if (anew && this.connection === "open" && this.#listening !== undefined) this.connect();
    else if (this.connection !== "held" && this.#listening === undefined) void this.look();
  }

  /** When the page last connected again by itself after the store and the box disagreed. */
  #mended = -Infinity;

  /** The person asks to connect again after the store and the box disagreed. */
  retry(): void {
    this.#failures = 0;
    this.connection = "reconnecting";
    this.connect();
  }

  /**
   * Sends what the person wrote: shown at once, and sent once the box is awake — opened for it first when it is not. Messages go in the
   * order written; pi takes one that arrives while a turn runs as steering, and runs one that arrives when it is idle. One that does not
   * reach the session goes back to the composer; when the box would not open, every message waiting on it does.
   */
  send(message: string, releases = false): Promise<void> {
    // A message from the chat's box lets every question waiting go first, unanswered, in the order asked, and goes after them; one whose
    // answer did not reach the box stays, and the message goes all the same.
    if (releases && (this.stream.dialogs.some((one) => !isOptionCard(one)) || this.#releasing !== undefined)) return this.#release().then(() => this.send(message));
    const key = `sent-${this.stream.sent}`;
    const id = holdId();
    this.stream = sent(this.stream, message, this.ports.now(), id);
    this.ports.sentHere?.write([...this.ports.sentHere.read(), id]);
    const one: Waiting = { key, message, id };
    this.#queue.push(one);
    // While the platform opens the box for a message, one sent after it goes to the platform too, which keeps it behind the first. One
    // sent under a Stop or a take-back waits behind it, as every message does.
    if (this.#holding.size > 0 && !this.#unsettled) this.#hold(one);
    this.ports.changed("all");
    return this.#delivering ??= this.#deliver();
  }

  async #deliver(): Promise<void> {
    for (;;) {
      // Read after the wait: a Stop puts the messages it keeps ahead of the rest.
      await this.#settled();
      const next = this.#queue[0];
      // Cleared in the same step that finds the queue empty, so a message sent after it starts the next delivery; drawn when that leaves
      // pi no longer at work, as a message given back does, since `atWork` reads it.
      if (next === undefined) { this.#delivering = undefined; if (!this.atWork) this.ports.changed("all"); return; }
      // A box that is not there is the platform's to open: it keeps each message for it, so the page asks no open of its own. An open
      // that answered covers every message waiting behind it, heard or not.
      if (!this.#usable && this.link !== "opened") {
        if (!this.canOpen) { this.#giveBack(this.#queue.splice(0)); continue; }
        await this.ports.beforeSend?.();
        await this.#settled();
        if (this.#unsettled || this.#queue[0] !== next) continue;
        if (this.link === "asleep" || this.machine === "closing") this.link = "waking";
        this.blocked = undefined;
        this.#beginStart();
        for (const one of [...this.#queue]) this.#hold(one);
        this.ports.changed("all");
        while (this.#holding.size > 0) await Promise.all([...this.#holding]);
        continue;
      }
      await this.ports.beforeSend?.();
      // The computer opening or a choice settling takes time, in which the person may take this message back or stop cx: read again.
      await this.#settled();
      // Read in the step that sends: a Stop pressed since the wait ended waits on what is going, and must find it said so.
      if (this.#unsettled || this.#queue[0] !== next) continue;
      let gone!: () => void;
      this.#going = new Promise<void>((resolve) => { gone = resolve; });
      this.#passing = next;
      await this.#pass(next);
      this.#passing = undefined;
      this.#going = undefined;
      gone();
    }
  }

  /** The queue holds `others` where it held `one`; one a Stop or a take-back already took out of it leaves nothing in its place. */
  #instead(one: Waiting, others: readonly Waiting[]): void {
    const at = this.#queue.indexOf(one);
    if (at >= 0) this.#queue.splice(at, 1, ...others);
  }

  /** The messages named that the platform keeps, asked back from it: the ones it gave back, which are the page's again. */
  async #fromPlatform(keys: readonly string[]): Promise<ReadonlySet<string>> {
    const back = new Set<string>();
    for (const key of keys) {
      const id = this.#heldIds.get(key);
      if (id === undefined || await this.ports.backend.takeBack(id).catch(() => undefined) !== "back") continue;
      this.#heldIds.delete(key);
      back.add(key);
    }
    return back;
  }

  /** One message to a box that was not there, beside the others the platform is asked to keep: nothing waits on its answer but its own. Two posted
   *  at the same moment can reach pi in the other order. */
  #hold(one: Waiting): void {
    if (this.#posting.has(one.key)) return;
    this.#posting.add(one.key);
    this.#heldIds.set(one.key, one.id);
    const post: Promise<void> = this.#pass(one).finally(() => { this.#holding.delete(post); this.#posting.delete(one.key); });
    this.#holding.add(post);
  }

  /** One message's command to the box; a Stop pressed before it is sent has it not sent, and the message stays the page's. */
  async #pass(next: Waiting): Promise<void> {
    // Never sent, it is none the platform could give back.
    if (this.#cut) { this.#heldIds.delete(next.key); return; }
    let why: string | undefined;
    let unopened: Unopened["opened"] | undefined;
    let ended = false;
    let unanswered = false;
    const hold = this.#posting.has(next.key) ? this.#heldIds.get(next.key) : undefined;
    // The start the message was sent under: its answer settles the message whenever it lands, and the computer only while that start runs.
    const under = this.#start;
    const answer = await this.ports.backend.command(prompt(next.message, next.id), hold).then((body) => ({ body }), (error: unknown) => {
      why = error instanceof Refused ? error.words : undefined;
      unopened = error instanceof Unopened ? error.opened : undefined;
      unanswered = error instanceof Unanswered;
      ended = error instanceof Refused || (error instanceof Unopened && error.opened.kind === "refused");
      return undefined;
    });
    // pi's refusal of a message the platform kept, or an open it will not make, leaves the message listed as ended: its words come back
    // here, and its entry is taken out.
    if (ended && hold !== undefined) { this.#givenBack.add(hold); this.#clearGiven(hold); }
    const held = answer === undefined ? undefined : heldOf(answer.body);
    // Answered by pi, or not kept, it is no longer the platform's to give back.
    if (held === undefined) this.#heldIds.delete(next.key);
    // pi's answer to a message the platform was asked to keep says the box is open, and so does the platform's word that it opened it.
    // That it only keeps the message does not: the page goes on with the same start as a press does, and one that fails gives it back.
    const opened = held === undefined || (record(answer?.body) && answer.body["opened"] === true);
    const starting = answer !== undefined && this.#posting.has(next.key) && under !== undefined && this.#start === under;
    if (starting && opened) this.#openedForMessage();
    if (held !== undefined) {
      this.#keptForBox(next, held);
      if (starting && !opened) void this.#wake().then((up) => up ? undefined : this.#backToBox([...this.#heldIds.keys()].filter((key) => !this.#posting.has(key))));
      return;
    }
    // No answer to a message sent to a box that was not there is the platform out of reach, as an open of the page's own with none.
    if (answer === undefined && unopened === undefined && why === undefined && this.#posting.has(next.key)) unopened = { kind: "failed", step: "box", status: undefined, reason: undefined };
    if (unopened !== undefined) {
      this.#unopened(unopened, under);
      // Every message waiting on the box goes back, as when an open of the page's own was not made; one on its way to the platform comes back with its own answer.
      const back = this.#queue.filter((one) => one === next || !this.#posting.has(one.key));
      for (const one of back) this.#queue.splice(this.#queue.indexOf(one), 1);
      this.#saved = [];
      this.#giveBack(back, why, unanswered);
      return;
    }
    if (answer === undefined) {
      this.#instead(next, []);
      this.#saved = [];
      this.#giveBack([next], why, unanswered);
      // A message the platform refused may be one an account that owes cannot start: the account is read again, and its floor closes the composer.
      this.#lookAgain(false);
      return;
    }
    this.#awaitingTurn = true;
    this.#armTurn();
    this.#took(next.key, answer.body);
    this.ports.changed("stream");
    this.#instead(next, []);
  }

  /** The box the platform opened for a message, listened to as after an open of the page's own. */
  #openedForMessage(): void {
    if (this.#usable) return;
    // A box last heard on, opened again and heard, is heard as one that came up: it may be another start of it.
    this.#reheard = this.link === "awake";
    this.link = "opened";
    this.connect();
  }

  /** A message the platform keeps, the box not having taken it yet: drawn waiting until pi's record of it lands, and taken back from the platform. */
  #keptForBox(next: Waiting, held: HeldMessage): void {
    const at = this.#queue.indexOf(next);
    // One the person took back while it was on its way is no longer drawn.
    if (at === -1) return;
    this.#heldIds.set(next.key, held.id);
    this.stream = landedFirst(this.stream, next.key, held.at) ?? waitsForBox(this.stream, next.key, held.at);
    this.#queue.splice(at, 1);
    // Only the account's answer says how it ends: the page reads it, as it does while it lists a message it keeps.
    if (!this.#timers.has("look")) this.#after("look", WAIT_MS, () => this.#lookAgain());
    this.ports.changed("all");
  }

  /** Held messages asked out of the platform, one at a time; only its answer of given back puts the words in the box at once. */
  async #backToBox(keys: readonly string[]): Promise<void> {
    for (const key of keys.filter((one) => !this.#withdrawing.has(one))) {
      const id = this.#heldIds.get(key);
      const item = this.stream.items.find((one) => one.key === key);
      if (id === undefined || item?.kind !== "user" || !item.pending) continue;
      const asked = { id, text: item.text, after: this.#reads, answered: false };
      this.#withdrawing.set(key, asked);
      const answer = await this.ports.backend.takeBack(id).catch(() => undefined);
      asked.answered = true;
      if (answer === "back" && this.#withdrawing.get(key) === asked) this.#intoBox(key);
    }
  }

  /**
   * What a read asked after a take-back's ask says of it, whatever that ask was answered: still listed, it is the platform's, asked out
   * again once answered; gone and in the chat, by its id, the box took it; gone and not in the chat, its words go into the box.
   * Answered as taken, and read as gone before pi's record of it is heard, its words come back though they were sent.
   * Two windows that ask at once can each put the words in their own box; a page reloaded between the row's leaving and the answer loses them.
   */
  #settleWithdrawn(read: number, listed: ReadonlySet<string>): void {
    for (const [key, asked] of [...this.#withdrawing]) {
      if (read <= asked.after) continue;
      if (listed.has(asked.id)) { if (asked.answered) { this.#withdrawing.delete(key); void this.#backToBox([key]); } continue; }
      if (this.stream.items.some((one) => one.kind === "user" && one.held !== true && (one.id === asked.id || one.echo === key || (one.key === key && !one.pending)))) this.#withdrawing.delete(key);
      else this.#intoBox(key);
    }
  }

  /** The platform's row of it gone, a held message's words go into the message box as unsent, once. */
  #intoBox(key: string): void {
    const asked = this.#withdrawing.get(key)!;
    this.#withdrawing.delete(key);
    if (this.#heldIds.get(key) === asked.id) this.#heldIds.delete(key);
    this.#givenBack.add(asked.id);
    if (this.stream.items.some((one) => one.key === key && one.kind === "user" && one.pending)) this.stream = withdrawn(this.stream, key);
    this.ports.giveBack([asked.text]);
    this.ports.changed("all");
  }

  /** The open the platform asked for a message was not made: drawn as an open of the page's own that ended so, and the message goes back. */
  #unopened(opened: Unopened["opened"], under: Start | undefined): void {
    // An answer that lands past its start's end, or under another start, is the message's alone.
    if (under === undefined || this.#start !== under) return;
    this.#notOpened(opened, this.link === "waking" || this.link === "opened" ? "asleep" : this.link);
  }

  /**
   * What pi's answer makes of a message it took, whichever command carried it, and whether an extension took it as its command. Such a
   * message is done and pi records nothing for it: it is read now, since no record will make it so, and no Stop takes it for one to
   * hand back or send again. Any other is known from here by the box's moment for it, which is what pi's record of it carries.
   */
  #took(key: string, body: unknown): boolean {
    const handled = record(body) && record(body["data"]) && body["data"]["disposition"] === "handled";
    const sentAt = record(body) ? body["sentAt"] : undefined;
    if (handled) this.stream = { ...this.stream, items: this.stream.items.map((item) => (item.kind === "user" && item.pending && item.key === key ? read(item) : item)) };
    else if (typeof sentAt === "number" && Number.isFinite(sentAt)) this.stream = stamped(this.stream, key, sentAt);
    return handled;
  }

  /** Whether a take-back of the waiting message `key` was asked and came too late: the box or pi had it, so no ✕ is drawn on it again. */
  late(key: string): boolean { return this.#late.has(key); }
  readonly #late = new Set<string>();

  /** The page still holds the message `key`: none of its commands has gone to the box, so taking it back asks the box nothing. */
  holds(key: string): boolean { return this.#queue.some((one) => one !== this.#passing && !this.#posting.has(one.key) && one.key === key); }

  #waits(key: string): boolean { return this.stream.items.some((item) => item.kind === "user" && item.pending && item.key === key); }

  /** This page's echoes the box took and pi has not recorded, in the order sent. */
  #held(): readonly Echo[] { return this.stream.items.filter((item): item is Echo => item.kind === "user" && item.pending && item.sentAt !== undefined && !anothers(item)); }

  /** The waiting messages named go back where they were written, in the order sent, as ones the person took back: a second Stop starts no run. */
  #handBack(keys: ReadonlySet<string>): void {
    const back = this.stream.items.filter((item): item is Echo => item.kind === "user" && item.pending && keys.has(item.key));
    this.#saved = [];
    if (back.length === 0) return;
    this.stream = back.reduce((held, one) => withdrawn(held, one.key), this.stream);
    this.ports.giveBack(back.map((one) => one.text), "asked");
    this.ports.changed("all");
  }

  /** Each message of this page's pi holds, asked back of the box by its id before a switch-off: one it gives back goes back where it was written. */
  async #takenBack(): Promise<void> {
    for (const item of this.#held()) if (item.id !== undefined && (await this.#boxTakes(item.id))) this.#return(item.key);
  }

  /** The box takes the message `id` out of pi's queue in one step, every other sent on as it waited: false where pi read it, or nobody holds it. */
  async #boxTakes(id: string): Promise<boolean> {
    const answer = await this.ports.backend.command({ type: QUEUE_TAKE_BACK, [MESSAGE_ID]: id }).catch(() => undefined);
    const data = record(answer) && !refused(answer) ? answer["data"] : undefined;
    this.#refusedBack(data);
    return record(data) && data["taken"] === true;
  }

  /** This page's messages a step of the box's could not send on come back as a fresh one pi refused would, with its reason. */
  #refusedBack(data: unknown): void {
    const told = record(data) && Array.isArray(data["refused"]) ? data["refused"].filter(record) : [];
    const back = this.stream.items.filter((item): item is Echo => item.kind === "user" && item.pending && !anothers(item) && item.id !== undefined && told.some((one) => one["id"] === item.id));
    if (back.length === 0) return;
    const why = told.map((one) => one["error"]).find((error): error is string => typeof error === "string" && error !== "");
    this.stream = back.reduce((held, one) => withdrawn(held, one.key), this.stream);
    this.ports.giveBack(back.map((one) => one.text), undefined, why);
    this.ports.changed("all");
  }

  #giveBack(waiting: readonly Waiting[], why?: string, unanswered = false): void {
    const messages = waiting;
    if (messages.length === 0) return;
    this.stream = messages.reduce((held, one) => withdrawn(held, one.key), this.stream);
    this.ports.giveBack(messages.map((one) => one.message), unanswered ? "unanswered" : undefined, why, unanswered && messages.length === 1 ? messages[0]!.id : undefined);
    this.ports.changed("all");
  }

  /**
   * The person takes back a message cx has not read: it leaves the wait and goes back where it was written, and the others waiting stay
   * in their order. One the page has not sent yet is simply not sent. One pi holds is asked of the box by its id, which takes it
   * out of pi's queue in one step, every other sent on as it waited. pi's loop may take a message at any moment: the box's answer says
   * whether it took it, so a message pi took meanwhile is neither given back nor sent twice, and its record lands as it would have. While pi tidies mid-run its loop holds a message its queue still
   * names, so one pi holds is asked back only once the tidying is over. One nobody holds — pi at rest, its queue empty — goes back
   * too. One already recorded is left alone.
   */
  withdraw(key: string): Promise<void> {
    const mine = this.#queue.some((one) => one.key === key);
    if (this.stream.tidying && !mine) return new Promise<void>((resolve) => { this.#tidied.push(resolve); }).then(() => this.withdraw(key));
    return this.#exclusive(() => this.#takeBack(key));
  }

  /** Runs behind every Stop and take-back asked before it. */
  #exclusive(act: () => Promise<void>): Promise<void> {
    const turn: Promise<void> = (this.#serial ?? Promise.resolve()).then(act, act).finally(() => {
      if (this.#serial !== turn) return;
      this.#serial = undefined;
      for (const done of this.#answered.splice(0)) done();
      this.ports.changed("all");
    });
    return this.#serial = turn;
  }

  async #takeBack(key: string): Promise<void> {
    await this.#going;
    if (!this.#waits(key)) return;
    // One the platform keeps, or is asked to keep while it opens the box, is asked back from it by the page's id: still there, it comes
    // back; already taken, it is a sent message, and a Stop is a stop.
    const id = this.#heldIds.get(key);
    if (id !== undefined) {
      const answer = await this.ports.backend.takeBack(id).catch(() => undefined);
      if (answer === "taken") this.#late.add(key);
      if (answer !== "back") return;
      this.#heldIds.delete(key);
      const at = this.#queue.findIndex((one) => one.key === key);
      if (at >= 0) this.#queue.splice(at, 1);
      this.#return(key);
      return;
    }
    const at = this.#queue.findIndex((one) => one.key === key);
    if (at >= 0) {
      this.#queue.splice(at, 1);
      this.#return(key);
      return;
    }
    const item = this.#held().find((one) => one.key === key);
    if (item?.id !== undefined && (await this.#boxTakes(item.id))) { this.#return(key); return; }
    // Nobody holds it — pi at rest, and no record of it — so it goes back too; otherwise pi read it, or will.
    if (this.stream.turn === false && !this.#awaitingTurn && this.#held().some((one) => one.key === key)) this.#return(key);
    else this.#late.add(key);
  }

  /** A waiting message back where it was written. The one behind a message that was to start cx's turn now starts it, so its answer is drawn below it. */
  #return(key: string): void {
    const item = this.stream.items.find((one) => one.key === key);
    if (item?.kind !== "user" || !item.pending) return;
    const rest = withdrawn(this.stream, key);
    const lead = item.queued === true ? undefined : rest.items.find((one) => one.kind === "user" && one.pending);
    this.stream = lead === undefined ? rest : { ...rest, items: rest.items.map((one) => (one === lead && one.kind === "user" ? unqueued(one) : one)) };
    this.ports.giveBack([item.text], "asked");
    this.ports.changed("all");
  }

  /**
   * How many times the page has found the box up: a life heard, or an open answered. A command is sent under the count of the moment;
   * an answer to one sent before the box was found up again says nothing of the box now.
   */
  get found(): number { return this.#found; }
  #found = 0;
  /** A command was refused for the box's state while a turn ran: the next `wake` asks the open, and the stream is left to the turn. */
  #doubted = false;

  /** A stream attached that says a turn runs: the box is up while it is heard, whatever an open answers. */
  get #heardRunning(): boolean { return this.#listening !== undefined && working(this.stream); }

  /**
   * A command sent under `found` that the box was not there to take, though the page heard it on: the next `wake` opens it, and every
   * asker shares that one open. One sent before the box was found up since is old news, and changes nothing. A stream that holds a
   * running turn is not let go — that turn's frames are the page's to hear, and what it draws of the turn stands — so the open is asked
   * of the box with the stream kept; any other is let go, and heard again once the open answers.
   */
  notThere(found: number): void {
    if (found !== this.#found || !this.#usable) return;
    if (this.#heardRunning) { this.#doubted = true; return; }
    this.#letGo();
    this.ports.changed("all");
  }

  /** The preview's alone: 关机 was pressed on another page of the account while the start went on. */
  shutMeanwhile(): void {
    this.#endStart();
    this.#press = undefined;
    this.machine = "off";
    this.#startOver();
    this.#asleep();
    this.ports.changed("all");
  }

  /** Switch on, or Try again, from a card: the same open a first message makes. */
  wake(): Promise<boolean> {
    return this.#usable && !this.#doubted ? Promise.resolve(true) : this.#wake();
  }

  /**
   * The person's switch-off, which nothing at work refuses. A run under way is stopped as a second Stop stops it, and messages pi holds
   * are asked back, going back where they were written though pi does not answer: the close ends pi with them in its queue. 正在关机 is
   * drawn from the platform's word, pushed on the stream as it takes the close; a page with no stream reads the account once for it.
   * Answers whether the platform took the close, so the key pressed can turn until that word; with no answer, the account says it.
   */
  async sleep(stops = false): Promise<boolean> {
    if (!(await this.#connected()) || this.computer !== "on" || this.asked !== undefined) return false;
    if (!stops && this.atWork && this.#quietly) return false;
    this.failed = undefined;
    if (stops || this.atWork) await this.#stopped();
    // An organization's close is the box's own, refused while pi works. Once the box has answered the stop, pi rested under it and the
    // page's word of the turn may lag; a stop it did not take leaves pi at work.
    if (this.atWork && this.#quietly && !this.#stepTaken) return false;
    if (!(await this.#wordsBack())) { this.#closeFailed(true); return false; }
    const closing = this.ports.backend.close().catch(() => "failed" as const);
    if (this.#listening === undefined) this.#lookAgain(false);
    const failed = await this.#closed(closing) === "failed";
    this.#closeFailed(failed);
    return !failed;
  }

  /** The close's answer. While none comes the account is read again, and one that goes on saying on ends the close as failed. */
  async #closed(closing: Promise<"closed" | "unanswered" | "failed">): Promise<"closed" | "unanswered" | "failed"> {
    const word = closing.then((one) => (one === "unanswered" ? new Promise<never>(() => undefined) : one));
    let said = await Promise.race([closing, this.#pause(WAIT_MS)]);
    for (let read = 0; read < 3 && this.computer === "on" && said !== "closed" && said !== "failed"; read++) {
      this.#lookAgain(false);
      said = await Promise.race([word, this.#pause(CLOSING_WAIT_MS)]);
    }
    return said ?? (this.computer === "on" ? "failed" : closing);
  }

  /** An organization's computer closes at a member's press by the box's own close, refused at work: it cuts no other's turn. Its admin's press is a person's. */
  get #quietly(): boolean { return this.me?.kind === "signed_in" && isMember(this.me); }

  /** A close or a restart that failed is said, as what was asked, until the platform's word names the computer closing or off. */
  #closeFailed(failed: boolean, asked: "close" | "restart" = "close"): void {
    if (failed && this.machine !== "off") this.failed = asked;
    this.ports.changed("all");
    // The reply is news the account may not have read yet; a computer it already reads off has nothing more to say.
    if (this.machine !== "off") this.#lookAgain(false);
  }

  /** What a press that ends the box waits for of pi, which may never answer. */
  #within(work: Promise<unknown>): Promise<void> {
    return new Promise<void>((resolve) => {
      const cancel = this.ports.later(STOP_WAIT_MS, resolve);
      void work.catch(() => undefined).then(() => { cancel(); resolve(); });
    });
  }

  /**
   * The messages the page holds no end for, back where they were written: as pi gives them up, or from the page's own copy where it does
   * not answer. `false` where an organization's member's pi does not answer: their close is the box's own, which may refuse, and pi then keeps them.
   */
  async #wordsBack(): Promise<boolean> {
    if (this.#held().length === 0) return true;
    await this.#within(this.#takenBack());
    const left = this.#held();
    if (left.length === 0) return true;
    if (this.#quietly) return false;
    this.#handBack(new Set(left.map((item) => item.key)));
    return true;
  }

  /** The run stopped, every message cx has not read going back where it was written; a run that does not end is left to the close. */
  #stopped(): Promise<void> {
    return this.#within(this.stop("off").then(() => this.#delivering));
  }

  /** Stop and switch off, from the computer's card while cx works. */
  stopAndSleep(): Promise<boolean> { return this.sleep(true); }

  /**
   * The seller's restart, from Settings: cx's answer stopped first, as 停止并关机 stops it, then the platform's restart, which closes the
   * box and opens it again on the platform's image. The page then hears the box the restart opened. Whether it came back on: a restart
   * that failed is said as a restart that did not finish.
   */
  async restart(size?: Size, unfit?: (size: Size) => void): Promise<boolean> {
    this.failed = undefined;
    const since = this.me?.kind === "signed_in" ? this.me.onSince : undefined;
    if (this.stoppable) await this.#stopped();
    if ((this.atWork && this.#quietly) || !(await this.#wordsBack()) || !(await this.ports.backend.restart(size).then((refused) => { if (refused !== undefined) unfit?.(refused); return true; }, () => this.#onAfter(since)))) { this.#closeFailed(true, "restart"); return false; }
    this.#asleep();
    this.ports.changed("all");
    return this.#wake();
  }

  /** Whether the account, read now, says the computer came on after `since`: a restart whose answer was lost did happen. */
  async #onAfter(since: number | undefined): Promise<boolean> {
    const at = this.asking(), me = await this.ports.account();
    this.heardAccount(me, at);
    return since !== undefined && me?.kind === "signed_in" && me.onSince !== undefined && me.onSince > since;
  }

  /** pi's own `compact`, asked from cx's card: it runs the model, so it follows the person's last choice of one, as a message does. */
  compact(): Promise<void> {
    return this.#ask("compact", async () => { await this.ports.beforeSend?.(); await this.ports.backend.command({ type: "compact" }); });
  }

  /** A box drawn as last heard may have slept since its stream was let go: it is asked once the next connection has read it. */
  async #connected(): Promise<boolean> {
    return !(this.unheard && this.connection !== "held") || new Promise<boolean>((resolve) => { this.#reread.push(resolve); });
  }

  async #ask(what: "compact", act: () => Promise<void>): Promise<void> {
    if (!(await this.#connected()) || !this.idle) return;
    this.asked = what;
    this.failed = undefined;
    this.ports.changed("all");
    const compactions = this.#compactions;
    // A compaction that ended while the Summarise was answered is what it asked for: a failure answered after it is no longer said.
    try { await act(); } catch (error) {
      if (this.#compactions === compactions) this.#failed = error instanceof Refused && error.words === MODEL_GONE ? { what, why: MODEL_GONE } : { what };
    }
    this.asked = undefined;
    for (const done of this.#answered.splice(0)) done();
    this.ports.changed("all");
  }

  get #unsettled(): boolean { return this.asked !== undefined || this.#serial !== undefined; }

  /** Resolves once nothing asked from cx's card, no Stop and no message being taken back is in flight: a message waits behind them. */
  async #settled(): Promise<void> {
    while (this.#unsettled) await new Promise<void>((resolve) => { this.#answered.push(resolve); });
  }

  /**
   * The person's Stop: one command to the box, which in one step no other tab's message can fall into clears pi's queue, aborts the run,
   * waits for pi to rest and sends on every message it held, in order, the first starting a run. The page's messages not sent yet go after
   * them as they would have.
   *
   * A second Stop stops: pressed while the first is with the box, or while the messages it sent on still wait, it names the page's own
   * to the box, which gives them back with no run started for them; they go back where they were written, in the order sent, with the
   * ones not sent yet. `now` is a waiting message's own way to the first Stop, and never the second; `off` is a Stop that hands back at
   * once, as the second does.
   */
  stop(how: "stop" | "now" | "off" = "stop"): Promise<void> {
    if (this.#stopping !== undefined) {
      if (how !== "now") this.#again = true;
      return this.#stopping;
    }
    if (how !== "now") this.#cut = true;
    this.#stopping = this.#exclusive(async () => {
      try { await this.#halt(how !== "now", how === "off"); } finally {
        this.#stopping = undefined;
        this.#queueGone();
        this.#again = false;
        this.#cut = false;
        this.ports.changed("all");
      }
    });
    this.ports.changed("all");
    return this.#stopping;
  }

  async #halt(stops: boolean, off = false): Promise<void> {
    // pi's abort does not end a dialog's wait, the question tool handing its dialog no signal: each question waiting is let go,
    // unanswered, beside the stop, which pi answers once they are.
    const released = this.#release();
    // A message whose commands are with the box is nobody's until they are answered.
    await this.#going;
    const second = stops && this.#saved.some((key) => this.#waits(key));
    const back = second || this.#again || off;
    const reach = this.#usable || this.link === "opened";
    // The page's own the box may hold: each it took, and each whose send is still with a waking box.
    const own = new Map(this.stream.items.flatMap((item) => (item.kind === "user" && item.pending && !anothers(item) && item.id !== undefined && (item.sentAt !== undefined || this.#posting.has(item.key)) ? [[item.id, item.key] as const] : [])));
    // The box stops in one step no other tab's message falls into: pi's queue cleared, the run aborted, and every message the clear took
    // sent on behind it, but this page's own where the Stop takes them back.
    let beforeStep = false;
    const answer = reach ? await this.ports.backend.command({ type: QUEUE_STOP, back: back ? [...own.keys()] : [] }).catch((error: unknown) => { beforeStep = unknownStop(error); return undefined; }) : undefined;
    // A computer started before the step's image: its run is aborted alone, as before the step, and what waits stays pi's.
    if (beforeStep) await this.ports.backend.command({ type: "abort" }).catch(() => undefined);
    await released;
    const data = record(answer) && !refused(answer) ? answer["data"] : undefined;
    this.#stepTaken = data !== undefined;
    const returned = record(data) && Array.isArray(data["back"]) ? data["back"].flatMap((one) => (record(one) && typeof one["id"] === "string" && own.has(one["id"]) ? [own.get(one["id"])!] : [])) : [];
    this.#refusedBack(data);
    // A second press while the box stopped is a second Stop: what the box sent on of this page's is asked back in a step of its own.
    if (!back && this.#again && data !== undefined) return this.#halt(stops, off);
    if (back) {
      // What the platform keeps goes back only once it gave it back: one the box took meanwhile is a sent message.
      const queued = this.#queue.splice(0).map((one) => one.key);
      const kept = [...new Set([...queued, ...this.stream.items.flatMap((item) => (item.kind === "user" && item.pending && item.held === true ? [item.key] : []))])].filter((key) => this.#heldIds.has(key));
      const fromPlatform = await this.#fromPlatform(kept);
      this.#handBack(new Set([...returned, ...queued.filter((key) => !this.#heldIds.has(key)), ...fromPlatform]));
      return;
    }
    // The box sent this page's messages on: a Stop pressed while they wait is the second, which takes them back. A Stop the box did not
    // take sent nothing on, and the next is a first again.
    if (data !== undefined) this.#saved = [...own.values()];
    if (this.#queue.length > 0) this.#delivering ??= this.#deliver();
  }


  /**
   * Off, pi's queue went with the box, whether or not this page heard the close: what became of a message this page sent that pi held is
   * in the chat's record. The page may not have heard the end of the box's stream, so the store is read past its place, to its end, and
   * one with no record of pi's goes back to its box, once. A Stop of this page's under way decides for the messages it asked back, and
   * this is asked again as it ends. One the page holds to send again, as a Stop keeps the first, is the page's own and goes on as it
   * would; one the platform keeps for the next start was never pi's, and stays.
   */
  #queueGone(): void {
    const gone = this.#gone();
    if (this.machine !== "off" || gone.length === 0) return;
    this.#offRead = new Set(gone.map((item) => item.key));
    if (this.#listening === undefined) this.connect();
  }

  /**
   * The store's record read to its end after an off: a message pi held then with no record of pi's was never read, and goes back once,
   * unless the queue of a pi attached since holds it. Until that end the page's copy is the only one: a page reloaded before it loses the
   * message.
   */
  #offGone(listed: ReadonlySet<string> = new Set()): void {
    const keys = this.#offRead;
    this.#offRead = undefined;
    this.#offLife = false;
    const gone = keys === undefined ? [] : this.#gone().filter((item) => keys.has(item.key) && (item.id === undefined || !listed.has(item.id)));
    if (gone.length > 0) this.#handBack(new Set(gone.map((item) => item.key)));
  }

  #gone(): readonly Echo[] {
    if (this.#stopping !== undefined) return [];
    const own = new Set(this.#queue.map((one) => one.key));
    return this.#held().filter((item) => !own.has(item.key));
  }



  #wake(): Promise<boolean> {
    // A press that joins an open under way is a press too: drawn starting again where a read since said off before the platform saw the open.
    if (this.#opening !== undefined && this.#press === undefined && this.machine !== "on" && this.machine !== "closing") { this.#pressed(); this.ports.changed("all"); }
    return this.#opening ??= this.#open().finally(() => { this.#opening = undefined; this.#doubted = false; });
  }

  /**
   * One open at a time, whoever asked for it. A box between states is a start that goes on: it is asked again for as long as the
   * platform answers so. A session another ask is still opening is an open: the box answered, and pi's life says it is up. Every other answer ends the start. A request that was lost
   * says nothing of the computer: the start goes on, and the account says what it came to (`#named`). An open refused for the balance has the account
   * read too, which then says the balance is under the floor. Only a box known asleep is drawn a start at once: one not read yet, or
   * last heard on and not heard since the page was shown, is drawn a start only once something says it was not on — an open for a box
   * already on answers at once, and nothing says it is switching on.
   */
  async #open(): Promise<boolean> {
    if (!this.canOpen) return false;
    const was = this.link === "waking" || this.link === "opened" || this.machine === "closing" ? "asleep" : this.link;
    if (was === "asleep") this.link = "waking";
    this.failed = undefined;
    this.blocked = undefined;
    this.ports.changed("all");
    const start = this.#beginStart();
    for (let attempt = 0; ; attempt++) {
      const on = new Promise<"on">((done) => { start.on = () => done("on"); });
      const opened = await Promise.race([this.ports.backend.open(() => this.#queue[0]?.message, { on: this.link === "opened", came: () => { if (this.#start === start && !this.#usable) this.link = "opened"; } }).catch(() => failedOpen), start.ended, on]);
      // Past the start's end, what this attempt answers is no longer the page's.
      if (typeof opened === "boolean" || this.#start !== start) return start.ended;
      // On with the request still unanswered: asked again, which a computer on answers at once.
      if (opened === "on") continue;
      // No answer, a status with no word, or the platform's word that it lost the box's reply: the open may still be on its way. It is
      // asked again, and the ask joins it, but not while the account says it is under way or cannot be read. A 401 is lost too: the
      // platform checks a request as it arrives, so one held for minutes and answered so is a second arrival of it, its token out of
      // date by then. Whether the person is signed out is the account's to say, read at once with a new token.
      const lost = opened.kind === "failed" && (opened.status === 401 || opened.reason === "box_unreachable" || (opened.reason === undefined && (opened.status !== undefined || !this.#heardRunning)));
      // A session still opening is a box that answered: pi is up when its life is heard, as after any open.
      // So is one whose session answered anything else: the account, read as the page listens, says what became of the computer.
      if (opened.kind === "open" || opened.kind === "opening" || (this.link === "opened" && !lost && opened.reason !== undefined)) {
        this.#found++;
        this.unloaded = opened.kind === "failed" ? opened.unloaded : undefined;
        // A box heard while the open was on its way is the one it opened.
        if (!this.#usable) {
          // The box speaks on a connection made after it opened.
          this.link = "opened";
          this.connect();
          if (this.unloaded !== undefined) { this.#endStart(); return true; }
          // Switched off again first, it is over: a press after it is a new ask.
          if (!await Promise.race([this.#lifeHeard().then(() => true), start.ended])) return false;
        } else this.#endStart(true);
        // A box last heard on, opened again and heard, is heard as one that came up: it may be another start of it.
        if (was === "awake" && this.#usable) this.ports.heard();
        return true;
      }
      // A running turn's stream says the box is up: while one is heard, what the open answers is the card's alone.
      if (lost || BETWEEN_STATES.includes(opened.reason ?? "")) {
        if (lost) this.#lookAgain(false); else start.seen = false;
        if (!this.#heardRunning && this.link !== "opened") this.#starting();
        do {
          const woke = await Promise.race([this.#pause(OPEN_RETRIES[Math.min(attempt, OPEN_RETRIES.length - 1)]!), start.ended, on]);
          if (this.#start !== start) return start.ended;
          if (woke === "on") break;
          if (lost && this.me?.kind === "signed_out") { this.#notOpened(opened, was); return false; }
        } while (lost && (this.unreachable || this.machine === "starting"));
        continue;
      }
      if (this.#heardRunning) { this.#endStart(); return false; }
      this.#notOpened(opened, was);
      return false;
    }
  }

  /**
   * The start began now, or the one under way: one at a time, so a second press or message joins the start it finds. Its deadline is its
   * own, from its beginning, and ends it as a failed start the seller can press again.
   */
  #beginStart(): Start {
    if (this.#start !== undefined) return this.#start;
    let end!: (up: boolean) => void;
    const ended = new Promise<boolean>((done) => { end = done; });
    const start: Start = { ended, end, seen: false, on: () => undefined };
    this.#start = start;
    this.unreachable = false;
    if (!this.#timers.has("look")) this.#after("look", WAIT_MS, () => this.#lookAgain(false));
    // A start the page asks of a computer the account says is on draws nothing: it is drawn on until the account says otherwise. One
    // asked under a switch-off waits behind it, drawn closing, and is drawn starting from the account's answer once the close is done.
    if (this.machine !== "on" && this.computer !== "closing") { this.#pressed(); this.ports.changed("all"); }
    this.#after("start", preview.bound, () => { if (this.#start === start) this.#notOpened(unheard, "asleep"); });
    return start;
  }

  /** The start under way is over, by life, a refusal, sleep or its deadline: its deadline cannot end a later one, and its waits are let go. */
  #endStart(up = false): void {
    this.#cancel("start");
    const start = this.#start;
    this.#start = undefined;
    this.#startOver();
    start?.end(up);
  }

  /**
   * A start that ended without the box: refused or failed, drawn so with 重试, or answered by no one, the platform out of reach and the
   * box kept as last heard. The one transition for the page's open, the platform's open for a message, and the start's deadline.
   */
  #notOpened(opened: Blocked, was: Link): void {
    this.#endStart();
    this.#press = undefined;
    // The open's answer is newer than every account read asked before it: a start such a read named is over with it, and a read of
    // those that lands later is older than the answer. The account read next names the computer again.
    this.#namedAt = Math.max(this.#namedAt, this.#reads);
    if (this.machine === "starting") this.machine = "off";
    this.#startOver();
    // No box came up to read: what waited on reading it is dropped, as when the platform is out of reach.
    for (const read of this.#reread.splice(0)) read(false);
    const unanswered = opened.kind === "failed" && opened.status === undefined;
    if (unanswered) { if (this.link !== "awake") this.link = was; this.unreachable = true; } else { this.blocked = opened; this.link = "asleep"; }
    // The account is read once more where the platform's answer is not the computer's own: an open it failed may have left the computer
    // on, drawn on as the read names it, and a box taken back is set up again at the next press. A box the page did not hear
    // come up within the bound is the page's own failure, and stands.
    if (unanswered || (opened.kind === "failed" && opened !== unheard) || (opened.kind === "refused" && (opened.reason === "balance" || opened.reason === "not_provisioned"))) this.#lookAgain(false);
    this.ports.changed("all");
  }

  #starting(): void {
    if (this.link === "waking") return;
    this.link = "waking";
    this.ports.changed("all");
  }

  /** Resolves when the box names its life, or after `LIFE_WAIT_MS`, whichever comes first. */
  #lifeHeard(): Promise<void> {
    return new Promise((resolve) => {
      const waiter = { done: (): void => { cancel(); resolve(); } };
      const cancel = this.ports.later(LIFE_WAIT_MS, () => { this.#lifeWaiters = this.#lifeWaiters.filter((one) => one !== waiter); resolve(); });
      this.#lifeWaiters = [...this.#lifeWaiters, waiter];
    });
  }

  /** Resolves after `ms`. */
  #pause(ms: number): Promise<void> {
    return new Promise((resolve) => { this.ports.later(ms, resolve); });
  }

  /** A frame of the connection the page holds, or the page's own word that cx says a tutorial line, which says nothing of the box. */
  receive(event: StreamEvent): void {
    if (event.event === CX_SAYS) {
      const said = readCxSays(event.data);
      if (said !== undefined) { this.stream = cxSays(this.stream, said); this.ports.changed("stream"); }
      return;
    }
    this.answered = true;
    const data = record(event.data) ? event.data : {};
    const was = this.link;
    const lived = this.stream.epoch;
    if (event.event === "life") {
      this.served = true;
      this.#found++;
      this.#endStart(true);
      this.link = "awake";
      this.unloaded = undefined;
      // The box's life says nothing of what the computer is: the account is read, and its answer draws it.
      this.#lookAgain(false);
      this.#failures = 0;
      this.#unheardSince = false;
      this.#broken = false;
      if (this.connection === "reconnecting") this.connection = "open";
      for (const read of this.#reread.splice(0)) read(true);
      if (this.#awaitingTurn && !this.#timers.has("turn")) this.#armTurn();
    }
    if (event.event === "machine") {
      const { state } = data;
      if (state === "on" || state === "closing") this.#named(state, this.asking(), false);
    }
    if (event.event === "sleep") {
      const due = data["dueInMs"];
      // The box's word that it closes now asks the account, which says it closing until it is off.
      if (due === 0) this.#lookAgain(false);
      this.sleepDueAt = typeof due === "number" && Number.isFinite(due) && due >= 0 ? this.ports.now() + due : undefined;
    }
    if (event.event === "turn") { this.#awaitingTurn = false; this.#cancel("turn"); }
    if (event.event === "helpers" && typeof data["running"] === "number" && Number.isInteger(data["running"]) && data["running"] >= 0 && this.#listening !== undefined) this.#helpers = { on: this.#listening, running: data["running"] };
    if (event.event === "work" && typeof data["work"] === "string" && this.#listening !== undefined) this.#boxWork = { on: this.#listening, running: data["work"] === "turn" || data["work"] === "helper" };
    if (event.event === "life" && this.#offRead !== undefined) this.#offLife = true;
    if (event.event === "queue" && this.#offLife) this.#offGone(new Set((readWaiting(data["waiting"]) ?? []).map((row) => row.id)));
    this.stream = reduce(this.stream, event);
    // The line names what waits: of the ids this tab kept, those are its messages again, and any other was read, given back or taken back.
    // Only a send adds one: a message the platform keeps is drawn in every tab, whoever sent it.
    if (event.event === "queue" && this.ports.sentHere !== undefined) {
      this.stream = ownAgain(this.stream, this.ports.sentHere.read());
      this.ports.sentHere.write(this.ports.sentHere.read().filter((id) => this.stream.items.some((item) => item.kind === "user" && item.pending && item.id === id)));
    }
    // A wait on the earlier part of a life ends with that life: a new one has its own, or none.
    if (this.stream.epoch !== lived) this.loadingEarlier = this.earlierFailed = false;
    if (working(this.stream) && !this.#timers.has("look")) this.#after("look", WAIT_MS, () => this.#lookAgain());
    if (this.#heldAnswers.size > 0) this.#askedAgain();
    // A Summarise that did not finish is over once a compaction is: its summary landed, or pi is done writing one.
    if ((event.event === "entry" && record(data["body"]) && data["body"]["form"] === "compaction") || (event.event === "compaction" && data["running"] === false)) {
      this.#compactions++;
      if (this.failed === "compact") this.failed = undefined;
    }
    this.#untidy();
    this.#timeAsked();
    if (event.event === "turn" && data["running"] === false) this.#rested();
    this.#keepPlace();
    if (event.event === "life" && typeof data["epoch"] === "string") {
      const heard = this.#lifeWaiters;
      this.#lifeWaiters = [];
      for (const one of heard) one.done();
    }
    if (event.event === "board" || event.event === "life") this.ports.board?.(event.event, event.event === "board" ? readBoardSaid(event.data) : undefined);
    if (event.event === "packages") this.ports.spoke?.();
    if (event.event === "end") { this.#ended(typeof data["reason"] === "string" ? data["reason"] : "", typeof data["status"] === "number" ? data["status"] : undefined); return; }
    if ((was !== "awake" || (this.#reheard && event.event === "life")) && this.link === "awake") { this.#reheard = false; this.ports.heard(); }
    else if (event.event === "life" && was === "awake" && lived !== undefined && this.stream.epoch !== lived) this.ports.life?.();
    this.ports.changed(event.event === "delta" || event.event === "entry" ? "piece" : event.event === "entries" ? "stream" : "all");
  }

  /**
   * A stream that ends while the page's own open is in flight, before that open answered, is the open's to follow: the open connects
   * again. Otherwise the end sets no state of the computer's: the account says it. `box_unavailable` with routing's 409 reads the account
   * at once; a `box_ended` and a `box_unavailable` routing could not say take the broken-stream path, the account read and the stream
   * asked again, and that read says off, closing or on.
   */
  #ended(reason: string | undefined, status?: number): void {
    this.answered = true;
    this.#listening = undefined;
    this.#closeStream = undefined;
    // The store read to its end with the computer off: a message of this page's with no record of pi's was never read, and goes back once.
    if (reason === "box_unavailable") { this.served = true; this.#offGone(); }
    if ((this.#opening !== undefined || this.#holding.size > 0) && this.link !== "opened") { this.connection = "idle"; this.#starting(); this.ports.changed("all"); return; }
    // A stream that ends under a close the account said is that close's end: the account is read at once, which says off or closing.
    const next: Next = this.machine === "closing" ? { kind: "read", ms: 0 } : afterEnd(reason, this.#failures, status);
    // Every end reads the account once: it, not the end, says what the computer is. Routing's word that the box is not there to listen to
    // says off, closing or on its way.
    // The second connection asks the computer only for what comes after the platform's copy: the page makes it once by itself.
    if (next.kind === "hold" && this.ports.now() - this.#mended > MENDED_MS) { this.#mended = this.ports.now(); this.retry(); return; }
    if (next.kind === "hold") { this.connection = "held"; this.#lookAgain(false); }
    else if (next.kind === "read") {
      this.connection = "idle";
      // Routing and the account read the box apart for a while (a stop no close asked, a close undone, Fly slow): the read is asked at once,
      // and an account still saying on is listened to only once the broken-connection wait has passed.
      if (next.ms > 0) { this.#failures++; this.#after("connect", next.ms, () => this.#lookAgain(false)); }
      this.#lookAgain(false);
    }
    else if (next.kind === "now") { this.connect(); this.#lookAgain(false); return; }
    else {
      this.#failures++;
      this.connection = "reconnecting";
      // The box is not heard until a connection reaches it again: a message meanwhile opens it first, which a box still on answers at once.
      this.#broken = true;
      // The account is read before the stream is asked again: a stream's 401 reads as a broken connection, and the renewal follows from this read.
      this.#after("connect", next.ms, () => this.#lookAgain(false));
    }
    for (const read of this.#reread.splice(0)) read(true);
    this.ports.changed("all");
  }

  /** No turn runs: what waited on its end goes on, and the messages a Stop kept for the run that is over are no longer a Stop's to give back. */
  #rested(): void {
    if (this.#going === undefined && !this.#queue.some((one) => this.#saved.includes(one.key))) this.#saved = [];
  }

  #untidy(): void {
    if (!this.stream.tidying) for (const done of this.#tidied.splice(0)) done();
  }

  #asleep(): void {
    this.#endStart();
    // An answer held for its card asked again waited on the computer being on: a life that ends without that asking has not taken it.
    if (this.link === "awake") for (const [ask, held] of this.#heldAnswers) { this.#heldAnswers.delete(ask); held.done(false); }
    if (this.failed === "close" || this.failed === "restart") this.failed = undefined;
    // pi went with the box, and what it waited on with it: a card left would take no answer, no turn runs and no summary is being
    // written, though the box went before it said so. An option card stands, for its package to ask again once the computer is on.
    if (this.stream.turn !== undefined || this.stream.tidying) this.stream = { ...this.stream, turn: undefined, tidying: false };
    // pi's queue went with it: another page's message is drawn from it no more.
    this.stream = waitingIn(this.stream, []);
    const standing = this.stream.dialogs.filter(isOptionCard);
    if (standing.length !== this.stream.dialogs.length) { this.stream = { ...this.stream, dialogs: standing }; this.#timeAsked(); }
    for (const done of this.#tidied.splice(0)) done();
    for (const read of this.#reread.splice(0)) read(true);
    this.link = "asleep";
    this.unloaded = undefined;
    this.#unheardSince = false;
    this.#broken = false;
    this.connection = this.connection === "held" ? "held" : "idle";
    this.sleepDueAt = undefined;
    this.#awaitingTurn = false;
    this.#cancel("turn");
  }

  /** Writes the life the page shows, when it changed, under the account it was shown to. */
  #keepPlace(): void {
    const epoch = this.stream.epoch;
    if (this.me?.kind !== "signed_in" || epoch === undefined || epoch === this.#kept) return;
    const word = placeWord(this.me.account, epoch);
    if (word === undefined) return;
    this.#kept = epoch;
    // A store that is full or refused costs only the next reload's pick-up, never the frame being drawn.
    try { this.ports.place.write(word); } catch { /* not kept */ }
  }

  /**
   * The person's answer to a dialog, sent to pi: once the box has taken it the card folds by it. False when it did not get there — the
   * box asleep, the platform out of reach, another answer taken first — and the dialog stays for another try while its turn runs.
   * One pi takes just before its computer stops can be lost, though the page draws it taken.
   * `folds` is the card that folds by it: the dialog's own, unless another card stands for its asking.
   */
  async answer(id: string, answer: DialogAnswer, folds = id): Promise<boolean> {
    const card = this.stream.dialogs.find((one) => one.id === folds);
    if (card !== undefined && isOptionCard(card) && this.link !== "awake") return this.#whenAskedAgain(card.form.ask, id, answer);
    // One question takes one answer: while one is on its way another, a press on its card or the Stop's Skip, is not sent, and is told so.
    if (this.stream.answering.some((sent) => sent.id === folds)) return false;
    this.stream = answering(this.stream, folds);
    const took = await this.ports.backend.command({ type: DIALOG_ANSWER, id, ...answer }).then(() => true, () => false);
    this.stream = took ? letGo(this.stream, folds, answer) : unanswered(this.stream, folds);
    this.#timeAsked();
    this.ports.changed("stream");
    return took;
  }

  /**
   * An option card answered while the computer is off: the computer is switched on, as for a message, and the answer goes to the card its
   * package asks again. False when the computer would not come on.
   */
  #whenAskedAgain(ask: string, id: string, answer: DialogAnswer): Promise<boolean> {
    return new Promise<boolean>((done) => {
      this.#heldAnswers.get(ask)?.done(false);
      this.#heldAnswers.set(ask, { id, answer, done });
      void this.#wake().then((opened) => {
        if (opened || this.#heldAnswers.get(ask)?.done !== done) return;
        this.#heldAnswers.delete(ask);
        done(false);
      });
    });
  }

  /**
   * A plugin card's answer once its press's install has landed, sent to the id pressed: pi asks the card again at each reload, and cx's
   * computer hands an answer to an older id of an asking to the newest pi asked. The card that stands for the asking folds by it. With no
   * computer awake it is not taken: a computer the seller switched off is not switched on again for it. An asking already answered, by
   * the package's record or this page's fold, takes no second answer: the first to land answered cx, and this one sends and says nothing
   * (undefined).
   */
  answerAgain(ask: string, id: string, answer: DialogAnswer): Promise<boolean | undefined> {
    if (answeredAsk(this.stream, ask)) return Promise.resolve(undefined);
    if (this.link !== "awake") return Promise.resolve(false);
    return this.answer(id, answer, this.stream.dialogs.find((one) => isOptionCard(one) && one.form.ask === ask)?.id ?? id);
  }

  /** A card asked again for an asking whose answer waits in this tab: the answer goes to it. */
  #askedAgain(): void {
    for (const [ask, held] of this.#heldAnswers) {
      const again = this.stream.dialogs.find((one) => isOptionCard(one) && one.form.ask === ask && one.id !== held.id);
      if (again === undefined) continue;
      this.#heldAnswers.delete(ask);
      void this.answer(again.id, held.answer).then(held.done);
    }
  }

  /** Every question that holds cx let go, unanswered, one after another in the order asked; one sent meanwhile goes with them. An option card holds nothing, and stays. */
  #release(): Promise<void> {
    return this.#releasing ??= (async () => {
      const tried = new Set<string>();
      const holding = (): readonly Dialog[] => this.stream.dialogs.filter((one) => !isOptionCard(one));
      for (let one = holding()[0]; one !== undefined; one = holding().find((next) => !tried.has(next.id))) {
        tried.add(one.id);
        await this.answer(one.id, { cancelled: true });
      }
    })().finally(() => { this.#releasing = undefined; });
  }

  /**
   * pi answers a dialog the package gave a time by itself when that runs out, and says nothing: the page folds the card then, as pi
   * counts. One the package gave no time has no clock here: it folds when the platform says the box took an answer to it, the seller's,
   * or with the turn's end or the computer's sleep; nobody answers it for the seller. A notice goes
   * once it has stood long enough. A page nobody looks at counts on, since pi does.
   */
  #timeAsked(): void {
    const held = [...this.stream.dialogs, ...this.stream.notices];
    for (const [id, cancel] of this.#closing) if (!held.some((one) => one.id === id)) { cancel(); this.#closing.delete(id); }
    for (const one of held) {
      if (this.#closing.has(one.id)) continue;
      if (one.method === "notify") this.#closing.set(one.id, this.ports.later(NOTICE_MS, () => this.#close(one.id)));
      else if (one.timeout !== undefined) this.#closing.set(one.id, this.ports.later(one.timeout, () => this.#fold(one.id, { cancelled: true })));
    }
  }

  #fold(id: string, answer: DialogAnswer): void {
    this.stream = letGo(this.stream, id, answer);
    this.#timeAsked();
    this.ports.changed("stream");
  }

  #close(id: string): void {
    this.stream = closed(this.stream, id);
    this.#timeAsked();
    this.ports.changed("stream");
  }

  /** Runs `then` after `ms`, in its own slot; hiding the page cancels every slot. */
  #after(name: Timer, ms: number, then: () => void): void {
    this.#cancel(name);
    this.#timers.set(name, this.ports.later(ms, () => { this.#timers.delete(name); then(); }));
  }

  #cancel(name: Timer): void {
    this.#timers.get(name)?.();
    this.#timers.delete(name);
  }

  #stop(): void {
    const close = this.#closeStream;
    this.#listening = undefined;
    this.#closeStream = undefined;
    close?.();
  }
}
