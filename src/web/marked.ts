import { h } from "./dom.js";
import { hideTipWithin, tip } from "./forms.js";
import { rowIcon } from "./plugins-row.js";

/** 重试 with the red mark on it: what did not happen is its hover and what a screen reader hears after its name. */
export function markedRetry(said: string, word: string, act: () => void): HTMLElement {
  // The key goes with its press: its hover goes first, or it would stand on with nothing under it.
  const key: HTMLElement = tip(h("button", { type: "button", class: "f-btn cw-failed", "aria-description": said, onclick: () => { hideTipWithin(key); act(); } }, rowIcon("alert"), h("span", { class: "f-word" }, word)), () => [said]);
  return key;
}
