import { h } from "./dom.js";
import { planMark } from "./plan-marks.js";

type Plan = "pro" | "org";
/** The provider has called this tab's payment paid: the page the person goes on to welcomes them, once. An address never does. */
const KEY = "cmx-welcome";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined;
export function greet(plan: Plan, store: Store): void { try { store?.setItem(KEY, plan); } catch { /* a browser that keeps nothing goes on without the welcome */ } }
/** The welcome left for this page, taken with the asking. */
export function greeting(store: Store): Plan | undefined {
  try { const plan = store?.getItem(KEY); store?.removeItem(KEY); return plan === "pro" || plan === "org" ? plan : undefined; } catch { return undefined; }
}

const WELCOME_MS = 2_600, GOING_MS = 400;
/**
 * The plan's own mark drawn over the page the person goes on to, and the plan named; it goes by itself, or at a press, and answers as it
 * goes. `whole` covers from the first frame, over a page that has nothing drawn yet.
 */
export function welcome(plan: Plan, words: string, whole = false): Promise<void> {
  return new Promise((gone) => {
    let over = false;
    const line = h("h1", { class: "road-welcome-words", tabindex: "-1" }, words);
    const layer = h("div", { class: `road-welcome${whole ? " is-whole" : ""}`, "data-key": "welcome" }, planMark(plan, "road-welcome-mark"), line);
    for (const one of layer.querySelectorAll("path")) one.setAttribute("pathLength", "1");
    const end = (): void => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      document.removeEventListener("keydown", key, true);
      gone();
      layer.classList.add("is-going");
      setTimeout(() => layer.remove(), GOING_MS);
    };
    const key = (event: KeyboardEvent): void => { if (["Escape", "Enter", " "].includes(event.key)) { event.preventDefault(); event.stopPropagation(); end(); } };
    const timer = setTimeout(end, WELCOME_MS);
    layer.addEventListener("click", end);
    document.addEventListener("keydown", key, true);
    document.body.append(layer);
    line.focus();
  });
}
