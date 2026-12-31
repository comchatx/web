// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import type { Click, ClickEnd, PackageList } from "./backend.js";
import type { Plugin } from "./catalogue.js";
import { h } from "./dom.js";
import { failedUnder, failureUnder, noteWaited, queueOf, queueRow, queueSection, rowKey, runningRow, standsWords, updateQueued, type QueueContext, type QueueRow } from "./plugins-queue.js";
import { lineOf } from "./step-line.js";
import { EMPTY } from "./stream-model.js";
import { text, type StringKey } from "./strings.js";
import { ringed } from "./waiting.js";

const plugin = (id: string, name = id): Plugin => ({ id, name, author: "ComChatX", section: "extensions", about: { en: "", zh: "" }, builds: [], box: { package: id, source: `npm:${id}`, skills: [] } } as unknown as Plugin);
const PLUGINS = ["lw", "kp", "pdf"].map((id) => plugin(id));
const of = (source: string): Plugin | undefined => PLUGINS.find((one) => `npm:${one.id}` === source);
const click = (id: string, op: Click["op"] = "install"): Click => ({ id: `e-${id}-${op}`, op, source: `npm:${id}` });
const end = (id: string, at: number, op: ClickEnd["op"] = "install", ok = false): ClickEnd => ({ op, source: `npm:${id}`, ok, reason: "pi_failed", detail: "npm error code ETIMEDOUT", at });
const list = (more: Partial<PackageList>): PackageList => ({ packages: [{ name: "pdf", version: "1.0.0", source: "npm:pdf" } as never], onImage: [], asleep: false, waiting: [], ends: [], ...more });
const at = (rows: readonly QueueRow[]): readonly string[] => rows.map((row) => `${row.plugin.id} ${row.act} ${row.stands}`);
const idle = {} as const;

describe("where each row of the queue stands", () => {
  it("runs the first on a computer that is on, the rest waiting their turn, in the row's order", () => {
    expect(at(queueOf(list({ waiting: [click("kp"), click("lw"), click("pdf", "update")] }), of, idle))).toEqual(["kp install running", "lw install turn", "pdf update turn"]);
  });
  it("runs none of them with cx's computer off or starting: the list the platform kept gives two waiting rows, each × live, and the line above the message box says no install", () => {
    const kept = list({ asleep: true, waiting: [click("lw"), click("kp")] });
    for (const power of [false, undefined]) expect(at(queueOf(kept, of, power === undefined ? {} : { on: power }))).toEqual(power === false ? ["lw install turn", "kp install turn"] : ["lw install running", "kp install turn"]);
    const rows = queueOf(kept, of, { on: false });
    expect(runningRow(rows)).toBeUndefined();
    expect(lineOf({ stream: EMPTY, atWork: false, starting: false, on: false, installing: undefined })).toBeUndefined();
    const say = (key: StringKey, values?: Record<string, string | number>): string => text("zh", key, values);
    const drawn = rows.map((row) => queueRow({ say, language: "zh", head: (one: Plugin) => ({ tile: h("span"), name: h("strong", {}, one.name), line: "" }), cancel: () => undefined, retry: () => undefined } as unknown as QueueContext, row));
    expect(drawn.map((row) => [row.querySelector(".pl-q-state-word")?.textContent, row.querySelector(".pl-spin")?.classList.contains("pl-still"), row.querySelector("button")?.disabled])).toEqual([["等待安装", true, false], ["等待安装", true, false]]);
  });
  it("runs none of them while a click ahead of the queue, a switch, is the computer's first", () => {
    expect(at(queueOf(list({ waiting: [click("pdf", "off"), click("lw")] }), of, idle))).toEqual(["lw install turn"]);
  });
  it("draws failures first, oldest first, and no failure of a source something waits on again", () => {
    const rows = queueOf(list({ waiting: [click("lw")], ends: [end("pdf", 9, "update"), end("kp", 3), end("lw", 1), end("pdf", 2, "on")] }), of, idle);
    expect(at(rows)).toEqual(["kp install failed", "pdf update failed", "lw install running"]);
    expect(rows[0]!.detail).toBe("npm error code ETIMEDOUT");
  });
  it("draws no failed update of a package no longer installed, nor a click done, nor anything of a list that says nothing of clicks", () => {
    const installed = (source: string): boolean => source === "npm:pdf";
    expect(at(queueOf(list({ ends: [end("kp", 2, "update"), end("pdf", 3, "update"), end("lw", 4, "install", true)] }), of, { ...idle, installed }))).toEqual(["pdf update failed"]);
    expect(queueOf({ packages: [], onImage: [], asleep: false }, of, idle)).toEqual([]);
    expect(queueOf(undefined, of, idle)).toEqual([]);
  });
  it("names the row running, and an update in the queue, failed or not", () => {
    const rows = queueOf(list({ waiting: [click("kp"), click("pdf", "update")], ends: [end("lw", 1, "update")] }), of, idle);
    expect([runningRow(rows)?.plugin.id, updateQueued(rows, plugin("pdf")), updateQueued(rows, plugin("lw")), updateQueued(rows, plugin("kp"))]).toEqual(["kp", true, true, false]);
  });
});

