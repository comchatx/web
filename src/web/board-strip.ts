import type { DraftStorage } from "./board-drafts.js";

export const ORDER_PREFIX = "cmx-board-order:";
export const UNPINNED_PREFIX = "cmx-board-unpinned:";
export const OUT_PREFIX = "cmx-board-out:";
const KEPT_MAX = 400;

type Store = Pick<DraftStorage, "read" | "write" | "remove"> | undefined;

/** A list of names kept in the browser for the account, read again when the account changes. */
class Kept {
  #account: string | undefined;
  #held: string[] = [];
  constructor(readonly storage: Store, readonly prefix: string, readonly account: () => string | undefined, readonly there?: () => readonly string[] | undefined) {}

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
    const there = this.there?.() ?? names;
    this.#held = [...new Set(names)].filter((one) => there.includes(one)).slice(-KEPT_MAX);
    if (this.#account === undefined) return;
    const name = `${this.prefix}${this.#account}`;
    try { if (this.#held.length === 0) this.storage?.remove(name); else this.storage?.write(name, JSON.stringify(this.#held)); } catch { /* the copy is not kept */ }
  }
}

/**
 * The strip's order as the seller set it, the plugins' boards the seller took off it, and the tabs moved out of their group by hand, kept in
 * the browser for the account (`cmx-board-order:`, `cmx-board-unpinned:`, `cmx-board-out:`). A tab the seller never moved stands where the
 * board's own order puts it, after the tab it follows there; a board taken off keeps its place for when it comes back.
 */
export class StripPlaces {
  readonly #order: Kept;
  readonly #off: Kept;
  readonly #out: Kept;
  constructor(storage: Store, account: () => string | undefined, all: () => readonly string[] | undefined) {
    this.#order = new Kept(storage, ORDER_PREFIX, account);
    this.#off = new Kept(storage, UNPINNED_PREFIX, account);
    this.#out = new Kept(storage, OUT_PREFIX, account, all);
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
    for (const kept of [this.#order, this.#off, this.#out]) if (kept.names.includes(from)) kept.names = kept.names.map((key) => (key === from ? to : key));
  }

  /** Another window of the browser changed them: the next look reads them again. */
  reread(): void { this.#order.forget(); this.#off.forget(); this.#out.forget(); }

  isOff(key: string): boolean { return this.#off.names.includes(key); }
  takeOff(key: string): void { if (!this.isOff(key)) this.#off.names = [...this.#off.names, key]; }
  putBack(key: string): void { if (this.isOff(key)) this.#off.names = this.#off.names.filter((one) => one !== key); }
  /** Moved out of its group by hand, a tab is the seller's own, until it is moved back in. Written, the list keeps none but the tabs there are, those folded away among them; all of it while the board is not read. */
  isOut(key: string): boolean { return this.#out.names.includes(key); }
  out(key: string, on: boolean): void { if (on !== this.isOut(key)) this.#out.names = [...this.#out.names.filter((one) => one !== key), ...(on ? [key] : [])]; }
  /** A board deleted: its place goes, so a new board of its name stands where a new one does. */
  forget(key: string): number {
    const at = this.#order.names.indexOf(key);
    if (at >= 0) this.#order.names = this.#order.names.filter((one) => one !== key);
    this.putBack(key);
    this.out(key, false);
    return at;
  }
  /** A board brought back takes the place `forget` found it at, none where it had none. */
  restore(key: string, at: number): void { if (at >= 0) this.#order.names = this.#order.names.toSpliced(at, 0, key); }
}

/** The half of the board a tab dragged down from the strip is set on. */
export type Half = "left" | "right";
/** The strip as a tab moves along it: its places by their tabs' keys, that tab's own among them, and from where to where the group it came from runs among the others, if from one, and whether it stands in it. */
export type Places = { readonly all: readonly (readonly string[])[]; readonly at: number; readonly home?: readonly [number, number] | undefined; readonly inside: boolean };
/** Where a tab held over the board would go: the half, and where it lies across the board, from its left edge, in pixels. */
export type HalfAt = { readonly half: Half; readonly at: number; readonly wide: number };

export interface DragPorts {
  /** The width of the strip's fade at an end where tabs lie past it. */
  readonly fade: () => number;
  /** The strip's fades drawn again as it scrolls under the tab in hand. */
  readonly cut: () => void;
  readonly places: (held: string) => Places;
  /** Let go: the held place goes to `to` among them, in its own group or not. */
  readonly moved: (places: Places, to: number, inside: boolean) => void;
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
 * not move is a press. Each of the strip's places carries its key (`data-key`), and two joined the left one's, moving as one.
 *
 * A group (`.board-group`) is held by its first tab: the rest fold away until it lands, as Chrome's and Firefox's do. Any other of its tabs
 * moves among them, or out; nothing else lands between them.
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
    key: string; x: number; readonly y: number; readonly id: number; lifted: boolean; last: number;
    /** The strip as it was lifted from; and whether it stands in its own group now. */
    places: Places; inside: boolean;
    wraps: HTMLElement[]; from: number; to: number; rects: DOMRect[]; scroll0: number; scrolled: number;
    /** Over the board, the half it would take, and the tab drawn under the pointer. */
    over?: HalfAt | undefined; ghost?: HTMLElement | undefined;
  }
  let drag: Drag | undefined;
  let scrolling = 0;
  let justMoved = false;
  const wrapOf = (key: string): HTMLElement => [...strip.querySelectorAll<HTMLElement>(".board-tab-wrap")].find((one) => one.dataset["key"] === key)!;
  const lift = (held: Drag): void => {
    held.lifted = true;
    held.scrolled = strip.scrollLeft;
    const { all, at, inside } = held.places = ports.places(held.key);
    if (at === -1) { settle(false); return; }
    held.key = all[at]![0]!;
    // A place of more than one tab is the block that holds them.
    held.wraps = all.map((keys) => { let one = wrapOf(keys[0]!); while (!one.contains(wrapOf(keys.at(-1)!))) one = one.parentElement!; return one; });
    Object.assign(held, { from: at, to: at, inside });
    const unit = held.wraps[at]!;
    const stood = held.wraps.map((one) => one.getBoundingClientRect().left);
    // A group folded leaves the strip as wide as it was, so what stands beside it stays where it is.
    strip.style.minWidth = `${strip.offsetWidth}px`;
    unit.classList.add("lifted");
    ports.cut();
    held.rects = held.wraps.map((one) => one.getBoundingClientRect());
    held.scroll0 = strip.scrollLeft;
    // A group folded: its first tab stays under the pointer, and what stood after it slides up.
    held.x += held.rects[held.from]!.left - stood[held.from]!;
    held.wraps.forEach((one, at) => { one.style.transform = `translateX(${stood[at]! - held.rects[at]!.left}px)`; });
    void strip.offsetWidth;
    strip.classList.add("dragging");
  };
  const follow = (held: Drag): void => {
    const mine = held.rects[held.from]!, el = held.wraps[held.from]!;
    const room = strip.getBoundingClientRect(), fade = ports.fade(), moved = strip.scrollLeft - held.scroll0;
    const lo = room.left + (strip.classList.contains("cut-start") ? fade : 0);
    const hi = Math.max(lo, room.right - mine.width - (strip.classList.contains("cut-end") ? fade : 0));
    const free = mine.left + held.last - held.x, left = Math.min(Math.max(free, lo), hi);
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
    if (held.places.home === undefined) return;
    // In its group with one of its tabs on either side; past the last, until it leans out by a quarter of its width, as Chrome's do.
    const [first, end] = held.places.home, rest = (to > held.from ? held.rects[to]!.right - width : held.rects[to]!.left) - moved;
    held.inside = to > first && (to < end || (to === end && free - rest <= (to === held.from && !held.places.inside ? -width : width) / 4));
    el.classList.toggle("in", held.inside);
    el.classList.toggle("out", !held.inside);
    // Its line runs on under the place it would take, so the group's stays one.
    el.style.setProperty("--line-from", `calc(${Math.min(0, rest - left)}px - var(--space-5))`);
    el.style.setProperty("--line-to", `calc(${Math.min(0, left - rest)}px - var(--space-1))`);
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
      if (held.over === undefined) { for (const one of held.wraps) one.removeAttribute("style"); held.to = held.from; held.wraps[held.from]!.classList.remove("in", "out"); held.ghost = ghostOf(held.wraps[held.from]!); strip.classList.add("out"); }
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
    // Beside the strip's end counts, or the last tab of the last group could not be taken out of it to that side.
    settle(event.clientY >= room.top && event.clientY <= room.bottom);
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
    for (const one of [strip, ...held.wraps]) one.removeAttribute("style");
    held.wraps[held.from]?.classList.remove("lifted", "in", "out");
    strip.classList.remove("dragging");
    if (!keep) strip.scrollLeft = held.scrolled;
    justMoved = true;
    setTimeout(() => { justMoved = false; }, 0);
    if (keep && (held.to !== held.from || held.inside !== held.places.inside)) ports.moved(held.places, held.to, held.inside);
    ports.ended?.();
  }
  strip.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : undefined;
    const wrap = target?.closest<HTMLElement>(".board-tab-wrap");
    // The × of a tab not shown lies over the tab's end only under the pointer (`.closes`), so a press there still takes the tab; let go
    // unmoved, it is the ×'s press.
    if (wrap === undefined || wrap === null || event.button !== 0 || target?.closest(".tab-rename") != null || (target?.closest(".tab-close") != null && !wrap.classList.contains("closes"))) return;
    if (drag !== undefined) settle(false);
    drag = { key: wrap.dataset["key"]!, x: event.clientX, y: event.clientY, id: event.pointerId, lifted: false, last: event.clientX, places: { all: [], at: -1, inside: false }, inside: false, wraps: [], from: -1, to: -1, rects: [], scroll0: 0, scrolled: 0 };
    own(true);
  });
  // The press that ends a drag is not a press on the tab; nor is the second of two quick ones on a tab a press on its ×, which the first brings under the
  // pointer: the tab shown before gives up its own, and the row moves.
  let pressed: Element | null = null;
  strip.addEventListener("click", (event) => {
    const target = event.target as Element, wrap = target.closest(".board-tab-wrap"), cross = target.closest(".tab-close") !== null;
    if (justMoved || (cross && event.detail > 1 && wrap === pressed)) { event.stopPropagation(); event.preventDefault(); return; }
    pressed = cross ? null : wrap;
  }, true);
}
