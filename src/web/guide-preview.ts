// The preview's alone: `?step=<step>[-<stand>]` opens one step of the tutorial live. It plays the steps' own presses, cx's lines written
// whole and 1.1 not waiting, until that step stands, then leaves the page to the seller's hands. <stand>: way (cx leads there with no
// words, or, for 1.9 and 2.8 on the Plugins page with the sidebar shown, back), back (the way to 对话 with its bubble), wait, lean (2.3
// with the store's fields empty or 连接 not yet pressable), menu (the sidebar folded, ☰), drawer (folded, then opened), yours (我的 in
// the middle of the step), item (a plugin's page in the middle of the step); with none, the step's own bubble.
// 1.10 is cx's card open (as 1.10-way); 1.12 the first answer, played as it plays, the player's hands off from its send; 1.11′ the first
// question passed by 跳过. With `?installs=slow`, `&spapi=<seconds>` opens 2.2 with
// Amazon SP-API still installing (100.6) or landed (0).
import type { App } from "./app.js";

const rest = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const PRESSES: Readonly<Record<string, string>> = {
  "1.2": "[data-target='computer']", "1.3": ".cw [data-act='on']", "1.4": "a.entry[href='#/plugins']",
  "1.5": "[data-focus='act #/plugins/b/comchatx-essentials']", "1.6": "dialog[open] .pl-card-acts button.primary",
  "1.9": "[data-target='cx']", "1.11": ".composer .control", "1.13": "a.entry[href='#/plugins']", "1.11′": "a.entry[href='#/plugins']",
  "2.1": "[data-focus='act #/plugins/p/amazon-sp-api']", "2.1′": "dialog[open] .pl-card-acts button.primary", "2.2": "a.pl-tab[data-focus='tab settings']", "2.3": "[data-focus='sp-connect']",
  "2.4": "[data-focus='act #/plugins/p/keepa']", "2.5": "dialog[open] .pl-card-acts button.primary",
  "2.6": "[data-focus='act #/plugins/b/amazon-seller']", "2.7": "dialog[open] .pl-card-acts button.primary",
};
/** A stand with no words points at the press that goes on: the one the ring is on. */
const ringed = (): HTMLElement | null => {
  const ring = document.querySelector(".ripple:not([hidden])")?.getBoundingClientRect();
  if (ring === undefined || ring.width === 0) return null;
  return document.elementsFromPoint(ring.left + ring.width / 2, ring.top + ring.height / 2).map((one) => one.closest<HTMLElement>("a[href], button, [role=button]")).find((one) => one !== null && one.closest(".cx-bubble") === null) ?? null;
};
const press = (one: Element): void => { one.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })); };
const opener = (): HTMLElement | null => { const one = document.querySelector<HTMLElement>(".sidebar-open"); return one !== null && one.getClientRects().length > 0 ? one : null; };

/** What the store's form asks, with made-up words: the preview sends them nowhere. */
function fillStore(): void {
  for (const input of document.querySelectorAll<HTMLInputElement>(".pl-tabbody input.pl-store-field")) {
    if (input.value !== "") continue;
    input.value = "EXAMPLE";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

type Road = ReturnType<App["roadNow"]>;

/** The address's step and how it stands: cx's card has no bubble, so a bare 1.10 is its card open, as 1.10-way. */
export function named(asked: string): { readonly step: string; readonly way: string } {
  const cut = asked.lastIndexOf("-");
  const step = cut < 0 ? asked : asked.slice(0, cut);
  return { step, way: cut >= 0 ? asked.slice(cut + 1) : step === "1.10" ? "way" : "step" };
}

/** The named scene stands: the player's hands come off. 1.12 is the first answer from its send on, played as it plays. */
export function holds({ step, way }: { readonly step: string; readonly way: string }, r: Road): boolean {
  if (r.at !== step) return false;
  if (step === "1.12" || (step === "1.10" && way === "way")) return true;
  if (way === "drawer") return r.stand === "step" || r.stand === "back";
  if (way === "yours" || way === "item") return r.stand === "step";
  if (way === "way") return r.stand === "way" || r.stand === "back";
  return way === "menu" ? r.stand === "way" && r.route === "stream" : r.stand === way;
}

/** 1.11′ is the first question passed: at 1.11 the player presses 跳过, not 发送. */
export const passesFirst = ({ step }: { readonly step: string }, r: Road): boolean => step === "1.11′" && r.at === "1.11" && r.stand === "step" && r.shown;

/** `ends`: where the road itself ends before any step the address names, the player's hands come off there too. */
export async function playTo(app: App, asked: string, ends?: (r: Road) => boolean): Promise<void> {
  const scene = named(asked);
  const { step, way } = scene;
  app.fastRoad = true;
  // 1.12 is the first answer playing: the road stays there once it has played, where on its own it goes on to 1.13 and part two.
  if (step === "1.12") app.roadStops = "1.12";
  const at = (r: Road): boolean => holds(scene, r);
  let pressed = "";
  let since = 0;
  for (let waited = 0; waited < 180_000; waited += 60) {
    await rest(60);
    const r = app.roadNow();
    if (r.at === undefined) continue;
    if (ends?.(r) === true) break;
    // The step stands: nothing is pressed while cx walks to it.
    if (at(r)) { if (r.stand !== "step" || r.shown || step === "1.12") break; continue; }
    if (way === "drawer" && r.at === step && r.stand === "way") { opener()?.click(); await rest(500); continue; }
    if (r.at === "2.3" && r.stand === "lean" && way !== "lean") { fillStore(); await rest(200); continue; }
    if (r.opened === "cx") { const cx = document.querySelector("[data-target='cx']"); if (cx !== null) press(cx); await rest(200); continue; }
    // 1.11′ is the first question passed: 跳过 at 1.11, not its 发送.
    if (passesFirst(scene, r)) { const skip = document.querySelector(".cx-bubble.teach [data-act='skip']"); if (skip !== null) { press(skip); await rest(600); } continue; }
    const ring = r.stand === "way" || r.stand === "back" ? ringed() : null;
    // A step's key is pressed once its bubble stands, as a seller presses it: cx has landed, so what opens from cx opens where cx is.
    const key = r.stand === "step" && r.shown && typeof r.at === "string" ? document.querySelector(PRESSES[r.at] ?? ":not(*)") : null;
    if (ring === null && key === null) continue;
    const now = `${String(r.at)} ${r.stand} ${(ring ?? key)!.outerHTML.slice(0, 80)}`;
    if (now === pressed && Date.now() - since < 900) continue;
    if (r.at === "2.3") fillStore();
    pressed = now;
    since = Date.now();
    press((ring ?? key)!);
  }
  app.fastRoad = false;
  if (way === "yours") location.hash = "#/plugins/yours/all";
  if (way === "item") location.hash = "#/plugins/p/keepa";
}
