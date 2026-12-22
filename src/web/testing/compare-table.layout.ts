import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { browser } from "./browser.js";

// The pricing page's compare table as built, in both languages, laid out by Chrome from its own files at a phone's 320 and 390, a tablet's
// 740, the widths from 768 where the English cells and keys once ran past their columns (768, 820, 957, 958, 1,062) and a desktop's
// 1,280, in both themes. Four plan columns: each cell stands under its plan's head, and no text and no box runs past its column, the
// table or the window. Below 768 a feature's name takes a line of its own above its four cells, whose words are 12 px. At every width a
// held phrase goes to the next line whole, and a phrase or a word breaks only where its column is narrower than it, a phrase between its
// words; no character stands alone on a line where nothing had to break, in a cell or a head. From 768 the four heads' names stand
// level at the head's top and the three keys level under the tallest plan's name, one line or two.
const PAGES = [["site/pricing/index.html", "zh"], ["site/en/pricing/index.html", "en"]] as const;
const HEADS = { zh: ["通用 AI 助手", "Pro", "组织", "Enterprise"], en: ["General AI assistants", "Pro", "Organisation", "Enterprise"] } as const;

// What is wider than its column on a phone, and so breaks: in English at 390 four held phrases, between their words; at 320 those and
// more, and ComChatX's, the one word wider than its column. Chinese holds every phrase whole at both, and at 740 nothing breaks.
// From 768 in English a cell is wider than a phone's, its words 14 px, and fewer phrases break as the window widens, between their
// words and never inside one; from 1,062 none does. Chinese breaks none from 768.
const WIDTHS = [320, 390, 740, 768, 820, 957, 958, 1062, 1280] as const;
const BROKEN: Record<"zh" | "en", Partial<Record<(typeof WIDTHS)[number], readonly string[]>>> = {
  zh: {},
  en: {
    390: ["data providers", "data providers", "data providers", "third-party tool", "fixed allowance", "remove at renewal"],
    320: ["data providers", "data providers", "data providers", "third-party tool", "for everyone", "security rules", "the provider", "fixed allowance", "remove at renewal", "ComChatX's", "ComChatX's", "own servers"],
    768: ["data providers", "data providers", "data providers", "third-party tool", "for everyone", "security rules", "the provider", "fixed allowance", "remove at renewal", "own servers"],
    820: ["data providers", "data providers", "data providers", "third-party tool", "security rules", "fixed allowance", "remove at renewal"],
    957: ["remove at renewal"],
    958: ["remove at renewal"],
  },
};

let chrome: Awaited<ReturnType<typeof browser>>;
beforeAll(async () => { chrome = await browser(); });
afterAll(async () => { await chrome.close(); });

