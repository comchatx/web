import { USAGE_PAGE_SPANS, type Day, type DayRange, type SpanId, type SpanSpending, type SpendKind, type Step, type UsagePageSpan } from "./backend.js";
import { h, svg, type Child } from "./dom.js";
import { chevron, EDGE, menu, tip } from "./forms.js";
import type { Say } from "./stream-view.js";
import { addDays, daysFrom, parts, type Writer } from "./settings-words.js";
import type { StringKey } from "./strings.js";

/**
 * One bar of a span: the part of the calendar it holds, as the platform names a bar that spent, its name, its mark on the scale, its word
 * on the chart's axis, its name in the card the chart shows for it, and whether it is today.
 */
export type Bin = { readonly key: string; readonly name: string; readonly mark: string; readonly full: string; readonly now: boolean };
/** A span as the chart draws it: its bars, how many of them have begun, its dates, and each bar's total as served. */
export type View = { readonly bins: readonly Bin[]; readonly through: number; readonly range: string; readonly totals: readonly number[] };
/** `member`, 按成员, is an organisation admin's alone. */
export type By = "plugin" | "kind" | "model" | "member";
/** A part of every bar: a line, a kind, the lines folded into 其他, or the total. `byBin` is what it spent in each bar. */
export type Series = {
  readonly cls: string; readonly name: string; readonly units: number; readonly byBin: readonly number[];
  readonly kind?: SpendKind | "other"; readonly line?: number;
  /** What 其他 folds, each by its name with what it spent in each bar. */
  readonly rest?: readonly { readonly name: string; readonly units: number; readonly byBin: readonly number[] }[];
};

const STEP_MINUTES: Readonly<Record<Exclude<Step, "day" | "month">, number>> = { minute: 1, five_minutes: 5, hour: 60 };
/** How long each span that ends now runs, as the platform's span of that name does. */
const RUNS_MINUTES: Readonly<Partial<Record<SpanId, number>>> = { m15: 15, m30: 30, h1: 60, h3: 180, h24: 24 * 60, h48: 48 * 60 };
const HOUR = 3_600_000;
const wall = (day: Day, clock = "00:00"): number => { const [y, m, d] = parts(day); return Date.UTC(y, m - 1, d, Number(clock.slice(0, 2)), Number(clock.slice(3, 5))); };
const clocks = new Map<string, Intl.DateTimeFormat>();
/** An instant as a zone's clock reads it, `YYYY-MM-DDTHH:MM`. */
function wallOf(at: number, zone: string): string {
  const clock = clocks.get(zone) ?? new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  clocks.set(zone, clock);
  const part = Object.fromEntries(clock.formatToParts(at).map((one) => [one.type, one.value]));
  return `${part["year"]}-${part["month"]}-${part["day"]}T${part["hour"]}:${part["minute"]}`;
}
const offsetAt = (at: number, zone: string): number => { const read = wallOf(at, zone); return wall(read.slice(0, 10), read.slice(11, 16)) - Math.floor(at / 60_000) * 60_000; };
/** The instants a zone's clock reads a day and a minute at: none where the clock skips it, two where it goes back over it. */
function instantsOf(day: Day, clock: string, zone: string): readonly number[] {
  const read = wall(day, clock), text = `${day}T${clock}`;
  return [...new Set([offsetAt(read - 14 * HOUR, zone), offsetAt(read + 14 * HOUR, zone)].map((offset) => read - offset))].filter((at) => wallOf(at, zone) === text).sort((a, b) => a - b);
}
/** The first instant of the hour an instant falls in, as the zone's clock counts its hours. */
const hourOf = (at: number, zone: string): number => at - (((at + offsetAt(at, zone)) % HOUR) + HOUR) % HOUR;
/** The zone the browser's clock reads, which the window's reads are asked in. */
const browserZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;
/**
 * A bar the platform served, by the part of the calendar it holds: under a day the instant it begins, which its stamp names with the
 * offset it was read at, so an hour the clock repeats is two bars; else its day, else its month.
 */
export const barKey = (at: string, step: Step): string => (step === "day" ? at.slice(0, 10) : step === "month" ? at.slice(0, 7) : String(Date.parse(at)));

/**
 * The bars of a span, from the days and minutes the platform answered with and the browser's own now: a bar for each minute, five
 * minutes, hour, day or month of the span, those still to come drawn empty, and on the scale the marks each span keeps.
 */
