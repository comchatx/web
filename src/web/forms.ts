/**
 * The behaviour of the one set of controls (ruled 2026-11-19), each drawn by its `f-` rule in `site/forms.css`: where a thing over the page
 * stands, the tooltip, the menu and the select, the dialog, the toast, the choice and the switch. A page builds its controls with these and
 * keeps no placement, key handler, press outside or scrim test of its own. `.claude/skills/ui-forms/SKILL.md` says which to use where.
 */
import { h, svg, type Child } from "./dom.js";
import { LINES } from "./plugin-marks.js";

/** How far a thing over the page stands from what it belongs to, and how near it may come to the edge of what holds it. */
export const GAP = 6;
export const EDGE = 8;

export type Side = "above" | "below" | "right" | "left";
export interface Place { readonly side: Side; readonly left: number; readonly top: number; readonly fits: boolean }
export interface Room { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

/**
 * The places tried, in order: over the target, beside it where over it holds something a person presses, under it for a menu, and before
 * it for a key at a row's end, where over it stands the row above's key in the same column.
 */
export const ORDER = { above: ["above", "below", "right", "left"], beside: ["right", "left", "above", "below"], below: ["below", "above"], before: ["left", "above", "below", "right"] } as const satisfies Readonly<Record<string, readonly Side[]>>;

/** The open dialog a target is in: a thing over the page keeps inside its edge, not only the window's. */
export const roomOf = (target: Element): DOMRect | null => target.closest("dialog[open], [role=dialog]")?.getBoundingClientRect() ?? null;

/**
 * The first place in `order` that holds `box` beside `at`, `GAP` clear and never nearer than `EDGE` to the edge of `room` (the window
 * where there is none); where none holds it, the first, which may then stand past the room's edge. A box wider than the room wraps to fit it.
 */
export function seat(box: HTMLElement, at: DOMRect, order: readonly Side[], end: boolean | "centre" = false, room: Room | null = null): Place {
  const r = room ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  box.style.maxWidth = "";
  box.style.minWidth = "";
  if (box.offsetWidth > r.right - r.left - 2 * EDGE) { box.style.maxWidth = `${r.right - r.left - 2 * EDGE}px`; box.style.minWidth = "0"; }
  // Before its target first, a box wider than the room there wraps to that room, down to 10rem, before it goes over the row above.
  const before = at.left - GAP - EDGE - r.left;
  if (order[0] === "left" && box.offsetWidth > before && before >= 10 * parseFloat(getComputedStyle(document.documentElement).fontSize)) { box.style.maxWidth = `${before}px`; box.style.minWidth = "0"; }
  const w = box.offsetWidth, tall = box.offsetHeight;
  const along = (left: number): number => Math.max(r.left + EDGE, Math.min(left, r.right - w - EDGE));
  const across = (top: number): number => Math.max(r.top + EDGE, Math.min(top, r.bottom - tall - EDGE));
  const start = end === "centre" ? at.left + at.width / 2 - w / 2 : end ? at.right - w : at.left;
  const places: Readonly<Record<Side, () => Place>> = {
    above: () => ({ side: "above", left: along(start), top: at.top - GAP - tall, fits: at.top - GAP - tall >= r.top + EDGE }),
    below: () => ({ side: "below", left: along(start), top: at.bottom + GAP, fits: at.bottom + GAP + tall <= r.bottom - EDGE }),
    right: () => ({ side: "right", left: at.right + GAP, top: across(at.top + at.height / 2 - tall / 2), fits: at.right + GAP + w <= r.right - EDGE }),
    left: () => ({ side: "left", left: at.left - GAP - w, top: across(at.top + at.height / 2 - tall / 2), fits: at.left - GAP - w >= r.left + EDGE }),
  };
  const tried = order.map((side) => places[side]());
  const place = tried.find((one) => one.fits) ?? tried[0]!;
  box.style.left = `${place.left}px`;
  box.style.top = `${place.top}px`;
  box.dataset["side"] = place.side;
  return place;
}

const byKeyboard = (target: Element): boolean => { try { return target.matches(":focus-visible"); } catch { return false; } };

// ---- Tooltip ----

export interface TipOptions {
  /** A card of a few lines, which the pointer may rest on. */
  readonly card?: boolean;
  /** It holds what is said nowhere else, as a bar's reading does, so a tap shows it too; a label that names a control never shows by touch. */
  readonly says?: boolean;
  /** It says why its key cannot act now: any press shows it, by a pointer, a tap or a key, and the key does nothing else. */
  readonly pressed?: boolean;
  readonly at?: keyof typeof ORDER;
  /** Its right edge with the target's, not its left. */
  readonly end?: boolean;
  /** Where a media query holds as it shows, as a window too narrow for a row's keys to stand where they do in a wide one: its order and end there. */
  readonly narrow?: { readonly media: string; readonly at: keyof typeof ORDER; readonly end?: boolean };
  /** What it stands beside, where that is more than its target, as a whole line whose mark it is: it never lies over that. */
  readonly by?: (target: HTMLElement) => Element | null;
  /** The room it keeps inside, where that is less than its dialog. */
  readonly room?: (target: HTMLElement) => Room | null;
}
export type Words = string | (() => readonly Child[]);

/** The one tip of a document, made when first shown. */
let tipBox: HTMLElement | undefined;
let tipped: HTMLElement | undefined;
let tippedBy: "pointer" | "keys" | "tap" | undefined;
let tippedSays: { readonly words: Words; readonly options: TipOptions } | undefined;

function tipElement(): HTMLElement {
  if (tipBox !== undefined) return tipBox;
  const box = h("div", { class: "f-tip", hidden: true, "aria-hidden": "true" });
  box.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch" && tipped !== undefined && !tipped.contains(event.relatedTarget as Node | null)) hideTip(); });
  tipBox = box;
  return box;
}

// While a tip shows, a press anywhere but on its target or on itself takes it away, however it was shown; so do the page scrolling, the
// window changing size and Escape, which leaves the focus where it is and does nothing else while a tip shows, in a dialog too. A tip whose
// target has left the document, or is no longer drawn (hidden, or inside something hidden), goes at the next of these, at the next move of
// the pointer or at any key, and the event goes on as if no tip showed: the page that removes or hides a control has no tip to close.
const orphaned = (): boolean => { if (tipped === undefined || (tipped.isConnected && tipped.getClientRects().length > 0)) return false; hideTip(); return true; };
const pressedAway = (event: Event): void => { if (!orphaned() && tipped !== undefined && !tipped.contains(event.target as Node) && tipBox?.contains(event.target as Node) !== true) hideTip(); };
// The scrolls that follow the keyboard's focus until the seller next acts are the page's own: the one bringing its target into view, and
// the page's settling as what it brought in is drawn. They move the tip that focus showed with its target.
let focusScrolling = false;
const acted = (): void => { focusScrolling = false; };
const movedAway = (): void => {
  if (focusScrolling && tippedBy === "keys" && tipped !== undefined && tipBox !== undefined && tippedSays !== undefined && document.activeElement === tipped) { seatTip(tipBox, tipped, tippedSays.options); return; }
  hideTip();
};
const pointerMoved = (): void => { orphaned(); };
const keyed = (event: KeyboardEvent): void => { if (!orphaned() && event.key === "Escape" && !event.isComposing && event.keyCode !== 229 && tipped !== undefined) { hideTip(); event.preventDefault(); event.stopPropagation(); } };
function listen(on: boolean): void {
  const change = on ? window.addEventListener.bind(window) : window.removeEventListener.bind(window);
  change("pointerdown", pressedAway, true);
  change("pointermove", pointerMoved, true);
  change("scroll", movedAway, true);
  change("resize", movedAway);
  change("keydown", keyed as EventListener, true);
  change("keydown", acted, true);
  change("pointerdown", acted, true);
  change("wheel", acted, { capture: true, passive: true });
  change("touchstart", acted, { capture: true, passive: true });
}

function showTip(target: HTMLElement, words: Words, options: TipOptions, by: "pointer" | "keys" | "tap"): void {
  // A tip with nothing to say at this moment, as a row's whole name where the row cuts none of it, does not show.
  const said = typeof words === "string" ? [words] : words().filter((one): one is Node | string => one !== undefined && one !== false && one !== "");
  if (said.length === 0) { hideTip(); return; }
  const box = tipElement();
  // In a dialog it stands in the dialog, which lies over the page.
  (target.closest("dialog[open]") ?? document.body).append(box);
  if (tipped === undefined) listen(true);
  tipped = target;
  tippedBy = by;
  tippedSays = { words, options };
  focusScrolling = by === "keys";
  box.className = options.card === true ? "f-tip f-tip-card" : "f-tip";
  box.replaceChildren(...said);
  box.hidden = false;
  seatTip(box, target, options);
}

/** A tip seated by its options: beside its target or what it names, in its order and its room, or in its narrow order where that holds. */
function seatTip(box: HTMLElement, target: HTMLElement, options: TipOptions): void {
  const narrow = options.narrow !== undefined && globalThis.matchMedia?.(options.narrow.media).matches === true ? options.narrow : undefined;
  const at = narrow?.at ?? options.at ?? "above", end = narrow === undefined ? options.end : narrow.end;
  seat(box, (options.by?.(target) ?? target).getBoundingClientRect(), ORDER[at], end, options.room?.(target) ?? roomOf(target));
}

/** Takes the tip away: any tip, or only the one `target` shows. `hideTip(target)` is the close of the tip `tip` put on `target`. */
export function hideTip(target?: HTMLElement): void {
  if (tipBox === undefined || tipped === undefined || (target !== undefined && tipped !== target)) return;
  listen(false);
  tipped = undefined;
  tippedBy = undefined;
  tipBox.hidden = true;
}

/**
 * Takes the tip away where its target is inside `root`. A tip is not the page's to close: one whose target leaves the document or stops
 * being drawn goes at the seller's next move by itself, so a page that draws `root` again calls nothing.
 */
export function hideTipWithin(root: Element): void {
  if (tipped !== undefined && root.contains(tipped)) hideTip(tipped);
}

/**
 * A tip on `target`, shown by a pointer resting on it or the keyboard's focus reaching it, never by a pointer's press; hidden from a screen
 * reader, so the target carries its own name (`aria-label`) and no `title`.
 */
export function tip<T extends HTMLElement>(target: T, words: Words, options: TipOptions = {}): T {
  tips.set(target, { words, options });
  target.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") showTip(target, words, options, "pointer"); });
  target.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch" && !(options.card === true && tipBox?.contains(event.relatedTarget as Node | null) === true)) hideTip(target);
  });
  target.addEventListener("focus", () => { if (givenBack !== target && byKeyboard(target)) showTip(target, words, options, "keys"); });
  // The focus moving on takes away what the focus showed; a tap on a card moves the focus off its target and must not.
  target.addEventListener("blur", () => { if (tippedBy === "keys") hideTip(target); });
  if (options.card === true || options.says === true || options.pressed === true) {
    let tapped = false;
    target.addEventListener("pointerdown", (event) => { tapped = event.pointerType === "touch"; });
    target.addEventListener("click", () => {
      if (options.pressed === true) { tapped = false; showTip(target, words, options, tipped === target && tippedBy !== undefined ? tippedBy : "tap"); return; }
      if (!tapped) return;
      tapped = false;
      if (tipped === target && tipBox?.hidden === false) hideTip();
      else showTip(target, words, options, "tap");
    });
  }
  return target;
}