const say = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("zh", key, values);

it("says where a row stands in one line for each state, an install's and an update's by their verbs", () => {
  const row = (stands: QueueRow["stands"], act: QueueRow["act"]): QueueRow => ({ plugin: plugin("kp"), act, stands, source: "npm:kp" });
  const states = ["turn", "running", "failed"] as const;
  expect(states.map((one) => standsWords(say, row(one, "install")))).toEqual(["等待安装", "正在安装", "安装失败。"]);
  expect(states.map((one) => standsWords(say, row(one, "update")))).toEqual(["等待更新", "正在更新", "更新失败。"]);
});

describe("a row of the queue", () => {
  const context = () => {
    const cancel = vi.fn<(row: QueueRow) => void>();
    const retry = vi.fn<(row: QueueRow) => void>();
    const made: QueueContext = { say, language: "en", head: (one, focus) => ({ tile: document.createElement("span"), name: h("span", { class: "pl-row-name" }, h("a", { class: "pl-row-link", "data-focus": focus }, one.name)), line: "by Jev" }), cancel, retry };
    return { ...made, cancel, retry };
  };
  // What stands at a row's end: the state, by its ring or its mark and its word, then each control by its name and whether it takes a press.
  const ends = (row: HTMLElement): readonly string[] => [...row.querySelectorAll(".pl-row-end > *")].map((one) =>
    one.matches(".pl-q-state") ? `${one.querySelector(".pl-spin.pl-still") !== null ? "still" : one.querySelector(".pl-spin") !== null ? "ring" : "alert"} ${one.textContent}`
      : `${one.getAttribute("aria-label")}${(one as HTMLButtonElement).disabled ? " (off)" : ""}`);
  it("is one line under its name and ends in a still ring, its word and ×, which takes its click back, while it waits", () => {
    const made = context();
    const row = queueRow(made, { plugin: plugin("kp", "Keyword planner"), act: "install", stands: "turn", source: "npm:kp", id: "e1" });
    expect([row.querySelector(".pl-row-line")?.textContent, ends(row), row.querySelector(".pl-row-link")?.getAttribute("data-focus")]).toEqual(["by Jev", ["still 等待安装", "取消安装 Keyword planner"], "queue install npm:kp"]);
    row.querySelector<HTMLButtonElement>(".pl-row-end button")!.click();
    expect(made.cancel).toHaveBeenCalledTimes(1);
  });
  it("turns the ring while it runs, with no key, and keeps the room its × has while it waits", () => {
    const row = queueRow(context(), { plugin: plugin("kp", "Keyword planner"), act: "update", stands: "running", source: "npm:kp", id: "e1" });
    expect([ends(row)[0], row.querySelector(".pl-row-end button"), row.querySelector(".pl-row-end > :last-child")?.className, row.querySelector(".pl-q-state")?.getAttribute("role")]).toEqual(["ring 正在更新", null, "pl-q-none", "status"]);
  });
  it("says a failure as 安装失败。 by the alert mark with no reason, and ends in the retry mark and ×", () => {
    const made = context();
    const row = queueRow(made, { plugin: plugin("kp", "Keyword planner"), act: "install", stands: "failed", source: "npm:kp", detail: "npm error code E404" });
    expect([ends(row), row.querySelector(".pl-q-state")?.getAttribute("role"), row.textContent?.includes("E404")]).toEqual([["alert 安装失败。", "重试安装 Keyword planner", "取消安装 Keyword planner"], "alert", false]);
    const [again, cross] = [...row.querySelectorAll<HTMLButtonElement>(".pl-row-end button")];
    again!.click();
    expect([made.retry.mock.calls.length, made.cancel.mock.calls.length, again!.dataset["focus"], cross!.dataset["focus"]]).toEqual([1, 0, "retry install npm:kp", "cancel install npm:kp"]);
  });
  it("turns × where it stood while its take-back is out, as the context's cancelling draws it, and its row's other marks stand", () => {
    const made = { ...context(), cancelling: (_row: QueueRow, control: HTMLButtonElement) => ringed(control, true) };
    const row = queueRow(made, { plugin: plugin("kp", "Keyword planner"), act: "install", stands: "failed", source: "npm:kp", detail: "npm error code E404" });
    const cross = row.querySelector<HTMLButtonElement>("[data-focus='cancel install npm:kp']")!;
    expect([cross.getAttribute("aria-busy"), cross.getAttribute("aria-label"), cross.querySelector(".pl-spin") !== null, row.querySelector("[data-focus='retry install npm:kp']")?.getAttribute("aria-busy")])
      .toEqual(["true", "取消安装 Keyword planner", true, null]);
  });
  it("is drawn in a section of its own, its count beside its heading, and nowhere where the queue holds nothing", () => {
    const rows: readonly QueueRow[] = [{ plugin: plugin("kp"), act: "install", stands: "running", source: "npm:kp", id: "1" }, { plugin: plugin("lw"), act: "install", stands: "turn", source: "npm:lw", id: "2" }];
    const section = queueSection(context(), rows)!;
    expect([section.id, section.querySelector("h2")?.textContent, section.querySelectorAll("li").length]).toEqual(["queue", "队列2", 2]);
    expect(queueSection(context(), [])).toBeUndefined();
  });
});