export function viewOf(answer: SpanSpending, now: number, w: Writer): View {
  const { span, step, first_day: first, last_day: last } = answer;
  const zone = answer.zone ?? browserZone();
  const today = wallOf(now, zone).slice(0, 10);
  let bins: Bin[];
  let range: string;
  if (step === "minute" || step === "five_minutes" || step === "hour") {
    const size = STEP_MINUTES[step] * 60_000;
    const within = answer.from !== undefined && answer.to !== undefined;
    // The span's ends as the zone's clock reads them; where a clock goes back over one, the first pair as far apart as the span is long is
    // taken, so a short span wholly in the hour's second run is drawn from its first: the bars still land in their own bins.
    const firstAt = (day: Day): number => instantsOf(day, "00:00", zone)[0] ?? wall(day) - offsetAt(wall(day), zone);
    const [since, until] = ((): readonly [number, number] => {
      if (!within) return [firstAt(first), firstAt(addDays(last, 1)) - 1];
      const starts = instantsOf(first, answer.from!, zone), ends = instantsOf(last, answer.to!, zone), runs = (RUNS_MINUTES[span] ?? 0) * 60_000;
      const both = starts.flatMap((one) => ends.filter((end) => end - one === runs).map((end) => [one, end] as const))[0];
      return both ?? [starts[0] ?? wall(first, answer.from) - offsetAt(wall(first, answer.from), zone), ends.at(-1) ?? wall(last, answer.to) - offsetAt(wall(last, answer.to), zone)];
    })();
    const binOf = (at: number): number => (step === "hour" ? hourOf(at, zone) : Math.floor(at / size) * size);
    // Every bar served has its bin, whatever the span's ends read.
    const placed = answer.bars.map((bar) => Date.parse(bar.at)).filter((at) => Number.isFinite(at));
    const start = binOf(Math.min(since, ...placed)), end = binOf(Math.max(until, ...placed));
    const crosses = span === "h24" || span === "h48";
    bins = [];
    for (let at = start; at <= end; at = binOf(at + size)) {
      const read = wallOf(at, zone), key = String(at), day = read.slice(0, 10), hour = Number(read.slice(11, 13)), minute = Number(read.slice(14, 16));
      const onClock = hour * 60 + minute;
      const name = step === "minute" ? w.at(day, hour, minute) : w.between(w.at(day, hour, minute), w.clock(Math.floor((onClock + size / 60_000) / 60), (onClock + size / 60_000) % 60));
      bins.push({ key, name, mark: w.clock(hour, minute), full: name, now: false });
    }
    const from = (clock: string): [number, number] => [Number(clock.slice(0, 2)), Number(clock.slice(3, 5))];
    range = !within ? w.dayName(first)
      : first === last && !crosses ? w.between(w.at(first, ...from(answer.from!)), w.clock(...from(answer.to!)))
      : w.between(w.at(first, ...from(answer.from!)), w.at(last, ...from(answer.to!)));
  } else if (step === "day") {
    const n = daysFrom(first, last) + 1, at = daysFrom(first, today);
    const month = span === "month" || span === "lastMonth";
    const days = Array.from({ length: n }, (_, k) => addDays(first, k));
    bins = days.map((day, k) => ({ key: day, name: w.dayName(day), mark: w.dayShort(day), full: w.dayFull(day), now: k === at }));
    range = month ? w.monthName(...(parts(first).slice(0, 2) as [number, number])) : w.daysBetween(first, last);
  } else {
    const months: { key: string; from: Day; to: Day }[] = [];
    for (let [y, m] = parts(first); `${y}-${String(m).padStart(2, "0")}` <= last.slice(0, 7); m === 12 ? (y += 1, m = 1) : (m += 1)) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      const whole = addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`, -1);
      months.push({ key, from: `${key}-01` < first ? first : `${key}-01`, to: whole > last ? last : whole });
    }
    const crossYear = months[0]!.key.slice(0, 4) !== months.at(-1)!.key.slice(0, 4);
    const january = months.map((one) => crossYear && one.key.endsWith("-01"));
    bins = months.map((one, k) => {
      const [y, m] = parts(`${one.key}-01`);
      const whole = one.from.endsWith("-01") && one.to === addDays(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`, -1);
      const current = one.key === today.slice(0, 7);
      const name = whole || current ? w.monthName(y, m) : w.daysBetween(one.from, one.to);
      return { key: one.key, name, mark: january[k] ? w.yearName(y) : w.monthShort(m), full: name, now: false };
    });
    range = span === "year" || span === "lastYear" ? w.yearName(parts(first)[0]) : w.daysBetween(first, last);
  }
  const begun = (key: string): boolean => (step === "day" ? key <= today : step === "month" ? key <= today.slice(0, 7) : Number(key) <= now);
  const through = bins.filter((bin) => begun(bin.key)).length;
  const served = new Map(answer.bars.map((bar) => [barKey(bar.at, step), bar.total]));
  return { bins, through, range, totals: bins.map((bin) => served.get(bin.key) ?? 0) };
}

