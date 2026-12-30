// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { TOO_LONG_ENTRY } from "../shared/too-long.js";
import { MODEL_GONE_ENTRY } from "../shared/model-gone.js";
import { RESTORED_EMPTY, RESTORED_ENTRY } from "../shared/restored.js";
import { cxSays, EMPTY, reduce, sent, type StreamEvent, type StreamState } from "./stream-model.js";
import { droppedName } from "./model-card.js";
import { StreamView } from "./stream-view.js";
import { catalogueWith } from "./catalogue.js";
import type { NpmPackage } from "./backend.js";
import { fromBoard } from "./board-message.js";
import { text } from "./strings.js";
import { h } from "./dom.js";
import { tip } from "./forms.js";

const EPOCH = "a".repeat(32);
const entry = (seq: number, body: Record<string, unknown>): StreamEvent => ({ event: "entry", id: `${EPOCH}:${seq}`, data: { epoch: EPOCH, seq, body } });
const state = (...events: StreamEvent[]): StreamState => events.reduce(reduce, EMPTY);
const view = (): StreamView => {
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today" });
  document.body.append(page.element);
  return page;
};
const failed = (errorMessage: string): StreamEvent => entry(1, { form: "message", role: "assistant", content: [], stopReason: "error", errorMessage });

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

it("draws a vendor's used-up refusal on the seller's own key as that vendor's error, its words whole", () => {
  vi.useFakeTimers();
  const raw = `429 ${JSON.stringify({ error: { code: "insufficient_quota", message: "You exceeded your current quota, please check your plan and billing details." } })}`;
  const page = view();
  page.update(state(failed(raw), entry(2, { form: "model_change", provider: "balance", modelId: "openai/gpt-6-luna" })));
  expect(page.element.textContent).toContain(raw);
  expect(page.element.querySelectorAll(".moved")).toHaveLength(0);
});

it("says a turn pi gave up on for its length in the page's words, offers the model card, and folds the vendor's text; any other failure stays as built", () => {
  const choose = vi.fn();
  const page = new StreamView({ say: (key, values) => text("zh", key, values), now: () => 0, day: () => "今天", chooseModel: choose, modelName: ({ provider, id }) => (provider === "balance" && id === "google/gemini-3.6-flash" ? "Gemini 3.6 Flash" : id) });
  const refused = entry(1, { form: "message", role: "assistant", content: [], stopReason: "error", errorMessage: "400 {too long}", provider: "balance", model: "google/gemini-3.6-flash" });
  // Before pi gives up, and for any refusal pi has not judged, the stop is as built, whatever its text says.
  page.update(state(refused));
  expect(page.element.querySelector(".stop")!.textContent).toBe("出错，已停止400 {too long}");
  expect(page.element.querySelector(".stop-ways")).toBeNull();
  page.update(state(refused, entry(2, { form: "custom", customType: TOO_LONG_ENTRY })));
  expect(page.element.querySelector(".stop")!.textContent).toBe("对话长度已超出 Gemini 3.6 Flash 的上限。");
  page.element.querySelector<HTMLButtonElement>(".stop-ways button")!.click();
  expect(page.element.querySelector(".stop-ways")!.textContent).toBe("选择模型");
  expect(choose).toHaveBeenCalledOnce();
  const fold = page.element.querySelector<HTMLButtonElement>(".fold")!;
  const raw = page.element.querySelector<HTMLElement>("pre.stop-raw")!;
  expect([fold.textContent, fold.getAttribute("aria-expanded"), raw.hidden, raw.textContent]).toEqual(["展开详情", "false", true, "400 {too long}"]);
  fold.click();
  expect([fold.textContent, fold.getAttribute("aria-expanded"), raw.hidden]).toEqual(["收起", "true", false]);
});

it("says the latest message is in view exactly while the box of the last item shown meets the view's, the day line and a hidden item not counted", () => {
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today" });
  // Outside a view, or in one not laid out, nothing lies out of sight.
  expect(page.latestSeen()).toBe(true);
  const scroller = document.createElement("div");
  scroller.append(page.element);
  document.body.append(scroller);
  expect(page.latestSeen()).toBe(true);
  let client = 0;
  Object.defineProperty(scroller, "clientHeight", { get: () => client, configurable: true });
  scroller.getBoundingClientRect = (): DOMRect => new DOMRect(0, 100, 800, client);
  client = 600;
  // Nothing drawn: nothing out of sight.
  expect(page.latestSeen()).toBe(true);
  page.update(state(entry(1, { form: "message", role: "user", content: "Check the listing", timestamp: 1 }), entry(2, { form: "message", role: "assistant", content: [{ form: "text", text: "Done." }], stopReason: "stop" })));
  const [asked, answered] = [...page.element.querySelectorAll<HTMLElement>(".item")];
  let at = 0;
  answered!.getBoundingClientRect = (): DOMRect => new DOMRect(0, at, 800, 50);
  asked!.getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 800, 50);
  // The view stands from 100 to 700: a box from 51 to 101 meets it, one ending at 100 does not; one starting at 699 does, at 700 does not.
  const seen = (top: number): boolean => { at = top; return page.latestSeen(); };
  expect([seen(50), seen(51), seen(400), seen(699), seen(700)]).toEqual([false, true, true, true, false]);
  // A hidden last item is passed over for the one before it, which stands above the view here.
  answered!.hidden = true;
  expect(page.latestSeen()).toBe(false);
  // The day line over the first message is never the latest: with both messages hidden, nothing shown lies out of sight.
  asked!.hidden = true;
  expect([page.element.querySelector(".day-line")?.textContent, page.latestSeen()]).toEqual(["Today", true]);
});

it("reads the latest message, not a tutorial line drawn below it, for History's current mark and for where cx stands", () => {
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today" });
  const scroller = document.createElement("div");
  scroller.append(page.element);
  document.body.append(scroller);
  Object.defineProperty(scroller, "clientHeight", { get: () => 600, configurable: true });
  scroller.getBoundingClientRect = (): DOMRect => new DOMRect(0, 100, 800, 600);
  page.update(cxSays(state(entry(1, { form: "message", role: "assistant", content: [{ form: "text", text: "Done." }], stopReason: "stop" })), { key: "t6", line: "T6" }));
  const [answered, said] = [...page.element.querySelectorAll<HTMLElement>(".item")];
  expect(said!.dataset["said"]).toBe("guide");
  // The view stands from 100 to 700: the answer in it, the line below it.
  answered!.getBoundingClientRect = (): DOMRect => new DOMRect(0, 300, 800, 40);
  said!.getBoundingClientRect = (): DOMRect => new DOMRect(0, 750, 800, 40);
  expect(page.latestSeen()).toBe(true);
  expect(page.lastLine()?.top).toBe(300);
});

it("draws each card a script wrote, as pi records it, as the card's row under the script's step; none for a write that failed or whose path pi left out", () => {
  const calls = [{ id: "c1/1", name: "write", status: "ok", arguments: { path: "board/acct-1/收件箱/restock.md", content: "x" } }, { id: "c1/2", name: "write", status: "error", arguments: { path: "board/acct-1/收件箱/denied.md" } },
    { id: "c1/3", name: "write", status: "ok", argumentsBytes: 9000 }, { id: "c1/4", name: "read", status: "ok", arguments: { path: "board/acct-1/收件箱/read.md" } }];
  const events = [entry(1, { form: "message", role: "user", content: "Restock?" }),
    entry(2, { form: "message", role: "assistant", content: [{ form: "tool_call", id: "c1", name: "codemode", arguments: { code: "…" } }], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "codemode", content: [{ form: "text", text: "ok" }], isError: false, nestedCalls: { calls, complete: false } })];
  let rows: Readonly<Record<string, { readonly title: string; readonly state: "toAnswer" | "answered" }>> = {};
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: ({ tab, file }) => rows[`${tab}/${file}`] });
  document.body.append(page.element);
  const drawn = (): readonly (string | null)[] => [...page.element.querySelectorAll(".told-card .told-title")].map((one) => one.textContent);
  page.update(state(...events));
  expect([drawn(), page.element.querySelectorAll(".tool").length]).toEqual([[], 1]);
  rows = { "收件箱/restock.md": { title: "Restock?", state: "toAnswer" }, "收件箱/denied.md": { title: "Denied", state: "toAnswer" }, "收件箱/read.md": { title: "Read", state: "toAnswer" } };
  page.update(state(...events));
  // The script's step stands, and the row under it.
  expect([drawn(), page.element.querySelectorAll(".tool").length]).toEqual([["Restock?"], 1]);
  page.element.remove();
});

