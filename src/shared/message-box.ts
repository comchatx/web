/** The send mark's strokes, on a 24-unit square: the chat's control draws them, and so does a page's box. */
export const SEND_MARK: readonly string[] = Object.freeze(["M9 10l-4 4 4 4", "M20 5v6a3 3 0 0 1-3 3H5"]);

/** The + mark's strokes. */
export const ADD_MARK: readonly string[] = Object.freeze(["M12 5v14", "M5 12h14"]);

/**
 * What the box reads of the page's own nodes, named by shape: this file is read by the platform too, which has no DOM, and a page's
 * frame is handed the function's source. A key event is read for its key, its Shift, Ctrl, ⌘ and Alt, whether an input method is choosing,
 * and its repeat.
 */
type Listener = (event: any) => void;
type BoxNode = { append(...nodes: never[]): void; setAttribute(name: string, value: string): void };
export type BoxField = BoxNode & {
  value: string; rows: number; dir: string; placeholder: string; addEventListener(type: string, listener: Listener): void;
  readonly ownerDocument: { execCommand(command: "insertText", show: false, value: string): boolean };
};
/** The browser's own file picker: what it has chosen is read and let go, so the same file can be chosen again. */
type BoxPicker = BoxNode & { type: string; multiple: boolean; hidden: boolean; tabIndex: number; value: string; readonly files: ArrayLike<any> | null; click(): void; addEventListener(type: string, listener: Listener): void };
type BoxControl = BoxNode & { type: string; title: string; disabled: boolean; addEventListener(type: string, listener: Listener): void };
export type BoxDocument = {
  createElement(tag: "textarea"): BoxField;
  createElement(tag: "button"): BoxControl;
  createElement(tag: "input"): BoxPicker;
  createElement(tag: "div"): BoxNode;
  createElementNS(namespace: "http://www.w3.org/2000/svg", tag: string): BoxNode;
};
type BoxKey = { readonly key: string; readonly shiftKey: boolean; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean; readonly isComposing: boolean; readonly keyCode: number; readonly repeat: boolean; preventDefault(): void };

/** What a message box is given: its field, or the words of a new one, what a send does, and, for a box with a control of its own, that control's name and mark. */
export type MessageBoxGiven = {
  readonly field?: BoxField;
  readonly placeholder?: string;
  readonly send: () => unknown;
  /** Read first on every key in the field: a key it takes is the caller's, and the box does nothing with it. */
  readonly before?: (event: Parameters<Listener>[0]) => boolean;
  readonly control?: { readonly name: string; readonly mark: readonly string[] };
  /**
   * Takes files: chosen with the picker, pasted, and, for a box with a + of its own, dropped on it; `pasted` says which, as a pasted
   * picture has no name of its own. Words on the clipboard are pasted as words and win, as a range copied from a spreadsheet carries a
   * picture of itself beside its text; `words` is read first on such a paste. `ready` says
   * whether the files there let the box send, and whether there are any: with one the field may be empty.
   */
  readonly files?: {
    readonly take: (files: readonly any[], pasted: boolean) => void;
    readonly words?: (event: Parameters<Listener>[0]) => void;
    readonly ready?: () => { readonly any: boolean; readonly whole: boolean };
    /** The + the box draws at its lower left; with it the box is drawn whole, its control or none. */
    readonly add?: { readonly name: string; readonly mark: readonly string[] };
  };
};

/**
 * The chat's message box: several lines, a bare Enter sends, Shift+Enter breaks the line, Enter with Ctrl, ⌘ or Alt,
 * Shift held or not, breaks it too and does nothing else, a held Enter sends once, and nothing is sent while an input method is choosing (`isComposing`, or the key code 229 an input method's Enter carries in Safari). The
 * chat's box, the board's answer field and a board's page each draw theirs by this one function; a page is handed it by its source
 * (`src/platform/pages-proxy.ts`), so it reads nothing from outside itself. With a control, the control is off while the field holds
 * nothing but blanks and no file, or a file is not up yet, as the chat's Send is, and a press on it sends; Enter sends then as the control does, and a blank Enter does nothing.
 */
