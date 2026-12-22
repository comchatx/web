import type { DraftStorage } from "./board-drafts.js";

export const ORDER_PREFIX = "cmx-board-order:";
export const UNPINNED_PREFIX = "cmx-board-unpinned:";
const KEPT_MAX = 400;

type Store = Pick<DraftStorage, "read" | "write" | "remove"> | undefined;

/** A list of names kept in the browser for the account, read again when the account changes. */
class Kept {
  #account: string | undefined;
  #held: string[] = [];
  constructor(readonly storage: Store, readonly prefix: string, readonly account: () => string | undefined) {}

  forget(): void { this.#account = undefined; this.#held = []; }

  get names(): string[] {
    const account = this.account();
    if (account !== this.#account) {
      this.#account = account;
      this.#held = [];
      if (account === undefined) return this.#held;
      try {
        const kept = JSON.parse(this.storage?.read(`${this.prefix}${account}`) ?? "[]") as unknown;
        if (Array.isArray(kept)) this.#held = [...new Set(kept.filter((one): one is string => typeof one === "string" && one !== ""))].slice(-KEPT_MAX);
      } catch { /* none kept */ }
    }
    return this.#held;
  }

  set names(names: string[]) {
    this.#held = [...new Set(names)].slice(-KEPT_MAX);
    if (this.#account === undefined) return;
    const name = `${this.prefix}${this.#account}`;
    try { if (this.#held.length === 0) this.storage?.remove(name); else this.storage?.write(name, JSON.stringify(this.#held)); } catch { /* the copy is not kept */ }
  }
}

/**
 * The strip's order as the seller set it, and the plugins' boards the seller took off it, kept in the browser for the account
 * (`cmx-board-order:`, `cmx-board-unpinned:`). A tab the seller never moved stands where the board's own order puts it, after the tab it
 * follows there; a board taken off keeps its place for when it comes back.
 */
export class StripPlaces {
  readonly #order: Kept;
  readonly #off: Kept;
  constructor(storage: Store, account: () => string | undefined) {
    this.#order = new Kept(storage, ORDER_PREFIX, account);
    this.#off = new Kept(storage, UNPINNED_PREFIX, account);
  }

  /** `keys`, the board's own order of everything that may stand on the strip, in the seller's order. */
  ordered(keys: readonly string[]): readonly string[] {
    const kept = this.#order.names.filter((key) => keys.includes(key));
    const out = [...kept];
    keys.forEach((key, at) => {
      if (out.includes(key)) return;
      const before = keys.slice(0, at).reverse().find((one) => out.includes(one));
      out.splice(before === undefined ? 0 : out.indexOf(before) + 1, 0, key);
    });
    return out;
  }

  /** The tabs on the strip take the order `shown` gives them; every other key keeps its place. */
  set(all: readonly string[], shown: readonly string[]): void {
    let at = 0;
    this.#order.names = all.map((key) => (shown.includes(key) ? shown[at++]! : key));
  }

  rename(from: string, to: string): void {
    this.#order.names = this.#order.names.map((key) => (key === from ? to : key));
    if (this.#off.names.includes(from)) this.#off.names = this.#off.names.map((key) => (key === from ? to : key));
  }

  /** Another window of the browser changed them: the next look reads them again. */
  reread(): void { this.#order.forget(); this.#off.forget(); }

  isOff(key: string): boolean { return this.#off.names.includes(key); }
  takeOff(key: string): void { if (!this.isOff(key)) this.#off.names = [...this.#off.names, key]; }
  putBack(key: string): void { if (this.isOff(key)) this.#off.names = this.#off.names.filter((one) => one !== key); }
  /** A board deleted: its place goes, so a new board of its name stands where a new one does. */
  forget(key: string): number {
    const at = this.#order.names.indexOf(key);
    if (at >= 0) this.#order.names = this.#order.names.filter((one) => one !== key);
    this.putBack(key);
    return at;
  }
  /** A board brought back takes the place `forget` found it at, none where it had none. */
  restore(key: string, at: number): void { if (at >= 0) this.#order.names = this.#order.names.toSpliced(at, 0, key); }
}

/** The half of the board a tab dragged down from the strip is set on. */
export type Half = "left" | "right";
/** Where a tab held over the board would go: the half, and where it lies across the board, from its left edge, in pixels. */
export type HalfAt = { readonly half: Half; readonly at: number; readonly wide: number };

export interface DragPorts {
  /** The width of the strip's fade at an end where tabs lie past it. */
  readonly fade: () => number;
  /** The strip's fades drawn again as it scrolls under the tab in hand. */
  readonly cut: () => void;
  /** Let go: the tabs on the strip, by their keys, in their new order. */
  readonly moved: (keys: readonly string[]) => void;
  /** A drag ended, whichever way: the keyboard goes back to the tab shown. */
  readonly ended?: () => void;
  /**
   * Down off the strip, into the board (sheet 4 §二): the half a tab held at `x`, `y` would take, none where it cannot go there; the half
   * marked while it is held over it; and let go there, the tab set on it.
   */
  readonly out?: { readonly half: (key: string, x: number, y: number) => HalfAt | undefined; readonly mark: (half: HalfAt | undefined) => void; readonly drop: (key: string, half: Half) => void };
}

/**
 * A tab dragged along the strip (sheet 2 §二, as Chrome's and VS Code's): a press that moves more than 4 px lifts it; it follows the pointer
 * inside the strip, short of a fade, the others stepping aside where it would land; near a faded end the strip scrolls under it. Let go
 * inside the strip, it stays; let go outside it, Escape, a cancel, or the pointer lost with no button down put it back. A press that does
 * not move is a press. Each of the strip's places carries its key (`data-key`), and two joined their second (`data-pair`), moving as one.
 *
 * Held over the board's place (`out`), a tab that can go there leaves the row: the others step back, the tab follows the pointer, and the
 * half it would take is marked; let go there, it is set on that half. Back over the row it is moved along it again. What tells the two
 * apart is where the pointer is, not how it got there: over the row, a move along it; over a half the board can take it on, a split;
 * anywhere else, nothing.
 *
 * The press owns the pointer from the moment it goes down until it ends, by listeners on the window rather than a capture, which would
 * take the click from the tab pressed; each way it ends takes them away.
 */
/** The tab held over the board, as the lifted tab is drawn, under the pointer: its name alone, taking no pointer. */
const ghostOf = (wrap: HTMLElement): HTMLElement => {
  const ghost = document.createElement("div");
  ghost.className = "board-tab-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = wrap.querySelector(".tab-label")?.textContent ?? "";
  document.body.append(ghost);
  return ghost;
};

export function dragAlong(strip: HTMLElement, ports: DragPorts): void {
  interface Drag {
    readonly key: string; readonly x: number; readonly y: number; readonly id: number; lifted: boolean; last: number;
    wraps: HTMLElement[]; from: number; to: number; rects: DOMRect[]; scroll0: number;
    /** Over the board, the half it would take, and the tab drawn under the pointer. */
    over?: HalfAt | undefined; ghost?: HTMLElement | undefined;
  }
  let drag: Drag | undefined;
  let scrolling = 0;
  let justMoved = false;
  const wrapsOf = (): HTMLElement[] => [...strip.children].filter((one): one is HTMLElement => one instanceof HTMLElement && one.dataset["key"] !== undefined);
  const lift = (held: Drag): void => {
    held.lifted = true;
    held.wraps = wrapsOf();
    held.from = held.wraps.findIndex((one) => one.dataset["key"] === held.key);
    held.to = held.from;
    held.rects = held.wraps.map((one) => one.getBoundingClientRect());
    held.scroll0 = strip.scrollLeft;
    const mine = held.wraps[held.from];
    if (mine === undefined) { settle(false); return; }
    mine.classList.add("lifted");
    strip.classList.add("dragging");
  };
  const follow = (held: Drag): void => {
    const mine = held.rects[held.from]!, el = held.wraps[held.from]!;
    const room = strip.getBoundingClientRect(), fade = ports.fade(), moved = strip.scrollLeft - held.scroll0;
    const lo = room.left + (strip.classList.contains("cut-start") ? fade : 0);
    const hi = Math.max(lo, room.right - mine.width - (strip.classList.contains("cut-end") ? fade : 0));
    const left = Math.min(Math.max(mine.left - moved + held.last - held.x, lo), hi);
    el.style.transform = `translateX(${left - mine.left + moved}px)`;
    const centre = left + mine.width / 2;
    let to = held.from;
    held.rects.forEach((rect, at) => {
      const middle = rect.left + rect.width / 2 - moved;
      if (at > held.from && centre > middle) to = Math.max(to, at);
      if (at < held.from && centre < middle) to = Math.min(to, at);
    });
    // Held against an end of the row in sight, it takes the end place, so a joined pair passes a tab shorter than itself there.
    if (left <= lo && !strip.classList.contains("cut-start")) to = 0;
    if (left >= hi && hi > lo && !strip.classList.contains("cut-end")) to = held.rects.length - 1;
    const width = mine.width;
    held.wraps.forEach((one, at) => {
      if (at === held.from) return;
      const shift = at > held.from && at <= to ? -width : at < held.from && at >= to ? width : 0;
      one.style.transform = shift === 0 ? "" : `translateX(${shift}px)`;
    });
    held.to = to;
  };
  const moving = (event: PointerEvent): void => {
    const held = drag;
    if (held === undefined || event.pointerId !== held.id) return;
    // The release went where the page did not hear it: the press is over, and what it moved goes back.
    if ((event.buttons & 1) === 0) { settle(false); return; }
    if (!held.lifted && (Math.abs(event.clientX - held.x) > 4 || (ports.out !== undefined && Math.abs(event.clientY - held.y) > 4))) lift(held);
    if (!held.lifted || drag !== held) return;
    held.last = event.clientX;
    const over = ports.out?.half(held.key, event.clientX, event.clientY);
    if (over !== undefined) {
      // Off the row: the others back in their places, the tab under the pointer, its half marked.
      if (held.over === undefined) { for (const one of held.wraps) one.style.transform = ""; held.to = held.from; held.ghost = ghostOf(held.wraps[held.from]!); strip.classList.add("out"); }
      held.over = over;
      held.ghost!.style.left = `${event.clientX + 8}px`;
      held.ghost!.style.top = `${event.clientY + 8}px`;
      ports.out!.mark(over);
      cancelAnimationFrame(scrolling);
      return;
    }
    if (held.over !== undefined) { held.over = undefined; held.ghost?.remove(); held.ghost = undefined; strip.classList.remove("out"); ports.out?.mark(undefined); }
    follow(held);
    const room = strip.getBoundingClientRect(), fade = ports.fade();
    const step = event.clientX > room.right - fade ? 6 : event.clientX < room.left + fade ? -6 : 0;
    cancelAnimationFrame(scrolling);
    if (step === 0) return;
    const run = (): void => {
      if (drag !== held) return;
      const was = strip.scrollLeft;
      strip.scrollLeft += step;
      if (strip.scrollLeft === was) return;
      ports.cut();
      follow(held);
      scrolling = requestAnimationFrame(run);
    };
    scrolling = requestAnimationFrame(run);
  };
  const released = (event: PointerEvent): void => {
    if (drag === undefined || event.pointerId !== drag.id) return;
    const room = strip.getBoundingClientRect();
    const over = drag.lifted ? ports.out?.half(drag.key, event.clientX, event.clientY) : undefined;
    if (over !== undefined) { const key = drag.key; settle(false); ports.out!.drop(key, over.half); return; }
    settle(event.clientX >= room.left && event.clientX <= room.right && event.clientY >= room.top && event.clientY <= room.bottom);
  };
  const cancelled = (event: PointerEvent): void => { if (drag !== undefined && event.pointerId === drag.id) settle(false); };
  const lost = (): void => settle(false);
  const escape = (event: KeyboardEvent): void => { if (event.key === "Escape" && drag?.lifted === true) { event.preventDefault(); event.stopPropagation(); settle(false); } };
  const own = (on: boolean): void => {
    const way = on ? window.addEventListener.bind(window) : window.removeEventListener.bind(window);
    way("pointermove", moving as EventListener, true);
    way("pointerup", released as EventListener, true);
    way("pointercancel", cancelled as EventListener, true);
    way("blur", lost);
    way("keydown", escape as EventListener, true);
  };
  function settle(keep: boolean): void {
    const held = drag;
    drag = undefined;
    own(false);
    cancelAnimationFrame(scrolling);
    if (held === undefined || !held.lifted) return;
    held.ghost?.remove();
    strip.classList.remove("out");
    if (held.over !== undefined) ports.out?.mark(undefined);
    for (const one of held.wraps) one.style.transform = "";
    held.wraps[held.from]?.classList.remove("lifted");
    strip.classList.remove("dragging");
    justMoved = true;
    setTimeout(() => { justMoved = false; }, 0);
    if (keep && held.to !== held.from) {
      const places = held.wraps.map((one) => [one.dataset["key"]!, ...(one.dataset["pair"] === undefined ? [] : [one.dataset["pair"]])]);
      const [place] = places.splice(held.from, 1);
      places.splice(held.to, 0, place!);
      ports.moved(places.flat());
    }
    ports.ended?.();
  }
  strip.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : undefined;
    const wrap = target?.closest<HTMLElement>(".board-tab-wrap");
    // The × of a tab not shown lies over the tab's end only under the pointer (`.closes`), so a press there still takes the tab; let go
    // unmoved, it is the ×'s press.
    if (wrap === undefined || wrap === null || event.button !== 0 || target?.closest(".tab-rename") != null || (target?.closest(".tab-close") != null && !wrap.classList.contains("closes"))) return;
    // The place the tab stands in: itself, or the block of two it is joined in.
    const key = wrapsOf().find((one) => one.contains(wrap))?.dataset["key"];
    if (key === undefined) return;
    if (drag !== undefined) settle(false);
    drag = { key, x: event.clientX, y: event.clientY, id: event.pointerId, lifted: false, last: event.clientX, wraps: [], from: -1, to: -1, rects: [], scroll0: 0 };
    own(true);
  });
  // The press that ends a drag is not a press on the tab.
  strip.addEventListener("click", (event) => { if (justMoved) { event.stopPropagation(); event.preventDefault(); } }, true);
}