/** What each target's tip says, for `tipWouldStand`. */
const tips = new WeakMap<Element, { readonly words: Words; readonly options: TipOptions }>();

/**
 * Where the tip on `target` would stand were it shown now, in the window's pixels, without showing it: laid out by `seat` as `showTip`
 * lays it, out of sight, then taken away. Null where `target` has no tip, or nothing to say at this moment. What stands beside a target
 * (cx beside a key a step leads to) keeps clear of its tip by it.
 */
export function tipWouldStand(target: HTMLElement): DOMRect | null {
  const says = tips.get(target);
  if (says === undefined) return null;
  const said = typeof says.words === "string" ? [says.words] : says.words().filter((one): one is Node | string => one !== undefined && one !== false && one !== "");
  if (said.length === 0) return null;
  // Out of sight by a class, not a style attribute, which the page's content security policy refuses.
  const box = h("div", { class: says.options.card === true ? "f-tip f-tip-card f-tip-measured" : "f-tip f-tip-measured", "aria-hidden": "true" }, ...said);
  (target.closest("dialog[open]") ?? document.body).append(box);
  seatTip(box, target, says.options);
  const at = box.getBoundingClientRect();
  box.remove();
  return at;
}

/** The tip showing now said and placed again: the call of a page whose target's words or place change while its tip shows. */
export function redrawTip(): void {
  if (tipped !== undefined && tippedBy !== undefined && tippedSays !== undefined) showTip(tipped, tippedSays.words, tippedSays.options, tippedBy);
}