it("draws a card's title without the colon it ends in, and keeps one inside it or one that is the whole title", () => {
  const drawn = (title: string): readonly (string | null | undefined)[] => {
    const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => ({ title, state: "answered" }) });
    page.update(state(entry(1, { form: "message", role: "assistant", content: [{ form: "tool_call", id: "c1", name: "codemode", arguments: { code: "…" } }], stopReason: "toolUse" }),
      entry(2, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "codemode", content: [{ form: "text", text: "ok" }], isError: false, nestedCalls: { calls: [{ id: "c1/1", name: "write", status: "ok", arguments: { path: "board/acct-1/收件箱/low.md", content: "x" } }], complete: false } })));
    const row = page.element.querySelector(".told-card");
    return [row?.querySelector(".told-title")?.textContent, row?.getAttribute("aria-label")];
  };
  const named = (title: string): readonly string[] => [title, text("en", "board.toldOpen", { title, state: text("en", "board.wasAnswered") })];
  expect(["库存不足：", "Two are low:", "At 9:30: the count", "："].map(drawn)).toEqual(["库存不足", "Two are low", "At 9:30: the count", "："].map(named));
});

it("draws the row of a card a script wrote even where the script failed after the write: the write's own record says it was written", () => {
  const calls = [{ id: "c1/1", name: "write", status: "ok", arguments: { path: "board/acct-1/收件箱/restock.md", content: "x" } }];
  const events = [entry(1, { form: "message", role: "user", content: "Restock?" }),
    entry(2, { form: "message", role: "assistant", content: [{ form: "tool_call", id: "c1", name: "codemode", arguments: { code: "…" } }], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "codemode", content: [{ form: "text", text: "Error: after the write" }], isError: true, nestedCalls: { calls, complete: true } })];
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => ({ title: "Restock?", state: "toAnswer" }) });
  document.body.append(page.element);
  page.update(state(...events));
  // The script's one step stands as failed, and the card it wrote has its row under it.
  expect([[...page.element.querySelectorAll(".told-card .told-title")].map((one) => one.textContent), page.element.querySelector(".tool")?.classList.contains("error")]).toEqual([["Restock?"], true]);
  page.element.remove();
});

it("draws a card of the organization's board with the organization's mark in the board's stead, and says which board shows it", () => {
  const calls = [{ id: "c1/1", name: "write", status: "ok", arguments: { path: "board/acct-org/待办/refund.md", content: "x" } }];
  const events = [entry(1, { form: "message", role: "user", content: "Refund?" }),
    entry(2, { form: "message", role: "assistant", content: [{ form: "tool_call", id: "c1", name: "codemode", arguments: { code: "…" } }], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "codemode", content: [{ form: "text", text: "ok" }], nestedCalls: { calls, complete: true } })];
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => ({ title: "Refund?", state: "toAnswer", organization: "E" }) });
  document.body.append(page.element);
  page.update(state(...events));
  const row = page.element.querySelector(".told-card")!;
  expect([row.querySelector(".org-key-mark")?.textContent, row.querySelector(".told-title")?.textContent, row.getAttribute("aria-label")?.endsWith("show on the organisation board")]).toEqual(["E", "Refund?", true]);
  page.element.remove();
});

it("draws no row for a card a shell command wrote: the page knows only the command's words, and the step stands", () => {
  const events = [entry(1, { form: "message", role: "user", content: "Restock?" }),
    entry(2, { form: "message", role: "assistant", content: [{ form: "tool_call", id: "c1", name: "bash", arguments: { command: "cat > /tenant/board/acct-1/收件箱/restock.md <<'EOF'\n---\ntitle: Restock?\n---\nEOF" } }], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "bash", content: [{ form: "text", text: "" }], isError: false })];
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => ({ title: "Restock?", state: "toAnswer" }) });
  document.body.append(page.element);
  page.update(state(...events));
  expect([page.element.querySelectorAll(".told-card").length, page.element.querySelectorAll(".tool").length]).toEqual([0, 1]);
  page.element.remove();
});

it("draws a card cx wrote on a board as the card's row once it is read, by its title and where it stands, with a press that shows it on the board; until then, and for a write that failed, the step as it was", () => {
  vi.useFakeTimers();
  const card = (id: string, path: string) => ({ form: "tool_call", id, name: "write", arguments: { path, content: "---\ntitle: Restock?\nasks: true\n---\nHow many?" } });
  const result = (seq: number, id: string, isError: boolean): StreamEvent => entry(seq, { form: "message", role: "tool_result", toolCallId: id, toolName: "write", content: [{ form: "text", text: isError ? "denied" : "ok" }], isError });
  const events = [entry(1, { form: "message", role: "user", content: "Restock?" }),
    entry(2, { form: "message", role: "assistant", content: [card("c1", "/tenant/board/acct-1/收件箱/ask/restock.md"), card("c2", "/tenant/board/acct-1/收件箱/ask/denied.md")], stopReason: "toolUse" }),
    result(3, "c1", false), result(4, "c2", true)];
  let rows: Readonly<Record<string, { readonly title: string; readonly state: "toAnswer" | "answered" }>> = {};
  const opened: unknown[] = [];
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today",
    card: ({ tab, file }) => rows[`${tab}/${file}`], openCard: (one) => opened.push(one) });
  document.body.append(page.element);
  const drawn = (): readonly (readonly (string | null)[])[] => [...page.element.querySelectorAll(".told-card")].map((one) => [one.querySelector(".told-title")!.textContent, one.querySelector(".told-state")!.textContent, one.getAttribute("aria-label")]);
  page.update(state(...events));
  expect([drawn(), page.element.querySelectorAll(".tool").length]).toEqual([[], 2]);
  rows = { "收件箱/ask/restock.md": { title: "Restock?", state: "toAnswer" }, "收件箱/ask/denied.md": { title: "Denied", state: "toAnswer" } };
  page.update(state(...events));
  expect([drawn(), page.element.querySelectorAll(".tool").length]).toEqual([[["Restock?", "To answer", "Restock?, To answer, show on the board"]], 1]);
  rows = { ...rows, "收件箱/ask/restock.md": { title: "Restock?", state: "answered" } };
  page.update(state(...events));
  expect(drawn()).toEqual([["Restock?", "Answered", "Restock?, Answered, show on the board"]]);
  page.element.querySelector<HTMLButtonElement>(".told-card")!.click();
  expect(opened).toEqual([{ person: "acct-1", tab: "收件箱", file: "ask/restock.md" }]);
});

