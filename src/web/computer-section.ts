import { USAGE_SPANS, isMember, type Me, type Offered, type Parts, type Size, type Usage, type UsageBar, type UsageSpan } from "./backend.js";
import { h, svg, type Child } from "./dom.js";
import { choice, dialog, select, tip } from "./forms.js";
import { localDay, type Writer } from "./settings-words.js";
import { coresOf, memoryOf, memoryStops, nearest, nextUp, sizeOf } from "./size-mix.js";
import { boxHourPrice, hourCostUnits } from "../shared/box-price.js";
import { styled } from "./spend-chart.js";
import type { Say } from "./stream-view.js";
import { block } from "./waiting.js";

type SignedIn = Extract<Me, { kind: "signed_in" }>;
/** Where the computer stands as the app has it: on, a size changes by a restart; off, at the next start. */
export type Power = "on" | "starting" | "closing" | "off" | "restarting";
type Metric = "cpu" | "memory" | "storage";
const METRICS: readonly (readonly [Metric, "cw.cpu" | "cw.memory" | "cw.storage"])[] = [["cpu", "cw.cpu"], ["memory", "cw.memory"], ["storage", "cw.storage"]];
/**
 * The three charts in the usage page's chart card: one card, the three charts under one column, the usage page's card for a step at the
 * plots' top. Each chart reads a level, so each is a line, as Fly's own dashboard, Render and Railway draw a machine's processor and memory;
 * memory and storage have a ceiling, drawn as Fly draws its memory's total: a flat line of its own. The grid is the usage page's dashed lines
 * at three marks, and a dashed upright at each labelled step.
 */
const SVG = "http://www.w3.org/2000/svg";
/** Three marks on the dashed lines: each plot is a third of the usage chart's height, where its five marks would stand 24 px apart. */
const TICKS = [0, 50, 100] as const;
/** The steps a span's labels may stand apart by, in steps, the fewest first: round clock minutes, hours, or days. */
const APART: Readonly<Record<number, readonly number[]>> = { 60: [1, 5, 10, 15, 30], 300: [1, 2, 3, 6, 12], 3600: [1, 2, 3, 6, 12, 24], 86_400: [1, 2, 3, 7] };
/** As the usage chart thins its words: a word on the time axis starts at least 6 px after the one before it ends. */
const CLEAR = 6;
/** A rate in the page's words with the price in money's face, the words around it cw.rate's own: 「每小时 $0.024」, "$0.024 an hour". */
const rate = (say: Say, price: Child): readonly Child[] => {
  const [before = "", after = ""] = say("cw.rate", { price: "" }).split("");
  return [before, price, after].filter((one) => one !== "");
};

export type ComputerPorts = {
  readonly backend: { readonly computerUsage: (span: UsageSpan) => Promise<Usage>; readonly resize: (size: Size) => Promise<{ readonly size: Size; readonly hourUnits: number }>; readonly storage?: (change: { readonly sizeGb: number } | { readonly ceilingGb: number }) => Promise<void> };
  readonly say: Say;
  readonly me: () => SignedIn | undefined;
  /** The account read the page holds, the newest it took: the size row is drawn from it, and drawn again at each read the page takes. */
  readonly account: () => SignedIn | undefined;
  readonly power: () => Power;
  /**
   * The computer restarted at a size chosen while it is on: whether it came back on, the size the host had no room for, and the account
   * as read after it, where that read answered.
   */
  readonly restart: (size: Size) => Promise<{ readonly on: boolean; readonly unfit?: Size; readonly read?: SignedIn }>;
  /** The account read afresh by the page, for the size the platform now holds; none where the read did not answer. */
  readonly reread: () => Promise<SignedIn | undefined>;
  readonly now: () => number;
  /** Draws the pane again, the keyboard back on the control `key` names. */
  readonly redraw: (key?: string) => void;
  /** Whether the window shows this section now. */
  readonly shown: () => boolean;
};