/** Lines past this many fold, after the one before it, into 其他, as the platform folds a span's lines. */
const SHOWN = 6;
/** 其他's part, never a sixth hue. */
export const OTHER = "s7";
/** The kinds by type, in the order of their colours: model s1, data sources s2, cx's computer s3, its storage s4, what it sends s5. */
const KIND_ORDER: readonly SpendKind[] = ["model", "source", "box_time", "box_storage", "box_egress"];
/** The name a kind is said by on the page. */
export const kindKey = (kind: SpendKind): StringKey => (kind === "box_time" ? "sw.computer" : kind === "box_storage" ? "sw.computerDisk" : kind === "box_egress" ? "sw.computerTraffic" : `sw.class.${kind}`);

/**
 * The parts each bar is drawn in. By plugin, each line the platform names apart is one, the most first, and the lines it folds are one
 * more, 其他; by type, each of `shown` in its own colour (model, data sources, cx's computer, its storage, what it sends) and kept where it spent
 * nothing, the most first; by model, each model, then the data sources together, cx's computer, its storage and what it sends, the most first,
 * past six five and 其他. `answer` is read by model for `model`, by maker otherwise.
 */
export function seriesOf(answer: SpanSpending, view: View, by: By, lineName: (line: number) => string, say: Say, shown: readonly SpendKind[] = KIND_ORDER, personName?: (person: string) => string | undefined): readonly Series[] {
  const keys = view.bins.map((bin) => bin.key);
  const bars = new Map(answer.bars.map((bar) => [barKey(bar.at, answer.step), bar]));
  const each = (part: (bar: SpanSpending["bars"][number]) => number): number[] => keys.map((key) => { const bar = bars.get(key); return bar === undefined ? 0 : part(bar); });
  const kindName = (kind: SpendKind): string => say(kindKey(kind));
  if (by === "kind") {
    return shown.map((kind) => ({ kind, name: kindName(kind), units: answer.kinds[kind], byBin: each((bar) => bar.kinds[kind]), cls: `s${KIND_ORDER.indexOf(kind) + 1}` }))
      .sort((a, b) => b.units - a.units);
  }
  const of = (line: number): number[] => each((bar) => bar.lines.filter((part) => part.line === line).reduce((sum, part) => sum + part.units, 0));
  const fold = (parts: readonly { readonly name: string; readonly units: number; readonly byBin: readonly number[]; readonly kind?: SpendKind; readonly line?: number }[], from: number | undefined): readonly Series[] => {
    const cut = from ?? parts.length;
    const own: Series[] = parts.slice(0, cut).map((part, at) => ({ ...part, cls: `s${at + 1}` }));
    const rest = parts.slice(cut).map(({ name, units, byBin }) => ({ name, units, byBin }));
    return rest.length === 0 ? own : [...own, { cls: OTHER, name: say("sw.other"), kind: "other", units: rest.reduce((sum, one) => sum + one.units, 0), byBin: keys.map((_, bin) => rest.reduce((sum, one) => sum + one.byBin[bin]!, 0)), rest }];
  };
  if (by === "plugin") return fold(answer.lines.map((line, at) => ({ name: lineName(at), units: line.units, kind: line.kind, line: at, byBin: of(at) })), answer.other?.from);
  if (by === "member") {
    // 按成员: each member's part of the span beside the computer's three kinds, which no member spent, the most first, as
    // 按模型 lays its models beside the other kinds. A person no member is now, removed within the span, is 前成员, all such as one.
    const perBin = (person: string): number[] => each((bar) => (bar.people ?? []).filter((one) => one.person === person).reduce((sum, one) => sum + one.units, 0));
    const named = new Map<string, { name: string; units: number; byBin: number[] }>();
    for (const one of answer.people ?? []) {
      if (one.person === undefined) continue;
      const name = personName?.(one.person), key = name === undefined ? "\u0000former" : one.person, byBin = perBin(one.person), held = named.get(key);
      named.set(key, held === undefined ? { name: name ?? say("sw.member.former"), units: one.units, byBin } : { ...held, units: held.units + one.units, byBin: held.byBin.map((units, bin) => units + byBin[bin]!) });
    }
    const computer = (["box_time", "box_storage", "box_egress"] as const).filter((kind) => shown.includes(kind)).map((kind) => ({ name: kindName(kind), kind, units: answer.kinds[kind], byBin: each((bar) => bar.kinds[kind]) }));
    // A model or source charge that names nobody, as one from before members were recorded, is 未知成员: the bar's spend that no member and
    // not the computer holds, so 按成员 adds up as every grouping does. One member's read holds none.
    const unknownBin = each((bar) => Math.max(0, bar.total - (bar.people ?? []).reduce((sum, one) => sum + (one.person === undefined ? 0 : one.units), 0) - bar.kinds.box_time - bar.kinds.box_storage - bar.kinds.box_egress));
    const unknown = { name: say("sw.member.unknown"), units: unknownBin.reduce((sum, units) => sum + units, 0), byBin: unknownBin };
    const parts = [...named.values(), ...computer, unknown].filter((one) => one.units > 0).sort((a, b) => b.units - a.units);
    return fold(parts, parts.length > SHOWN ? SHOWN - 1 : undefined);
  }
  const models = answer.lines.flatMap((line, at) => (line.kind === "model" ? [{ name: lineName(at), units: line.units, kind: line.kind, line: at, byBin: of(at) }] : []));
  const kinds = (["source", "box_time", "box_storage", "box_egress"] as const).map((kind) => ({ name: kindName(kind), kind, units: answer.kinds[kind], byBin: each((bar) => bar.kinds[kind]) }));
  const parts = [...models, ...kinds].filter((one) => one.units > 0).sort((a, b) => b.units - a.units);
  return fold(parts, parts.length > SHOWN ? SHOWN - 1 : undefined);
}

