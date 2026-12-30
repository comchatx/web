// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { EMPTY, reduce, type StreamEvent, type StreamState } from "./stream-model.js";
import { StreamView } from "./stream-view.js";
import { text, type Language } from "./strings.js";
import { STOP_TEXTS } from "./stream-model.js";
import { sum, type Step } from "./work-line.js";

const EPOCH = "a".repeat(32);
const entry = (seq: number, body: Record<string, unknown>): StreamEvent => ({ event: "entry", id: `${EPOCH}:${seq}`, data: { epoch: EPOCH, seq, body } });
const state = (...events: StreamEvent[]): StreamState => events.reduce(reduce, EMPTY);
const thinking = (words: string) => ({ form: "thinking", thinking: words });
const said = (words: string) => ({ form: "text", text: words });
const call = (id: string, name: string, args: Record<string, unknown>) => ({ form: "tool_call", id, name, arguments: args });
const cx = (seq: number, ...content: readonly Record<string, unknown>[]): StreamEvent =>
  entry(seq, { form: "message", role: "assistant", content, stopReason: content.some((one) => one["form"] === "tool_call") ? "toolUse" : "stop" });
const done = (seq: number, id: string, name: string, output = "ok", isError = false): StreamEvent =>
  entry(seq, { form: "message", role: "tool_result", toolCallId: id, toolName: name, content: [{ form: "text", text: output }], isError });
const seller = (seq: number, words: string): StreamEvent => entry(seq, { form: "message", role: "user", content: [{ form: "text", text: words }] });
const delta = (event: string, contentIndex: number, more: Record<string, unknown> = {}): StreamEvent => ({ event: "delta", data: { kind: "delta", body: { form: "message_delta", event, contentIndex, ...more } } });

const view = (language: Language = "zh", more: Partial<ConstructorParameters<typeof StreamView>[0]> = {}): StreamView => {
  const page = new StreamView({ say: (key, values) => text(language, key, values), language: () => language, now: () => 0, day: () => "", ...more });
  document.body.append(page.element);
  return page;
};
const lines = (page: StreamView): readonly HTMLButtonElement[] => [...page.element.querySelectorAll<HTMLButtonElement>(".work-line")];
const words = (page: StreamView): readonly (string | null)[] => lines(page).map((line) => line.textContent);
const folded = (page: StreamView): readonly boolean[] => [...page.element.querySelectorAll(".thinking, .tool")].map((part) => part.classList.contains("work-in"));

afterEach(() => { document.body.replaceChildren(); });

const TURN = [
  seller(1, "Which one sells best?"),
  cx(2, thinking("I look at the orders first."), call("c1", "bash", { command: "ls orders" })), done(3, "c1", "bash", "june.csv"),
  cx(4, thinking("June is there."), call("c2", "read", { path: "/tenant/june.csv" })), done(5, "c2", "read", "sku,units"),
  cx(6, said("The blue one does.")),
];

/** What the turn's answers read before their work stood in one line. */
const WHOLE = "ThinkingI look at the orders first.\nRun a commandls ordersjune.csv|ThinkingJune is there.\nRead june.csvShow 1 line|The blue one does.\n";

it("stands everything between two things the seller reads as one line, shut, and one press opens and shuts all of it", () => {
  const page = view();
  page.update(state(...TURN));
  expect([words(page), folded(page)]).toEqual([["已运行 1 个命令，读取了 1 个文件"], [true, true, true, true]]);
  const line = lines(page)[0]!;
  expect(line.getAttribute("aria-expanded")).toBe("false");
  line.click();
  expect([line.getAttribute("aria-expanded"), folded(page)]).toEqual(["true", [false, false, false, false]]);
  line.click();
  expect([line.getAttribute("aria-expanded"), folded(page)]).toEqual(["false", [true, true, true, true]]);
});

it("adds its line and takes nothing: every word of cx's thinking and steps stands as it stood, in the order it came", () => {
  const page = view("en");
  page.update(state(...TURN));
  lines(page)[0]?.click();
  expect(folded(page)).not.toContain(true);
  for (const line of lines(page)) line.remove();
  expect([...page.element.querySelectorAll(".item.assistant")].map((one) => one.textContent).join("|")).toBe(WHOLE);
});

it("starts another line after words cx wrote, and says only its thinking where it did nothing else", () => {
  const page = view("en");
  page.update(state(seller(1, "Hi"), cx(2, thinking("one"), said("Looking."), call("c1", "bash", { command: "ls" })), done(3, "c1", "bash"), cx(4, said("Done.")), seller(5, "And?"), cx(6, thinking("two"), said("That is all."))));
  expect(words(page)).toEqual(["Thought process", "Ran a command", "Thought process"]);
});

it("keeps a stretch open when the older part it begins in is loaded, the older steps in it", () => {
  const page = view();
  page.update(state(...TURN.slice(3)));
  const line = lines(page)[0]!;
  line.click();
  page.update(state(...TURN));
  expect([lines(page), words(page), folded(page)]).toEqual([[line], ["已运行 1 个命令，读取了 1 个文件"], [false, false, false, false]]);
});

