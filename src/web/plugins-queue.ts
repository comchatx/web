/**
 * The queue: the installs and updates that wait their turn on cx's computer, first in Yours while it holds anything (ruled 2026-11-10).
 * What it holds is the platform's list, and before it an install pressed while cx's computer is not on, until it is written down: each install or update the account's row still keeps, in
 * the row's order, and each failure the computer reported that the list keeps until 重试 or 取消. Where each stands is read from that
 * order and the computer's state, as the computer runs one at a time, in the list's order, when no answer of cx's is going.
 */
import { nameIn, type Plugin } from "./catalogue.js";
import type { Click, ClickEnd, PackageList } from "./backend.js";
import { h, type Child } from "./dom.js";
import { piWords } from "./plugins-cards.js";
import { iconAct, rowIcon } from "./plugins-row.js";
import { doingName, sentences, type Busy } from "./plugins-doing.js";
import { spinner } from "./waiting.js";
import type { Language, StringKey } from "./strings.js";

type Say = (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;

/** Waiting for cx's answer to end, for its turn behind the one running; running; or failed. */
export type Stands = "turn" | "running" | "failed";
export type QueueAct = "install" | "update";
/** One row: the plugin, the act, where it stands, the entry's id while it waits, none before its press is written down, and npm's words where it failed. */
export type QueueRow = { readonly plugin: Plugin; readonly act: QueueAct; readonly stands: Stands; readonly source: string; readonly id?: string; readonly reason?: string; /** pi's own words, where pi is what refused. */ readonly detail?: string };

/** cx's computer as cx's card holds it: off (or closing), starting, or on. */
export type Power = "off" | "starting" | "on";
/**
 * What the queue reads beside the list. `installed` says whether the list names a source; undefined where no list says so, as the
 * platform's queue alone does not. `on` is whether cx's computer is on: off or starting it runs nothing, so nothing in the queue runs.
 */
export type Computer = { readonly installed?: (source: string) => boolean | undefined; readonly on?: boolean };

export const queued = (op: Click["op"]): op is QueueAct => op === "install" || op === "update";

/**
 * The rows, failures first, oldest first, then what waits in the row's order: with cx's computer on the first runs and the rest wait their
 * turn, whether or not cx is answering; off or starting, every one waits, as the platform's list kept while it is off says them. A failure the list keeps
 * for a source that something waits on again is that click's, and is not drawn; nor is a failed update of a package no longer installed,
 * which has nothing to update.
 */
export function queueOf(list: PackageList | undefined, of: (source: string) => Plugin | undefined, computer: Computer): readonly QueueRow[] {
  if (list?.waiting === undefined) return [];
  const waits = list.waiting.filter((one): one is Click & { readonly op: QueueAct } => queued(one.op));
  const failures = (list.ends ?? []).filter((end): end is ClickEnd & { readonly op: QueueAct } => !end.ok && queued(end.op) && !waits.some((one) => one.source === end.source) && (end.op !== "update" || computer.installed?.(end.source) !== false)).sort((a, b) => a.at - b.at);
  const rows: QueueRow[] = [];
  for (const end of failures) {
    const plugin = of(end.source);
    // pi's words are quoted as pi's; what cx's computer said of an op in its own words is never shown.
    if (plugin !== undefined) rows.push({ plugin, act: end.op, stands: "failed", source: end.source, ...(end.reason === undefined ? {} : { reason: end.reason }), ...(end.reason !== "pi_failed" || end.detail === undefined ? {} : { detail: end.detail }) });
  }
  // A click the list names ahead of the queue's — a pick, a switch — runs before them: the first of the queue runs only once nothing is ahead of it.
  const ahead = list.waiting.length > 0 && !queued(list.waiting[0]!.op);
  waits.forEach((click, place) => {
    const plugin = of(click.source);
    if (plugin === undefined) return;
    const stands: Stands = place === 0 && !ahead && computer.on !== false ? "running" : "turn";
    rows.push({ plugin, act: click.op, stands, source: click.source, id: click.id });
  });
  return rows;
}

/** The row a plugin's install stands at in the queue, failed or not: what Discover's card draws in ✓'s place. */
export const installRow = (rows: readonly QueueRow[], plugin: Plugin): QueueRow | undefined => rows.find((row) => row.act === "install" && row.plugin.id === plugin.id);
/** Whether a plugin's update is in the queue, waiting or failed: its row there holds its presses, and its shelf's row offers no Update. */
export const updateQueued = (rows: readonly QueueRow[], plugin: Plugin): boolean => rows.some((row) => row.act === "update" && row.plugin.id === plugin.id);
/**
 * Whether Update is held back for a plugin: its update is in the queue, waiting or failed, or ended well beside a list the platform
 * answered from the account's row while changes wait, whose packages still name the version before it. The next list cx's computer
 * answers itself decides: after an update that ended well, a version npm publishes meanwhile is offered only from that list on.
 */
export const updateHeld = (list: PackageList | undefined, rows: readonly QueueRow[], plugin: Plugin, source: string | undefined): boolean =>
  updateQueued(rows, plugin) || (list?.asleep === true && (list.ends ?? []).some((end) => end.op === "update" && end.ok && end.source === source));
/** The row cx's computer runs, for the line above the message box. */
export const runningRow = (rows: readonly QueueRow[]): QueueRow | undefined => rows.find((row) => row.stands === "running");

/** A row's line: where it stands, one line for one state, the same for an install and an update but for its verb. */
export function standsWords(say: Say, row: QueueRow): string {
  const update = row.act === "update";
  switch (row.stands) {
    case "turn": return say(update ? "pl.q.turnUpdate" : "pl.q.turnInstall");
    case "running": return say(update ? "pl.q.updating" : "pl.q.installing");
    case "failed": return say(update ? "pl.fail.updateHere" : "pl.fail.installHere");
  }
}

/** A plugin row's head as the page draws it on a shelf: its tile, its name, which is the row's link, with the marks beside it, and its line. */
export type RowHead = { readonly tile: Child; readonly name: HTMLElement; readonly line: string };
/** What a queue row is drawn with: the words, the head a shelf's row of the plugin has, and the two presses. */
export type QueueContext = {
  readonly say: Say;
  readonly language: Language;
  readonly head: (plugin: Plugin, focus: string) => RowHead;
  readonly cancel: (row: QueueRow) => void;
  /** The row's × as its press is: turning from the press until the page has read the queue again. */
  readonly cancelling?: (row: QueueRow, control: HTMLButtonElement) => HTMLButtonElement;
  readonly retry: (row: QueueRow) => void;
  /** A member of an organization: what fails is theirs to take back, never to try again, and what waits is the admin's to cancel. */
  readonly member?: boolean;
  /** A press of 重试 that waits for the computer, where its key stood. */
  readonly busy?: (plugin: Plugin) => Busy | undefined;
};

/** Where the keyboard is put on a row's end: 取消 by the row's source, 重试 beside it. */
export const cancelPlace = (row: QueueRow): string => `cancel ${row.act} ${row.source}`;
export const retryPlace = (row: QueueRow): string => `retry ${row.act} ${row.source}`;

/**
 * A failed install or update in the page's words under a message on the chat: the plugin's sentence, then why where cx's computer stopped
 * it at its bound, or npm's words quoted. While a 重试
 * runs, it keeps the sentence alone. The queue's row says the failure without its reason.
 */
export function failedLine(say: Say, language: Language, row: QueueRow): HTMLElement {
  const failed = row.stands === "failed";
  // An op cx's computer stopped at its four minutes says so in the page's words; pi's own refusal is quoted after the sentence.
  const named = sentences([say(row.act === "update" ? "pl.fail.update" : "pl.fail.install", { name: nameIn(row.plugin, language) }), failed && row.reason === "timed_out" ? say("pl.why.long") : undefined]);
  const words = failed && row.detail !== undefined && row.detail.trim() !== "" ? say("signIn.quoted", { words: piWords(row.detail) }) : "";
  return h("span", { class: "pl-failed-text", role: failed ? "alert" : "status" },
    named, words !== "" && " ", words !== "" && h("span", { class: "pl-failed-words", lang: "en" }, words));
}

/** 重试 under a message on the chat. */
function retryButton(say: Say, language: Language, row: QueueRow, retry: () => void): HTMLElement {
  return h("button", { type: "button", class: "pl-again", "aria-label": say(row.act === "update" ? "pl.q.retryUpdate" : "pl.q.retryInstall", { name: nameIn(row.plugin, language) }), onclick: retry }, say("pl.tryAgain"));
}

/**
 * A row of the queue, one row's height as every row of 我的 (sheet 1, ruled 2026-11-13): the head a shelf's row of the plugin has, and at its
 * end where it stands. Waiting, a still ring and its word, and ×, which takes it back. Running, the ring turns and × keeps its place and
 * takes no press: nothing stops an install under way but the computer's close. Failed, the alert mark and 「安装失败。」, with no reason, then
 * the retry mark and ×.
 */
export function queueRow(context: QueueContext, row: QueueRow): HTMLElement {
  const { say, language } = context;
  const update = row.act === "update";
  const name = nameIn(row.plugin, language);
  const drawn = iconAct("close", say(update ? "pl.q.cancelUpdate" : "pl.q.cancelInstall", { name }), () => context.cancel(row), { off: row.stands === "running" || (row.stands === "turn" && row.id === undefined), focus: cancelPlace(row) });
  // × stands only on a row that can be called off; the running one keeps its room, so the words of the queue stand in one line.
  const cancel = row.stands === "running" ? h("span", { class: "pl-q-none", "aria-hidden": "true" }) : context.cancelling?.(row, drawn) ?? drawn;
  const word = (words: string): HTMLElement => h("span", { class: "pl-q-state-word" }, words);
  const waits = context.busy?.(row.plugin);
  const end: readonly Child[] = row.stands === "failed"
    ? [h("span", { class: "pl-q-state pl-q-state-bad", role: "alert" }, rowIcon("alert"), word(say(update ? "pl.fail.updateHere" : "pl.fail.installHere"))),
      context.member !== true && (waits !== undefined ? h("button", { type: "button", class: "f-icon", "aria-disabled": "true", "aria-busy": "true", "aria-label": doingName(say, language, row.plugin, waits), "data-focus": retryPlace(row) }, spinner()) : iconAct("again", say(update ? "pl.q.retryUpdate" : "pl.q.retryInstall", { name }), () => context.retry(row), { focus: retryPlace(row) })), cancel]
    : [h("span", { class: "pl-q-state", role: row.stands === "running" ? "status" : undefined }, h("span", { class: row.stands === "running" ? "pl-spin" : "pl-spin pl-still", "aria-hidden": "true" }), word(standsWords(say, row))), (context.member !== true || row.stands === "running") && cancel];
  const head = context.head(row.plugin, `queue ${row.act} ${row.source}`);
  return h("li", { class: `pl-row-item pl-q-row pl-q-${row.stands}`, "data-source": row.source },
    h("div", { class: "pl-row" }, head.tile,
      h("span", { class: "pl-row-text" }, head.name, h("span", { class: "quiet pl-row-line" }, head.line))),
    h("span", { class: "pl-row-end f-marks" }, ...end));
}

/** The queue's section, first in Yours, with its count as every shelf's; nothing where it holds nothing. */
export function queueSection(context: QueueContext, rows: readonly QueueRow[]): HTMLElement | undefined {
  if (rows.length === 0) return undefined;
  return h("section", { class: "pl-shelf pl-queue", id: "queue" },
    h("div", { class: "pl-shelf-head" }, h("h2", {}, context.say("pl.q.queue"), h("span", { class: "count" }, String(rows.length)))),
    h("ul", { class: "pl-list pl-rows" }, ...rows.map((row) => queueRow(context, row))));
}

/** A row's own name across its clicks: 重试 makes a new click, and the row it makes is the same row to the seller. */
export const rowKey = (row: Pick<QueueRow, "act" | "source">): string => `${row.act} ${row.source}`;

/**
 * Notes, at a drawing, what each message still waiting for pi waits behind: every row of the queue that has not failed, by the key of the
 * message's echo, which pi's record of it keeps. Rows seen failed are kept as such until they leave the queue, so a 重试 pressed for one
 * is still said under the message while it runs again.
 */
export function noteWaited(waited: Map<string, Set<string>>, seenFailed: Set<string>, rows: readonly QueueRow[], held: readonly string[]): void {
  const keys = new Set(rows.map(rowKey));
  for (const key of [...seenFailed]) if (!keys.has(key)) seenFailed.delete(key);
  for (const row of rows) if (row.stands === "failed") seenFailed.add(rowKey(row));
  const ahead = rows.filter((row) => row.stands !== "failed").map(rowKey);
  if (ahead.length === 0) return;
  for (const said of held) waited.set(said, new Set([...(waited.get(said) ?? []), ...ahead]));
}

/**
 * What the chat says under a message that waited behind the queue (as ruled): each install or update it waited for that failed, with
 * 重试; one 重试 was pressed for here while it runs again; nothing once it lands or is taken back.
 */
export function failedUnder(rows: readonly QueueRow[], waited: ReadonlySet<string>, retried: ReadonlySet<string>): readonly QueueRow[] {
  return rows.filter((row) => waited.has(rowKey(row)) && (row.stands === "failed" || retried.has(rowKey(row))));
}

/**
 * What the chat says under a message: the failure line the queue's row draws, in the page's failure block, with 重试, whose place
 * turns the ring while it runs again.
 */
export function failureUnder(say: Say, language: Language, row: QueueRow, retry: (() => void) | undefined, retrying = false): HTMLElement {
  const update = row.act === "update";
  // A member tries nothing again: the line says what failed, and the admin installs.
  return h("div", { class: "pl-failed pl-failed-chat", "data-for": rowKey(row) }, failedLine(say, language, row),
    retry !== undefined && h("span", { class: "pl-failed-acts" }, row.stands === "failed" && !retrying ? retryButton(say, language, row, retry)
      : busyKey(say(update ? "pl.doing.updateName" : "pl.doing.installName", { name: nameIn(row.plugin, language) }), say("pl.tryAgain"))));
}
const busyKey = (doing: string, word: string): HTMLElement =>
  h("button", { type: "button", class: "pl-again pl-busy pl-hold", "aria-disabled": "true", "aria-busy": "true", "aria-label": doing },
    h("span", { class: "pl-hold-word", "aria-hidden": "true" }, word), spinner());
/**
 * The same block where pi does not start for a plugin: its name and the key that turns it off, or, where the list has none for the
 * file pi named, the way to the Plugins page. A member turns no plugin off, so the line says it alone.
 */
export function unloadedUnder(say: Say, language: Language, words: string, plugin: Plugin | undefined, busy: boolean, press: (() => void) | undefined): HTMLElement {
  const name = plugin === undefined ? "" : nameIn(plugin, language);
  const key = say(plugin === undefined ? "pl.manage" : "pl.c.turnOff", { name });
  return h("div", { class: "pl-failed pl-failed-chat" },
    h("span", { class: "pl-failed-text", role: "alert" }, say(plugin === undefined ? "pl.fail.loadNone" : "pl.fail.load", { name }), " ", h("span", { class: "pl-failed-words", lang: "en" }, say("signIn.quoted", { words: piWords(words) }))),
    press !== undefined && h("span", { class: "pl-failed-acts" }, busy ? busyKey(say("pl.doing.offName", { name }), key) : h("button", { type: "button", class: "pl-again", onclick: press }, key)));
}