let givenBack: Element | undefined;
/** The focus a close hands back to what opened it. The keyboard did not reach `target`, so its tip does not show, and the next Escape goes on to the page. */
export function giveBack(target: HTMLElement | SVGElement): void {
  givenBack = target;
  try { target.focus({ preventScroll: true }); } finally { givenBack = undefined; }
}

// ---- Menu and select ----

/** The menu open now: one at a time, and opening another, a tip or a dialog closes it. */
let shutMenu: () => void = () => {};

export interface MenuOptions {
  readonly order?: readonly Side[];
  /** Which edge of its button the menu lines up with, its start unless named; `centre` stands it centred under or over it. */
  readonly end?: boolean | "centre";
  /**
   * The count of columns its rows inside a `group` are printed in, as the span's calendar is two by two: there Down and Up move by a row
   * of them and Left and Right along it, and from the rows before it Down steps in and Up out of it; none wrap. Without it the list is one
   * column, and Down and Up wrap.
   */
  readonly columns?: number;
}
export interface Menu { readonly open: () => void; readonly close: (refocus: boolean) => void }

/**
 * `list` opened by `button`: under it, the keyboard on the row in use or the first. Up and Down wrap, Home and End; Escape and a row pressed close it
 * and return the focus to the button; Tab closes it from the button, so the focus goes on to what follows it; a press outside, a scroll that carries its button away or the window changing size closes it.
 */