export function messageBox(doc: BoxDocument, given: MessageBoxGiven): { readonly element: BoxNode; readonly field: BoxField; readonly control: BoxControl | undefined; readonly picker: BoxPicker | undefined; readonly update: () => void } {
  const field = given.field ?? doc.createElement("textarea");
  if (given.field === undefined) {
    field.rows = 2;
    field.dir = "auto";
    if (given.placeholder !== undefined) field.placeholder = given.placeholder;
  }
  const button = (named: { readonly name: string; readonly mark: readonly string[] }, press: () => void): BoxControl => {
    const made = doc.createElement("button");
    made.type = "button";
    made.setAttribute("aria-label", named.name);
    made.title = named.name;
    const mark = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    mark.setAttribute("viewBox", "0 0 24 24");
    mark.setAttribute("aria-hidden", "true");
    for (const d of named.mark) {
      const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      mark.append(path as never);
    }
    made.append(mark as never);
    made.addEventListener("click", press);
    return made;
  };
  const files = given.files;
  /** Whether there is something to send: words, or files, and none of the files still on its way. */
  const sends = (): boolean => { const held = files?.ready?.(); return (field.value.trim() !== "" || held?.any === true) && held?.whole !== false; };
  const control = given.control === undefined ? undefined : button(given.control, () => { if (sends()) given.send(); });
  const update = (): void => { if (control !== undefined) control.disabled = !sends(); };
  let picker: BoxPicker | undefined, add: BoxControl | undefined;
  if (files !== undefined) {
    const made = picker = doc.createElement("input");
    made.type = "file";
    made.multiple = true;
    made.hidden = true;
    made.tabIndex = -1;
    made.setAttribute("aria-hidden", "true");
    made.addEventListener("change", () => { const chosen = Array.from(made.files ?? []); made.value = ""; if (chosen.length > 0) files.take(chosen, false); });
    if (files.add !== undefined) add = button(files.add, () => made.click());
    field.addEventListener("paste", (event) => {
      const data = event.clipboardData;
      if (data?.types.includes("text/plain") === true) { files.words?.(event); return; }
      const pasted = Array.from(data?.files ?? []);
      if (pasted.length === 0) return;
      event.preventDefault();
      files.take(pasted, true);
    });
  }
  field.addEventListener("input", update);
  field.addEventListener("keydown", (event: BoxKey) => {
    if (given.before?.(event) === true) return;
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
    // A browser's field breaks the line only at Shift+Enter: with Ctrl, ⌘ or Alt the box breaks it by the browser's own editing, so its
    // Undo brings back a selection the line replaced.
    if (event.ctrlKey || event.metaKey || event.altKey) {
      event.preventDefault();
      field.ownerDocument.execCommand("insertText", false, "\n");
      return;
    }
    if (event.shiftKey) return;
    event.preventDefault();
    // A box with a control of its own sends at Enter only what its control would: nothing while the field holds only blanks. One without
    // leaves that to what it sends to, but for a file still on its way.
    if (!event.repeat && (control === undefined ? files?.ready?.().whole !== false : sends())) given.send();
  });
  update();
  let element: BoxNode = field;
  if (control !== undefined || add !== undefined) {
    const drawn = doc.createElement("div") as BoxNode & { addEventListener(type: string, listener: Listener): void };
    if (files === undefined || add === undefined) drawn.append(field as never, control as never);
    else {
      drawn.append(field as never, picker as never, add as never, ...(control === undefined ? [] : [control as never]));
      const carries = (event: any): boolean => Array.from(event.dataTransfer?.types ?? []).includes("Files");
      drawn.addEventListener("dragover", (event) => { if (!carries(event)) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; });
      drawn.addEventListener("drop", (event) => { if (!carries(event)) return; event.preventDefault(); event.stopPropagation(); files.take(Array.from(event.dataTransfer.files), false); });
    }
    element = drawn;
  }
  return { element, field, control, picker, update };
}