describe("the chat's word under a message that waited behind the queue", () => {
  const row = (id: string, stands: QueueRow["stands"]): QueueRow => ({ plugin: plugin(id, id.toUpperCase()), act: "install", stands, source: `npm:${id}`, ...(stands === "failed" ? { detail: "npm error code E404" } : { id }) });
  it("notes what each held message waits behind, and says under it only what of that failed, or runs again after failing", () => {
    const waited = new Map<string, Set<string>>();
    const seen = new Set<string>();
    noteWaited(waited, seen, [row("kp", "running"), row("lw", "turn")], ["sent-0"]);
    // A failure that came before the message is not what it waited for; a message sent later waits behind what is there then.
    noteWaited(waited, seen, [row("kp", "failed"), row("lw", "running")], ["sent-1"]);
    expect([[...waited.get("sent-0")!], [...waited.get("sent-1")!], [...seen]]).toEqual([["install npm:kp", "install npm:lw"], ["install npm:lw"], ["install npm:kp"]]);
    expect(failedUnder([row("kp", "failed"), row("lw", "running")], waited.get("sent-0")!, seen).map(rowKey)).toEqual(["install npm:kp"]);
    expect(failedUnder([row("kp", "failed")], waited.get("sent-1")!, seen)).toEqual([]);
    // 重试 pressed: it runs again, and the line stays with the ring; landed, the row leaves the queue and the line goes.
    noteWaited(waited, seen, [row("kp", "running")], []);
    expect(failedUnder([row("kp", "running")], waited.get("sent-0")!, seen).map(rowKey)).toEqual(["install npm:kp"]);
    noteWaited(waited, seen, [], []);
    expect([failedUnder([], waited.get("sent-0")!, seen), [...seen]]).toEqual([[], []]);
  });
  it("draws the failure with npm's words and 重试, whose place turns the ring while it runs again", () => {
    const retry = vi.fn();
    const failed = failureUnder(say, "en", row("kp", "failed"), retry);
    expect([failed.querySelector(".pl-failed-text")?.textContent, failed.querySelector(".pl-failed-text")?.getAttribute("role"), failed.querySelector("button")?.getAttribute("aria-label")]).toEqual(["KP 安装失败。 “npm error code E404”", "alert", "重试安装 KP"]);
    failed.querySelector("button")!.click();
    expect(retry).toHaveBeenCalledTimes(1);
    // Pressed and not yet answered, the row still read failed: the ring stands where 重试 stood, and takes no press.
    const pressed = failureUnder(say, "en", row("kp", "failed"), retry, true);
    expect([pressed.querySelector("button")?.getAttribute("aria-busy"), pressed.querySelector("button .pl-spin") !== null]).toEqual(["true", true]);
    pressed.querySelector("button")!.click();
    expect(retry).toHaveBeenCalledTimes(1);
    const running = failureUnder(say, "en", row("kp", "running"), retry);
    const ring = running.querySelector("button")!;
    expect([ring.getAttribute("aria-busy"), ring.getAttribute("aria-label"), ring.querySelector(".pl-spin") !== null, running.querySelector(".pl-failed-text")?.getAttribute("role")]).toEqual(["true", "正在安装 KP…", true, "status"]);
  });
});