export function menu(button: HTMLElement, list: HTMLElement, options: MenuOptions = {}): Menu {
  // A row that cannot be pressed is drawn and read, and the keyboard passes it.
  const rows = (): HTMLElement[] => [...list.querySelectorAll<HTMLElement>("[role^=menuitem], [role=option]")].filter((row) => !row.hidden && !row.matches(":disabled") && row.closest(".f-sub") === pages());
  const pages = (): HTMLElement | null => list.querySelector<HTMLElement>(".f-sub:not([hidden])");
  const place = (): void => { seat(list, button.getBoundingClientRect(), options.order ?? ORDER.below, options.end, roomOf(button)); };
  const openPages = (row: HTMLElement): void => {
    const sub = row.nextElementSibling as HTMLElement, back = sub.firstElementChild as HTMLElement;
    const room = roomOf(button) ?? { top: 0, right: innerWidth };
    back.hidden = true;
    sub.hidden = false;
    row.setAttribute("aria-expanded", "true");
    const at = list.getBoundingClientRect(), foot = row.getBoundingClientRect().bottom;
    if (at.right + GAP + sub.offsetWidth <= room.right - EDGE) Object.assign(sub.style, { left: `${at.right + GAP}px`, top: `${Math.max(room.top + EDGE, foot - sub.offsetHeight)}px` });
    else { back.hidden = false; sub.classList.add("f-in-place"); place(); }
    rows().find((one) => one !== back)?.focus();
  };
  const shutPages = (refocus: boolean): void => {
    const sub = pages();
    if (sub === null) return;
    sub.classList.remove("f-in-place");
    const row = sub.previousElementSibling as HTMLElement;
    sub.hidden = true;
    row.setAttribute("aria-expanded", "false");
    if (refocus) { place(); row.focus(); }
  };
  // A menu whose button has left the document closes at its own next event, and the event goes on as if no menu were open.
  const orphaned = (): boolean => { if (button.isConnected) return false; close(false); return true; };
  const outside = (event: Event): void => { if (!orphaned() && !list.contains(event.target as Node) && !button.contains(event.target as Node)) close(false); };
  // A scroll that carries its button away closes it; one that leaves the button where it stood, as the chat following its own end
  // while cx writes, and its own long list scrolling, do not.
  let stood: DOMRect | undefined;
  const moved = (): boolean => { const now = button.getBoundingClientRect(); return stood === undefined || now.top !== stood.top || now.left !== stood.left; };
  const scrolled = (event: Event): void => { if (!orphaned() && !list.contains(event.target as Node) && moved()) close(false); };
  const resized = (): void => close(false);
  const close = (refocus: boolean): void => {
    if (list.hidden) return;
    shutPages(false);
    list.hidden = true;
    button.setAttribute("aria-expanded", "false");
    shutMenu = () => {};
    window.removeEventListener("pointerdown", outside, true);
    window.removeEventListener("scroll", scrolled, true);
    window.removeEventListener("resize", resized);
    if (refocus) giveBack(button);
  };
  const open = (): void => {
    shutMenu();
    hideTip();
    if (list.parentElement === null) (button.closest("dialog[open]") ?? document.body).append(list);
    list.hidden = false;
    button.setAttribute("aria-expanded", "true");
    place();
    stood = button.getBoundingClientRect();
    const all = rows();
    (all.find((row) => row.getAttribute("aria-checked") === "true" || row.getAttribute("aria-selected") === "true") ?? all[0])?.focus();
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", scrolled, { passive: true, capture: true });
    window.addEventListener("resize", resized);
    shutMenu = () => close(false);
  };
  list.hidden = true;
  button.setAttribute("aria-haspopup", list.getAttribute("role") === "listbox" ? "listbox" : "menu");
  button.setAttribute("aria-expanded", "false");
  button.addEventListener("click", () => { if (list.hidden) open(); else close(true); });
  button.addEventListener("keydown", (event) => { if ((event.key === "ArrowDown" || event.key === "ArrowUp") && list.hidden) { event.preventDefault(); open(); } });
  // A row pressed has done its act by the time its press reaches the list: the menu closes, the focus back on its button.
  // One that cannot act now (`aria-disabled`) leaves the menu open, with the tip that says why.
  // A row that holds pages opens them, and their way back closes them: the menu stays.
  list.addEventListener("click", (event) => {
    if (orphaned()) return;
    const row = (event.target as Element).closest<HTMLElement>("[aria-haspopup='menu'], .f-back");
    if (row !== null) { if (row.matches(".f-back, [aria-expanded='true']")) shutPages(true); else openPages(row); return; }
    if ((event.target as Element).closest("[role^=menuitem]:not([aria-disabled='true']), [role=option]") !== null) close(true);
  });
  // A press on a row that cannot be pressed brings no click, and leaves the keyboard where it was.
  list.addEventListener("pointerdown", (event) => { if ((event.target as Element).closest?.(":disabled") !== null) event.preventDefault(); });
  list.addEventListener("keydown", (event) => {
    if (orphaned()) return;
    const all = rows(), at = all.indexOf(document.activeElement as HTMLElement), last = all.length - 1;
    const grouped = options.columns === undefined ? -1 : all.findIndex((row) => row.closest("[role=group]") !== null);
    const n = options.columns ?? 1, inGrid = grouped >= 0 && at >= grouped, column = inGrid ? (at - grouped) % n : 0;
    const to = (grouped < 0
      ? { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: last }
      : { ArrowDown: !inGrid ? at + 1 : at + n <= last ? at + n : at, ArrowUp: !inGrid ? Math.max(0, at - 1) : at - n >= grouped ? at - n : Math.max(0, grouped - 1),
          ArrowRight: inGrid && column < n - 1 && at < last ? at + 1 : undefined, ArrowLeft: inGrid && column > 0 ? at - 1 : undefined, Home: 0, End: last } as Readonly<Record<string, number | undefined>>)[event.key];
    if (to !== undefined) { event.preventDefault(); all[to]?.focus(); }
    else if (event.key === "ArrowRight" && all[at]?.matches("[aria-haspopup='menu']") === true) { event.preventDefault(); openPages(all[at]!); }
    else if (pages() !== null && (event.key === "ArrowLeft" || event.key === "Escape")) { event.preventDefault(); event.stopPropagation(); shutPages(true); }
    else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }
    else if (event.key === "Tab") close(true);
  });
  return { open, close };
}

