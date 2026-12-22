// Plain Tab and Shift+Tab as a keyboard presses them, for a DOM that does not move the focus itself: each press is offered to the
// page first, and where the page does not take it the focus goes to the next (or previous) element in the page's own order, round to
// the first past the last.

const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The page's own order of what plain Tab lands on, a modal dialog's alone while one is open, read as the page reads it
 * (`dialog:modal`): a stand-in DOM that matches no modal dialog walks the whole page, and the page places 跳过 for that page.
 */
export function order(doc: Document): HTMLElement[] {
  const within = doc.querySelector("dialog:modal") ?? doc;
  return [...within.querySelectorAll<HTMLElement>(TABBABLE)].filter((el) => el.tabIndex >= 0 && el.closest("[inert], [hidden]") === null);
}

/** One press of Tab (Shift+Tab with `back`) from where the focus is. */
export function tab(doc: Document, back = false): void {
  const at = doc.activeElement;
  const press = new KeyboardEvent("keydown", { key: "Tab", shiftKey: back, bubbles: true, cancelable: true });
  (at ?? doc.body).dispatchEvent(press);
  if (press.defaultPrevented) return;
  const list = order(doc);
  if (back) list.reverse();
  const i = at === null ? -1 : list.indexOf(at as HTMLElement);
  // An element plain Tab does not land on (a tab reached by its list's arrows) goes on from where it stands in the page.
  const ahead = (el: HTMLElement): boolean => at !== null && (at.compareDocumentPosition(el) & (back ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING)) !== 0 && !at.contains(el);
  const next = i >= 0 ? list[i + 1] : at === null || at === doc.body ? list[0] : list.find(ahead);
  (next ?? list[0])?.focus();
}

/** Presses Tab from `from` until `reached` holds of the focus, at most `most` times: how many presses it took, or undefined. */
export function tabsTo(doc: Document, from: HTMLElement | null, reached: (el: Element | null) => boolean, most = 60): number | undefined {
  if (from !== null) from.focus();
  else (doc.activeElement as HTMLElement | null)?.blur();
  for (let n = 1; n <= most; n += 1) {
    tab(doc);
    if (reached(doc.activeElement)) return n;
  }
  return undefined;
}

/**
 * From `start`, Tab once round the page and then Shift+Tab once round: what each pass visited, in order, until the focus came back
 * to `start` (or `most` presses). A pass that never comes back ends at `most`, its repeats showing where the focus loops.
 */
export function tabRounds(doc: Document, start: HTMLElement, most = 200): { readonly forth: readonly Element[]; readonly back: readonly Element[] } {
  const round = (back: boolean): Element[] => {
    start.focus();
    const seen: Element[] = [];
    for (let n = 0; n < most; n += 1) {
      tab(doc, back);
      const at = doc.activeElement;
      if (at === start || at === null) break;
      seen.push(at);
    }
    return seen;
  };
  return { forth: round(false), back: round(true) };
}

/** The rounds read as a test asserts them: each control once per pass, the way back the way forth reversed, and 跳过 among them. */
export function roundsHold(rounds: ReturnType<typeof tabRounds>, isSkip: (el: Element) => boolean): { readonly once: boolean; readonly mirrored: boolean; readonly skip: boolean } {
  const { forth, back } = rounds;
  return {
    once: new Set(forth).size === forth.length && new Set(back).size === back.length,
    mirrored: forth.length === back.length && forth.every((el, n) => back[back.length - 1 - n] === el),
    skip: forth.some(isSkip) && back.some(isSkip),
  };
}