/**
 * The scale's step, as the chart's library (recharts) finds one for four steps over nothing to the tallest bar: the rough step raised to
 * a round one, a notch more while four do not hold the tallest. Dollars in, dollars out.
 */
export function stepOf(tallest: number, steps = 4): number {
  for (let raise = 0; raise < 20; raise++) {
    const rough = tallest / steps, digits = Math.floor(Math.log10(rough)) + 1, unit = 10 ** digits, scale = digits !== 1 ? 0.05 : 0.1;
    const step = Number(((Math.ceil(Number((rough / unit / scale).toPrecision(12))) + raise) * scale * unit).toPrecision(12));
    if (Math.ceil(Number((tallest / step).toPrecision(12))) <= steps) return step;
  }
  return tallest;
}
/** The places a step's marks are written to: none for a whole dollar, else two, or as many as the step needs past two. */
const placesOf = (step: number): number => { for (let d = 0; d <= 4; d++) if (Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-9) return d === 1 ? 2 : d; return 4; };
/** A span with nothing spent, or whose tallest bar is under a cent, is scaled from five cents: 0, the step and twice it. */
const EMPTY_STEP = 0.05;
/** Under this tallest bar, in dollars, a scale of four round steps would print marks no reader tells apart. */
const LEAST_SCALED = 0.01;
/** Every other bar is named on the axis and has its upright line, as the chart's model draws them. */
const EVERY = 2;
/** A word on the axis starts at least this far after the one before it ends. */
const CLEAR = 6;

export type ChartPorts = { readonly say: Say; readonly w: Writer; readonly unitsPerMinor: number; readonly step: Step };

/**
 * A bar for each of the span's minutes, hours, days or months, those still to come drawn empty, as OpenRouter draws its activity: the parts
 * touching, solid, a dashed grid, every other bar named. A bar under the pointer or the keyboard shows its card at the plot's top beside
 * it: its whole date, then each part that spent, the most first, and the total.
 */
