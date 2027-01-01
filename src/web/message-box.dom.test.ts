// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { messageBox, SEND_MARK } from "../shared/message-box.js";

afterEach(() => { document.body.replaceChildren(); });

const key = (field: HTMLTextAreaElement, init: KeyboardEventInit & { readonly keyCode?: number }): boolean => {
  const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...init });
  if (init.keyCode !== undefined) Object.defineProperty(event, "keyCode", { value: init.keyCode });
  field.dispatchEvent(event);
  return event.defaultPrevented;
};

it("sends on Enter, once for a held one, and leaves Shift+Enter, an input method's Enter and every other key to the field", () => {
  let sent = 0;
  const { field } = messageBox(document, { send: () => { sent += 1; } }) as unknown as { field: HTMLTextAreaElement };
  document.body.append(field);
  const seen: [string, boolean, number][] = [];
  const at = (name: string, init: KeyboardEventInit & { readonly keyCode?: number }): void => { const before = sent; seen.push([name, key(field, init), sent - before]); };
  at("Enter", {});
  at("Enter held", { repeat: true });
  at("Shift+Enter", { shiftKey: true });
  at("Enter while choosing", { isComposing: true });
  at("Enter as Safari's input method gives it", { keyCode: 229 });
  at("a letter", { key: "a" });
  expect(seen).toEqual([
    ["Enter", true, 1], ["Enter held", true, 0], ["Shift+Enter", false, 0], ["Enter while choosing", false, 0], ["Enter as Safari's input method gives it", false, 0], ["a letter", false, 0],
  ]);
});

it("breaks the line at Enter with Ctrl, ⌘ or Alt, Shift held or not, by the browser's own editing and nothing else; a bare Enter still sends", () => {
  let sent = 0;
  const edits: string[] = [];
  const own = document.execCommand;
  document.execCommand = ((command: string, _show: boolean, value: string) => { edits.push(`${command}:${value}`); return true; }) as typeof document.execCommand;
  try {
    const { field } = messageBox(document, { send: () => { sent += 1; } }) as unknown as { field: HTMLTextAreaElement };
    document.body.append(field);
    field.value = "Only Germany";
    const held = [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { ctrlKey: true, shiftKey: true }, { metaKey: true, shiftKey: true }, { altKey: true, shiftKey: true }, { ctrlKey: true, metaKey: true, altKey: true, shiftKey: true }];
    expect([held.map((one) => key(field, one)), edits, sent]).toEqual([Array(7).fill(true), Array(7).fill("insertText:\n"), 0]);
    expect([key(field, {}), sent]).toEqual([true, 1]);
  } finally { document.execCommand = own; }
});

it("leaves a key to the caller that takes it first", () => {
  let sent = 0;
  const field = document.createElement("textarea");
  messageBox(document, { field, send: () => { sent += 1; }, before: (event: KeyboardEvent) => event.key === "Enter" && event.ctrlKey });
  expect([key(field, { ctrlKey: true }), sent, key(field, {}), sent]).toEqual([false, 0, true, 1]);
});

it("draws a new box of two lines with the words it is given, and keeps a field it is handed as it was", () => {
  const made = messageBox(document, { placeholder: "Message the helper", send: () => {} }) as unknown as { element: HTMLElement; field: HTMLTextAreaElement; control: undefined };
  const own = document.createElement("textarea");
  own.rows = 5;
  const handed = messageBox(document, { field: own, placeholder: "unused", send: () => {} }) as unknown as { field: HTMLTextAreaElement };
  expect([made.element === made.field, Number(made.field.rows), made.field.dir, made.field.placeholder, made.control, handed.field === own, Number(own.rows), own.placeholder]).toEqual([true, 2, "auto", "Message the helper", undefined, true, 5, ""]);
});