/** The table as drawn: its heads, its rows' cells, each cell's centre off its head's, and every piece past its box or turned inside. */
const READ = `(() => {
  const table = document.querySelector("[data-compare]"), area = table.getBoundingClientRect();
  const heads = [...table.querySelectorAll(".compare-plan")];
  const centre = (box) => (box.left + box.right) / 2;
  const centres = heads.map((head) => centre(head.getBoundingClientRect()));
  const rows = [...table.querySelectorAll(".compare-row")];
  const out = [], off = [];
  const past = (one, box, what) => {
    // What a seller sees: a cell's words for a screen reader and a note's closed tip aside.
    for (const piece of one.querySelectorAll("*")) {
      const at = piece.getBoundingClientRect();
      if (at.width === 0 || piece.closest(".visually-hidden, [role='tooltip']")) continue;
      if (at.left < box.left - 1 || at.right > box.right + 1) out.push(what + ": " + (piece.textContent ?? "").trim().slice(0, 30) + " past its column");
    }
    // The words themselves, line by line, which may stand past their own box but not past the column.
    const walker = document.createTreeWalker(one, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim() || node.parentElement.closest(".visually-hidden, [role='tooltip']")) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      for (const at of range.getClientRects()) if (at.width > 0 && (at.left < box.left - 1 || at.right > box.right + 1)) out.push(what + ": the words " + node.data.trim().slice(0, 30) + " past its column");
    }
  };
  heads.forEach((head) => past(head, head.getBoundingClientRect(), "head " + head.querySelector("b").textContent));
  for (const row of rows) {
    const cells = [...row.querySelectorAll(":scope > .compare-cell")];
    const name = row.firstElementChild.textContent.trim().slice(0, 20);
    cells.forEach((cell, i) => {
      const box = cell.getBoundingClientRect();
      if (Math.abs(centre(box) - centres[i]) > 1) off.push(name + " " + i);
      past(cell, box, name + " " + i);
    });
    const box = row.getBoundingClientRect();
    if (box.left < area.left - 1 || box.right > area.right + 1) out.push(name + ": row past the table");
  }
  // Each line of a cell's words, by the top of the characters on it.
  const linesOf = (chip) => {
    const chars = [];
    const walker = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) for (let i = 0; i < node.length; i++) {
      const range = document.createRange(); range.setStart(node, i); range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (rect && node.data[i].trim()) chars.push({ node, i, top: Math.round(rect.top) });
    }
    return chars;
  };
  // A phrase held whole, or a word, broken across lines, with its width and the room its column gives; a character alone on a
  // line, in a cell where nothing had to break.
  const broken = [], alone = [];
  for (const chip of table.querySelectorAll(".compare-cell .chip")) {
    const chars = linesOf(chip);
    const style = getComputedStyle(chip);
    const room = chip.parentElement.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const wide = (words) => {
      const probe = document.createElement("span");
      probe.style.cssText = "position: absolute; white-space: nowrap";
      probe.textContent = words;
      chip.append(probe);
      const width = probe.getBoundingClientRect().width;
      probe.remove();
      return width;
    };
    const pieces = [...chip.querySelectorAll(".nowrap")].map((held) => ({ words: held.textContent, marks: linesOf(held) }));
    const walker = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      for (const match of node.data.matchAll(/[\x21-\x7e\u2019]{2,}/g))
        pieces.push({ words: match[0], marks: chars.filter((one) => one.node === node && one.i >= match.index && one.i < match.index + match[0].length) });
    let forced = false;
    for (const { words, marks } of pieces) {
      if (new Set(marks.map((one) => one.top)).size < 2) continue;
      const width = wide(words);
      broken.push({ piece: words, width: Math.round(width * 10) / 10, room: Math.round(room * 10) / 10, forced: width > room });
      if (width > room) forced = true;
    }
    if (!forced) for (const top of new Set(chars.map((one) => one.top))) if (chars.filter((one) => one.top === top).length === 1) alone.push(chip.textContent.trim());
  }
  // A head's name, read the same way: no character alone on a line of it.
  for (const name of table.querySelectorAll(".compare-plan b")) {
    const chars = linesOf(name).filter((one) => one.node.data[one.i] !== "\u00ad");
    for (const top of new Set(chars.map((one) => one.top))) if (chars.filter((one) => one.top === top).length === 1) alone.push("head " + name.textContent.replaceAll("\u00ad", ""));
  }
  const tops = (selector) => new Set([...table.querySelectorAll(selector)].filter((one) => one.getBoundingClientRect().width > 0).map((one) => Math.round(one.getBoundingClientRect().top))).size;
  const keys = [...table.querySelectorAll(".compare-plan .btn")].filter((one) => one.getBoundingClientRect().width > 0);
  const level = { names: tops(".compare-plan b"), keys: tops(".compare-plan .btn"), under: Math.round(Math.min(...keys.map((key) => key.getBoundingClientRect().top)) - Math.max(...keys.map((key) => key.parentElement.querySelector("b").getBoundingClientRect().bottom))), keyLines: keys.map((key) => Math.round(key.getBoundingClientRect().height)) };
  const split = [...table.querySelectorAll(".nowrap")].filter((one) => {
    const range = document.createRange(); range.selectNodeContents(one);
    return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1;
  }).map((one) => one.textContent);
  const nameAbove = rows.every((row) => row.firstElementChild.getBoundingClientRect().bottom <= row.querySelector(".compare-cell").getBoundingClientRect().top + 1);
  return { heads: heads.map((head) => head.querySelector("b").textContent.replaceAll("\\u00ad", "")), cells: [...new Set(rows.map((row) => row.querySelectorAll(":scope > .compare-cell").length))],
    rows: rows.length, off, split, broken, alone, out, nameAbove, level, sizes: [...new Set([...table.querySelectorAll(".compare-cell .chip")].map((chip) => getComputedStyle(chip).fontSize))], wide: document.documentElement.scrollWidth > innerWidth || area.right > innerWidth };
})()`;

for (const [path, language] of PAGES) for (const theme of ["light", "dark"] as const) {
  it(`draws the compare table's four plan columns on ${path}, ${theme}, whole at 320, 390, 740, 768, 820, 957, 958, 1,062 and 1,280 px`, async () => {
    for (const width of WIDTHS) {
      await chrome.open(join(process.cwd(), path), width, 900);
      await chrome.evaluate(`(document.documentElement.dataset.theme = ${JSON.stringify(theme)}, document.querySelector("#compare").scrollIntoView(), true)`);
      await new Promise((done) => setTimeout(done, 150));
      const seen = await chrome.evaluate<{ heads: string[]; cells: number[]; rows: number; off: string[]; split: string[]; out: string[]; nameAbove: boolean; sizes: string[]; broken: { piece: string; width: number; room: number; forced: boolean }[]; alone: string[]; wide: boolean; level: { names: number; keys: number; under: number; keyLines: number[] } }>(READ);
      const at = `${language}, ${theme}, ${String(width)} px`;
      expect([seen.heads, seen.cells, seen.rows], at).toEqual([[...HEADS[language]], [4], 16]);
      expect(seen.off, `${at}: a cell off its head's centre`).toEqual([]);
      expect([seen.wide, seen.out], at).toEqual([false, []]);
      expect(seen.nameAbove, at).toBe(width < 768);
      expect(seen.broken.filter((one) => !one.forced), `${at}: a phrase or a word broken where its column holds it`).toEqual([]);
      expect(seen.broken.map((one) => one.piece).sort(), `${at}: what breaks, being wider than its column`).toEqual([...(BROKEN[language][width] ?? [])].sort());
      expect(seen.alone, `${at}: a character alone on a line`).toEqual([]);
      if (width < 768) expect(seen.sizes, `${at}: a cell's words`).toEqual(["12px"]);
      else expect([seen.level.names, seen.level.keys, seen.level.under], `${at}: the heads' names level, and the keys level 6px under the tallest plan's name`).toEqual([1, 1, 6]);
    }
  });
}