export function drawChart(view: View, series: readonly Series[], ports: ChartPorts): HTMLElement {
  const { say, w } = ports;
  const n = view.bins.length;
  const dollars = (units: number): number => units / (ports.unitsPerMinor * 100);
  const tallest = dollars(Math.max(0, ...view.totals));
  const scaled = tallest >= LEAST_SCALED, marks = scaled ? 4 : 2, step = scaled ? stepOf(tallest, marks) : EMPTY_STEP, top = step * marks, places = scaled ? placesOf(step) : 2;
  const scale = Array.from({ length: marks + 1 }, (_, k) => `$${(step * k).toFixed(places)}`);
  const columns = { "grid-template-columns": `repeat(${n}, minmax(0, 1fr))` };
  const three = (units: number): string => `$${dollars(units).toFixed(3)}`;
  const label = (at: number): string => `${view.bins[at]!.now ? `${say("sw.today")}${w.comma}` : ""}${view.bins[at]!.name}${w.comma}${say("sw.total")} ${w.money(view.totals[at]!)}${series.filter((one) => one.byBin[at]! > 0).map((one) => `${w.comma}${one.name} ${w.money(one.byBin[at]!)}`).join("")}`;
  const days = view.bins.map((_, at) => {
    if (at >= view.through) return h("div", { class: "pc-day", "aria-hidden": "true" });
    const sum = view.totals[at]!;
    return h("div", { class: "pc-day", role: "img", tabindex: at + 1 === view.through ? "0" : "-1", "aria-label": label(at), "data-day": String(at + 1), "data-key": `day:${at + 1}` },
      sum > 0 && styled(h("span", { class: "pc-bar" }, ...series.filter((one) => one.byBin[at]! > 0).map((one) => styled(h("i", { class: `pc-seg ${one.cls}` }), { "flex-grow": String(one.byBin[at]) }))), { height: `${((dollars(sum) / top) * 100).toFixed(2)}%` }));
  });
  const lines = scale.map((_, k) => styled(h("i", { class: k === 0 ? "base" : "flat" }), { bottom: `${(k / marks) * 100}%` }));
  const uprights = view.bins.map((_, at) => (at % EVERY === 0 ? styled(h("i", { class: "up" }), { left: `${(((at + 0.5) / n) * 100).toFixed(3)}%` }) : undefined));
  const float = h("div", { class: "pc-float", "aria-hidden": "true", hidden: true });
  const plot = h("div", { class: "pc-plot", role: "group", "aria-label": `${say(`sw.bins.${ports.step}`)}${w.comma}${view.range}` },
    h("div", { class: "pc-grid", "aria-hidden": "true" }, ...lines, ...uprights), styled(h("div", { class: "pc-days" }, ...days), columns), float);
  const card = (at: number): readonly Child[] => {
    const on = series.filter((one) => one.byBin[at]! > 0).sort((a, b) => b.byBin[at]! - a.byBin[at]!);
    return [h("p", { class: "pc-pill" }, view.bins[at]!.full), on.length > 0 && h("div", { class: "pc-box" },
      ...on.map((one) => h("p", { class: "pc-row" }, h("i", { class: `pc-sw ${one.cls}` }), h("bdi", { class: "pc-n" }, one.name), h("span", { class: "pc-v" }, three(one.byBin[at]!)))),
      h("i", { class: "pc-rule" }), h("p", { class: "pc-row" }, h("span", { class: "pc-n" }, say("sw.total")), h("span", { class: "pc-v" }, three(view.totals[at]!))))];
  };
  // The card's top at the plot's top, beside the bar 2 px clear, on the right, else on the left, else at the plot's left edge over the
  // bars; kept `EDGE` inside the window's sides, and where the plot's top has scrolled up out of the pane, `EDGE` under the pane's top.
  const place = (day: HTMLElement): void => {
    const width = plot.clientWidth, wide = float.offsetWidth, left = day.offsetLeft, right = left + day.offsetWidth + 2, before = left - 2 - wide;
    const room = plot.closest("dialog[open]")?.getBoundingClientRect(), box = plot.getBoundingClientRect();
    const x = right + wide <= width ? right : Math.max(0, before);
    const most = room === undefined ? x : room.right - EDGE - box.left - wide, least = room === undefined ? x : room.left + EDGE - box.left;
    const pane = plot.closest(".sw-pane")?.getBoundingClientRect();
    styled(float, { left: `${Math.round(Math.max(least, Math.min(x, most)))}px`, top: `${Math.round(pane === undefined ? 0 : Math.max(0, pane.top + EDGE - box.top))}px` });
  };
  const away = (event: PointerEvent): void => { if (!plot.contains(event.target as Node)) hide(); };
  const show = (at: number): void => {
    const day = days[at];
    if (day?.dataset["day"] === undefined) return;
    for (const one of days) one.classList.toggle("at", one === day);
    float.replaceChildren(...card(at).filter((one): one is Node => one !== false && one !== undefined));
    float.hidden = false;
    place(day);
    window.addEventListener("pointerdown", away, true);
  };
  function hide(): void { float.hidden = true; for (const one of days) one.classList.remove("at"); window.removeEventListener("pointerdown", away, true); }
  const atOf = (target: EventTarget | null): number | undefined => { const day = (target as Element | null)?.closest?.<HTMLElement>("[data-day]"); return day === null || day === undefined ? undefined : Number(day.dataset["day"]) - 1; };
  plot.addEventListener("pointermove", (event) => { const at = atOf(event.target); if (at === undefined) { if (event.pointerType !== "touch") hide(); } else show(at); });
  plot.addEventListener("pointerdown", (event) => { const at = atOf(event.target); if (at !== undefined) show(at); });
  plot.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") hide(); });
  plot.addEventListener("focusin", (event) => { const at = atOf(event.target); if (at !== undefined) show(at); });
  plot.addEventListener("focusout", () => hide());
  plot.addEventListener("keydown", (event) => {
    const at = atOf(event.target);
    if (at === undefined) return;
    // One Escape closes one thing: the card that shows goes and the window stays; with no card, Escape goes on to the window.
    if (event.key === "Escape") { if (!float.hidden && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); event.stopPropagation(); hide(); } return; }
    const to = ({ ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: view.through - 1 } as Readonly<Record<string, number>>)[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = Math.min(view.through - 1, Math.max(0, to));
    for (const one of days) if (one.dataset["day"] !== undefined) one.tabIndex = Number(one.dataset["day"]) === next + 1 ? 0 : -1;
    days[next]!.focus();
  });
  // Today is named whichever bar it falls on, so the right-most bar never reads as the named day before it.
  const axis = view.bins.map((bin, at) => h("span", { class: bin.now ? "now" : undefined }, at % EVERY === 0 || bin.now ? bin.mark : ""));
  const xaxis = styled(h("div", { class: "sw-xaxis pc-x", "aria-hidden": "true" }, ...axis), columns);
  // A word that would run past the axis's right end, as the last bar's centred under it can, is set back to end there, so it stays in its
  // card; then a word that would come within `CLEAR` of the one before it is left out at this width, today's kept over its neighbour.
  const thin = (): void => {
    if (!xaxis.isConnected) return;
    const end = xaxis.getBoundingClientRect().right;
    const kept: { readonly one: HTMLElement; readonly right: number }[] = [];
    for (const one of axis) {
      one.style.visibility = "";
      one.style.removeProperty("translate");
      if (one.textContent === "") continue;
      const range = document.createRange();
      range.selectNodeContents(one);
      const read = range.getBoundingClientRect(), back = Math.min(0, end - read.right), last = kept.at(-1);
      if (back < 0) one.style.setProperty("translate", `${back}px 0`);
      const at = { left: read.left + back, right: read.right + back };
      if (last === undefined || at.left >= last.right + CLEAR) kept.push({ one, right: at.right });
      else if (one.classList.contains("now")) { last.one.style.visibility = "hidden"; kept.splice(-1, 1, { one, right: at.right }); }
      else one.style.visibility = "hidden";
    }
  };
  if (typeof ResizeObserver === "function") new ResizeObserver(thin).observe(xaxis);
  void document.fonts?.ready.then(thin);
  const widest = scale.reduce((a, b) => (b.length > a.length ? b : a), "");
  return h("div", { class: "pc-chart" },
    h("div", { class: "pc-y", "aria-hidden": "true" }, h("span", { class: "pc-room" }, widest), ...scale.map((words, k) => styled(h("span", {}, words), { bottom: `${(k / marks) * 100}%` }))),
    plot, xaxis);
}

