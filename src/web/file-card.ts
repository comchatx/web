import { UPLOAD_MAX_BYTES } from "../shared/upload.js";
import { h, svg } from "./dom.js";
import type { FileCard } from "./file-uploads.js";
import { tip } from "./forms.js";
import { fileIcon, retryIcon } from "./message-rows.js";
import { rowIcon } from "./plugins-row.js";
import type { StringKey } from "./strings.js";

type Say = (key: StringKey, values?: Readonly<Record<string, string | number>>) => string;

/** A file's name, which its card may cut: a drawn tip shows it whole where the card does cut it. */
const cutName = (name: HTMLElement, words: string): HTMLElement => tip(name, () => (name.scrollWidth > name.clientWidth + 1 ? [words] : []));

/** A file's size counted in 1,024s, as the limit is: one decimal under 10, whole above. */
export function sizeOf(bytes: number): string {
  const units = ["B", "KB", "MB", "GB"] as const;
  let n = bytes;
  let at = 0;
  while (n >= 1024 && at < units.length - 1) { n /= 1024; at += 1; }
  return `${at === 0 || n >= 10 ? Math.round(n) : Math.round(n * 10) / 10} ${units[at]}`;
}

export const uploaded = (card: FileCard): number => (card.size === undefined || card.size === 0 ? 0 : Math.floor((card.received / card.size) * 100));

/** What a file's card says under its name: how far it has gone up, why it cannot go, or that its name was taken; with nothing to say, its size. */
export function fileSaid(card: FileCard, say: Say): string | undefined {
  if (card.state === "uploading") return say("composer.uploading", { n: uploaded(card) });
  if (card.state === "large") return say("composer.tooLarge", { limit: sizeOf(UPLOAD_MAX_BYTES) });
  if (card.state === "failed") return say(card.why ?? "composer.uploadFailed");
  if (card.saved !== undefined && card.saved !== card.name) return say("composer.renamed");
  return card.size === undefined ? undefined : sizeOf(card.size);
}

/** Whether the card shows its state by a mark: how far it has gone up, and a failure that is neither about money nor of a page that reaches nothing. */
const shown = (card: FileCard): boolean => card.state === "uploading" || (card.state === "failed" && card.why !== "cx.say.balance" && card.why !== "status.unreachable");

/** How far the file has gone up, as a ring that fills. */
const ring = (card: FileCard): SVGElement =>
  svg("svg", { class: "file-ring", viewBox: "0 0 20 20", "aria-hidden": "true" }, svg("circle", { cx: "10", cy: "10", r: "8" }),
    svg("circle", { class: "file-ring-far", cx: "10", cy: "10", r: "8", pathLength: "100", "stroke-dasharray": `${Math.max(4, uploaded(card))} 100` }));

/**
 * A file's card: its picture, or the file mark, its name as it stands in the seller's files, and at its foot what the card has to say.
 * Try again is a mark named by its word and described by the card it stands on, so two failed files are told apart.
 */
export function fileCard(card: FileCard, body: string, say: Say, press: { readonly remove: () => void; readonly retry: () => void }): HTMLElement {
  const name = card.saved ?? card.name, said = fileSaid(card, say), remove = say("composer.removeFile", { name }), retry = say("status.retry");
  // A picture the browser cannot draw keeps the mark every other file has.
  const picture = card.image === undefined ? fileIcon() : h("img", { src: card.image, alt: "", onerror: (event: Event) => (event.target as HTMLElement).replaceWith(fileIcon()) });
  return h("div", { class: `quote-card file-card ${card.state}`, "data-card": card.id, ...(card.state === "failed" && card.why !== undefined ? { "data-why": "" } : {}) },
    h("span", { class: "file-thumb", "aria-hidden": "true" }, picture),
    h("div", { class: "file-body", id: body }, cutName(h("span", { class: "file-name" }, name), name), said !== undefined && h("span", { class: shown(card) ? "file-said unseen" : "file-said" }, said), shown(card) && (card.state === "failed" ? tip(h("span", { class: "state-mark failed", "aria-hidden": "true" }, rowIcon("alert")), said ?? "") : ring(card))),
    tip(h("button", { type: "button", class: "remove", "aria-label": remove, onclick: press.remove }, "×"), remove),
    card.state === "failed" && tip(h("button", { type: "button", class: "retry", "aria-label": retry, "aria-describedby": body, onclick: press.retry }, retryIcon()), retry));
}

const DRAWN = /\.(?:quoted|quote-card|file-[a-z]+|state-mark|unseen|icon)\b/;

/**
 * The cards as a page's box draws them, in a shadow of its own: the same elements with the app's own rules for them, and the values those
 * rules read, which a page is not given by name. A page has no press of the app's, so it finds each card's controls by their class.
 */
export function fileRow(cards: readonly FileCard[], say: Say): string {
  if (cards.length === 0) return "";
  const rules = [...document.styleSheets].flatMap((sheet) => { try { return [...sheet.cssRules]; } catch { return []; } })
    .map((rule) => rule.cssText).filter((text) => DRAWN.test(text.slice(0, text.startsWith("@") ? undefined : text.indexOf("{")))).join("\n");
  const root = getComputedStyle(document.documentElement), values = [...new Set(rules.match(/--[a-z][a-z0-9-]*/g) ?? [])].map((name) => `${name}:${root.getPropertyValue(name)};`).join("");
  const row = h("div", { class: "quoted" }, h("div", { class: "cards" }, ...cards.map((card) => {
    const one = fileCard(card, `file-${card.id}`, say, { remove: () => {}, retry: () => {} });
    for (const control of one.querySelectorAll("button")) control.title = control.getAttribute("aria-label") ?? "";
    one.querySelector<HTMLElement>(".file-name")!.title = card.saved ?? card.name;
    return one;
  })));
  return `<style>:host{${values}} button{font:inherit;cursor:pointer}\n${rules}</style>${row.outerHTML}`;
}