it("with a control of its own, keeps it off while the field holds only blanks, names it, draws the send mark, and sends at its press", () => {
  let sent = 0;
  const made = messageBox(document, { send: () => { sent += 1; }, control: { name: "Send", mark: SEND_MARK } }) as unknown as { element: HTMLElement; field: HTMLTextAreaElement; control: HTMLButtonElement };
  document.body.append(made.element);
  const type = (words: string): void => { made.field.value = words; made.field.dispatchEvent(new Event("input")); };
  const states: boolean[] = [made.control.disabled];
  type("  \n ");
  states.push(made.control.disabled);
  made.control.click();
  type("Only Germany");
  states.push(made.control.disabled);
  made.control.click();
  // Enter takes the control's rule: blanks send nothing.
  type(" ");
  made.field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  type("Only Germany");
  expect([states, sent, made.control.type, made.control.getAttribute("aria-label"), made.control.title, [...made.control.querySelectorAll("path")].map((one) => one.getAttribute("d")), made.element.children.length])
    .toEqual([[true, true, false], 1, "button", "Send", "Send", [...SEND_MARK], 2]);
});

it("takes files chosen, pasted and dropped on it, pastes words as words, and sends with a file whole and no words, never with one on its way", () => {
  const took: [readonly string[], boolean][] = [], worded: string[] = [];
  let held = { any: false, whole: true }, sent = 0;
  const box = messageBox(document, {
    send: () => { sent += 1; }, control: { name: "Send", mark: SEND_MARK },
    files: { take: (files, pasted) => { took.push([files.map((one: File) => one.name), pasted]); }, words: () => { worded.push("words"); }, ready: () => held, add: { name: "Add files", mark: ["M12 5v14", "M5 12h14"] } },
  }) as unknown as { element: HTMLElement; field: HTMLTextAreaElement; control: HTMLButtonElement; picker: HTMLInputElement; update: () => void };
  document.body.append(box.element);
  const file = (name: string): File => new File(["x"], name);
  let opened = 0;
  box.picker.click = () => { opened += 1; };
  box.element.querySelector<HTMLButtonElement>("[aria-label='Add files']")!.click();
  Object.defineProperty(box.picker, "files", { value: [file("a.csv"), file("b.csv")], configurable: true });
  box.picker.dispatchEvent(new Event("change"));
  const fire = (type: string, over: EventTarget, data: object, key: string): boolean => { const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), { [key]: data }); over.dispatchEvent(event); return event.defaultPrevented; };
  expect([
    fire("paste", box.field, { types: ["Files"], files: [file("image.png")] }, "clipboardData"),
    fire("paste", box.field, { types: ["text/plain", "Files"], files: [file("image.png")] }, "clipboardData"),
    fire("dragover", box.field, { types: ["Files"], files: [] }, "dataTransfer"),
    fire("drop", box.field, { types: ["Files"], files: [file("c.pdf")] }, "dataTransfer"),
    fire("drop", box.field, { types: ["text/plain"], files: [] }, "dataTransfer"),
  ]).toEqual([true, false, true, true, false]);
  expect([opened, took, worded]).toEqual([1, [[["a.csv", "b.csv"], false], [["image.png"], true], [["c.pdf"], false]], ["words"]]);
  const at = (any: boolean, whole: boolean, words: string): unknown[] => { held = { any, whole }; box.field.value = words; box.update(); const before = sent; key(box.field, {}); return [box.control.disabled, sent - before]; };
  expect([at(false, true, " "), at(true, true, ""), at(true, false, "words"), at(false, true, "words")]).toEqual([[true, 0], [false, 1], [true, 0], [false, 1]]);
  // With no control of its own Enter is the page's, blank or not, but never with a file on its way.
  const bare = messageBox(document, { send: () => { sent += 1; }, files: { take: () => {}, ready: () => held, add: { name: "Add files", mark: [] } } }) as unknown as { field: HTMLTextAreaElement };
  const enter = (whole: boolean): number => { held = { any: true, whole }; const before = sent; key(bare.field, {}); return sent - before; };
  expect([enter(false), enter(true)]).toEqual([0, 1]);
});