/** A head's name in pieces: a Latin word a line could break at its hyphen or slash, a model's id among them, is held whole. */
const headWords = (name: string): readonly Child[] => name.split(/(\s+)/).filter((one) => one !== "").map((one) => (/^[\x21-\x7e]*[-/][\x21-\x7e]*$/.test(one) ? h("span", { class: "u-word" }, one) : one));

/** The chart as a table: a row for each part of the span that has begun, its time, each part's amount and the total; a part with nothing quiet. */
export function drawTable(view: View, series: readonly Series[], ports: ChartPorts): HTMLElement {
  const { say, w } = ports;
  const daily = ports.step === "day" || ports.step === "month";
  const cell = (units: number): HTMLElement => h("td", { class: units > 0 ? undefined : "zero" }, w.money(units));
  return h("div", { class: "u-table-wrap", tabindex: "0", role: "region", "aria-label": say("sw.table"), "data-key": "table" }, h("table", { class: "u-table" },
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, say(daily ? "inv.date" : "sw.time")), ...series.map((one) => h("th", { scope: "col" }, ...headWords(one.name))), h("th", { scope: "col" }, say("sw.total")))),
    h("tbody", {}, ...view.bins.slice(0, view.through).map((bin, at) => h("tr", { class: bin.now ? "now" : undefined },
      h("th", { scope: "row" }, daily ? bin.name : bin.mark), ...series.map((one) => cell(one.byBin[at]!)), cell(view.totals[at]!))))));
}

/** Sizes the page works out are set through the style object: the page's policy refuses a `style` attribute. */
export function styled<T extends HTMLElement>(element: T, properties: Readonly<Record<string, string>>): T {
  for (const [name, value] of Object.entries(properties)) element.style.setProperty(name, value);
  return element;
}

