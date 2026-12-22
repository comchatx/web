import { describe, expect, it } from "vitest";
import { iconName, PageCounts } from "./board-counts.js";
import { text } from "./strings.js";

describe("the numbers pages give the board's icon", () => {
  it("takes each tab's number and words from the board's first part, writes a page's change back, a zero as none, and draws one the platform refuses", async () => {
    const kept: [string, number, string | undefined][] = [];
    const counts = new PageCounts(async (tab, n, words) => { kept.push([tab, n, words]); });
    counts.take({ 待办: { n: 6, words: "6 条待处理" }, 补货: { n: 2 } });
    expect(counts.all(["补货", "待办", "Notes"])).toEqual([{ tab: "补货", n: 2 }, { tab: "待办", n: 6, words: "6 条待处理" }]);
    // A page giving the number already kept writes nothing; a change, a new number and a zero each write once.
    expect([counts.set("待办", 6, "6 条待处理"), counts.set("待办", 5, "5 条待处理"), counts.set("Notes", 1, undefined), counts.set("补货", 0, undefined), counts.set("Restock", 0, undefined)]).toEqual([false, true, true, true, false]);
    expect(kept).toEqual([["待办", 5, "5 条待处理"], ["Notes", 1, undefined], ["补货", 0, undefined]]);
    // A tab whose page went takes its number off the icon, and writes nothing: the platform answers no number for a tab with no page.
    expect([counts.only(new Set(["待办", "Notes"])), counts.only(new Set(["待办"]))]).toEqual([false, true]);
    expect([counts.all(["待办", "Notes"]), kept.length]).toEqual([[{ tab: "待办", n: 5, words: "5 条待处理" }], 3]);
    // The next first part's numbers stand in place of those held.
    counts.take({});
    expect(counts.of("待办")).toBeUndefined();
    const refusing = new PageCounts(async () => { throw new Error("kept_unavailable"); });
    expect([refusing.set("a", 1, undefined), refusing.of("a")?.n]).toEqual([true, 1]);
    const none = new PageCounts(undefined);
    expect([none.set("a", 2, undefined), none.of("a")?.n]).toEqual([true, 2]);
    await Promise.resolve();
  });

  it("names the icon as built with no page's number, else by the pages' words, else 看板，有新内容", () => {
    for (const lang of ["zh", "en"] as const) {
      const say = (key: "board.board" | "board.boardPending" | "frame.boardNew", values?: Readonly<Record<string, number>>): string => text(lang, key, values);
      const comma = lang === "zh" ? "，" : ", ";
      expect([iconName(0, [], say, comma), iconName(3, [], say, comma)]).toEqual([text(lang, "board.board"), text(lang, "board.boardPending", { n: 3 })]);
      expect(iconName(0, [{ n: 6, words: "6 条待处理" }, { n: 2 }, { n: 1, words: "1 个补货" }], say, comma)).toBe([text(lang, "board.board"), "6 条待处理", "1 个补货"].join(comma));
      expect([iconName(0, [{ n: 2 }], say, comma), iconName(3, [{ n: 2 }], say, comma), iconName(3, [{ n: 2, words: "2 个" }], say, comma)]).toEqual([text(lang, "frame.boardNew"), text(lang, "board.boardPending", { n: 3 }), [text(lang, "board.boardPending", { n: 3 }), "2 个"].join(comma)]);
    }
    expect(text("zh", "frame.boardNew")).toBe("看板，有新内容");
  });
});