describe("a failed install or update's reason, in the seller's words", () => {
  const BOX_WORDS = {
    timed_out: "the op was stopped at its bound; what pi had written by then stays",
    not_listed: "the tenant's list does not name this package; nothing was written",
    single_file: "a single-file source loads whatever its entry says; nothing was written",
  } as const;
  const failedOf = (reason: string, detail: string, op: ClickEnd["op"]): QueueRow =>
    queueOf(list({ ends: [{ op, source: "npm:kp", ok: false, reason, detail, at: 1 }] }), of, idle)[0]!;
  const chat = (language: "zh" | "en", row: QueueRow): string =>
    failureUnder((key, values) => text(language, key, values as never), language, row, () => undefined).querySelector(".pl-failed-text")!.textContent!;

  it("keeps pi's own words on the row and quotes them in the chat, and no sentence cx's computer wrote of an op", () => {
    const pi = failedOf("pi_failed", "npm error code E404", "update");
    expect([pi.reason, pi.detail]).toEqual(["pi_failed", "npm error code E404"]);
    expect([chat("zh", pi), chat("en", pi)]).toEqual(["kp 更新失败。 “npm error code E404”", "kp was not updated. “npm error code E404”"]);
    for (const [reason, words] of Object.entries(BOX_WORDS)) {
      for (const op of ["install", "update"] as const) {
        const row = failedOf(reason, words, op);
        expect([row.reason, "detail" in row]).toEqual([reason, false]);
        for (const language of ["zh", "en"] as const) expect(chat(language, row)).not.toContain(words);
      }
    }
  });

  it("says in the chat that cx's computer stopped an op in which nothing moved for ten minutes, after the plugin's sentence", () => {
    const update = failedOf("timed_out", BOX_WORDS.timed_out, "update");
    const install = failedOf("timed_out", BOX_WORDS.timed_out, "install");
    expect([chat("zh", update), chat("en", update)]).toEqual(["kp 更新失败。10 分钟无进展，已停止。", "kp was not updated. Stopped after 10 minutes without progress."]);
    expect([chat("zh", install), chat("en", install)]).toEqual(["kp 安装失败。10 分钟无进展，已停止。", "kp was not installed. Stopped after 10 minutes without progress."]);
  });

  it("says a list that no longer names the package, or a single file, by the plugin's sentence alone", () => {
    for (const reason of ["not_listed", "single_file"] as const) {
      const row = failedOf(reason, BOX_WORDS[reason], "update");
      expect([chat("zh", row), chat("en", row)]).toEqual(["kp 更新失败。", "kp was not updated."]);
    }
  });
});