export const icon = (path: string | readonly string[], cls = "icon"): SVGElement => svg("svg", { class: cls, viewBox: "0 0 16 16", "aria-hidden": "true" }, ...[path].flat().map((d) => svg("path", { d })));
export const CROSS = "M4 4l8 8M12 4l-8 8";
const LEFT = "M10 4L6 8l4 4", RIGHT = "M6 4l4 4-4 4";
const TICK = "M3.5 8.5l3 3 6-7";

/** The span 用量 shows: one of its four, or days picked on the month. */
export type Shown = UsagePageSpan | DayRange;
/** The key a span's name is said by on this page: its own last seven days, whose words differ from the computer page's. */
export const spanKey = (span: UsagePageSpan): StringKey => (span === "d7" ? "sw.span.last7" : `sw.span.${span}`);
const usable = (day: Day, earliest: Day, today: Day): boolean => day >= earliest && day <= today;
/** The first day of a month, its count from a year's January carried over into the years either side. */
const monthOf = (y: number, m: number): Day => new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
const lastOfMonth = (first: Day): Day => { const [y, m] = parts(first); return addDays(monthOf(y, m + 1), -1); };

export type RangePorts = {
  readonly say: Say; readonly w: Writer;
  /** The span held, its words on the button, and the days it covers, drawn on the month until days are picked. */
  readonly held: Shown; readonly words: string; readonly band: readonly [Day, Day];
  readonly today: Day;
  readonly pick: (span: Shown) => void;
};

/**
 * The span's control, as Claude Console's Range: a button with the span's words and a chevron, opening the four spans on the left and the
 * month on the right, Apply under both. A press on a day picks it alone, the next press the other end, a third starts again; Apply takes
 * the days picked, and is off until one is. The month reaches back to 1 January of last year and no further than today.
 */