/** A menu's row: a press does `act`, and the menu closes with the focus back on its button. */
export const menuRow = (words: Child, act: () => void, mark?: Child): HTMLButtonElement =>
  h("button", { type: "button", class: "f-menu-row", role: "menuitem", tabindex: "-1", onclick: act }, mark, h("span", { class: "f-words" }, words));

/**
 * A menu's row that holds pages, › at its end, and their list. A press or Right opens it beside the menu, its foot at the row's, or, where
 * that does not fit, in the menu's place under a row back; Left, Escape and the row again close it.
 */
export const menuPages = (words: string, back: string, rows: readonly HTMLElement[]): readonly [HTMLElement, HTMLElement] => [
  h("button", { type: "button", class: "f-menu-row", role: "menuitem", tabindex: "-1", "aria-haspopup": "menu", "aria-expanded": "false" },
    h("span", { class: "f-words" }, words), h("span", { class: "f-more", "aria-hidden": "true" }, "›")),
  h("div", { class: "f-menu f-sub", role: "menu", "aria-label": words, hidden: true },
    h("button", { type: "button", class: "f-menu-row f-back", role: "menuitem", tabindex: "-1" }, h("span", { class: "f-more", "aria-hidden": "true" }, "‹"), h("span", { class: "f-words" }, back)), ...rows),
];

export interface SelectOptions {
  /** The name a screen reader hears for its list, and, with the value held, for the control. */
  readonly label: string;
  readonly values: readonly string[];
  readonly held: number;
  readonly take: (index: number) => void;
  /** Its list's left edge with the control's, not its right. */
  readonly start?: boolean;
  /** A quiet line under each value's words in its list, as a role's list says what each role can do; the control shows the words alone. */
  readonly helps?: readonly string[];
  /** The value pressed is not held at the press: the control keeps naming the one it had until its owner draws it again. */
  readonly answered?: boolean;
}

/**
 * A value chosen from a list: its words and a chevron, named by its label and the value it holds, opening the menu under it, right edges
 * together, with the held line ticked at its end.
 */
export function select(options: SelectOptions): { readonly button: HTMLButtonElement; readonly list: HTMLElement; readonly hold: (index: number) => void; readonly close: (refocus: boolean) => void } {
  const named = (index: number): string => `${options.label} ${options.values[index] ?? ""}`.trim();
  const words = h("span", {}, options.values[options.held] ?? "");
  const button = h("button", { type: "button", class: "f-select", "aria-label": named(options.held) }, words, chevron());
  const rows = options.values.map((value, index) => h("button", { type: "button", class: "f-menu-row", role: "option", tabindex: "-1", "aria-selected": String(index === options.held), "data-index": String(index) },
    h("span", { class: "f-words" }, value, options.helps?.[index] !== undefined && h("span", { class: "quiet f-help" }, options.helps[index])), tick()));
  const list = h("div", { class: `${options.values.length > 8 ? "f-menu f-list" : "f-menu"}${options.helps === undefined ? "" : " f-helps"}`, role: "listbox", "aria-label": options.label }, ...rows);
  const hold = (index: number): void => {
    rows.forEach((row, n) => row.setAttribute("aria-selected", String(n === index)));
    words.textContent = options.values[index] ?? "";
    button.setAttribute("aria-label", named(index));
  };
  const { close } = menu(button, list, { end: options.start !== true });
  list.addEventListener("click", (event) => {
    const row = (event.target as Element).closest<HTMLElement>("[role=option]");
    if (row === null) return;
    const index = Number(row.dataset["index"]);
    if (options.answered !== true) hold(index);
    options.take(index);
  });
  list.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const row = (event.target as Element).closest<HTMLElement>("[role=option]");
    if (row !== null) { event.preventDefault(); row.click(); }
  });
  return { button, list, hold, close };
}

