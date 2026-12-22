import { hideTip, tip } from "./forms.js";
import { svg } from "./dom.js";
import type { StringKey } from "./strings.js";

/** The least width of each of two sides: under twice it and the edge, only the tab in use is shown (sheet 4 §四). */
export const SIDE_LEAST_REM = 20;

/** 分屏's mark, Chrome's split view's: a box in two halves, the half in use filled while two are shown. */
export const splitIcon = (lit?: "left" | "right"): SVGElement =>
  svg("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linejoin": "round", "aria-hidden": "true", class: "icon" },
    svg("path", { d: "M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" }), svg("path", { d: "M12 5v14" }),
    ...(lit === undefined ? [] : [svg("path", { class: "solid", fill: "currentColor", stroke: "none", d: lit === "left" ? "M5 5h7v14H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" : "M12 5h7a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-7z" })]));

export type EdgePorts = {
  readonly say: (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;
  /** The box the two sides and the edge stand in. */
  readonly views: HTMLElement;
  /** The left side's part of the room now, while two are shown. */
  readonly share: () => number | undefined;
  /** The left side's part set; `keep` once a drag ends or a key moves it, so other windows follow. */
  readonly set: (share: number, keep: boolean) => void;
};

/**
 * The edge between two sides, as the column's divider (`board-column.ts`): the pointer drags it, each side keeping at least 20rem; ← and →
 * move it 1rem, with Shift 4rem; Home and End take the left side to its least and its most; Escape during a drag puts it back. Its tip,
 * the divider's 调整宽度, stands beside it.
 */
export function wireEdge(edge: HTMLElement, ports: EdgePorts): void {
  const remOf = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const room = (): number => ports.views.clientWidth - 1;
  const least = (): number => Math.round(SIDE_LEAST_REM * remOf());
  /** A left width as the pair's share, within each side's least. */
  const shareOf = (left: number): number => { const all = room(); return all <= 0 ? 0.5 : Math.min(all - least(), Math.max(least(), left)) / all; };
  const leftNow = (): number => Math.round((ports.share() ?? 0.5) * room());
  let drag: { readonly pointer: number; readonly from: number; readonly left: number; readonly share: number; moved: boolean } | undefined;
  const end = (keep: boolean): void => {
    const was = drag;
    if (was === undefined) return;
    drag = undefined;
    ports.views.classList.remove("resizing");
    removeEventListener("keydown", escape, true);
    try { edge.releasePointerCapture(was.pointer); } catch { /* already let go */ }
    if (!keep) ports.set(was.share, false);
    else if (was.moved) ports.set(ports.share() ?? was.share, true);
  };
  const escape = (event: KeyboardEvent): void => { if (event.key === "Escape" && drag !== undefined) { event.preventDefault(); event.stopPropagation(); end(false); } };
  edge.addEventListener("pointerdown", (event) => {
    const share = ports.share();
    if (event.button !== 0 || edge.hidden || share === undefined) return;
    event.preventDefault();
    drag = { pointer: event.pointerId, from: event.clientX, left: leftNow(), share, moved: false };
    try { edge.setPointerCapture(event.pointerId); } catch { /* a pointer the page did not see go down */ }
    // A pointer drags the edge with no tip: the edge under it says what it does.
    hideTip(edge);
    ports.views.classList.add("resizing");
    addEventListener("keydown", escape, true);
  });
  edge.addEventListener("pointermove", (event) => {
    if (drag?.pointer !== event.pointerId) return;
    drag.moved = true;
    ports.set(shareOf(drag.left + event.clientX - drag.from), false);
  });
  const letGo = (event: PointerEvent): void => { if (drag?.pointer === event.pointerId) end(true); };
  edge.addEventListener("pointerup", letGo);
  edge.addEventListener("pointercancel", letGo);
  edge.addEventListener("lostpointercapture", letGo);
  edge.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || ports.share() === undefined) return;
    event.preventDefault();
    const step = (event.shiftKey ? 4 : 1) * remOf(), now = leftNow();
    const to = ({ ArrowLeft: now - step, ArrowRight: now + step, Home: 0, End: Infinity } as Readonly<Record<string, number>>)[event.key]!;
    ports.set(shareOf(to), true);
  });
  tip(edge, () => [drag === undefined ? ports.say("board.resize") : ""], { at: "beside" });
}