it("keeps a stretch opened while cx works open, and its line focused, as the message lands, as steps come and after the end", () => {
  const page = view();
  let now = [seller(1, "Go"), delta("thinking_start", 0), delta("thinking_delta", 0, { delta: "First" })].reduce(reduce, EMPTY);
  page.update(now);
  const line = lines(page)[0]!;
  line.click();
  line.focus();
  for (const event of [cx(2, thinking("First, the list."), call("c1", "bash", { command: "ls" })), done(3, "c1", "bash"), cx(4, call("c2", "bash", { command: "pwd" })), done(5, "c2", "bash"), cx(6, said("Done."))]) {
    now = reduce(now, event);
    page.update(now);
    expect([lines(page), line.getAttribute("aria-expanded"), folded(page).includes(true), document.activeElement === line]).toEqual([[line], "true", false, true]);
  }
  expect(words(page)).toEqual(["已运行 2 个命令"]);
});

it.each(["zh", "en"] as const)("leaves a board card's row outside the shut line, and ends the stretch there (%s)", (language) => {
  const page = view(language, { card: () => ({ title: "Restock?", state: "toAnswer" }) });
  page.update(state(cx(1, call("c1", "bash", { command: "ls" })), done(2, "c1", "bash"),
    cx(3, call("c2", "write", { path: "/tenant/board/acct-1/收件箱/restock.md", content: "---\ntitle: Restock?\nasks: true\n---\nHow many?" })), done(4, "c2", "write"),
    cx(5, call("c3", "bash", { command: "pwd" })), done(6, "c3", "bash")));
  const row = page.element.querySelector(".told-card")!;
  expect([row.closest(".work-in"), lines(page).at(-1)!.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING]).toEqual([null, Node.DOCUMENT_POSITION_PRECEDING]);
  expect(lines(page)).toHaveLength(2);
});

it.each(["zh", "en"] as const)("leaves a dialog that waits for the seller outside the shut line (%s)", (language) => {
  const page = view(language, { answer: () => Promise.resolve(true) });
  page.update(state(cx(1, call("c1", "bash", { command: "ls" })),
    { event: "ui_request", data: { kind: "ui_request", id: "d-1", body: { form: "ui_request", id: "d-1", method: "select", title: "Which store?", options: ["US", "UK"] } } } as StreamEvent));
  const asked = [...page.element.querySelectorAll("*")].find((one) => one.children.length === 0 && one.textContent === "Which store?");
  expect([asked === undefined, asked?.closest(".work-in")]).toEqual([false, null]);
});

it.each(["zh", "en"] as const)("leaves an install card outside the shut line (%s)", (language) => {
  const page = view(language, { answer: () => Promise.resolve(true), answerAgain: () => Promise.resolve(true), pluginRows: () => document.createElement("div") });
  const form = { form: "comchatx.plugins/1", ask: "q1", title: "Install one?", packages: ["lens"] };
  page.update(state(cx(1, thinking("A plugin reads that."), call("c1", "bash", { command: "ls" })), done(2, "c1", "bash"),
    { event: "ui_request", data: { kind: "ui_request", id: "d1", body: { form: "ui_request", id: "d1", method: "input", title: form.title, placeholder: JSON.stringify(form) } } } as StreamEvent));
  const card = page.element.querySelector("form.pc");
  expect([card === null, card?.closest(".item") ?? null, folded(page)]).toEqual([false, null, [true, true]]);
});

const stop = (seq: number): StreamEvent => entry(seq, { form: "message", role: "assistant", content: [], stopReason: "error", errorMessage: STOP_TEXTS.message[0] });

it("never says a file was saved or read that a stop kept from it, and says the stop", () => {
  const page = view();
  const write = call("c2", "write", { path: "/tenant/new.md", content: "x" });
  page.update(state(cx(1, call("c1", "bash", { command: "ls" }), write, call("c3", "read", { path: "/tenant/a.md" }), call("c4", "bash", { command: "pwd" })), done(2, "c1", "bash"), stop(3)));
  expect(words(page)).toEqual(["已运行 1 个命令已停止"]);
  // Nothing done at all: the stop alone, and no thinking said where there was none.
  const alone = view();
  alone.update(state(cx(1, write), stop(2)));
  expect(words(alone)).toEqual(["已停止"]);
  // A command stopped while it ran had begun.
  const begun = view();
  begun.update(state(cx(1, call("c1", "bash", { command: "sleep 9" })), done(2, "c1", "bash", STOP_TEXTS.bash, true)));
  expect(words(begun)).toEqual(["已运行 1 个命令已停止"]);
});

it("counts quoted messages as steps, not files, and keeps a failure among those drawn as one step", () => {
  const page = view();
  const quoted = (id: string) => call(id, "quoted", { entry: id });
  page.update(state(cx(1, quoted("q1"), quoted("q2")), done(2, "q1", "quoted", "[seller] first"), done(3, "q2", "quoted", "No entry q2.", true)));
  expect([page.element.querySelectorAll(".tool").length, words(page)]).toEqual([1, ["已使用 2 个工具（1 个失败）"]]);
  const one = view();
  one.update(state(cx(1, quoted("q1")), done(2, "q1", "quoted", "[seller] first")));
  expect(words(one)).toEqual(["已使用 1 个工具"]);
});