const mark = (kind: string, d: string): SVGSVGElement => svg("svg", { class: kind, viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d }));
export const chevron = (): SVGSVGElement => mark("icon", LINES["chevron"]!);
export const tick = (): SVGSVGElement => mark("icon f-tick", "M5 12.5l4.5 4.5L19 7.5");

/**
 * The three ways a model is paid, each its mark: the balance a wallet, a key of the person's a key, their subscription a person in a circle
 * (Lucide's wallet, key-round and circle-user-round, ISC). A mark alone is named by its way's word, which is its tip too.
 */
const WAY_LINES = Object.freeze({
  platform: ["M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1", "M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"],
  key: ["M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z", "M16.5 7.5h.01"],
  account: ["M18 20a6 6 0 0 0-12 0", "M12 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"],
});
export type WayMark = keyof typeof WAY_LINES;
/** A way's mark, drawn and not read: where it stands alone, `wayTag` names it. */
export const wayMark = (way: WayMark): SVGSVGElement => svg("svg", { class: "f-way", viewBox: "0 0 24 24", "aria-hidden": "true" }, ...WAY_LINES[way].map((d) => svg("path", { d })));
/** A way's mark standing alone for its word: the word is its name and its tip under a pointer. */
export const wayTag = (way: WayMark, word: string): HTMLElement => tip(h("span", { class: "f-way-tag", role: "img", "aria-label": word }, wayMark(way)), word);

/** A search field: the input on the wash with its magnifier at the start, the whole box its label, so a press anywhere in it reaches the words. */
export const searchBox = (input: HTMLInputElement): HTMLLabelElement => h("label", { class: "f-search" }, mark("icon", "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4"), input);

// ---- Dialog ----

/**
 * A dialog's press on the dimmed page: one that starts and ends outside the box's border does `shut`; one on its own padding, or that
 * starts inside and ends outside, or the other way, does nothing. A large window that keeps its own opening, as the settings window does, takes this alone.
 */
export function scrimCloses(box: HTMLDialogElement, shut: () => void): void {
  const outside = (event: MouseEvent): boolean => {
    if (event.target !== box) return false;
    const r = box.getBoundingClientRect();
    return event.clientX < r.left || event.clientX >= r.right || event.clientY < r.top || event.clientY >= r.bottom;
  };
  let downOutside = false;
  box.addEventListener("pointerdown", (event) => { downOutside = outside(event); });
  box.addEventListener("click", (event) => { if (downOutside && outside(event)) shut(); downOutside = false; });
}

/**
 * The browser's own modal: it opens with the keyboard on `back`, the way back. Escape closes it, as does a press that starts and ends on the
 * dimmed page outside the box's border; a press on its own padding does nothing, nor one that starts inside and ends outside, or the other
 * way. The focus returns to what opened it. Tab past its last control leaves the page, which is inert behind it: no trap is added.
 * While `held` says so, as while a press it sent waits for its answer, neither Escape nor the dimmed page closes it, as the card form holds.
 */
export function dialog(box: HTMLDialogElement, back: HTMLElement, held?: () => boolean): (opener: HTMLElement) => void {
  let opener: HTMLElement | undefined;
  scrimCloses(box, () => { if (held?.() !== true) box.close(); });
  box.addEventListener("cancel", (event) => { if (held?.() === true) event.preventDefault(); });
  // Escape closes this box alone: the browser can close a box opened over another together with it, where nothing was pressed between.
  box.addEventListener("keydown", (event) => { if (event.key === "Escape" && !event.isComposing && event.keyCode !== 229 && box.open) { event.preventDefault(); event.stopPropagation(); if (held?.() !== true) box.close(); } });
  box.addEventListener("close", () => { hideTip(); if (opener !== undefined) giveBack(opener); opener = undefined; });
  return (from) => {
    opener = from;
    shutMenu();
    hideTip();
    box.showModal();
    back.focus();
  };
}

// ---- Toast ----

const HAN = /[㐀-鿿]/g;

/**
 * How long a toast stays, in milliseconds, read from its words: a second and 400 ms for each word, two Chinese characters counted as
 * one, and never under three seconds, or under five where it reports a failure or names an act.
 */
export function toastStay(words: string, asks: boolean): number {
  const read = (words.match(HAN)?.length ?? 0) / 2 + words.replace(HAN, " ").split(/\s+/).filter((one) => /[\p{L}\p{N}]/u.test(one)).length;
  return Math.max(asks ? 5000 : 3200, 1000 + Math.round(read * 400));
}

/** What a toast offers to do about what it says, on a button after its words; it then stays eight seconds. */
export interface ToastAct { readonly word: string; readonly press: () => void }
const ACT_STAY_MS = 8000;