it("marks a card's row with its urgency, says how many questions wait on a card of several, and draws an answer to a card with options as its question and answer rows", () => {
  const card = (id: string, path: string) => ({ form: "tool_call", id, name: "write", arguments: { path, content: "---\ntitle: Ship the next lot?\n---\n" } });
  const events = [entry(1, { form: "message", role: "user", content: "Plan the next lot." }),
    entry(2, { form: "message", role: "assistant", content: [card("c1", "/tenant/board/acct-1/待办/lot.md"), card("c2", "/tenant/board/acct-1/待办/plain.md")], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "write", content: [{ form: "text", text: "ok" }], isError: false }),
    entry(4, { form: "message", role: "tool_result", toolCallId: "c2", toolName: "write", content: [{ form: "text", text: "ok" }], isError: false })];
  const asked = { form: "comchatx.options/1", questions: [{ words: "How to ship?" }, { words: "Which sizes?" }, { words: "Where to?" }, { words: "How many?" }] } as const;
  let rows: Readonly<Record<string, unknown>> = { "待办/lot.md": { title: "How to ship?", state: "toAnswer", level: 2, asked }, "待办/plain.md": { title: "Fees rose", state: "toRead" } };
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", language: () => "en", card: ({ tab, file }) => rows[`${tab}/${file}`] as never });
  document.body.append(page.element);
  const drawn = (): readonly (readonly unknown[])[] => [...page.element.querySelectorAll(".told-card")].map((one) => [one.querySelector(".told-state")!.textContent, one.querySelectorAll(".told-level rect.lit").length, one.querySelector(".told-level") === null]);
  page.update(state(...events));
  expect(drawn()).toEqual([["4 to answer", 2, false], ["To read", 0, true]]);
  expect(page.element.querySelector(".told-level")!.getAttribute("aria-hidden")).toBe("true");
  // The seller's answer, sent from the Inbox naming the card: its question and answer rows alone, on the ground, as an option card answered
  // in the chat leaves them; the card's own row, where cx wrote it, says it is answered.
  rows = { ...rows, "待办/lot.md": { title: "How to ship?", state: "answered", level: 2, asked, answered: { answers: [{ chosen: ["By sea"] }, { chosen: ["10mm", "8mm"] }, null, { chosen: [], own: "800 units" }] }, answer: "How to ship?\nBy sea\n\nWhich sizes?\n10mm, 8mm\n\nWhere to?\nNot answered\n\nHow many?\n800 units" } };
  page.update(state(...events, entry(5, { form: "message", role: "user", content: fromBoard("How to ship?\nBy sea\n\nWhich sizes?\n10mm, 8mm\n\nWhere to?\nNot answered\n\nHow many?\n800 units", "待办", "lot.md") })));
  const answer = [...page.element.querySelectorAll(".item")].at(-1)!;
  expect([answer.className, [...answer.querySelectorAll(".oc-done-row")].map((row) => [...row.children].map((one) => one.textContent)), answer.querySelector(".said, .told-card, .actions")])
    .toEqual(["item asked", [["How to ship?", "By sea"], ["Which sizes?", "10mm, 8mm"], ["Where to?", "Not answered"], ["How many?", "800 units"]], null]);
  expect(page.element.querySelectorAll(".item.user")).toHaveLength(1);
  expect(drawn()[0]).toEqual(["Answered", 2, false]);
  // A yes or a no: its question over 是 or 否.
  rows = { ...rows, "待办/lot.md": { title: "Ship 10 units?", state: "answered", asked: { form: "comchatx.confirm/1", title: "Ship 10 units?" }, answered: { confirmed: true }, answer: "Ship 10 units?\nYes" } };
  page.update(state(...events, entry(5, { form: "message", role: "user", content: fromBoard("Ship 10 units?\nYes", "待办", "lot.md") })));
  expect(page.element.querySelectorAll(".item.user")).toHaveLength(1);
  expect([...[...page.element.querySelectorAll(".item.asked")].at(-1)!.querySelectorAll(".oc-done-row")].map((row) => [...row.children].map((one) => one.textContent))).toEqual([["Ship 10 units?", "Yes"]]);
});

it("draws the rows only for the message whose words the card saved as its answer; any other answer naming the card stands as its words", () => {
  const card = { form: "tool_call", id: "c1", name: "write", arguments: { path: "/tenant/board/acct-1/待办/lot.md", content: "---\ntitle: Ship?\n---\n" } };
  const wrote = [entry(1, { form: "message", role: "assistant", content: [card], stopReason: "toolUse" }), entry(2, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "write", content: [{ form: "text", text: "ok" }], isError: false })];
  const said = (seq: number, words: string) => entry(seq, { form: "message", role: "user", content: fromBoard(words, "待办", "lot.md") });
  const asked = (words: string) => ({ form: "comchatx.options/1", questions: [{ words }] });
  const look = (row: unknown, ...answers: readonly ReturnType<typeof entry>[]): readonly unknown[] => {
    const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", language: () => "en", card: () => row as never });
    page.update(state(...wrote, ...answers));
    return [...page.element.querySelectorAll(".item.user, .item.asked")].map((one) => one.classList.contains("asked")
      ? ["rows", ...[...one.querySelectorAll(".oc-done-row")].map((row) => [...row.children].map((part) => part.textContent))]
      : ["words", one.querySelector(".said .markdown")?.textContent?.trim()]);
  };
  // Answered twice, the later answer saved: the earlier keeps its own words, the later stands as its rows.
  expect.soft(look({ title: "Ship?", state: "answered", asked: asked("Ship?"), answered: { answers: [{ chosen: ["B"] }] }, answer: "Ship?\nB" }, said(3, "Ship?\nA"), said(4, "Ship?\nB")))
    .toEqual([["words", "Ship?\nA"], ["rows", ["Ship?", "B"]]]);
  // The form replaced after the answer, a new answer saved for the new questions: the old answer is not drawn as the new form's.
  expect.soft(look({ title: "Ship?", state: "answered", asked: asked("Which port?"), answered: { answers: [{ chosen: ["LGB8"] }] }, answer: "Which port?\nLGB8" }, said(3, "Ship?\nBy sea")))
    .toEqual([["words", "Ship?\nBy sea"]]);
  // A text answer first, the options answered later: the text answer keeps its words.
  expect.soft(look({ title: "Ship?", state: "answered", asked: asked("Ship?"), answered: { answers: [{ chosen: ["By sea"] }] }, answer: "Ship?\nBy sea" }, said(3, "Hold it a week."), said(4, "Ship?\nBy sea")))
    .toEqual([["words", "Hold it a week."], ["rows", ["Ship?", "By sea"]]]);
});

it("takes a message mark's tip away as the stream draws that message again or lets it go, so no tip stands over a mark that has left", () => {
  const user = entry(1, { form: "message", role: "user", content: "Check the stock" });
  const answer = (words: string): StreamEvent => entry(2, { form: "message", role: "assistant", content: [{ form: "text", text: words }], stopReason: "stop" });
  const page = view();
  const shown = (): boolean => document.querySelector<HTMLElement>(".f-tip")?.hidden === false;
  // A mark with a tip inside the drawn answer, as its row's copy is: the pointer rests on it.
  const rest = (): void => {
    const mark = tip(h("button", { "aria-label": "Copy" }), "Copy");
    [...page.element.querySelectorAll("article.item")].at(-1)!.append(mark);
    mark.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
  };
  page.update(state(user, answer("Stock is low.")));
  rest();
  expect(shown()).toBe(true);
  page.update(state(user, answer("Stock is low in two marketplaces.")));
  expect(shown()).toBe(false);
  rest();
  page.redraw();
  expect(shown()).toBe(false);
});

it("heads a package's notice in the page's language where the package gives its type a heading, and a notice of a type it does not name, or with no type, by its first line", () => {
  // A fixture package of ours that heads one type, read as the page reads ours.
  const fixture: NpmPackage = { name: "@comchatx/cx-helpers", description: "Helpers.", kinds: [], version: "1.0.0", updated: "2026-11-25T09:00:00.000Z", readme: "", readme_cut: false, ours: true,
    shipped: { skills: [], prompts: [], unread: [] }, uses: [], comchatx: { notices: { subagent_supervisor_request: { zh: "帮手需要你决定", en: "A helper needs your decision" } } } };
  const headings = catalogueWith([fixture], [], () => {}).headings!;
  const notices = state(
    entry(1, { form: "custom_message", customType: "subagent_supervisor_request", display: true, content: "Subagent needs a supervisor decision.\n\nRun: r1" }),
    entry(2, { form: "custom_message", customType: "subagent-notify", display: true, content: "Background task failed: **helper**\n\nexit 1" }),
    entry(3, { form: "custom_message", display: true, content: "A note with no type" }),
  );
  const heads = (language: "zh" | "en"): readonly string[] => {
    document.body.replaceChildren();
    const page = new StreamView({ say: (key, values) => text(language, key, values), now: () => 0, day: () => "Today", language: () => language, headings: () => headings });
    document.body.append(page.element);
    page.update(notices);
    return [...page.element.querySelectorAll(".note-head")].map((one) => one.textContent ?? "");
  };
  expect(heads("zh")).toEqual(["帮手需要你决定", "Background task failed: helper", "A note with no type"]);
  expect(heads("en")).toEqual(["A helper needs your decision", "Background task failed: helper", "A note with no type"]);
  // Opened, the notice shows its content as before.
  const open = document.querySelector<HTMLButtonElement>(".note-head")!;
  open.click();
  expect(document.querySelector(".note")!.textContent).toContain("Subagent needs a supervisor decision.");
});

