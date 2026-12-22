// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { hideTip } from "./forms.js";
import { writer } from "./settings-words.js";
import { drawChart, drawTable, rangeMenu, type Series, type Shown, type View } from "./spend-chart.js";
import { text, type StringKey } from "./strings.js";

const say = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("zh", key, values);
afterEach(() => { hideTip(); document.body.replaceChildren(); });
const w = writer({ language: "zh", say, money: { currency: "USD", unitsPerMinor: 10_000 }, year: 2026 });
const ports = { say, w, unitsPerMinor: 10_000, step: "day" as const };
const view: View = {
  bins: [{ key: "2026-09-27", name: "9 月 27 日", mark: "9 月 27 日", full: "2026 年 9 月 27 日", now: false }, { key: "2026-09-28", name: "9 月 28 日", mark: "9 月 28 日", full: "2026 年 9 月 28 日", now: true }],
  through: 2, range: "", totals: [10_000, 30_000],
};
const series: readonly Series[] = [{ cls: "s1", name: "Claude", units: 25_000, byBin: [10_000, 15_000] }, { cls: "s2", name: "Keepa", units: 15_000, byBin: [0, 15_000] }];

describe("a span's chart by the keyboard", () => {
  it("moves with ArrowLeft to the bar before, which takes the one tab stop", () => {
    const chart = drawChart(view, series, ports);
    document.body.append(chart);
    const bar = (day: number): HTMLElement => chart.querySelector<HTMLElement>(`[data-day='${day}']`)!;
    expect([bar(1).tabIndex, bar(2).tabIndex]).toEqual([-1, 0]);
    bar(2).focus();
    bar(2).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }));
    expect([document.activeElement === bar(1), bar(1).tabIndex, bar(2).tabIndex]).toEqual([true, 0, -1]);
  });
});

describe("a span's axis", () => {
  it("names every other bar, and today's whichever bar it falls on", () => {
    const day = (n: number, now = false) => ({ key: `2026-09-${n}`, name: `9 月 ${n} 日`, mark: `9 月 ${n} 日`, full: `2026 年 9 月 ${n} 日`, now });
    const odd: View = { bins: [day(25), day(26), day(27), day(28, true)], through: 4, range: "", totals: [0, 0, 0, 10_000] };
    const chart = drawChart(odd, series.map((one) => ({ ...one, byBin: [0, 0, 0, one.byBin[1]!] })), ports);
    expect([...chart.querySelectorAll(".pc-x > span")].map((one) => [one.textContent, one.className])).toEqual([["9 月 25 日", ""], ["", ""], ["9 月 27 日", ""], ["9 月 28 日", "now"]]);
  });
});

describe("a bar's card", () => {
  it("shows the bar's whole date, each part that spent, the most first, to three places, and the total; Escape takes it away and goes no further", () => {
    const chart = drawChart(view, series, ports);
    document.body.append(chart);
    const bar = chart.querySelector<HTMLElement>("[data-day='2']")!;
    bar.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", bubbles: true }));
    const card = chart.querySelector<HTMLElement>(".pc-float")!;
    expect([card.hidden, card.querySelector(".pc-pill")?.textContent, [...card.querySelectorAll(".pc-row")].map((row) => row.textContent), bar.classList.contains("at")])
      .toEqual([false, "2026 年 9 月 28 日", ["Claude$0.015", "Keepa$0.015", "合计$0.030"], true]);
    let reached = false;
    document.body.addEventListener("keydown", () => { reached = true; });
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect([card.hidden, reached]).toEqual([true, false]);
  });

  it("names each bar for a screen reader by its day, its total and its parts, and scales in four steps from the tallest", () => {
    const chart = drawChart(view, series, ports);
    expect(chart.querySelector("[data-day='2']")?.getAttribute("aria-label")).toBe("今天，9 月 28 日，合计 $0.03，Claude $0.02，Keepa $0.02");
    expect([...chart.querySelectorAll(".pc-y > span:not(.pc-room)")].map((one) => one.textContent)).toEqual(["$0.0000", "$0.0075", "$0.0150", "$0.0225", "$0.0300"]);
  });

  it("scales a span with nothing spent from five cents", () => {
    const chart = drawChart({ ...view, totals: [0, 0] }, [], ports);
    expect([...chart.querySelectorAll(".pc-y > span:not(.pc-room)")].map((one) => one.textContent)).toEqual(["$0.00", "$0.05", "$0.10"]);
  });

  it("scales a span whose tallest bar is under a cent from five cents, its bar standing near the floor, and one of a cent in four steps", () => {
    const scaleOf = (tallest: number): readonly (string | null)[] => {
      const chart = drawChart({ ...view, totals: [0, tallest] }, [{ cls: "s1", name: "Claude", units: tallest, byBin: [0, tallest] }], ports);
      return [...chart.querySelectorAll(".pc-y > span:not(.pc-room)")].map((one) => one.textContent);
    };
    const under = drawChart({ ...view, totals: [0, 9_999] }, [{ cls: "s1", name: "Claude", units: 9_999, byBin: [0, 9_999] }], ports);
    expect([scaleOf(2), scaleOf(9_999), under.querySelector<HTMLElement>(".pc-bar")?.style.height, scaleOf(10_000)])
      .toEqual([["$0.00", "$0.05", "$0.10"], ["$0.00", "$0.05", "$0.10"], "10.00%", ["$0.0000", "$0.0025", "$0.0050", "$0.0075", "$0.0100"]]);
  });
});