it("keeps each line of an answer that lands as it was: the thinking before cx's words open and focused, the step after them shut", () => {
  const page = view();
  const step = call("c1", "bash", { command: "ls" });
  const events = [seller(1, "Go"), delta("thinking_start", 0), delta("thinking_delta", 0, { delta: "First" }), delta("thinking_end", 0, { content: "First" }), delta("text_start", 1), delta("text_end", 1, { content: "Looking." }),
    delta("toolcall_start", 2), delta("toolcall_end", 2, { toolCall: { id: "c1", name: "bash", arguments: { command: "ls" } } })];
  let now = events.reduce(reduce, EMPTY);
  page.update(now);
  const [first, second] = lines(page);
  first!.click();
  first!.focus();
  const seen = (): readonly unknown[] => [lines(page), lines(page).map((line) => line.getAttribute("aria-expanded")), folded(page), document.activeElement === first];
  const kept = [[first, second], ["true", "false"], [false, true], true];
  expect(seen()).toEqual(kept);
  for (const event of [cx(2, thinking("First"), said("Looking."), step), done(3, "c1", "bash")]) { now = reduce(now, event); page.update(now); expect(seen()).toEqual(kept); }
  // The next answer's thinking goes on in the step's line, which stays shut.
  page.update([delta("thinking_start", 0), delta("thinking_delta", 0, { delta: "Then" })].reduce(reduce, now));
  expect(lines(page).map((line) => line.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
});

it("keeps one line open and focused through its whole life: a step's first letter, its name, its landing, its end, and the next step's", () => {
  const page = view();
  let now = [seller(1, "Go"), delta("text_start", 0), delta("text_end", 0, { content: "Looking." }), delta("toolcall_start", 1), delta("toolcall_delta", 1, { delta: '{"command":"l' })].reduce(reduce, EMPTY);
  page.update(now);
  const line = lines(page)[0]!;
  line.click();
  line.focus();
  for (const event of [delta("toolcall_end", 1, { toolCall: { id: "c1", name: "bash", arguments: { command: "ls" } } }), cx(2, said("Looking."), call("c1", "bash", { command: "ls" })), done(3, "c1", "bash"),
    delta("toolcall_start", 0), delta("toolcall_delta", 0, { delta: '{"path":"a' }), delta("toolcall_end", 0, { toolCall: { id: "c2", name: "read", arguments: { path: "a.md" } } }), cx(4, call("c2", "read", { path: "a.md" })), done(5, "c2", "read"), cx(6, said("Done."))]) {
    now = reduce(now, event);
    page.update(now);
    expect([lines(page), line.getAttribute("aria-expanded"), folded(page).includes(true), document.activeElement === line]).toEqual([[line], "true", false, true]);
  }
  // The same where the end of the call was drawn only with its landing.
  const late = view();
  now = [seller(1, "Go"), delta("toolcall_start", 0), delta("toolcall_delta", 0, { delta: '{"command":"l' })].reduce(reduce, EMPTY);
  late.update(now);
  const first = lines(late)[0]!;
  first.click();
  late.update([delta("toolcall_end", 0, { toolCall: { id: "c9", name: "bash", arguments: { command: "ls" } } }), cx(2, call("c9", "bash", { command: "ls" }))].reduce(reduce, now));
  expect([lines(late), first.getAttribute("aria-expanded")]).toEqual([[first], "true"]);
});

it("opens the stretch a step is looked for in", () => {
  const page = view();
  page.update(state(...TURN));
  const step = page.element.querySelector<HTMLElement>(".tool")!.dataset["step"]!;
  expect([page.revealStep(step), folded(page)]).toEqual([true, [false, false, false, false]]);
});

it("counts what the records say: a file once, a failure beside its kind, a step under way not yet", () => {
  const run = (state: Step["state"]): Step => ({ kind: "run", state, ran: state !== "pending" }), save = (file: string, state: Step["state"] = "success"): Step => ({ kind: "save", state, ran: true, file });
  const said = (steps: readonly Step[], language: Language, thought = false): string => sum(steps, thought, language).join("");
  expect(said([run("success"), run("error"), save("a"), save("a"), save("b")], "zh")).toBe("已运行 2 个命令（1 个失败），已保存 2 个文件");
  expect(said([run("success"), run("error"), save("a"), save("a"), save("b")], "en")).toBe("Ran 2 commands (1 failed), saved 2 files");
  expect(said([save("a", "error")], "zh")).toBe("1 个失败");
  expect([said([run("pending")], "zh"), said([run("pending")], "zh", true)]).toEqual([text("zh", "line.sent"), "思考过程"]);
  expect(said([], "zh", true)).toBe("思考过程");
});