it("draws a line cx says for the tutorial as its answers are drawn, its plugins opening in place, with nothing under it to copy or quote", () => {
  const page = new StreamView({ say: (key, values) => text("zh", key, values), now: () => 0, day: () => "今天" });
  document.body.append(page.element);
  let state = cxSays(EMPTY, { key: "a1", line: "A1" });
  state = cxSays(state, { key: "t7", line: "T7" });
  page.update(state);
  const [a1, t7] = [...page.element.querySelectorAll<HTMLElement>("article[data-said='guide']")];
  expect([...a1!.querySelectorAll(":scope > .markdown > *")].map((one) => one.tagName)).toEqual(["P", "OL"]);
  expect(a1!.querySelectorAll("ol > li")).toHaveLength(3);
  expect(a1!.querySelector("p")!.textContent).toBe("先说几点不看数据也成立的：");
  expect(t7!.textContent!.trim()).toBe("我们先去「插件」，装上亚马逊卖家接口、Keepa 数据接口和亚马逊卖家整合包，再连接你的店铺。");
  expect([...t7!.querySelectorAll("a")].map((one) => [one.textContent, one.getAttribute("href"), one.getAttribute("target")])).toEqual([
    ["亚马逊卖家接口", "#/plugins/n/cx-amazon-sp-api", null], ["Keepa 数据接口", "#/plugins/n/cx-keepa", null], ["亚马逊卖家整合包", "#/plugins/b/amazon-seller", null],
  ]);
  // Not an answer to any reader of answers: an answer drawn with the same rows has its row under it, the line none.
  const rows = { quoted: () => undefined, filed: () => undefined, under: () => h("div", { class: "under-row" }), waiting: () => h("div", { class: "under-row" }) };
  const beside = new StreamView({ say: (key, values) => text("zh", key, values), now: () => 0, day: () => "今天", rows });
  document.body.append(beside.element);
  beside.update(cxSays([entry(1, { form: "message", role: "assistant", content: [{ form: "text", text: "Done." }], stopReason: "stop" })].reduce(reduce, EMPTY), { key: "t7", line: "T7" }));
  expect([beside.element.querySelectorAll(".item.assistant .under-row").length, beside.element.querySelectorAll("[data-said='guide'] .under-row").length]).toEqual([1, 0]);
  expect(beside.element.querySelectorAll("[data-said='guide'].assistant, [data-said='guide'] .actions")).toHaveLength(0);
});

it("names T7 by its words with its links' names in them: no name of its own over them and no link hidden from a reader", () => {
  for (const language of ["zh", "en"] as const) {
    const page = new StreamView({ say: (key, values) => text(language, key, values), now: () => 0, day: () => "今天" });
    document.body.append(page.element);
    page.update(cxSays(EMPTY, { key: "t7", line: "T7" }));
    const t7 = page.element.querySelector<HTMLElement>("article[data-said='guide']")!;
    const links = [...t7.querySelectorAll("a")];
    const said = t7.textContent!.replace(/\s+/g, " ").trim();
    expect([links.length, links.every((one) => said.includes(one.textContent!)), [t7, ...t7.querySelectorAll("*")].filter((one) => one.hasAttribute("aria-label") || one.hasAttribute("aria-labelledby") || one.getAttribute("aria-hidden") === "true").length]).toEqual([3, true, 0]);
    page.element.remove();
  }
});

it("draws the growing and whole greeting", () => {
  const page = view();
  page.update(cxSays(EMPTY, { key: "t1", line: "T1", values: { name: "*Ana*" }, shown: 9 }));
  expect(page.element.querySelector("[data-said='guide']")!.textContent!.trim()).toBe("Hey *Ana*");
  page.update(cxSays(EMPTY, { key: "t1", line: "T1", values: { name: "*Ana*" } }));
  expect(page.element.querySelector("[data-said='guide']")!.textContent!.trim()).toBe("Hey *Ana*, I'm cx, your Amazon store assistant.");
});

it("draws a name in a tutorial line as the characters it is, never a link, a list or a tag, growing or whole", () => {
  for (const language of ["zh", "en"] as const) {
    const page = new StreamView({ say: (key, values) => text(language, key, values), now: () => 0, day: () => "Today" });
    document.body.append(page.element);
    for (const name of ["Keepa API", "{亚马逊卖家整合包}", "1. Li", "example.com", "[x](y)", "<b>x</b>"]) {
      const whole = text(language, "guide.t1", { name });
      for (const shown of [undefined, [...whole].indexOf(name[0]!) + 3]) {
        page.update(cxSays(EMPTY, { key: "t1", line: "T1", values: { name }, ...(shown === undefined ? {} : { shown }) }));
        const drawn = page.element.querySelector<HTMLElement>("[data-said='guide'] .markdown")!;
        expect(drawn.textContent!.trim(), `${language} ${name} ${shown}`).toBe((shown === undefined ? whole : [...whole].slice(0, shown).join("")).trim());
        expect(drawn.querySelectorAll("a, ol, ul, li, b, strong, em, code"), `${language} ${name} ${shown}`).toHaveLength(0);
      }
    }
  }
});

it("says in the chat the model the seller chose was gone at a start, the gone one by the name pi's registry held, the version it moved to by the menu's, or that cx answers nothing until another is chosen, in either language", () => {
  const held = { provider: "openai", id: "gpt-6-sol", name: "OpenAI: GPT-6 Sol" };
  // The menu's list as the page holds it: pi no longer offers the gone model, so it is not there.
  const available = [{ provider: "openai", id: "gpt-6.1-sol", name: "OpenAI: GPT-6.1 Sol" }];
  const lines = (language: "en" | "zh", from: { provider: string; id: string; name?: string }, to?: { provider: string; id: string }): readonly (string | null)[] => {
    const page = new StreamView({ say: (key, values) => text(language, key, values), now: () => 0, day: () => "Today", modelName: ({ provider, id, name }) => droppedName(`${provider}/${id}`, available, name) });
    page.update(state(entry(1, { form: "custom", customType: MODEL_GONE_ENTRY, data: { from, ...(to === undefined ? {} : { to }) } })));
    return [...page.element.querySelectorAll(".moved")].map((line) => line.textContent);
  };
  const to = { provider: "openai", id: "gpt-6.1-sol" };
  expect(lines("en", held, to)).toEqual(["GPT-6 Sol is no longer available. New replies will use GPT-6.1 Sol."]);
  expect(lines("zh", held, to)).toEqual(["GPT-6 Sol 已不再可用。新的回复将使用 GPT-6.1 Sol。"]);
  // A model pi's registry holds no name for stands as its id.
  expect(lines("en", { provider: "openai", id: "gpt-6-sol" }, to)).toEqual(["gpt-6-sol is no longer available. New replies will use GPT-6.1 Sol."]);
  const from = held;
  expect(lines("en", from)).toEqual([text("en", "pl.c.chatNone")]);
  expect(lines("zh", from)).toEqual([text("zh", "pl.c.chatNone")]);
});