/** One line at the window's foot, a status; it stays while the pointer or the focus is on it or in it, and leaves by itself after. */
export function toast(): { readonly element: HTMLElement; readonly tell: (words: string, asks?: boolean, act?: ToastAct) => void; readonly hide: () => void } {
  const element = h("p", { class: "f-toast", "data-zone": "", role: "status", hidden: true });
  let leaving: ReturnType<typeof setTimeout> | undefined;
  // The pointer and the focus each hold it, apart: one leaving does not end the other's hold.
  const holds = { pointer: false, focus: false };
  let stay = 0;
  const hide = (): void => { clearTimeout(leaving); holds.pointer = holds.focus = false; element.hidden = true; element.tabIndex = -1; };
  const leave = (): void => { clearTimeout(leaving); if (!holds.pointer && !holds.focus) leaving = setTimeout(hide, stay); };
  const hold = (by: keyof typeof holds, on: boolean): void => { holds[by] = on; if (on) clearTimeout(leaving); else leave(); };
  element.addEventListener("pointerenter", () => hold("pointer", true));
  element.addEventListener("pointerleave", () => hold("pointer", false));
  element.addEventListener("focus", () => hold("focus", true));
  element.addEventListener("blur", () => hold("focus", false));
  element.addEventListener("focusin", () => hold("focus", true));
  element.addEventListener("focusout", () => { if (!element.hidden) hold("focus", false); });
  // A press on it keeps the focus where it was.
  element.addEventListener("mousedown", (event) => event.preventDefault());
  const tell = (words: string, asks = false, act?: ToastAct): void => {
    // Emptied first, so a screen reader hears the same words said twice.
    element.textContent = "";
    element.hidden = false;
    element.tabIndex = act === undefined ? 0 : -1;
    if (act === undefined) element.textContent = words;
    else element.append(h("span", {}, words), h("button", { type: "button", onclick: act.press }, act.word));
    stay = act === undefined ? toastStay(words, asks) : ACT_STAY_MS;
    leave();
  };
  return { element, tell, hide };
}

// ---- Choice ----

export interface ChoiceValue {
  /** The words in the cell, or, for a mark, its name: a screen reader's, and its tooltip's. */
  readonly name: string;
  readonly mark?: () => SVGElement;
  /** What the cell shows where it is not its name, which is then the cell's name alone. */
  readonly shown?: Child;
  /** The page's own name for the cell, as its `data-key`, so a page drawn again can give it back the keyboard. */
  readonly key?: string;
  /**
   * A field the value holds, drawn in its cell before its words and inside its pill, after its cell for the keyboard: the last value only,
   * as a typed time is in 自定义.
   */
  readonly field?: HTMLElement;
}
export interface ChoiceOptions {
  readonly label: string;
  readonly values: readonly ChoiceValue[];
  readonly held: number;
  /** A value set (`radiogroup`) or a view switched (`tablist`). */
  readonly role?: "radiogroup" | "tablist";
  /** A value taken, by a press or by the keys. */
  readonly take: (index: number, by: "press" | "keys") => void;
}

/**
 * The choice whose value was just taken, until a choice of the same name is next drawn: a page that draws itself again as it takes a
 * value, then or once its answer comes, draws a new choice that starts at the value it left and slides from there. Its name is its
 * values' keys, which do not change with the language as its label does when it is the language that was taken.
 */
let taking: { readonly name: string; readonly from: number } | undefined;

/**
 * A few values all in sight, on one track: one Tab stop; Left and Right (and Up and Down in a radio group) move and hold, Home and End; the
 * pill slides to the value taken by a press or a key, and is placed with no motion when it is drawn, when the window changes size and when
 * the words change.
 */