export function rangeMenu(ports: RangePorts): HTMLElement {
  const { say, w, today } = ports;
  const earliest = `${Number(today.slice(0, 4)) - 1}-01-01`;
  const opener = h("button", { type: "button", class: "f-select", "aria-label": `${ports.words}${w.comma}${say("sw.spanName")}`, "data-key": "span" }, h("span", { class: "sw-menu-words" }, ports.words), chevron());
  const preset = (span: UsagePageSpan): HTMLElement => h("button", { type: "button", class: "f-menu-row", role: "option", tabindex: "-1", "aria-selected": String(span === ports.held), "data-value": span, onclick: () => ports.pick(span) },
    h("span", { class: "f-words" }, say(spanKey(span))), icon(TICK, "icon f-tick"));
  const presets = h("div", { class: "f-list u-presets", role: "listbox", "aria-label": say("sw.spanName") }, ...USAGE_PAGE_SPANS.map(preset));
  let picked: readonly Day[] = [];
  let focusDay: Day | undefined;
  const band = (): readonly [Day, Day] => (picked.length > 0 ? [picked[0]!, picked.at(-1)!] : ports.band);
  let [vy, vm] = parts(band()[1]);
  const cal = h("div", { class: "u-cal" });
  const apply = h("button", { type: "button", class: "f-btn primary", "data-key": "apply", disabled: true, onclick: () => { if (picked.length > 0) { menuOf.close(true); ports.pick({ from: picked[0]!, to: picked.at(-1)! }); } } }, say("sw.apply"));
  const pickDay = (day: Day): void => { picked = picked.length === 1 ? [...new Set([picked[0]!, day])].sort() : [day]; focusDay = day; paint("day"); };
  const turn = (k: number, which: "prev" | "next"): void => { [vy, vm] = parts(monthOf(vy, vm + k)); focusDay = undefined; paint(which); };
  const keys = (event: KeyboardEvent): void => {
    const cell = (event.target as Element).closest<HTMLElement>(".u-day");
    if (cell === null) return;
    const day = cell.dataset["day"]!, [y, m, d] = parts(day), weekday = new Date(`${day}T00:00Z`).getUTCDay();
    if ((event.key === "Enter" || event.key === " ") && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); event.stopPropagation(); pickDay(day); return; }
    const monthOn = (k: number): Day => { const first = monthOf(y, m + k), last = lastOfMonth(first); return `${first.slice(0, 8)}${String(Math.min(d, parts(last)[2])).padStart(2, "0")}`; };
    const to = ({ ArrowLeft: addDays(day, -1), ArrowRight: addDays(day, 1), ArrowUp: addDays(day, -7), ArrowDown: addDays(day, 7), Home: addDays(day, -weekday), End: addDays(day, 6 - weekday), PageUp: monthOn(-1), PageDown: monthOn(1) } as Readonly<Record<string, Day>>)[event.key];
    if (to === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    focusDay = to < earliest ? earliest : to > today ? today : to;
    [vy, vm] = parts(focusDay);
    paint("day");
  };
  const paint = (keep?: "day" | "prev" | "next"): void => {
    const first = monthOf(vy, vm), count = parts(lastOfMonth(first))[2], lead = new Date(`${first}T00:00Z`).getUTCDay(), month = first.slice(0, 7);
    const [a, b] = band();
    const at = [focusDay, picked.at(-1), b, a, today].find((day) => day !== undefined && day.slice(0, 7) === month && usable(day, earliest, today)) ?? first;
    // The month's keys say their words under them, the menu's own place: over them, in one column, stands the last span.
    const go = (k: number, which: "prev" | "next", words: string, path: string, off: boolean): HTMLElement =>
      tip(h("button", { type: "button", class: "f-icon", "aria-label": words, "data-go": which, disabled: off, onclick: () => turn(k, which) }, icon(path)), words, { at: "below" });
    const cells: HTMLElement[] = [...Array.from({ length: lead }, () => h("td", { class: "u-blank" })), ...Array.from({ length: count }, (_, k) => {
      const day = `${month}-${String(k + 1).padStart(2, "0")}`, on = usable(day, earliest, today), end = day === a || day === b, inside = day > a && day < b;
      return h("td", { class: `u-day${end ? " end" : inside ? " in" : ""}`, "data-day": day, tabindex: on ? (day === at ? "0" : "-1") : undefined, "aria-label": w.dayFull(day),
        "aria-selected": String(end || inside), "aria-disabled": on ? undefined : "true", onclick: on ? () => pickDay(day) : undefined }, String(k + 1));
    })];
    while (cells.length % 7 !== 0) cells.push(h("td", { class: "u-blank" }));
    const weeks = Array.from({ length: cells.length / 7 }, (_, k) => h("tr", {}, ...cells.slice(k * 7, k * 7 + 7)));
    const names = w.language === "zh" ? ["日", "一", "二", "三", "四", "五", "六"] : ["S", "M", "T", "W", "T", "F", "S"];
    const grid = h("table", { class: "u-cal-grid", role: "grid", "aria-label": `${say("sw.spanName")}${w.comma}${w.monthName(...(parts(first).slice(0, 2) as [number, number]))}` },
      h("thead", {}, h("tr", {}, ...names.map((one) => h("th", { scope: "col" }, one)))), h("tbody", {}, ...weeks));
    grid.addEventListener("keydown", keys);
    cal.replaceChildren(h("div", { class: "u-cal-head" }, go(-1, "prev", say("sw.prevMonth"), LEFT, first <= earliest), h("span", { class: "u-cal-month" }, w.monthName(...(parts(first).slice(0, 2) as [number, number]))),
      go(1, "next", say("sw.nextMonth"), RIGHT, month >= today.slice(0, 7))), grid);
    apply.disabled = picked.length === 0;
    if (keep === "day") cal.querySelector<HTMLElement>(".u-day[tabindex='0']")?.focus();
    else if (keep !== undefined) (cal.querySelector<HTMLElement>(`[data-go=${keep}]:not(:disabled)`) ?? cal.querySelector<HTMLElement>(".u-day[tabindex='0']"))?.focus();
  };
  paint();
  const body = h("div", { class: "u-range-body" }, presets, cal), foot = h("div", { class: "u-range-foot" }, apply);
  const list = h("div", { class: "f-menu u-range", role: "dialog", "aria-label": say("sw.spanName") }, body, foot);
  // As Claude's Range is a dialog, Tab goes round its parts, the span held, the month's keys, its day and Apply, until Escape or a choice.
  const round = (event: KeyboardEvent): void => {
    if (event.key !== "Tab") return;
    event.preventDefault();
    event.stopPropagation();
    const rows = [...presets.querySelectorAll<HTMLElement>(".f-menu-row")];
    const row = rows.find((one) => one === document.activeElement) ?? rows.find((one) => one.getAttribute("aria-selected") === "true") ?? rows[0]!;
    const stops = [row, ...list.querySelectorAll<HTMLElement>(".u-cal-head .f-icon:not(:disabled), .u-day[tabindex='0'], .u-range-foot .f-btn:not(:disabled)")];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
  };
  body.addEventListener("keydown", round);
  foot.addEventListener("keydown", round);
  const menuOf = menu(opener, list, { end: true });
  opener.setAttribute("aria-haspopup", "dialog");
  return h("span", { class: "sw-span-menu" }, opener, list);
}