it("says in the chat that the computer came back from its copy, by the copy's time in the page's zone, or that it is a new one, open and in either language", () => {
  const made = (at: string): StreamState => state(entry(1, { form: "custom_message", customType: RESTORED_ENTRY, display: true, content: "This computer failed.", details: { at } }));
  const lines = (language: "en" | "zh", at: string): readonly (string | null)[] => {
    const page = new StreamView({ say: (key, values) => text(language, key, values), now: () => 0, day: () => "Today", language: () => language });
    page.update(made(at));
    expect(page.element.textContent).not.toContain("This computer failed.");
    return [...page.element.querySelectorAll(".moved")].map((line) => line.textContent);
  };
  const at = new Date(2026, 11, 22, 14, 5).toISOString();
  expect(lines("zh", at)).toEqual(["cx 的电脑出现故障，已恢复到 12 月 22 日 14:05 的状态。此后的对话，以及文件和插件的改动都已丢失。"]);
  expect(lines("en", at)).toEqual(["cx's computer failed and has been restored to how it was at 2:05 PM on Dec 22. The conversation after that, and changes to files and plugins, are lost."]);
  expect(lines("zh", RESTORED_EMPTY)).toEqual([text("zh", "stream.replaced")]);
  expect(lines("en", RESTORED_EMPTY)).toEqual([text("en", "stream.replaced")]);
});

it("holds one mark at a time for its whole moment: a second landing marks for as long, and the first item's mark goes with it", () => {
  vi.useFakeTimers();
  const page = view();
  page.update(state(entry(1, { form: "message", role: "user", content: [{ type: "text", text: "first" }] }), entry(2, { form: "message", role: "user", content: [{ type: "text", text: "second" }] })));
  const keys = [...page.element.querySelectorAll<HTMLElement>(".item[data-key]")].map((one) => one.dataset["key"]!);
  const marked = (): boolean[] => keys.map((key) => page.element.querySelector(`.item[data-key="${key}"]`)!.classList.contains("revealed"));
  expect(page.reveal(keys[0]!)).toBe(true);
  vi.advanceTimersByTime(1_000);
  page.reveal(keys[0]!);
  vi.advanceTimersByTime(1_000);
  expect(marked()).toEqual([true, false]);
  page.reveal(keys[1]!);
  expect(marked()).toEqual([false, true]);
  vi.advanceTimersByTime(1_599);
  expect(marked()).toEqual([false, true]);
  vi.advanceTimersByTime(1);
  expect(marked()).toEqual([false, false]);
});

it("draws Retry under the newest answer that stopped while the box would send, sends that turn's message, and leaves an older answer's row as main draws it", async () => {
  const { MessageRows } = await import("./message-rows.js");
  const say = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text("en", key, values);
  const made = new MessageRows({ say, clock: () => "10:12", fullDate: () => "", said: () => undefined, saidFar: async () => undefined, grew: () => undefined, quote: () => undefined, jump: () => undefined, copy: async () => true, cancel: () => undefined, sendNow: () => undefined, announce: () => undefined, later: () => undefined });
  const rows = { board: (pairs: Parameters<typeof made.board>[0]) => made.board(pairs), quoted: (quotes: Parameters<typeof made.quoted>[0]) => made.quoted(quotes), filed: (names: readonly string[]) => made.filed(names), under: (message: Parameters<typeof made.under>[0]) => made.under(message), waiting: (message: Parameters<typeof made.waiting>[0]) => made.waiting(message) };
  let may = true;
  const send = vi.fn();
  const page = new StreamView({ say, now: () => 0, day: () => "Today", again: { may: () => may, send }, rows });
  document.body.append(page.element);
  const user = (seq: number, words: string): StreamEvent => entry(seq, { form: "message", role: "user", content: words, timestamp: seq });
  const errored = entry(2, { form: "message", role: "assistant", content: [], stopReason: "error", errorMessage: "503 overloaded", timestamp: 2 });
  const stopped = entry(2, { form: "message", role: "assistant", content: [{ form: "text", text: "Half an ans" }], stopReason: "aborted", errorMessage: "Request aborted", timestamp: 2 });
  const row = (seq: number): HTMLElement | null => page.element.querySelector<HTMLElement>(`[data-key='${EPOCH}:${seq}'] .actions`);
  const names = (seq: number): readonly string[] => [...(row(seq)?.querySelectorAll("button") ?? [])].map((one) => one.getAttribute("aria-label") ?? "");

  page.update(state(user(1, "Why did returns rise?"), errored));
  expect([row(2)!.className, names(2)]).toEqual(["actions answer-actions again", ["Try again"]]);
  row(2)!.querySelector<HTMLButtonElement>("button.again")!.click();
  expect(send).toHaveBeenCalledWith("Why did returns rise?");
  // The box would not send: no Retry, and an answer that wrote nothing has no row, as main draws it.
  may = false;
  page.update(state(user(1, "Why did returns rise?"), errored));
  expect(row(2)).toBeNull();
  may = true;
  // Sent again: the older answer is no longer the newest, and has no row, its time with it.
  page.update(state(user(1, "Why did returns rise?"), errored, user(3, "Why did returns rise?")));
  expect(row(2)).toBeNull();
  // A Stop that wrote words: Copy, then Retry; once a message follows, its row is main's, Copy and its time, shown on hover.
  page.update(state(user(1, "Why did returns rise?"), stopped));
  expect([row(2)!.className, names(2)]).toEqual(["actions answer-actions again", ["Copy", "Try again"]]);
  page.update(state(user(1, "Why did returns rise?"), stopped, user(3, "Why did returns rise?")));
  expect([row(2)!.className, names(2)]).toEqual(["actions answer-actions", ["Copy"]]);
});

it("takes Retry off the answer it stood under when the page goes on with the same items: a press's own message, and a box that would not send", async () => {
  const { MessageRows } = await import("./message-rows.js");
  const say = (key: Parameters<typeof text>[1], values?: Readonly<Record<string, string | number>>): string => text("en", key, values);
  const made = new MessageRows({ say, clock: () => "10:12", fullDate: () => "", said: () => undefined, saidFar: async () => undefined, grew: () => undefined, quote: () => undefined, jump: () => undefined, copy: async () => true, cancel: () => undefined, sendNow: () => undefined, announce: () => undefined, later: () => undefined });
  const rows = { board: (pairs: Parameters<typeof made.board>[0]) => made.board(pairs), quoted: (quotes: Parameters<typeof made.quoted>[0]) => made.quoted(quotes), filed: (names: readonly string[]) => made.filed(names), under: (message: Parameters<typeof made.under>[0]) => made.under(message), waiting: (message: Parameters<typeof made.waiting>[0]) => made.waiting(message) };
  let may = true;
  const page = new StreamView({ say, now: () => 0, day: () => "Today", again: { may: () => may, send: () => undefined }, rows });
  document.body.append(page.element);
  const asked = entry(1, { form: "message", role: "user", content: "Why did returns rise?", timestamp: 1 });
  const names = (seq: number): readonly string[] | null => {
    const row = page.element.querySelector<HTMLElement>(`[data-key='${EPOCH}:${seq}'] .actions`);
    return row === null ? null : [row.className, ...[...row.querySelectorAll("button")].map((one) => one.getAttribute("aria-label") ?? "")];
  };
  // Each later state keeps the answer's own item: only what Retry depends on changes.
  const stopped = state(asked, entry(2, { form: "message", role: "assistant", content: [{ form: "text", text: "Half an ans" }], stopReason: "aborted", timestamp: 2 }));
  page.update(stopped);
  expect(names(2)).toEqual(["actions answer-actions again", "Copy", "Try again"]);
  page.update(sent(stopped, "Why did returns rise?"));
  expect(names(2)).toEqual(["actions answer-actions", "Copy"]);
  const errored = state(asked, entry(2, { form: "message", role: "assistant", content: [], stopReason: "error", errorMessage: "503 overloaded", timestamp: 2 }));
  page.update(errored);
  expect(names(2)).toEqual(["actions answer-actions again", "Try again"]);
  may = false;
  page.update(errored);
  expect(names(2)).toBeNull();
  may = true;
  page.update(errored);
  page.update(sent(errored, "Why did returns rise?"));
  expect(names(2)).toBeNull();
});