describe("the chart's table", () => {
  it("has a row for each day begun, its date, each part's amount, a part with nothing quiet, and the total", () => {
    const table = drawTable({ ...view, through: 1 }, series, ports);
    expect([...table.querySelectorAll("thead th")].map((one) => one.textContent)).toEqual(["日期", "Claude", "Keepa", "合计"]);
    expect([...table.querySelectorAll("tbody tr")].map((row) => [...row.children].map((one) => one.textContent))).toEqual([["9 月 27 日", "$0.01", "$0.00", "$0.01"]]);
    expect(table.querySelector("td.zero")?.textContent).toBe("$0.00");
    expect(drawTable(view, series, { ...ports, step: "hour" }).querySelector("thead th")?.textContent).toBe("时间");
  });
});

describe("the span's menu", () => {
  const open = (held: Shown = "d30"): { readonly picked: Shown[]; readonly menu: HTMLElement; readonly opener: HTMLElement } => {
    const picked: Shown[] = [];
    const menu = rangeMenu({ say, w, held, words: say("sw.span.d30"), band: ["2026-08-30", "2026-09-28"], today: "2026-09-28", pick: (span) => picked.push(span) });
    document.body.append(menu);
    const opener = menu.querySelector<HTMLElement>("[data-key='span']")!;
    opener.click();
    return { picked, menu, opener };
  };

  it("offers the four spans, 最近 30 天 held and ticked, and takes one", () => {
    const { picked, menu, opener } = open();
    const rows = [...menu.querySelectorAll<HTMLElement>(".u-presets [role=option]")];
    expect([opener.getAttribute("aria-haspopup"), opener.getAttribute("aria-label"), rows.map((row) => row.textContent), rows.map((row) => row.getAttribute("aria-selected")), document.activeElement === rows[2]])
      .toEqual(["dialog", "最近 30 天，时间范围", ["本月", "最近 7 天", "最近 30 天", "上月"], ["false", "false", "true", "false"], true]);
    rows[0]!.click();
    expect([picked, menu.querySelector<HTMLElement>(".u-range")!.hidden]).toEqual([["month"], true]);
  });

  it("draws the held span's days on its month, and takes two days pressed, in order, by Apply, which is off until a day is pressed", () => {
    const { picked, menu } = open();
    const apply = menu.querySelector<HTMLButtonElement>("[data-key='apply']")!;
    const day = (on: string): HTMLElement => menu.querySelector<HTMLElement>(`[data-day='${on}']`)!;
    expect([menu.querySelector(".u-cal-month")?.textContent?.replace(/\s/gu, " "), day("2026-09-01").className, day("2026-09-28").className, apply.disabled, day("2026-09-29").getAttribute("aria-disabled")])
      .toEqual(["2026 年 9 月", "u-day in", "u-day end", true, "true"]);
    day("2026-09-20").click();
    day("2026-09-10").click();
    expect([day("2026-09-10").className, day("2026-09-15").className, day("2026-09-20").className, apply.disabled]).toEqual(["u-day end", "u-day in", "u-day end", false]);
    apply.click();
    expect([picked, menu.querySelector<HTMLElement>(".u-range")!.hidden]).toEqual([[{ from: "2026-09-10", to: "2026-09-20" }], true]);
  });

  it("turns back a month, not past today's, and picks a day by the keys", () => {
    const { picked, menu } = open();
    const next = menu.querySelector<HTMLButtonElement>("[data-go='next']")!;
    expect(next.disabled).toBe(true);
    menu.querySelector<HTMLElement>("[data-go='prev']")!.click();
    expect(menu.querySelector(".u-cal-month")?.textContent?.replace(/\s/gu, " ")).toBe("2026 年 8 月");
    const focused = menu.querySelector<HTMLElement>(".u-day[tabindex='0']")!;
    focused.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    const moved = document.activeElement as HTMLElement;
    moved.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    menu.querySelector<HTMLElement>("[data-key='apply']")!.click();
    expect(picked).toEqual([{ from: moved.dataset["day"], to: moved.dataset["day"] }]);
  });
});