/** A reading's level as the computer window and the charts colour it. */
export const levelOf = (share: number | undefined): string | undefined => (share === undefined ? undefined : share >= 90 ? "failed" : share >= 80 ? "warned" : undefined);
/** A size's price an hour, to three places, printed one way wherever a size is priced: Settings, its step and the computer's window. */
export const hourPrice = (units: number, money: SignedIn["money"]): string =>
  // Rounded in whole thousandths first, half up as the platform's figure reads: 3,004,500 units is $3.005, where the float 3.0045 would print $3.004.
  new Intl.NumberFormat("en", { style: "currency", currency: money.currency, minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Math.round((units * 10) / money.unitsPerMinor) / 1000);
/** The seller may make the volume larger by hand: the platform says this reader may set it, and it is not yet at Fly's most. */
export const growsByHand = (parts: Parts | undefined): boolean => parts?.storageGb !== undefined && parts.storageSet?.maySet === true && parts.storageGb < parts.storageSet.mostGb;
/** What a volume of `gb` costs a month at the platform's price of a GB-month, to the cent. */
const monthPrice = (gb: number, unitsPerGb: number, money: SignedIn["money"]): string =>
  new Intl.NumberFormat("en", { style: "currency", currency: money.currency }).format(Math.round((gb * unitsPerGb) / money.unitsPerMinor) / 100);
const MARKS = {
  memory: ["M2.75 4.5h10.5a1 1 0 0 1 1 1v4.25h-12.5V5.5a1 1 0 0 1 1-1Z", "M4.75 6.5v1.25M8 6.5v1.25M11.25 6.5v1.25M3.5 9.75v2M6.5 9.75v2M9.5 9.75v2M12.5 9.75v2"],
  cpu: ["M5 3.75h6A1.25 1.25 0 0 1 12.25 5v6A1.25 1.25 0 0 1 11 12.25H5A1.25 1.25 0 0 1 3.75 11V5A1.25 1.25 0 0 1 5 3.75Z", "M6.5 6.5h3v3h-3z", "M6 3.75v-2M10 3.75v-2M6 14.25v-2M10 14.25v-2M3.75 6h-2M3.75 10h-2M14.25 6h-2M14.25 10h-2"],
  info: ["M8 1.75a6.25 6.25 0 1 0 0 12.5 6.25 6.25 0 0 0 0-12.5Z", "M8 7.25v4", "M8 4.9v.1"],
  reset: ["M2.75 8A5.25 5.25 0 1 0 4.4 4.2L2.75 5.75", "M2.75 2.75v3h3"],
  arrow: ["M3 8h10", "M9 4l4 4-4 4"],
} as const;
export const mark = (name: keyof typeof MARKS): SVGElement => svg("svg", { class: "icon", viewBox: "0 0 16 16", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.25", "stroke-linecap": "round", "stroke-linejoin": "round" }, ...MARKS[name].map((d) => svg("path", { d })));
/** A size in the page's words: its cores and its memory, as 1 核 1 GB. */
/** A size's processor: its cores, and the word that tells a dedicated row from the shared one of the same numbers beside it. */
export const coresName = (size: Size, say: Say): string => {
  const cores = size.cpus === 1 ? say("cw.core1") : say("cw.cores", { n: String(size.cpus) });
  return size.kind === "performance" ? `${say("cw.dedicated")} ${cores}` : cores;
};
export const sizeName = (size: Size, say: Say): string => say("cw.sizeOf", { cores: coresName(size, say), memory: `${size.memoryMb / 1024} GB` });
/** A size by its cores and its memory alone, on a card under the key that says its kind: 「1 核 2 GB」. */
export const plainSize = (size: Size, say: Say): string => say("cw.sizeOf", { cores: size.cpus === 1 ? say("cw.core1") : say("cw.cores", { n: String(size.cpus) }), memory: `${size.memoryMb / 1024}\u00a0GB` });
/** A size with its kind, wherever no key beside it says the kind: 「共享 1 核 2 GB」. */
export const kindSize = (size: Size, say: Say): string => `${say(size.kind === "performance" ? "cw.dedicated" : "cz.shared")} ${plainSize(size, say)}`;
/** The size key a button holds: the guest whole, its kind with its numbers. */
export const sizeKey = (size: Size): string => `size-${size.kind}-${size.cpus}-${size.memoryMb}`;
/** `one` is a larger size than `than`: no smaller in either part, and more in one, a dedicated core counted above a shared one. */
export const largerSize = (one: Size, than: Size): boolean => one.cpus >= than.cpus && one.memoryMb >= than.memoryMb
  && (one.cpus > than.cpus || one.memoryMb > than.memoryMb || (one.kind === "performance" && than.kind === "shared"));
/** Which of `held`'s parts a larger size on offer gives more of: the processor in more cores or a dedicated core, the memory in more of it. */
export const largerParts = (offered: readonly Size[], held: Size): { readonly cpu: boolean; readonly memory: boolean } => {
  const larger = offered.filter((one) => largerSize(one, held));
  return { cpu: larger.some((one) => one.cpus > held.cpus || (one.kind === "performance" && held.kind === "shared")), memory: larger.some((one) => one.memoryMb > held.memoryMb) };
};
/**
 * A figure being typed for the cores or the memory: the field's text where it is not yet a figure that counts, and the size and the memory
 * asked for as it was begun — "1" on the way to "1.5" has already counted.
 */
interface Entry { readonly key: "cpu" | "gb"; readonly text: string | undefined; readonly size: Size; readonly wants: number | undefined }
/** A figure being typed for the disk or its most: the field's text as it is typed, and what the field held as it was begun. */
interface Typed { readonly key: "gb" | "limit"; readonly text: string; readonly was: string | undefined }
const WHOLE = /^\d+$/;
/** The reader left the field. A redraw takes the field off the page, which fires its blur too, the field not yet gone: that is told apart once the redraw is over. */
const left = (input: HTMLInputElement, then: () => void): void => input.addEventListener("blur", () => queueMicrotask(() => { if (input.isConnected) then(); }));
const same = (a: Size, b: Size): boolean => a.cpus === b.cpus && a.memoryMb === b.memoryMb && a.kind === b.kind;

/**
 * What the platform answered a change of size: the write taken; refused for room, naming the size it had none for; refused as not open
 * to this computer; a restart that did not come back on; or nothing the page could read, a lost answer or a 503.
 */
export type SizeAnswer = { readonly kind: "taken"; readonly size?: Size } | { readonly kind: "unfit"; readonly size: Size } | { readonly kind: "refused"; readonly code: "no_machine" | "not_off" } | { readonly kind: "down" } | { readonly kind: "unread" };
/** What the size row says of a change: that it is done, the platform's word for a refusal (none: it failed), or the size the host had no room for. */
export type SizeOutcome = { readonly done: true } | { readonly refused: string } | { readonly unfit: Size } | { readonly unread: true } | { readonly down: true } | undefined;

/**
 * The one place a change of size is judged, from the size asked, the platform's answer and the account read after the change. A refusal
 * that says the computer is not open to it stands alone. A restart not back on is said here as the chat says it. With no read
 * after it the account is unread, said so; else the read decides: naming the size asked, it is done; naming another, the host had no
 * room where the answer said so of the size asked, else it failed. An off write whose answer names the size asked is done whatever the
 * read: Fly gives the old Machine for a moment after.
 */
export const sizeOutcome = (to: Size, answer: SizeAnswer, read: SignedIn | undefined): SizeOutcome =>
  answer.kind === "taken" && answer.size !== undefined && same(answer.size, to) ? { done: true }
    : answer.kind === "refused" ? { refused: answer.code }
    : answer.kind === "down" ? { down: true }
    : read === undefined ? { unread: true }
    : read.size === undefined ? undefined
    : same(read.size, to) ? { done: true }
    : answer.kind === "unfit" && same(answer.size, to) ? { unfit: to }
    : { refused: "" };
/** The off write's refusal as an answer: the platform's words for a computer not open to it, or for no room for the size it wrote, else a failure unread. */
const answerOf = (error: unknown, to: Size): SizeAnswer => {
  const word = error instanceof Error ? error.message : "";
  return word === "no_machine" || word === "not_off" ? { kind: "refused", code: word } : word === "unfit" ? { kind: "unfit", size: to } : { kind: "unread" };
};

/**
 * Settings › cx's computer: what it has used over a span chosen, and, for a person's own, the size it starts at. Each span is read when
 * chosen and drawn as it answers; a size is chosen once the computer has started once: while it is on, by a restart at that size.
 */
export class ComputerSection {
  #span: UsageSpan = "d7";
  #usage: Usage | "unread" | undefined;
  #saving = false;
  /**
   * What the last change came to, said only while the account read it was answered beside is the one drawn: the platform's word for a
   * refusal, or the size the host had no room for. A newer read decides alone.
   */
  #said: { readonly read: SignedIn | undefined; readonly refused?: string; readonly unfit?: Size; readonly unread?: true; readonly down?: true } | undefined;
  /** A change the read after it proved done, said once at the draw of that very read; any other draw drops it unsaid. */
  #done: { readonly read: SignedIn; readonly words: string } | undefined;
  /** The size the platform answered it wrote while off, and its price: drawn while the reads still name the size it replaced. */
  #taken: { readonly size: Size; readonly hourUnits: number; readonly was: Size } | undefined;
  /** The step whose card shows, kept over the window's own redraws of the same span, as the pointer or the keyboard is still on it. */
  #step: { readonly span: UsageSpan; readonly at: number } | undefined;
  /** What the seller has chosen and typed and not yet confirmed, kept over the window's own redraws. */
  #draft: { size?: Size; gb?: string; limit?: string; wants?: number; entry?: Entry; typed?: Typed; judged?: Set<"gb" | "limit"> } = {};
  /** What a member's last trial was heard to say, and when. */
  #heard: { readonly now: string; readonly text: string; readonly at: number } = { now: "", text: "", at: 0 };
  /** The parts a change brings up that stood at the last draw: a redraw shows them where they stand, and only a new one comes up. */
  readonly #standing = new Set<string>();
  /** The side of the kind key shown, once pressed or landed on; none, the side of the size the computer has. */
  #side: Size["kind"] | undefined;
  /** A restart was confirmed here: its notice, at the page's top, is brought into view when it is drawn. */
  #tell = false;
  constructor(readonly ports: ComputerPorts) {}

  begin(): void {
    this.#span = "d7";
    this.#usage = undefined;
    this.#saving = false;
    this.#said = undefined;
    this.#done = undefined;
    this.#step = undefined;
    this.#draft = {};
    this.#side = undefined;
  }
  /** A member's trial is the page's alone: gone with the section, as with the window. An admin's draft stays, as before. */
  leave(): void { if (isMember(this.ports.account())) { this.#draft = {}; this.#side = undefined; } }
  read(): Promise<void> { return this.#read(this.#span); }
  async #read(span: UsageSpan): Promise<void> {
    const usage = await this.ports.backend.computerUsage(span).catch(() => "unread" as const);
    if (span !== this.#span) return;
    this.#usage = usage;
  }

  draw(w: Writer): readonly Child[] {
    const me = this.ports.me();
    if (me === undefined) return [];
    // The page's two numbers first, as the usage page opens on its tiles, then the charts' card.
    return this.#form(me, this.#loads(me, w), w);
  }

  #loads(me: SignedIn, w: Writer): HTMLElement {
    const say = this.ports.say;
    const at = USAGE_SPANS.indexOf(this.#span);
    // The usage page's range row: the control alone at the row's end, its list's right edge with its own; the span's days stay on the row,
    // at its start, as the usage page writes them by its figure.
    const span = select({ label: say("sw.spanName"), values: USAGE_SPANS.map((one) => say(`sw.span.${one}`)), held: at,
      take: (index) => { const next = USAGE_SPANS[index]!; if (next === this.#span) return; this.#span = next; this.#usage = undefined; this.#step = undefined; if (this.ports.shown()) this.ports.redraw("span"); void this.#read(next).then(() => { if (this.ports.shown()) this.ports.redraw("span"); }); } });
    span.button.dataset["key"] = "span";
    const usage = this.#usage;
    const top = h("div", { class: "cz-load-top cz-range-row" }, usage !== undefined && usage !== "unread" && usage.bars.length > 0 && h("span", { class: "sw-span-name cz-range" }, this.#range(usage, w)), h("span", { class: "cz-select" }, span.button, span.list));
    const group = h("section", { class: "sw-group cz-loads", "data-key": "loads" }, top);
    // A failed read and a span with no reading are a line under the row with no card: there is no chart for a card to hold, and the usage
    // page draws its own failed read with no chart card either.
    if (usage === "unread") group.append(h("div", { class: "sw-empty", role: "status" }, h("p", {}, say("sw.unread")), h("p", { class: "quiet" }, say("sw.retry"))));
    else if (usage !== undefined && usage.bars.every((bar) => METRICS.every(([metric]) => bar[metric] === undefined))) group.append(h("p", { class: "f-empty" }, say("cw.off")));
    else if (usage !== undefined) group.append(this.#card(usage, me, w));
    // A span chosen and not yet answered draws the card's shape breathing, not the last span's lines under the new name.
    else {
      const shape = METRICS.map(([metric, title]) => this.#part(metric, say(title), undefined, []).element);
      shape[shape.length - 1]!.querySelector(".cz-pc")!.append(h("div", { class: "sw-xaxis pc-x" }, h("span", {}, "0:00")));
      group.append(block(h("div", { class: "f-card cz-card", "data-key": "loads-reading" }), h("div", { class: "cz-body" }, ...shape)));
    }
    return group;
  }

  #range(usage: Usage, w: Writer): string {
    const step = usage.stepS * 1000;
    const from = usage.bars[0]!.at - step;
    const to = Math.min(this.ports.now(), usage.bars[usage.bars.length - 1]!.at);
    if (usage.stepS >= 86_400) return w.daysBetween(localDay(from), localDay(to));
    const when = (time: number): string => { const d = new Date(time); return w.at(localDay(time), d.getHours(), d.getMinutes()); };
    const clock = (time: number): string => { const d = new Date(time); return w.clock(d.getHours(), d.getMinutes()); };
    return w.between(when(from), localDay(from) === localDay(to) ? clock(to) : when(to));
  }

  /** A bar's span in words: its day, its minute, or the clock it starts at to the one it ends at. */
  #binName(bar: UsageBar, stepS: number, w: Writer): string {
    const from = bar.at - stepS * 1000;
    const when = (time: number): string => { const d = new Date(time); return w.at(localDay(time), d.getHours(), d.getMinutes()); };
    if (stepS >= 86_400) return w.dayName(localDay(from));
    if (stepS <= 60) return when(from);
    const end = new Date(bar.at);
    return w.between(when(from), w.clock(end.getHours(), end.getMinutes()));
  }

  /** One chart of the card: its head (its title and the level now), the usage chart's axis and grid, its line, and its ceiling where it has one. */
  #part(metric: Metric, title: string, now: number | undefined, values: readonly (number | undefined)[]): { readonly element: HTMLElement; readonly plot: HTMLElement; readonly band: HTMLElement; readonly grid: HTMLElement } {
    const n = Math.max(1, values.length);
    // Memory's ceiling is the size's memory, storage's the volume: each reading is a share of it, so the ceiling stands where 100% does.
    const capped = metric !== "cpu";
    const grid = h("div", { class: "pc-grid", "aria-hidden": "true" },
      ...TICKS.map((k) => (k === 100 && capped ? h("i", { class: "cz-cap" }) : styled(h("i", { class: k === 0 ? "base" : "flat" }), { bottom: `${k}%` }))),
      ...values.map((_, at) => styled(h("i", { class: "up", hidden: "" }), { left: `${(((at + 0.5) / n) * 100).toFixed(3)}%` })));
    const band = h("i", { class: "cz-band", hidden: "" });
    const plot = h("div", { class: "pc-plot cz-plot" }, grid, band, ...this.#line(metric, values));
    const head = h("div", { class: "cz-load-head cz-load-left" }, h("h3", { id: `cz-load-${metric}` }, title),
      now !== undefined && h("span", { class: ["cz-load-now", levelOf(metric === "storage" ? undefined : now)].filter(Boolean).join(" ") }, `${now}%`));
    const axis = h("div", { class: "pc-y", "aria-hidden": "true" }, h("span", { class: "pc-room" }, "100%"), ...TICKS.map((k) => styled(h("span", {}, k === 0 ? "0" : `${k}%`), { bottom: `${k}%` })));
    return { element: h("div", { class: "cz-part", "data-key": `load-${metric}` }, head, h("div", { class: "cz-pc" }, axis, plot)), plot, band, grid };
  }

  /**
   * A chart's readings as a line through each step's middle; a reading with none beside it is a dot, since a line needs two. The levels
   * colour the line as Grafana colours one by its thresholds: --money from 80% and --bad from 90% (levelOf).
   */
  #line(metric: Metric, values: readonly (number | undefined)[]): readonly Element[] {
    const n = Math.max(1, values.length);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "cz-line");
    svg.setAttribute("viewBox", `0 0 ${n} 100`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const id = `cz-level-${metric}`;
    const levels = document.createElementNS(SVG, "linearGradient");
    for (const [name, value] of [["id", id], ["gradientUnits", "userSpaceOnUse"], ["x1", "0"], ["y1", "0"], ["x2", "0"], ["y2", "100"]]) levels.setAttribute(name!, value!);
    for (const [offset, colour] of [["0", "--bad"], ["0.1", "--bad"], ["0.1", "--money"], ["0.2", "--money"], ["0.2", "--quiet"], ["1", "--quiet"]]) {
      const stop = document.createElementNS(SVG, "stop");
      stop.setAttribute("offset", offset!);
      stop.style.setProperty("stop-color", `var(${colour})`);
      levels.append(stop);
    }
    const defs = document.createElementNS(SVG, "defs");
    defs.append(levels);
    svg.append(defs);
    const dots: HTMLElement[] = [];
    let run: (readonly [number, number])[] = [];
    const end = (): void => {
      if (run.length > 1) {
        const line = document.createElementNS(SVG, "polyline");
        line.setAttribute("points", run.map(([x, y]) => `${x},${y}`).join(" "));
        line.setAttribute("stroke", `url(#${id})`);
        svg.append(line);
      } else if (run.length === 1) dots.push(styled(h("i", { class: ["cz-dot", levelOf(100 - run[0]![1])].filter(Boolean).join(" ") }), { left: `${((run[0]![0] / n) * 100).toFixed(3)}%`, top: `${run[0]![1]}%` }));
      run = [];
    };
    values.forEach((value, at) => { if (value === undefined) end(); else run.push([at + 0.5, 100 - value]); });
    end();
    return [svg, ...dots];
  }

  /** The card: the three charts, their steps one column across the three under the pointer and the keyboard, and a card for the step held. */
  #card(usage: Usage, me: SignedIn, w: Writer): HTMLElement {
    const say = this.ports.say;
    const n = usage.bars.length;
    const running = this.ports.power() === "on";
    // A step that ended before the account was made is an empty place: there was no computer to be off.
    const first = Math.max(0, usage.bars.findIndex((bar) => bar.at > (me.madeAt ?? 0)));
    const parts = METRICS.map(([metric, key]) => {
      const title = say(key);
      const values = usage.bars.map((bar, at) => (at < first ? undefined : bar[metric]));
      return { metric, title, values, ...this.#part(metric, title, running ? me.parts?.[metric] : undefined, values) };
    });
    const name = (at: number): string => this.#binName(usage.bars[at]!, usage.stepS, w);
    const read = (at: number): typeof parts => parts.filter((part) => part.values[at] !== undefined);
    const label = (at: number): string => {
      const held = read(at);
      return held.length === 0 ? `${name(at)}${w.comma}${say("cw.off")}` : `${name(at)}${held.map((part) => `${w.comma}${say("cw.used", { name: part.title, n: String(part.values[at]) })}`).join("")}`;
    };
    const steps = usage.bars.map((_, at) => (at < first ? h("div", { class: "cz-step", "aria-hidden": "true" })
      : h("div", { class: "cz-step", role: "img", tabindex: at === n - 1 ? "0" : "-1", "data-at": String(at), "data-key": `step:${at}`, "aria-label": label(at) })));
    const over = styled(h("div", { class: "cz-steps", role: "group", "aria-label": say(`sw.span.${usage.span}`) }, ...steps), { "grid-template-columns": `repeat(${n}, minmax(0, 1fr))` });
    const float = h("div", { class: "pc-float", "aria-hidden": "true", hidden: "" });
    // The words under the last chart: a step's day, or the clock it starts at and a day's own name at midnight; as many as stand apart.
    const startOf = (at: number): Date => new Date(usage.bars[at]!.at - usage.stepS * 1000);
    const mark = (at: number): string => { const from = startOf(at); return usage.stepS >= 86_400 || (from.getHours() === 0 && from.getMinutes() === 0) ? w.dayName(localDay(from.getTime())) : w.clock(from.getHours(), from.getMinutes()); };
    const marks = usage.bars.map((_, at) => h("span", {}, mark(at)));
    const xaxis = styled(h("div", { class: "sw-xaxis pc-x", "aria-hidden": "true" }, ...marks), { "grid-template-columns": `repeat(${n}, minmax(0, 1fr))` });
    parts[parts.length - 1]!.element.querySelector(".cz-pc")!.append(xaxis);
    const body = h("div", { class: "cz-body" }, ...parts.map((part) => part.element), over, float);
    let held: number | undefined;
    // The step's card stands as the usage chart's does: its top at the plots' top; beside the column held, 2 px clear, on the right, else on
    // the left, else at the plots' left edge. The first plot is taller than the card (app.css, .cz-plot), so the card never reaches the
    // memory chart's title or reading.
    const place = (at: number): void => {
      const box = body.getBoundingClientRect(), plot = parts[0]!.plot.getBoundingClientRect(), left = plot.left - box.left, column = plot.width / n, wide = float.offsetWidth;
      const right = left + (at + 1) * column + 2, before = left + at * column - 2 - wide;
      styled(float, { left: `${Math.round(right + wide <= left + plot.width ? right : Math.max(left, before))}px`, top: `${Math.round(plot.top - box.top)}px` });
    };
    const show = (at: number): void => {
      held = at;
      this.#step = { span: usage.span, at };
      for (const part of parts) { part.band.hidden = false; styled(part.band, { left: `${((at / n) * 100).toFixed(3)}%`, width: `${(100 / n).toFixed(3)}%` }); }
      const on = read(at);
      float.replaceChildren(h("p", { class: "pc-pill" }, name(at)), h("div", { class: "pc-box" }, ...(on.length === 0 ? [h("p", { class: "pc-row quiet" }, say("cw.off"))]
        : on.map((part) => h("p", { class: "pc-row" }, h("span", { class: "pc-n" }, part.title), h("span", { class: "pc-v" }, `${part.values[at]}%`))))));
      float.hidden = false;
      place(at);
    };
    // A card the window's redraw takes away is not let go: the new card shows it again.
    const hide = (): void => { held = undefined; if (body.isConnected) this.#step = undefined; for (const part of parts) part.band.hidden = true; float.hidden = true; };
    const atOf = (target: EventTarget | null): number | undefined => { const step = (target as Element | null)?.closest?.<HTMLElement>("[data-at]"); return step === null || step === undefined ? undefined : Number(step.dataset["at"]); };
    // Laid out once the card is on the page and at every width after: the steps over the three plots, the words that stand apart, the card.
    const lay = (): void => {
      const box = body.getBoundingClientRect(), top = parts[0]!.plot.getBoundingClientRect(), foot = parts[parts.length - 1]!.plot.getBoundingClientRect();
      styled(over, { left: `${top.left - box.left}px`, top: `${top.top - box.top}px`, width: `${top.width}px`, height: `${foot.bottom - top.top}px` });
      // Each word's width as the page draws it (a canvas reads the axis's font as "" once the numbers are tabular).
      const widths = marks.map((one) => { const range = document.createRange(); range.selectNodeContents(one); return range.getBoundingClientRect().width; });
      const widest = Math.max(0, ...widths);
      const column = top.width / n, apart = APART[usage.stepS] ?? [1];
      const every = apart.find((k) => k * column >= widest + CLEAR) ?? apart[apart.length - 1]!;
      const minutes = (usage.stepS / 60) * every;
      const shows = (at: number): boolean => {
        if (at < first) return false;
        if (usage.stepS >= 86_400) return (n - 1 - at) % every === 0;
        const from = startOf(at);
        return (from.getHours() * 60 + from.getMinutes()) % minutes === 0;
      };
      const shown = marks.map((_, at) => shows(at));
      // A word wider than the steps left to the plot's end (seven days at 320 px, the newest day) would run into the card's edge: it ends where
      // the plot ends instead, still over its own step; one it then comes within 6 px of is left out, today's mark kept over its neighbour.
      const shift = widths.map((wide, at) => Math.max(0, Math.ceil((at + 0.5) * column + wide / 2 - top.width)));
      let before: number | undefined;
      shown.forEach((on, at) => {
        if (!on) return;
        if (before !== undefined && shift[at]! > 0 && (at + 0.5) * column - widths[at]! / 2 - shift[at]! < (before + 0.5) * column + widths[before]! / 2 - shift[before]! + CLEAR) shown[before] = false;
        before = at;
      });
      marks.forEach((one, at) => styled(one, { visibility: shown[at] ? "" : "hidden", translate: shown[at] && shift[at]! > 0 ? `${-shift[at]!}px 0` : "" }));
      for (const part of parts) part.grid.querySelectorAll<HTMLElement>(".up").forEach((one, at) => { one.hidden = !shown[at]; });
      if (held !== undefined) place(held);
    };
    const watch = new ResizeObserver(() => { if (body.isConnected) lay(); else watch.disconnect(); });
    watch.observe(body);
    // The words are measured again once the page's faces have loaded.
    void document.fonts?.ready.then(() => { if (body.isConnected) lay(); });
    requestAnimationFrame(() => {
      if (!body.isConnected) return;
      lay();
      const kept = this.#step?.span === usage.span ? this.#step.at : undefined;
      if (kept !== undefined && kept >= first && kept < n && held === undefined) show(kept);
    });
    over.addEventListener("pointermove", (event) => { if (event.pointerType === "touch") return; const at = atOf(event.target); if (at === undefined) hide(); else if (at !== held) show(at); });
    over.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") hide(); });
    // The step the keyboard is on is the chart's one stop, also when the window's redraw hands the keyboard back to it.
    over.addEventListener("focusin", (event) => { const at = atOf(event.target); if (at === undefined) return; for (const step of steps) if (step.dataset["at"] !== undefined) step.tabIndex = Number(step.dataset["at"]) === at ? 0 : -1; show(at); });
    over.addEventListener("focusout", () => hide());
    over.addEventListener("keydown", (event) => {
      const at = atOf(event.target);
      if (at === undefined) return;
      // One Escape closes one thing: the card that shows goes and the window stays; with no card, Escape goes on to the window, as a tip's does.
      if (event.key === "Escape") { if (held !== undefined && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); event.stopPropagation(); hide(); } return; }
      const to = ({ ArrowLeft: at - 1, ArrowRight: at + 1, Home: first, End: n - 1 } as Readonly<Record<string, number>>)[event.key];
      if (to === undefined) return;
      event.preventDefault();
      const next = Math.min(n - 1, Math.max(first, to));
      for (const step of steps) if (step.dataset["at"] !== undefined) step.tabIndex = Number(step.dataset["at"]) === next ? 0 : -1;
      steps[next]!.focus();
    });
    return h("div", { class: "f-card cz-card", "data-key": "loads-card" }, body);
  }

  /**
   * 配置 and 存储 as Supabase's Compute and Disk page draws them: the sizes as a grid of cards, one chosen; the volume as a bar with the
   * mark where it grows by itself, and the fields that set its size and the most it may grow to. A press or a figure changes nothing yet:
   * the change is drawn in place, a foot comes up with the two keys, and the review says what it costs and what it does.
   */
  #form(me: SignedIn, loads: HTMLElement, w: Writer): readonly Child[] {
    const say = this.ports.say;
    const account = this.ports.account();
    // The size just written stands until a read names it, or names a size that is neither it nor the one it replaced.
    const read = account?.size, taken = this.#taken;
    if (taken !== undefined && (read === undefined || !same(read, taken.was))) this.#taken = undefined;
    const held = this.#taken !== undefined ? this.#taken.size : read;
    const offered = account?.sizes;
    const power = this.ports.power();
    const said = this.#said?.read === account ? this.#said : undefined;
    const never = said?.refused === "no_machine" || account?.box === "pending";
    const between = power === "starting" || power === "closing" || power === "restarting";
    const reads = offered === undefined;
    // A member of an organisation reads the admin's own part, cards, counts and foot, and may try a size; nothing is written, so no state of
    // the computer shuts the keys on them. What they cannot change at all, the volume, reads.
    const member = isMember(me);
    const shut = !member && (between || never || this.#saving);
    const fixed = reads || member;
    const draft = this.#draft;
    const setting = me.parts?.storageSet;
    const gb = me.parts?.storageGb, limit = setting?.ceilingGb ?? 8, share = me.parts?.storage, most = setting?.mostGb ?? 0, gbMonth = setting?.gbMonthUnits ?? 0;
    // Whether the volume is the account's to set at all (not before a first payment), whether it can still grow, and where it grows by itself.
    const sets = setting !== undefined && (setting.maySet || isMember(me)), grows_ = growsByHand(me.parts), growsAt = setting?.growsAt;
    const hourly = (units: number): string => hourPrice(units, me.money);
    const heldUnits = held === undefined ? undefined : offered?.find((one) => same(one, held))?.hourUnits ?? this.#taken?.hourUnits ?? account?.hourUnits;

    // What the form holds now: the size chosen, and each figure where it is one the field takes.
    const size = (): Size | undefined => draft.size ?? held;
    const figure = (words: string | undefined, now: number | undefined, least: number): number | undefined => {
      if (words === undefined) return now;
      const n = /^\d{1,4}$/.test(words) ? Number(words) : undefined;
      return n !== undefined && n >= least && n <= most ? n : undefined;
    };
    const newGb = (): number | undefined => figure(draft.gb, gb, gb ?? 1);
    // The least a limit may be is the platform's (the records' room beside today's size), and a new size typed beside it.
    const leastLimit = (): number => Math.max(setting?.ceilingLeastGb ?? 0, newGb() ?? gb ?? 0);
    // The limit is the platform's saved figure, though under today's least; only a size the seller types past it carries it up.
    const newLimit = (): number | undefined => figure(draft.limit, draft.gb !== undefined && (newGb() ?? 0) > limit ? newGb()! : limit, leastLimit());
    const sizeMoves = (): boolean => held !== undefined && draft.size !== undefined && !same(draft.size, held);
    // A figure typed is a number before it is compared: 「08」 for an 8 GB disk changes nothing. Words that are no figure still move, so the
    // review can say why it does not open.
    const gbMoves = (): boolean => draft.gb !== undefined && newGb() !== gb;
    const limitMoves = (): boolean => newLimit() !== limit;

    // 配置.
    const sizeBadge = h("span", { class: "cz-badge", hidden: "" });
    const list: readonly Offered[] = offered === undefined || held === undefined ? [] : offered;
    const priceOf = (one: Size): number | undefined => list.find((each) => same(each, one))?.hourUnits ?? (held !== undefined && same(held, one) ? heldUnits : undefined)
      ?? (me.rates === undefined ? undefined : boxHourPrice(hourCostUnits(me.rates, { cpu_kind: one.kind, cpus: one.cpus, memory_mb: one.memoryMb })));
    // Two kinds are two things: a key chooses between them and each side holds its own sizes, a person's and an organisation's alike.
    const kinds = (["shared", "performance"] as const).filter((kind) => list.some((one) => one.kind === kind));
    const split = kinds.length > 1;
    const named = (one: Size): string => (reads ? kindSize(one, say) : plainSize(one, say));
    const inside = (one: Size, units: number | undefined): readonly Child[] => {
      return [h("span", { class: "cz-size-spec" }, named(one)),
        units !== undefined && h("span", { class: "cz-size-price" }, ...rate(say, h("span", { class: "money" }, hourly(units))))];
    };
    const radios = list.map((one) => {
      const input = h("input", { type: "radio", name: "cz-size", class: "unseen", "data-key": sizeKey(one), "aria-label": [kindSize(one, say), say("cw.rate", { price: hourly(one.hourUnits) }), ...(member && held !== undefined && same(one, held) ? [say("cz.current")] : [])].join(w.comma), disabled: shut ? true : undefined,
        onchange: () => { draft.wants = one.memoryMb / 1024; take(one); } }) as HTMLInputElement;
      return { one, input, label: h("label", { class: "f-block cz-size" }, input, ...inside(one, one.hourUnits)) };
    });
    // The memory last asked for: the core count holds it to its own range, and gives it back where a later count has room again.
    // A field that cannot be typed in holds no figure half typed.
    if (shut) { delete draft.entry; delete draft.typed; }
    const take = (one: Size): void => { if (held !== undefined && same(one, held)) delete draft.size; else draft.size = { kind: one.kind, cpus: one.cpus, memoryMb: one.memoryMb }; paint(); };
    const side = (): Size["kind"] => this.#side ?? size()?.kind ?? "performance";
    // The size the two counts show: the one chosen, or, on the side it is not on, the recommended one nearest to it, whose card is right above.
    const shows = (): Size => { const at = size()!; return at.kind === side() || kinds.length === 0 ? at : [...list].filter((one) => one.kind === side()).sort((a, b) => Math.abs(a.cpus - at.cpus) - Math.abs(b.cpus - at.cpus) || Math.abs(a.memoryMb - at.memoryMb) - Math.abs(b.memoryMb - at.memoryMb))[0]!; };
    const what = h("p", { class: "quiet cz-kind-what", id: "cz-kind-what" });
    // While the kind the computer does not have is shown, the size in force stands beside the key with its kind: no card here is it, and one may
    // have its numbers.
    const now = h("p", { class: "cz-now", id: "cz-now", hidden: "" });
    const turn = (): void => { const at = side(); what.textContent = say(at === "shared" ? "cz.sharedWhat" : "cz.dedicatedWhat"); for (const radio of radios) radio.label.hidden = split && radio.one.kind !== at; now.hidden = held === undefined || at === held.kind; now.replaceChildren(...(now.hidden ? [] : [h("span", { class: "quiet" }, `${say("cz.current")}${w.comma === "，" ? "：" : ":"}`), w.comma === "，" ? "" : " ", h("span", {}, kindSize(held!, say))])); paintMix(); };
    const kind = split ? h("div", { class: "cz-kind" }, h("div", { class: "cz-kind-row" }, choice({ label: say("cw.size"), role: "tablist", held: kinds.indexOf(side()),
      values: kinds.map((one) => ({ name: say(one === "performance" ? "cw.dedicated" : "cz.shared"), key: `kind:${one}` })), take: (index) => { this.#side = kinds[index]!; delete draft.wants; turn(); } }).element, now), what) : reads ? undefined : what;
    // Any other pair: the cores and the memory each counted as the seats are (seats-step.ts, seatCount) — −, the figure typed, + — held to
    // what Fly sells for the kind, the price of an hour at the end. A figure Fly does not sell takes the nearest one when the field is left;
    // an entry that is no whole number (1.5, x, nothing) is not read for its digits: the size stands as it did before the entry was begun.
    const counted = (key: "cpu" | "gb", name: "cw.cpu" | "cw.memory", words: readonly ["cz.lessCpu" | "cz.lessMemory", "cz.moreCpu" | "cz.moreMemory"], of: { readonly all: () => readonly number[]; readonly stops: () => readonly number[]; readonly now: () => number; readonly to: (n: number) => Size }): { readonly row: HTMLElement; readonly paint: () => void } => {
      const entry = (): Entry | undefined => (draft.entry?.key === key ? draft.entry : undefined);
      const whole = (text: string): boolean => WHOLE.test(text);
      const told = (): void => { const units = priceOf(size()!); if (!member && units !== undefined) status.textContent = say("cw.rate", { price: hourly(units) }); };
      const set = (n: number): void => { take(of.to(n)); told(); };
      const back = ({ size: was, wants }: Entry): void => { if (same(was, size()!)) return; if (wants === undefined) delete draft.wants; else draft.wants = wants; take(was); told(); };
      const settle = (): void => {
        const begun = entry();
        if (begun === undefined) return;
        delete draft.entry;
        if (begun.text === undefined) return;
        if (whole(begun.text)) set(nearest(of.all(), Number(begun.text))); else { back(begun); paintMix(); }
      };
      const step = (by: 1 | -1): void => { settle(); const now = of.now(), next = by === 1 ? of.stops().find((n) => n > now) : [...of.stops()].reverse().find((n) => n < now); if (next !== undefined) set(next); else paintMix(); };
      const input = h("input", { type: "text", role: "spinbutton", inputmode: "numeric", autocomplete: "off", maxlength: "3", "data-key": `size-${key}`, "aria-labelledby": `cz-mix-${key}`, disabled: shut ? true : undefined }) as HTMLInputElement;
      input.addEventListener("input", () => {
        const begun = entry() ?? { size: size()!, wants: draft.wants }, text = input.value.trim(), counts = whole(text) && of.all().includes(Number(text));
        const now: Entry = { key, text: counts ? undefined : text, size: begun.size, wants: begun.wants };
        draft.entry = now;
        if (counts) set(Number(text)); else { if (!whole(text)) back(now); paintMix(); }
      });
      left(input, settle);
      let entered = false;
      // The window's own redraw hands the keyboard back here: a figure half typed goes on from its end, any other is taken whole.
      input.addEventListener("focus", () => { if (entry() !== undefined) { input.setSelectionRange(input.value.length, input.value.length); return; } entered = true; input.select(); });
      input.addEventListener("mouseup", (event) => { if (entered) { event.preventDefault(); entered = false; } });
      input.addEventListener("keydown", (event) => {
        entered = false;
        if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); const waits = entry()?.text !== undefined; settle(); if (waits) input.select(); else review(input); }
        else if (event.key === "ArrowUp" || event.key === "ArrowDown") { event.preventDefault(); step(event.key === "ArrowUp" ? 1 : -1); input.select(); }
      });
      const press = (by: 1 | -1): HTMLButtonElement => h("button", { type: "button", class: "f-btn", "data-key": `size-${key}-${by === 1 ? "more" : "less"}`, "aria-label": say(words[by === 1 ? 1 : 0]), disabled: shut ? true : undefined, onclick: () => step(by) }, by === 1 ? "+" : "−") as HTMLButtonElement;
      const less = press(-1), more = press(1), unit = h("span", { "aria-hidden": "true" });
      const row = h("div", { class: "cz-count" }, h("span", { class: "cz-count-name", id: `cz-mix-${key}` }, say(name)),
        h("div", { class: "st-stepper", role: "group", "aria-labelledby": `cz-mix-${key}` }, less, h("label", { class: "sw-amount cz-count-in" }, input, unit), more));
      return { row, paint: () => {
        const now = of.now(), all = of.all();
        const shown = entry()?.text ?? String(now);
        if (input.value !== shown) input.value = shown;
        unit.textContent = key === "gb" ? "GB" : say(now === 1 ? "cz.core" : "cz.cores");
        for (const [name, value] of [["aria-valuenow", now], ["aria-valuemin", all[0]!], ["aria-valuemax", all.at(-1)!], ["aria-valuetext", `${now} ${unit.textContent}`]] as const) input.setAttribute(name, String(value));
        for (const [button, off] of [[less, now <= all[0]!], [more, now >= all.at(-1)!]] as const) if (off) button.setAttribute("aria-disabled", "true"); else button.removeAttribute("aria-disabled");
      } };
    };
    // A core count no longer offered, which a computer may still have, holds the one memory it came with: another memory starts from another count.
    const sold = (): boolean => coresOf(side()).includes(shows().cpus);
    const cores = counted("cpu", "cw.cpu", ["cz.lessCpu", "cz.moreCpu"], { all: () => coresOf(side()), stops: () => coresOf(side()), now: () => shows().cpus, to: (n) => sizeOf(side(), n, draft.wants ??= shows().memoryMb / 1024) });
    const memory = counted("gb", "cw.memory", ["cz.lessMemory", "cz.moreMemory"], { all: () => (sold() ? memoryOf(side(), shows().cpus) : [shows().memoryMb / 1024]), stops: () => (sold() ? memoryStops(side(), shows().cpus) : [shows().memoryMb / 1024]), now: () => shows().memoryMb / 1024, to: (n) => (sold() ? sizeOf(side(), shows().cpus, draft.wants = n) : shows()) });
    const mixPrice = h("p", { class: "cz-size-price" });
    const mix = h("div", { class: "cz-mix", role: "group", "aria-label": say("cw.custom"), "data-key": "size-mix" }, h("div", { class: "cz-counts" }, cores.row, memory.row), mixPrice);
    const paintMix = (): void => {
      if (reads || held === undefined) return;
      cores.paint(); memory.paint();
      const units = priceOf(shows());
      mixPrice.replaceChildren(...(units === undefined ? [] : rate(say, h("span", { class: "money" }, hourly(units)))).filter((one): one is Node | string => one instanceof Node || typeof one === "string"));
      // One size, one mark: the edge a chosen card wears stands on the card of the size chosen, and here where no card is that size.
      const on = size()!.kind === side() && !list.some((one) => same(one, size()!));
      mix.classList.toggle("on", on);
      if (on) mix.setAttribute("aria-current", "true"); else mix.removeAttribute("aria-current");
    };
    const status = h("p", { class: "unseen", role: "status" });
    const done = account !== undefined && this.#done?.read === account ? this.#done.words : undefined;
    this.#done = undefined;
    if (done !== undefined) setTimeout(() => { status.textContent = done; }, 50);
    const why = said?.unfit !== undefined ? h("p", { class: "quiet cz-why", role: "status" }, say("cz.unfit", { size: kindSize(said.unfit, say) }))
      : said?.unread === true && !never ? h("div", { role: "status" }, h("p", { class: "sw-said asks cz-refused" }, say("sw.unread")), h("p", { class: "quiet cz-why" }, say("sw.retry")))
      : said?.refused !== undefined && !never ? h("p", { class: "sw-said asks cz-refused", role: "status" }, say("sw.moveFailed"))
      // A restart not back on is said here as the chat says it.
      : said?.down === true && !never && h("p", { class: "sw-said asks cz-down", role: "status" }, say("cx.failed", { action: say("sw.restart") }));
    const sizes = held !== undefined && h("section", { class: "cz-sec", id: "cz-row-size", tabindex: "-1", "aria-labelledby": "cz-size", "data-key": "size-row", "aria-busy": this.#saving ? "true" : undefined },
      h("div", { class: "sw-head cz-head" }, h("h3", { id: "cz-size" }, say("cw.size")), sizeBadge),
      why, kind,
      reads ? h("div", { class: "cz-grid" }, h("div", { class: "cz-size reads" }, ...inside(held, heldUnits)))
        : h("div", { class: "cz-mixes" }, h("div", { class: "cz-grid", role: "radiogroup", "aria-labelledby": "cz-size", "aria-describedby": "cz-now cz-kind-what" }, ...radios.map((radio) => radio.label)), mix),
      status);
    turn();

    // 存储.
    const diskBadge = h("span", { class: "cz-badge", hidden: "" });
    const used = gb === undefined || share === undefined ? undefined : (share * gb) / 100;
    const usedLine = h("span", {}), newTag = h("span", { class: "cz-new", hidden: "" }, say("cz.new"));
    const at = { n: String(growsAt ?? ""), step: String(setting?.stepGb ?? "") };
    const fill = h("span"), grows = tip(h("span", { class: "cz-grows", role: "img", tabindex: "0", "data-key": "grows", "aria-label": `${say("cz.auto")}${w.comma}${say("cz.autoWhat", at)}` }, mark("info")),
      () => [h("b", {}, say("cz.auto")), h("br", {}), say("cz.autoWhat", at)], { says: true });
    const line = h("i", { class: "cz-grows-line" });
    const bar = h("span", { class: "bar cz-bar", "aria-hidden": "true" }, fill, line, newTag);
    const use = h("div", { class: "cz-use", "data-key": "storage-use" }, h("p", { class: "cz-use-line" }, usedLine), h("div", { class: "cz-grows-row" }, grows), bar);
    const full = h("p", { class: "f-failed cz-full", role: "status", hidden: "" }, say("cz.full"));
    const field = (key: "gb" | "limit", words: string, what: string | undefined, now: number): { readonly row: HTMLElement; readonly paint: () => void } => {
      const bad = h("p", { class: "f-line bad", id: `cz-${key}-bad`, role: "alert", hidden: "" });
      const input = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", maxlength: "4", "data-key": `${key}-field`, "aria-labelledby": `cz-${key}`, "aria-describedby": `cz-${key}-what cz-${key}-bad`, disabled: shut ? true : undefined }) as HTMLInputElement;
      const back = tip(h("button", { type: "button", class: "f-icon cz-reset", "aria-label": `${say("cz.reset")}${w.comma}${words}`, "data-key": `${key}-reset`, hidden: "",
        onclick: () => { delete draft.typed; delete draft[key]; judged.delete(key); paint(); input.focus(); } }, mark("reset")), say("cz.reset"));
      const typed = (): Typed | undefined => (draft.typed?.key === key ? draft.typed : undefined);
      // A figure typed is a number before it is compared: 「010」 for a 10 GB disk is no change, and holds no draft.
      const hold = (words: string | undefined): void => { if (words === undefined || (WHOLE.test(words) && Number(words) === now)) delete draft[key]; else draft[key] = words; };
      // An entry that is no whole number (2.5, x, nothing) is not read for its digits: the field goes back to what it held before the entry.
      input.addEventListener("input", () => {
        const text = input.value.trim(), whole = WHOLE.test(text), was = typed() === undefined ? draft[key] : typed()!.was;
        draft.typed = { key, text, was };
        hold(whole ? text : was);
        judged.delete(key);
        paint();
      });
      const settle = (): void => { delete draft.typed; if (draft[key] !== undefined) judged.add(key); paint(); };
      left(input, settle);
      input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        const entry = typed(), refused = entry !== undefined && !WHOLE.test(entry.text);
        settle();
        if (refused) input.select(); else review(input);
      });
      const row = h("div", { class: "cz-field" },
        h("div", { class: "cz-field-words" }, h("p", { id: `cz-${key}` }, words), what !== undefined && h("p", { class: "quiet", id: `cz-${key}-what` }, what), bad),
        fixed || !grows_ ? h("p", { class: "cz-field-value" }, `${now} GB`) : h("div", { class: "cz-field-in" }, back, h("label", { class: "sw-amount cz-amount" }, input, h("span", { "aria-hidden": "true" }, "GB"))));
      return { row, paint: () => {
        const least = key === "gb" ? now + 1 : leastLimit();
        const value = key === "gb" ? newGb() : newLimit();
        const words = draft[key];
        const shows = typed()?.text ?? (key === "gb" || words !== undefined ? words ?? String(now) : String(value ?? now));
        if (input.value !== shows) input.value = shows;
        back.hidden = key === "gb" ? !gbMoves() : draft.limit === undefined;
        // A figure past the most is told at once; one under the least may still be on its way to a larger one, so it waits for the field's end.
        const wrong = value === undefined && (judged.has(key) || Number(words) > most);
        bad.hidden = !wrong;
        if (wrong) bad.textContent = say("cz.between", { least: String(least), most: String(most) });
        if (wrong) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
      } };
    };
    // Kept over a redraw, as the figures are: a range told stays told.
    const judged = (draft.judged ??= new Set<"gb" | "limit">());
    const gbField = gb === undefined ? undefined : field("gb", say("cz.gb"), say("cz.gbWhat", { price: monthPrice(1, gbMonth, me.money) }), gb);
    const limitField = field("limit", say("cz.limit"), undefined, limit);
    const disk = h("section", { class: "cz-sec", id: "cz-row-disk", tabindex: "-1", "aria-labelledby": "cz-disk", "data-key": "storage-row" },
      h("div", { class: "sw-head cz-head" }, h("h3", { id: "cz-disk" }, say("cw.storage")), diskBadge),
      // The bar, then what is wrong, then the fields that mend it, as Supabase's section stands.
      used !== undefined && use, full,
      // Before a first payment the volume is not the seller's to set: today's one sentence stands in the fields' place.
      // Where /me did not say how the storage is set, nothing about its limit stands; before a first payment, today's one sentence does.
      setting === undefined ? undefined
        : !sets ? h("p", { class: "quiet cz-disk-what" }, say("cz.disk"))
        : h("div", { class: "f-card cz-fields" }, gbField?.row ?? h("div", { class: "cz-field" }, h("div", { class: "cz-field-words" }, h("p", {}, say("cz.gb")), h("p", { class: "quiet" }, say("cz.gbWhat", { price: monthPrice(1, gbMonth, me.money) })))), limitField.row));

    const notice = between ? h("p", { class: "f-fact cz-notice", role: "status" }, mark("reset"), say(power === "restarting" ? "sw.restarting" : power === "starting" ? "cw.starting" : "cw.closing"))
      : never && !fixed && h("p", { class: "f-fact cz-notice" }, say("cw.sizeNew"));

    if (between && this.#tell) { this.#tell = false; setTimeout(() => document.querySelector(".cz-notice")?.scrollIntoView({ block: "center" }), 60); }

    // A member's trial says, beside the keys that came up with it, what the computer still has, with its kind, and whom to ask.
    const tried = member && held !== undefined ? say("cz.tried", { size: kindSize(held, say) }) : undefined;
    const keys = [
      h("button", { type: "button", class: "f-btn", "data-key": "draft-no", onclick: () => { this.#draft = {}; this.#side = undefined; this.ports.redraw(held === undefined ? undefined : this.#keyOf(held)); } }, say("base.cancel")),
      h("button", { type: "button", class: "f-btn primary", "data-key": "draft-yes", onclick: (event: Event) => review(event.currentTarget as HTMLElement) }, say("cz.review"))];
    const foot = h("div", { class: tried === undefined ? "cz-foot" : "cz-foot says", hidden: "" },
      ...(tried === undefined ? keys : [h("p", { class: "quiet cz-tried" }, tried), h("div", { class: "cz-foot-keys" }, ...keys)]));
    // With large text on a phone the foot keeps its keys alone, and the sentence stands under the size being tried (app.css): one of the two is drawn.
    const near = h("p", { class: "quiet cz-tried near", hidden: "" }, tried ?? "");

    const change = (was: Child, will: Child): readonly Child[] => [h("span", { class: "unseen" }, `${say("cz.before")} `), h("span", { class: "cz-was" }, was),
      h("span", { class: "cz-arrow", "aria-hidden": "true" }, "→"), h("span", { class: "unseen" }, `${say("cz.after")} `), h("span", { class: "cz-will" }, will)];
    const units = (one: Size | undefined): number | undefined => (one === undefined ? undefined : priceOf(one));
    const perHour = (n: number): Child => h("span", {}, ...rate(say, h("span", { class: "money" }, hourly(n))));
    const perMonth = (n: number): Child => { const [a = "", b = ""] = say("cz.month", { price: "\u0001" }).split("\u0001"); return h("span", {}, a, h("span", { class: "money" }, monthPrice(n, gbMonth, me.money)), b); };
    let first = true;
    const stands = (at: HTMLElement, name: string, on: boolean): void => {
      at.hidden = !on;
      if (!first) { if (!on) at.classList.remove("stood"); } else if (on && this.#standing.has(name)) at.classList.add("stood");
      if (on) this.#standing.add(name); else this.#standing.delete(name);
    };
    const badge = (at: HTMLElement, on: boolean, words: () => readonly Child[]): void => { const was = at.textContent; stands(at, at === sizeBadge ? "size" : "disk", on); at.replaceChildren(...(on ? words().filter((one): one is Node | string => one !== undefined && one !== false && one !== "") : [])); if (on && was !== at.textContent && was !== "") { at.classList.remove("beats"); void at.offsetWidth; at.classList.add("beats"); } };
    const paint = (): void => {
      for (const radio of radios) radio.input.checked = same(radio.one, size()!);
      paintMix();
      const to = newGb(), shownGb = to ?? gb;
      badge(sizeBadge, sizeMoves() && heldUnits !== undefined, () => change(perHour(heldUnits!), perHour(units(size())!)));
      badge(diskBadge, gbMoves() && to !== undefined && gb !== undefined, () => change(perMonth(gb!), perMonth(to!)));
      gbField?.paint();
      limitField.paint();
      if (used !== undefined && shownGb !== undefined) {
        const now = (used / shownGb) * 100, level = levelOf(now), top = newLimit() ?? limit, stops = shownGb >= top;
        usedLine.textContent = say("cz.used", { used: String(Math.round(used * 10) / 10), total: String(shownGb) });
        use.className = ["cz-use", level, gbMoves() && to !== undefined && "moves"].filter(Boolean).join(" ");
        stands(newTag, "tag", gbMoves() && to !== undefined);
        styled(fill, { width: `${now.toFixed(1)}%` });
        styled(line, { left: `${growsAt ?? 0}%` });
        styled(grows, { left: `${growsAt ?? 0}%` });
        // While a new size shows, the mark makes way for its tag, as Supabase's does; at its most the volume grows no more by itself, so it goes too.
        line.hidden = grows.hidden = growsAt === undefined || stops || !newTag.hidden;
        // What is so now, until a change is confirmed: going as a figure is typed, it would move the field under the caret.
        full.hidden = !(gb! >= limit && levelOf(share) === "failed") || fixed || !grows_;
      }
      // The same, heard once a size tried: both prices, and the sentence the first time. A redraw that comes with the press (a field left)
      // takes the line away before it is read, so it is put back once.
      if (tried !== undefined) {
        const now = sizeMoves() ? `${say("cz.before")} ${say("cw.rate", { price: hourly(heldUnits!) })}${w.comma}${say("cz.after")} ${say("cw.rate", { price: hourly(units(size())!) })}` : "";
        if (first) { const { text, at } = this.#heard; if (now !== "" && now === this.#heard.now && Date.now() - at < 500) setTimeout(() => { status.textContent = text; }, 50); else this.#heard = { now, text: now, at: 0 }; }
        else if (now !== this.#heard.now) {
          status.textContent = now === "" ? "" : foot.hidden ? [now, tried].join(w.comma === "，" ? "。" : ". ") : now;
          this.#heard = { now, text: status.textContent, at: Date.now() };
        }
      }
      stands(foot, "foot", !(reads || shut) && (sizeMoves() || gbMoves() || limitMoves()));
      near.hidden = foot.hidden;
      if (tried !== undefined) (radios.find((radio) => radio.input.checked)?.label ?? mix).after(near);
    };
    const review = (from: HTMLElement): void => {
      if (foot.hidden) return;
      if (newGb() === undefined) judged.add("gb");
      if (newLimit() === undefined) judged.add("limit");
      paint();
      const wrong = newGb() === undefined && gb !== undefined ? "gb" : newLimit() === undefined ? "limit" : undefined;
      if (wrong !== undefined) { from.closest(".sw")?.querySelector<HTMLInputElement>(`[data-key='${wrong}-field']`)?.select(); return; }
      this.#review(from, {
        ...(sizeMoves() && held !== undefined ? { size: { was: held, will: size()!, rows: change(kindSize(held, say), kindSize(size()!, say)), was_: perHour(heldUnits!), will_: perHour(units(size())!) } } : {}),
        ...(gbMoves() ? { gb: { rows: change(`${gb} GB`, `${newGb()} GB`), was_: perMonth(gb!), will_: perMonth(newGb()!) } } : {}),
        ...(limitMoves() ? { limit: change(`${limit} GB`, `${newLimit()} GB`) } : {}),
        to: { gb: newGb() ?? gb ?? 2, limit: newLimit()! },
      }, tried);
    };
    paint();
    first = false;
    return [h("div", { class: "cz-form" }, notice, sizes, disk), loads, foot];
  }

  /**
   * The review, as Supabase's: the prices before and after over the rows that change, each row its old value, an arrow and its new one,
   * what the change does said under the row it belongs to, and the two keys. Nothing is written until 确认更改.
   */
  #review(from: HTMLElement, moves: { readonly size?: { readonly was: Size; readonly will: Size; readonly rows: readonly Child[]; readonly was_: Child; readonly will_: Child }; readonly gb?: { readonly rows: readonly Child[]; readonly was_: Child; readonly will_: Child }; readonly limit?: readonly Child[]; readonly to: { readonly gb: number; readonly limit: number } }, tried?: string): void {
    const say = this.ports.say;
    const no = h("button", { type: "button", class: "f-btn", "data-key": "step-no" }, say("base.cancel"));
    const yes = h("button", { type: "button", class: "f-btn primary", "data-key": "step-yes" }, say("cz.confirm"));
    const on = (): boolean => this.ports.power() === "on";
    let warned = on();
    const what = h("p", { class: "quiet", id: "cz-step-what" }, tried ?? say(warned ? "cz.whatOn" : "cz.what"));
    if (tried !== undefined) { yes.setAttribute("aria-disabled", "true"); yes.setAttribute("aria-describedby", what.id); }
    const row = (name: string, rows: readonly Child[], note?: Child): HTMLElement => h("div", { class: "cz-move" }, h("div", { class: "cz-move-line" }, h("p", {}, name), h("p", { class: "cz-vc" }, ...rows)), note);
    const priced = [moves.size, moves.gb].filter((one) => one !== undefined);
    const side = (name: string, prices: readonly Child[]): HTMLElement => h("div", { class: "cz-side" }, h("p", { class: "quiet" }, name), ...prices.map((one) => h("p", { class: "cz-side-price" }, one)));
    const bad = h("p", { class: "f-failed cz-bad", role: "alert", hidden: "" }, say("sw.moveFailed"));
    // Described by its prices before and after, so a screen reader says them as the step opens, then by what a change of size does.
    const box = h("dialog", { class: "f-dialog cz-step", "aria-labelledby": "cz-step-ask", "aria-describedby": [priced.length > 0 ? "cz-step-prices" : "", moves.size === undefined ? "" : "cz-step-what"].filter(Boolean).join(" ") || undefined },
      h("h2", { id: "cz-step-ask" }, say("cz.review")),
      priced.length > 0 && h("div", { class: "cz-prices", id: "cz-step-prices" }, side(say("cz.before"), priced.map((one) => one!.was_)), h("span", { class: "cz-prices-arrow", "aria-hidden": "true" }, mark("arrow")), side(say("cz.after"), priced.map((one) => one!.will_))),
      h("div", { class: "cz-moves" },
        moves.size !== undefined && row(say("cw.size"), moves.size.rows, what),
        moves.gb !== undefined && row(say("cz.gb"), moves.gb.rows, h("p", { class: "quiet" }, say("cz.keeps"))),
        moves.limit !== undefined && row(say("cz.limit"), moves.limit)),
      bad, h("div", { class: "f-acts" }, no, yes)) as HTMLDialogElement;
    (from.closest(".sw") ?? document.body).append(box);
    const key = from.dataset["key"];
    let lands: string | undefined = key;
    box.addEventListener("close", () => { box.remove(); if (this.ports.shown() && lands !== undefined) this.ports.redraw(lands); });
    const busy = (is: boolean): void => {
      this.#saving = is;
      no.disabled = is;
      yes.classList.toggle("busy", is);
      for (const name of ["aria-busy", "aria-disabled"]) if (is) yes.setAttribute(name, "true"); else yes.removeAttribute(name);
      yes.replaceChildren(...(is ? [h("span", { class: "f-word" }, say("cz.confirm")), h("span", { class: "f-spin", "aria-hidden": "true" })] : [say("cz.confirm")]));
    };
    no.onclick = () => box.close();
    yes.onclick = async () => {
      // A member's key says why and does nothing; the platform refuses the write as well.
      if (this.#saving || tried !== undefined) return;
      if (moves.size !== undefined && on() !== warned) { warned = on(); what.textContent = say(warned ? "cz.whatOn" : "cz.what"); return; }
      this.#said = undefined;
      bad.hidden = true;
      busy(true);
      const to = moves.size?.will;
      const failed = (): void => { busy(false); bad.hidden = false; yes.focus(); };
      if (moves.gb !== undefined || moves.limit !== undefined) {
        // The size first, then the limit: a limit may stand on the new size, which the platform checks against today's. Each press sends
        // only what differs from the platform's figures as the page last read them: a disk already at or past the size asked is done for
        // the size, and a limit that reads as asked is not sent again. A write that fails is followed by a read, so a press after it, its
        // answer lost though it went through, sends only what is still to do.
        const now = this.ports.account()?.parts;
        try {
          if (moves.gb !== undefined && !(now?.storageGb !== undefined && now.storageGb >= moves.to.gb)) await this.ports.backend.storage!({ sizeGb: moves.to.gb });
          if (moves.limit !== undefined && now?.storageSet?.ceilingGb !== moves.to.limit) await this.ports.backend.storage!({ ceilingGb: moves.to.limit });
        } catch { await this.ports.reread().catch(() => undefined); failed(); return; }
        // The disk is larger before the computer restarts, so the page shows it through the restart.
        if (to !== undefined) await this.ports.reread();
      }
      if (to === undefined) { this.#draft = {}; await this.ports.reread(); busy(false); lands = "storage-row"; box.close("yes"); return; }
      if (warned) {
        busy(false);
        this.#draft = {};
        this.#side = undefined;
        // Through the restart the cards cannot be pressed, so the keyboard waits on the part itself.
        lands = "size-row";
        this.#tell = true;
        box.close("yes");
        void this.ports.restart(to).then(({ on: back, unfit, read }) => this.#settled(to, !back ? { kind: "down" } : unfit !== undefined ? { kind: "unfit", size: unfit } : { kind: "taken" }, read, "cz.doneOn"));
        return;
      }
      const answer = await this.ports.backend.resize(to).then(({ size, hourUnits }): SizeAnswer => { if (same(size, to)) this.#taken = { size, hourUnits, was: moves.size!.was }; return { kind: "taken", size }; }, (error: unknown) => answerOf(error, to));
      const read = await this.ports.reread();
      const outcome = sizeOutcome(to, answer, read);
      if (outcome !== undefined && "refused" in outcome && outcome.refused === "") { failed(); return; }
      busy(false);
      this.#draft = {};
      this.#side = undefined;
      lands = undefined;
      box.close("yes");
      this.#settled(to, answer, read, "cz.done");
    };
    dialog(box, no)(from);
    // The keyboard starts on 取消; where large text makes the step longer than the window, it still opens at its prices.
    box.scrollTop = 0;
  }

  /** Every change of size ends here, said as `sizeOutcome` judges it; a sentence stands only beside the read it was judged with. */
  #settled(to: Size, answer: SizeAnswer, read: SignedIn | undefined, done: "cz.done" | "cz.doneOn"): void {
    const outcome = sizeOutcome(to, answer, read);
    const seen = read ?? this.ports.account();
    if (outcome !== undefined && "done" in outcome && seen !== undefined && this.ports.shown()) this.#done = { read: seen, words: this.ports.say(done, { size: kindSize(to, this.ports.say) }) };
    else if (outcome !== undefined) this.#said = { read: read ?? this.ports.account(), ...outcome };
    if (this.ports.shown()) this.ports.redraw(this.#keyOf(this.ports.account()?.size ?? to));
  }

  /** The control a size stands on: its card, or the count a landing names, where no card is that size. */
  #keyOf(size: Size, count: "cpu" | "gb" = "cpu"): string { return this.ports.account()?.sizes?.some((one) => same(one, size)) === true ? sizeKey(size) : `size-${count}-more`; }

  /** The size to go to where a part is read at 90% and over, the memory before the processor, as the computer's window names the part. */
  #larger(): { readonly size: Size; readonly count: "cpu" | "gb" } | undefined {
    const account = this.ports.account(), held = account?.size, parts = this.ports.me()?.parts;
    if (held === undefined || account?.sizes === undefined || isMember(account) || this.ports.power() !== "on") return undefined;
    const memory = levelOf(parts?.memory) === "failed" ? nextUp(held, "memory") : undefined;
    if (memory !== undefined) return { size: memory, count: "gb" };
    const cpu = levelOf(parts?.cpu) === "failed" ? nextUp(held, "cpu") : undefined;
    return cpu === undefined ? undefined : { size: cpu, count: "cpu" };
  }

  /** Brings a tile into view and gives it the keyboard: 配置 for the processor's and the memory's way in, 存储 for the storage's. */
  land(pane: ParentNode, at: "size" | "storage"): void {
    // Come by 「升级配置」, the first larger size stands chosen, on its own side; nothing changes until it is confirmed.
    const next = at === "size" && this.#draft.size === undefined ? this.#larger() : undefined;
    if (next !== undefined) {
      this.#draft.size = next.size;
      this.#side = next.size.kind;
      this.ports.redraw(this.#keyOf(next.size, next.count));
      return;
    }
    const row = pane.querySelector<HTMLElement>(at === "size" ? "#cz-row-size" : "#cz-row-disk") ?? pane.querySelector<HTMLElement>("#cz-row-disk");
    row?.scrollIntoView({ block: "nearest" });
    // Come by 「扩容」 the size's figure is selected, so the next key typed is the new size; nothing is filled in, since a volume never
    // shrinks. Under a finger the field waits: its keyboard would cover the price and 「扩容后不能缩小。」.
    const parts = this.ports.me()?.parts;
    const field = at === "storage" && levelOf(parts?.storage) === "failed" && growsByHand(parts) && !matchMedia("(pointer: coarse)").matches ? pane.querySelector<HTMLInputElement>("[data-key='gb-field']:not(:disabled)") : null;
    if (field !== null) { field.focus({ preventScroll: true }); field.select(); } else row?.focus({ preventScroll: true });
  }
}