export function choice(options: ChoiceOptions): { readonly element: HTMLElement; readonly hold: (index: number) => void } {
  const role = options.role ?? "radiogroup";
  const state = role === "tablist" ? "aria-selected" : "aria-checked";
  const marks = options.values.some((value) => value.mark !== undefined);
  const cells = options.values.map((value, index) => {
    const named = value.mark !== undefined || value.shown !== undefined;
    const cell = h("button", { type: "button", role: role === "tablist" ? "tab" : "radio", [state]: String(index === options.held), tabindex: index === options.held ? "0" : "-1",
      "aria-label": named ? value.name : undefined, "data-key": value.key, class: value.field === undefined ? undefined : "f-after" },
      value.mark !== undefined ? value.mark() : value.shown ?? value.name);
    return value.mark === undefined ? cell : tip(cell, value.name);
  });
  const field = options.values.at(-1)?.field;
  field?.classList.add("f-field");
  const pill = h("i", { class: "f-pill", "aria-hidden": "true" });
  const name = options.values.every((value) => value.key !== undefined) ? options.values.map((value) => value.key).join(" ") : options.label;
  const element = h("div", { class: marks ? "f-seg icons" : "f-seg", role, "aria-label": options.label }, pill, ...cells, field);
  let at = options.held;
  const place = (index: number, slide: boolean): void => {
    const held = cells[index];
    if (held === undefined) return;
    element.classList.toggle("still", !slide);
    // The last value's field stands in its pill with it.
    const left = index === cells.length - 1 && field !== undefined ? Math.min(held.offsetLeft, field.offsetLeft) : held.offsetLeft;
    const right = index === cells.length - 1 && field !== undefined ? Math.max(held.offsetLeft + held.offsetWidth, field.offsetLeft + field.offsetWidth) : held.offsetLeft + held.offsetWidth;
    pill.style.setProperty("--f-x", `${left}px`);
    pill.style.setProperty("--f-w", `${right - left}px`);
  };
  const show = (index: number, slide: boolean): void => {
    at = index;
    cells.forEach((cell, n) => { cell.setAttribute(state, String(n === index)); cell.tabIndex = n === index ? 0 : -1; });
    place(index, slide);
  };
  const take = (index: number, by: "press" | "keys"): void => {
    if (index === at) return;
    const was = at;
    show(index, true);
    cells[index]?.focus();
    taking = { name, from: was };
    options.take(index, by);
  };
  element.addEventListener("click", (event) => { const index = cells.indexOf((event.target as Element).closest("button") as HTMLButtonElement); if (index >= 0) take(index, "press"); });
  element.addEventListener("keydown", (event) => {
    if (event.target === field) return;
    const n = cells.length;
    const keys: Readonly<Record<string, number>> = { ArrowRight: (at + 1) % n, ArrowLeft: (at - 1 + n) % n, Home: 0, End: n - 1, ...(role === "radiogroup" ? { ArrowDown: (at + 1) % n, ArrowUp: (at - 1 + n) % n } : {}) };
    const to = keys[event.key];
    if (to !== undefined) { event.preventDefault(); take(to, "keys"); }
  });
  // Its first report is the observing's own start, a frame after the draw, which would set down a slide from the value left.
  let observed = false;
  if (typeof ResizeObserver === "function") new ResizeObserver(() => { if (observed) place(at, false); observed = true; }).observe(element);
  // Drawn again by the page that took a value, it starts at the value it left and slides on to the one taken.
  // Only a choice still on the page then takes the value left: a draw the page replaced before its first frame does not.
  requestAnimationFrame(() => {
    const from = element.isConnected && taking?.name === name ? taking.from : undefined;
    if (from !== undefined) taking = undefined;
    place(from ?? at, false);
    if (from !== undefined && from !== at) requestAnimationFrame(() => place(at, true));
  });
  return { element, hold: (index) => show(index, false) };
}

// ---- Switch ----

export interface SwitchOptions {
  readonly label: string;
  readonly on: boolean;
  readonly turn: (on: boolean) => void;
  /** It cannot be turned: faded whole, and a press does nothing; it keeps the keyboard, so the line that says why is reached. */
  readonly off?: boolean;
  /** A switch that holds where it is: a press shakes it and calls this, whose caller says why beside it; `turn` is never called. */
  readonly refuse?: () => void;
}

/** 重试 beside a part of the window that could not be read: it reads that part again, and the page is drawn with what came. */
export const againKey = (say: (key: "status.retry") => string, read: () => Promise<unknown>, redraw: (key?: string) => void): HTMLElement =>
  h("button", { type: "button", class: "f-btn sw-btn", "data-key": "again", onclick: () => { void read().then(() => redraw("again")); } }, say("status.retry"));

/**
 * A switch: the action colour when on, faded whole when it cannot be turned; busy, it is not pressed; one that holds shakes at a press
 * and stays as it was. No word beside it says its state.
 */
export function switchButton(options: SwitchOptions): { readonly element: HTMLButtonElement; readonly set: (on: boolean) => void; readonly busy: (on: boolean) => void } {
  const element = h("button", { type: "button", class: "f-switch", role: "switch", "aria-checked": String(options.on), "aria-label": options.label, "aria-disabled": options.off === true ? "true" : undefined }, h("i", {}));
  element.addEventListener("click", () => {
    if (element.getAttribute("aria-disabled") === "true") return;
    if (options.refuse !== undefined) {
      element.classList.remove("f-refused");
      void element.offsetWidth;
      element.classList.add("f-refused");
      options.refuse();
      return;
    }
    const on = element.getAttribute("aria-checked") !== "true";
    element.setAttribute("aria-checked", String(on));
    options.turn(on);
  });
  const set = (on: boolean): void => element.setAttribute("aria-checked", String(on));
  const busy = (on: boolean): void => {
    if (on) { element.setAttribute("aria-busy", "true"); element.setAttribute("aria-disabled", "true"); }
    else { element.removeAttribute("aria-busy"); element.removeAttribute("aria-disabled"); }
  };
  return { element, set, busy };
}