describe("an answer a package said became a card", () => {
  const ided = (seq: number, entryId: string, body: Record<string, unknown>): StreamEvent => ({ event: "entry", id: `${EPOCH}:${seq}`, data: { epoch: EPOCH, seq, entryId, body } });
  const label = (seq: number, target: string, words: string): StreamEvent => entry(seq, { form: "other", entryType: "label", fields: { targetId: target, label: words } });
  const run = [entry(1, { form: "message", role: "user", content: "Price check?", timestamp: 1 }),
    ided(2, "a2", { form: "message", role: "assistant", content: [{ form: "text", text: "Looking first." }, { form: "tool_call", id: "c1", name: "bash", arguments: { command: "ls" } }], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "bash", content: [{ form: "text", text: "ok" }], isError: false }),
    ided(4, "a4", { form: "message", role: "assistant", content: [{ form: "thinking", thinking: "weighing" }, { form: "text", text: "The price **held**." }, { form: "text", text: "More words." }], stopReason: "stop" })];
  const page = (card: (one: { readonly tab: string; readonly file: string }) => { readonly title: string; readonly state: "toRead" } | null | undefined) => {
    const opened: unknown[] = [];
    const rows = { quoted: () => undefined, filed: () => undefined, under: () => h("div", { class: "under-row" }), waiting: () => h("div", { class: "under-row" }) };
    const view = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", rows, card: (one) => card(one) ?? undefined, answerCard: (one) => card(one), openCard: (one) => opened.push(one) });
    document.body.append(view.element);
    return { view, opened };
  };
  const last = (view: StreamView): HTMLElement => [...view.element.querySelectorAll<HTMLElement>(".item.assistant")].at(-1)!;
  const words = (view: StreamView): string => [...view.element.querySelectorAll(".item.assistant > .markdown")].map((one) => one.textContent?.trim()).join("|");

  it("stands as the card's row where its words stood, its thinking kept, the words before its step kept, and no Copy row under it", () => {
    const { view, opened } = page(({ tab, file }) => (tab === "inbox" && file === "price.md" ? { title: "Price held", state: "toRead" } : undefined));
    view.update(state(...run, label(5, "a4", "card:inbox/price.md")));
    const answered = last(view);
    expect([words(view), answered.querySelector(".thinking") !== null, [...answered.querySelectorAll(".told-card .told-title")].map((one) => one.textContent), answered.querySelectorAll(".under-row").length]).toEqual([["Looking first."].join("|"), true, ["Price held"], 0]);
    (answered.querySelector(".told-card") as HTMLElement).click();
    expect(opened).toEqual([{ tab: "inbox", file: "price.md" }]);
    view.element.remove();
  });

  it("swaps its words for the row when the label comes a pull after the answer's end, and back when the label is cleared", () => {
    const { view } = page(() => ({ title: "Price held", state: "toRead" }));
    view.update(state(...run));
    expect([words(view), last(view).querySelectorAll(".told-card").length]).toEqual(["Looking first.|The price held.|More words.", 0]);
    view.update(state(...run, label(5, "a4", "card:inbox/price.md")));
    expect([words(view), last(view).querySelectorAll(".told-card").length]).toEqual(["Looking first.", 1]);
    view.update(state(...run, label(5, "a4", "card:inbox/price.md"), label(6, "a4", "")));
    expect(words(view)).toBe("Looking first.|The price held.|More words.");
    view.element.remove();
  });

  it("keeps its words while the board has no such card, and for a label of any other beginning", () => {
    for (const [said, card] of [["card:inbox/gone.md", undefined], ["Price question", { title: "x", state: "toRead" as const }], ["card:../escape.md", { title: "x", state: "toRead" as const }]] as const) {
      const { view } = page(() => card);
      view.update(state(...run, label(5, "a4", said)));
      expect([said, words(view), last(view).querySelectorAll(".told-card").length]).toEqual([said, "Looking first.|The price held.|More words.", 0]);
      view.element.remove();
    }
  });

  it("keeps the words a stopped run wrote, its 「已停止」 and its Retry, though its card stands in the Inbox: no label names it", () => {
    const rows = { quoted: () => undefined, filed: () => undefined, under: (row: { readonly again?: () => void }) => h("div", { class: row.again === undefined ? "under-row" : "under-row again" }), waiting: () => h("div", { class: "under-row" }) };
    const view = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", rows, card: () => ({ title: "Price check", state: "toRead" }), again: { may: () => true, send: () => undefined } });
    document.body.append(view.element);
    view.update(state(run[0]!, ided(2, "a2", { form: "message", role: "assistant", content: [{ form: "text", text: "The price was" }], stopReason: "aborted" })));
    const answered = last(view);
    expect([words(view), answered.querySelector(".stop")?.textContent, answered.querySelectorAll(".under-row.again").length, answered.querySelectorAll(".told-card").length]).toEqual(["The price was", "Stopped", 1, 0]);
    view.element.remove();
  });

  /**
   * The page in a view 600 high, measured as a browser lays it: 1,000 of conversation, then the answer, `words` high until it is its card's
   * row of 40, then the room; a measure taken while the page is too short for the view's place moves the view up, as a browser's layout does. The answer is watched being written, the reader at the foot; `fold` makes it its card's row.
   */
  const watched = (words: number) => {
    let title = "Price held";
    const { view } = page(() => ({ title, state: "toRead" }));
    const scroller = h("div", {});
    document.body.append(scroller);
    scroller.append(view.element);
    const room = (): HTMLElement => view.element.querySelector<HTMLElement>(".stream-room")!;
    const height = (): number => (view.element.querySelector(".answer-card") !== null ? 40 : words);
    let top = 0;
    const full = (): number => 1000 + height() + (parseFloat(room()?.style.height ?? "") || 0);
    Object.defineProperties(scroller, { clientHeight: { get: () => 600 }, scrollHeight: { get: full }, scrollTop: { get: () => top, set: (to: number) => { top = Math.max(0, Math.min(to, full() - 600)); } } });
    const measured = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement): DOMRect { scroller.scrollTop = top; return this.querySelector(".answer-card") !== null ? new DOMRect(0, 0, 800, 40) : measured.call(this); };
    const folded = (...more: StreamEvent[]): StreamState => state(...run, label(5, "a4", "card:inbox/price.md"), ...more);
    view.toLatest();
    view.update(reduce(state(...run.slice(0, 3)), { event: "delta", data: { body: { form: "message_delta", event: "text_delta", delta: "The price" } } }));
    view.update(state(...run));
    last(view).getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 800, words);
    return {
      view, scroller, room, folded, retitle: (to: string) => { title = to; },
      /** Where the answer's top and foot stand in the view. */
      row: (): readonly [number, number] => [1000 - top, 1000 - top + height()],
      done: () => { HTMLElement.prototype.getBoundingClientRect = measured; scroller.remove(); },
    };
  };

  it("brings the row to the foot of a view that follows the newest line, with no room under it, however long the words were, and lights it for a moment", () => {
    vi.useFakeTimers();
    for (const words of [100, 900]) {
      const at = watched(words);
      try {
        expect([words, at.row()[1]]).toEqual([words, 600]);
        at.view.update(at.folded());
        const lit = (): readonly boolean[] => [last(at.view).classList.contains("revealed"), last(at.view).querySelector(".answer-card")!.classList.contains("revealed")];
        expect([words, at.row(), at.room().hidden, lit()]).toEqual([words, [560, 600], true, [false, true]]);
        // Drawn again within the moment, as the board answers, the row keeps its light; after it, none.
        vi.advanceTimersByTime(800);
        const before = last(at.view).querySelector(".answer-card");
        at.retitle("Price held, seen");
        at.view.update(at.folded());
        expect([last(at.view).querySelector(".answer-card") === before, lit()]).toEqual([false, [false, true]]);
        vi.advanceTimersByTime(800);
        expect(lit()).toEqual([false, false]);
      } finally { at.done(); }
    }
    vi.useRealTimers();
  });

  it("keeps the height the words gave up as room below for a reader who scrolled up above them, so nothing they read moves, until they follow again or the next message", () => {
    const away = () => {
      const at = watched(900);
      at.scroller.scrollTop = 300;
      at.view.scrolled();
      at.view.update(at.folded());
      expect([at.scroller.scrollTop, at.room().style.height, at.room() === at.view.element.lastElementChild]).toEqual([300, "860px", true]);
      at.view.update(at.folded());
      expect([at.scroller.scrollTop, at.room().style.height]).toEqual([300, "860px"]);
      return at;
    };
    const ways: Readonly<Record<string, (at: ReturnType<typeof watched>) => void>> = {
      "back at the foot": (at) => { at.scroller.scrollTop = at.scroller.scrollHeight; at.view.scrolled(); at.view.update(at.folded()); },
      "a message from elsewhere": (at) => { at.view.update(at.folded(entry(7, { form: "message", role: "user", content: "From the other window", timestamp: 7 }))); },
      "a message sent here": (at) => { at.view.update(sent(at.folded(), "Next question")); },
    };
    for (const [way, take] of Object.entries(ways)) {
      const at = away();
      try { take(at); expect([way, at.room().hidden]).toEqual([way, true]); } finally { at.done(); }
    }
  });

  it("leaves a reader who scrolled up within the words that go with the row in view, not the room", () => {
    const at = watched(900);
    try {
      at.scroller.scrollTop = 1100;
      at.view.scrolled();
      at.view.update(at.folded());
      expect(at.row()).toEqual([560, 600]);
    } finally { at.done(); }
  });

  it("is reached where its words were: a landing on it, from History's search or a quote of its words, lights the row; the line beside cx's desk leads to the row and gives it the keyboard", () => {
    vi.useFakeTimers();
    try {
      const { view } = page(() => ({ title: "Price held", state: "toRead" }));
      view.update(state(...run, label(5, "a4", "card:inbox/price.md")));
      const key = `${EPOCH}:4`;
      expect([view.reveal(key), last(view).classList.contains("revealed")]).toEqual([true, true]);
      vi.advanceTimersByTime(1600);
      expect([view.revealStep(key), document.activeElement === last(view).querySelector(".told-card")]).toEqual([true, true]);
      view.element.remove();
    } finally { vi.useRealTimers(); }
  });

  it("is heard by a screen reader as the words while they stream, then as the row, named by the card's title and where it stands", () => {
    const { view } = page(() => ({ title: "Price held", state: "toRead" }));
    view.update(state(...run));
    expect([view.element.getAttribute("role"), view.element.getAttribute("aria-live"), words(view)]).toEqual(["log", "polite", "Looking first.|The price held.|More words."]);
    view.update(state(...run, label(5, "a4", "card:inbox/price.md")));
    expect(last(view).querySelector(".told-card")!.getAttribute("aria-label")).toBe(text("en", "board.toldOpen", { title: "Price held", state: text("en", "board.toRead") }));
    view.element.remove();
  });

  it("only takes its row, with no room kept and no light, where the page caught up on the answer rather than watched it written", () => {
    const { view } = page(() => ({ title: "Price held", state: "toRead" }));
    view.update(state(...run));
    last(view).getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 800, 300);
    view.update(state(...run, label(5, "a4", "card:inbox/price.md")));
    const room = view.element.querySelector<HTMLElement>(".stream-room")!;
    expect([last(view).querySelectorAll(".told-card").length, room.hidden, last(view).querySelector(".answer-card")!.classList.contains("revealed")]).toEqual([1, true, false]);
    view.element.remove();
  });

  // cx speaks and asks in one message: its words are in the card the question stands on, and the call's result names the asking.
  const PLUGINS = { form: "comchatx.plugins/1", ask: "q1", title: "Install one?", packages: ["lens"], card: "/tenant/board/p/inbox/ask.md" };
  const asking = [entry(1, { form: "message", role: "user", content: "Ads?", timestamp: 1 }),
    ided(2, "a2", { form: "message", role: "assistant", content: [{ form: "text", text: "A plugin can read them." }, { form: "tool_call", id: "c1", name: "suggest_plugins", arguments: { packages: ["lens"] } }], stopReason: "toolUse" }),
    entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: "suggest_plugins", content: [{ form: "text", text: "Asked." }], details: { ask: "q1" }, isError: false })];
  const record = (added: string | null, more: object = {}): StreamEvent => entry(5, { form: "custom_message", customType: "asked", display: true, content: "Answered.", details: { ...PLUGINS, added, ...more } });
  const chatOf = (drawable: boolean): StreamView => new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => undefined, openCard: () => undefined,
    pluginRows: () => h("div", {}), answer: async () => true, answerAgain: async () => true,
    answerCard: () => (drawable ? { title: "Install one?", state: "toAnswer" } : undefined),
    askedCard: (_path, title, settled) => (drawable ? { card: { tab: "inbox", file: "ask.md" }, row: { title, state: settled ?? "toAnswer" } } : undefined) });
  const lines = (view: StreamView): readonly unknown[] => [...view.element.querySelectorAll(".told-card")].map((one) => one.querySelector(".told-state")!.textContent);

  it("draws one line for a question on a card, the words said before it kept, and no block of the call that asked", () => {
    const view = chatOf(true);
    const waiting = reduce(state(...asking), { event: "ui_request", data: { kind: "ui_request", id: "d1", body: { form: "ui_request", id: "d1", method: "input", title: PLUGINS.title, placeholder: JSON.stringify(PLUGINS) } } });
    view.update(waiting);
    expect([lines(view), view.element.querySelectorAll(".head").length, view.element.textContent!.includes("A plugin can read them.")]).toEqual([["To answer"], 0, true]);
    // Where the board can draw no such card, the words stand; the question's own card says what was asked.
    const plain = chatOf(false);
    plain.update(waiting);
    expect([lines(plain), plain.element.querySelectorAll(".head").length, plain.element.textContent!.includes("A plugin can read them."), plain.element.querySelectorAll("form.pc").length]).toEqual([[], 0, true, 1]);
    // A call whose asking the chat holds nowhere keeps its block.
    const lost = chatOf(false);
    lost.update(state(...asking));
    expect(lost.element.querySelectorAll(".head").length).toBe(1);
  });

  it("draws one line for the card a step wrote and the closing words said on it, in one run, and a later run's own line", () => {
    const asked = (seq: number, id: string): readonly StreamEvent[] => [entry(seq, { form: "message", role: "user", content: "Which?", timestamp: seq }),
      ided(seq + 1, `${id}-asks`, { form: "message", role: "assistant", content: [{ form: "tool_call", id, name: "ask_user_question", arguments: {} }], stopReason: "toolUse" }),
      entry(seq + 2, { form: "message", role: "tool_result", toolCallId: id, toolName: "ask_user_question", content: [{ form: "text", text: "Asked." }], isError: false, nestedCalls: { calls: [{ id: `${id}/1`, name: "write", status: "ok", arguments: { path: "/tenant/board/p/inbox/ask.md" } }], complete: true } })];
    const closing = (seq: number, id: string): readonly StreamEvent[] => [ided(seq, id, { form: "message", role: "assistant", content: [{ form: "text", text: "It is in your Inbox." }], stopReason: "stop" }), label(seq + 1, id, "card:inbox/ask.md")];
    const chat = (read: boolean): StreamView => new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => (read ? { title: "Which?", state: "toAnswer" } : undefined), answerCard: () => ({ title: "Which?", state: "toAnswer" }), openCard: () => undefined });
    const view = chat(true);
    view.update(state(...asked(1, "c1"), ...closing(4, "a4")));
    expect([lines(view), view.element.querySelectorAll(".told:not(.answer-card) .told-card").length, view.element.textContent!.includes("It is in your Inbox.")]).toEqual([["To answer"], 1, false]);
    view.update(state(...asked(1, "c1"), ...closing(4, "a4"), entry(6, { form: "message", role: "user", content: "Again?", timestamp: 6 }), ...closing(7, "a7")));
    expect(lines(view)).toEqual(["To answer", "To answer"]);
    // While the step's own line cannot be drawn, the words' line stands.
    const early = chat(false);
    early.update(state(...asked(1, "c1"), ...closing(4, "a4")));
    expect([lines(early), early.element.querySelectorAll(".answer-card").length]).toEqual([["To answer"], 1]);
  });

  it("draws a question put on a card as its line alone, waiting and answered, and keeps the block of a step that asked nothing or whose line cannot be drawn", () => {
    const wrote = (name: string, details: object): StreamState => state(entry(1, { form: "message", role: "user", content: "Which?", timestamp: 1 }),
      ided(2, "a2", { form: "message", role: "assistant", content: [{ form: "tool_call", id: "c1", name, arguments: {} }], stopReason: "toolUse" }),
      entry(3, { form: "message", role: "tool_result", toolCallId: "c1", toolName: name, content: [{ form: "text", text: "Done." }], details, isError: false, nestedCalls: { calls: [{ id: "c1/1", name: "write", status: "ok", arguments: { path: "/tenant/board/p/inbox/ask.md" } }], complete: true } }));
    const drawn = (held: StreamState, row: "toAnswer" | "answered" | undefined): readonly unknown[] => {
      const view = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today", card: () => (row === undefined ? undefined : { title: "Which?", state: row }), openCard: () => undefined });
      view.update(held);
      return [view.element.querySelectorAll(".tool").length, lines(view)];
    };
    const asked = wrote("ask_user_question", { ask: "q1", file: "/tenant/board/p/inbox/ask.md" });
    expect([drawn(asked, "toAnswer"), drawn(asked, "answered"), drawn(asked, undefined), drawn(wrote("codemode", {}), "toAnswer")])
      .toEqual([[0, ["To answer"]], [0, ["Answered"]], [1, []], [1, ["To answer"]]]);
  });

  it("draws one line for the asking of an install and the closing words said on its card", () => {
    const view = chatOf(true);
    const closed = [ided(5, "a5", { form: "message", role: "assistant", content: [{ form: "text", text: "Pick one in your Inbox." }], stopReason: "stop" }), label(6, "a5", "card:inbox/ask.md")];
    // The asking's line is the one that stays: under the newest message while it waits, and once answered right above what cx did next.
    const kept = (): readonly unknown[] => [lines(view), view.element.querySelectorAll(".answer-card").length, view.element.textContent!.includes("Pick one in your Inbox.")];
    const newer = [...asking, ...closed, entry(7, { form: "message", role: "user", content: "One more thing", timestamp: 7 })];
    view.update(reduce(state(...newer), { event: "ui_request", data: { kind: "ui_request", id: "d1", body: { form: "ui_request", id: "d1", method: "input", title: PLUGINS.title, placeholder: JSON.stringify(PLUGINS) } } }));
    expect(kept()).toEqual([["To answer"], 0, false]);
    expect(view.element.textContent!.indexOf("One more thing")).toBeLessThan(view.element.textContent!.indexOf("To answer"));
    view.update(state(...newer,
      entry(8, { form: "custom_message", customType: "asked", display: true, content: "Answered.", details: { ...PLUGINS, added: "lens" } }), ided(9, "a9", { form: "message", role: "assistant", content: [{ form: "text", text: "Reading them now." }], stopReason: "stop" })));
    expect(kept()).toEqual([["Answered"], 0, false]);
    expect(view.element.textContent!.indexOf("One more thing")).toBeLessThan(view.element.textContent!.indexOf("Answered"));
    expect(view.element.textContent!.indexOf("Answered")).toBeLessThan(view.element.textContent!.indexOf("Reading them now."));
  });

  it("says of a question on a card what became of it: answered, put away, or closed with none of its plugins shown", () => {
    for (const [added, more, word] of [["lens", {}, "Answered"], [null, {}, "Dismissed"], [null, { shown: false }, "Not answered"]] as const) {
      const view = chatOf(true);
      view.update(state(...asking, record(added, more)));
      expect([added, lines(view)]).toEqual([added, [word]]);
    }
  });

  it("opens the card the latest label names, though two cards' rows read the same", () => {
    const { view, opened } = page(() => ({ title: "Report", state: "toRead" }));
    const first = state(...run, label(5, "a4", "card:inbox/a.md"));
    view.update(first);
    view.update(reduce(first, label(6, "a4", "card:inbox/b.md")));
    last(view).querySelector<HTMLElement>(".answer-card .told-card")!.click();
    expect(opened).toEqual([{ tab: "inbox", file: "b.md" }]);
    view.element.remove();
  });

  it.each([["a title", "Price history"], ["a card: naming no card", "card:bad"], ["an empty one", ""]])("gives the words back when a later label is %s", (_, next) => {
    const { view } = page(() => ({ title: "Report", state: "toRead" }));
    const carded = state(...run, label(5, "a4", "card:inbox/a.md"));
    view.update(carded);
    expect(words(view)).toBe("Looking first.");
    view.update(reduce(carded, label(6, "a4", next)));
    expect(words(view)).toBe("Looking first.|The price held.|More words.");
    view.element.remove();
  });

  it.each([["a stopped answer", 4, "aborted"], ["a failed one", 4, "error"], ["one cut by its length", 4, "length"], ["a step's words before its tools", 2, undefined]] as const)("keeps the words of %s whatever label it bears", (_, at, stop) => {
    const { view } = page(() => ({ title: "Report", state: "toRead" }));
    const ended = stop === undefined ? run : [...run.slice(0, 3), ided(4, "a4", { form: "message", role: "assistant", content: [{ form: "text", text: "Keep these words" }], stopReason: stop, ...(stop === "error" ? { errorMessage: "overloaded" } : {}) })];
    view.update(state(...ended, label(5, at === 2 ? "a2" : "a4", "card:inbox/a.md")));
    expect([words(view).includes(at === 2 ? "Looking first." : "Keep these words"), view.element.querySelector(".answer-card")]).toEqual([true, null]);
    view.element.remove();
  });

  it("stands as a row named by the answer's first line till the board and its card are read", () => {
    let row: { readonly title: string; readonly state: "toRead" } | null | undefined = null;
    const { view } = page(() => row);
    view.update(state(...run, label(5, "a4", "card:inbox/a.md")));
    expect([words(view), last(view).querySelector(".told-title")?.textContent]).toEqual(["Looking first.", "The price held.More words."]);
    row = { title: "Price held", state: "toRead" };
    view.update(state(...run, label(5, "a4", "card:inbox/a.md")));
    expect(last(view).querySelector(".told-title")?.textContent).toBe("Price held");
    row = undefined;
    view.update(state(...run, label(5, "a4", "card:inbox/a.md")));
    expect([words(view), last(view).querySelector(".answer-card")]).toEqual(["Looking first.|The price held.|More words.", null]);
    view.element.remove();
  });

  it("is not a title: the label names no row of the history", () => {
    const read = state(...run, label(5, "a4", "card:inbox/price.md"), label(6, "u1", "Price question"));
    // An entry has one label: the answer's clears any title it had, and the message's any card.
    expect([read.titles, read.cards]).toEqual([[{ target: "a4", title: undefined }, { target: "u1", title: "Price question" }], [{ target: "a4", card: { tab: "inbox", file: "price.md" } }, { target: "u1", card: undefined }]]);
  });
});

it("draws the summary of the older conversation as one line with a mark, which a press opens and a second shuts, the focus kept on it", () => {
  const page = new StreamView({ say: (key, values) => text("en", key, values), now: () => 0, day: () => "Today" });
  const scroller = document.createElement("div");
  scroller.append(page.element);
  document.body.append(scroller);
  page.update(state(entry(1, { form: "compaction", summary: "Sales plan kept.", systemMessage: "PRIVATE_PROMPT" })));
  const mark = (): HTMLButtonElement => page.element.querySelector<HTMLButtonElement>(".summed-mark")!;
  const seen = (): readonly unknown[] => [mark().getAttribute("aria-label"), mark().getAttribute("aria-expanded"), page.element.querySelector(".summed .note")?.textContent?.trim(), document.activeElement === mark()];
  mark().focus();
  const said = text("en", "stream.compacted");
  expect([page.element.textContent, seen()]).toEqual(["", [said, "false", undefined, true]]);
  mark().click();
  expect(seen()).toEqual([said, "true", "Sales plan kept.", true]);
  expect(page.element.textContent).not.toContain("PRIVATE_PROMPT");
  mark().click();
  expect(seen()).toEqual([said, "false", undefined, true]);
  scroller.remove();
});
