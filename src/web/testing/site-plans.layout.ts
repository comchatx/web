import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { browser } from "./browser.js";

// The plans as built: the site's pricing page and the sign-in page, each in both languages, laid out by Chrome from their own files at a
// phone's 320 and 390, a tablet's 740 and a desktop's 1,280, in both themes. Three cards stand in a row at 1,280 and one under another below
// 1,024; none is cut, and nothing in one runs past its edge or the window's.
const PAGES = [
  ["site/pricing/index.html", "zh"], ["site/en/pricing/index.html", "en"], ["src/web/site/login.html", "zh"], ["src/web/site/login.en.html", "en"],
] as const;

let chrome: Awaited<ReturnType<typeof browser>>;
beforeAll(async () => { chrome = await browser(); });
afterAll(async () => { await chrome.close(); });

/** The cards as drawn: their order, their boxes, and every element of one that is cut or past its card's edge or the window's. */
const READ = `(() => {
  const plans = document.querySelector(".plans"), area = plans.getBoundingClientRect();
  const cards = [...plans.querySelectorAll(":scope > article.plan")];
  const out = [];
  for (const card of cards) {
    const box = card.getBoundingClientRect();
    if (box.left < area.left - 1 || box.right > area.right + 1 || box.right > innerWidth) out.push(card.getAttribute("aria-labelledby") + " past the plans");
    for (const one of card.querySelectorAll("*")) {
      const at = one.getBoundingClientRect();
      if (at.width === 0) continue;
      if (at.right > box.right + 1 || at.left < box.left - 1) out.push(card.getAttribute("aria-labelledby") + ": " + one.tagName + " " + (one.textContent ?? "").trim().slice(0, 30) + " past its card");
      if (one instanceof HTMLElement && one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).overflowX !== "visible") out.push(card.getAttribute("aria-labelledby") + ": " + one.tagName + " cut");
    }
  }
  return { ids: cards.map((card) => card.getAttribute("aria-labelledby")), lines: cards.map((card) => card.querySelectorAll("li").length), tops: cards.map((card) => card.offsetTop),
    level: ["h3", ".plan-price", ".btn", ".plan-rule", ".plan-rule + div"].map((part) => new Set(cards.map((card) => card.querySelector(part).offsetTop)).size === 1),
    // A held phrase that turns inside, its own text: a list's English phrase, which wraps on purpose under 360, aside.
    split: [...plans.querySelectorAll(".nowrap")].filter((one) => getComputedStyle(one).whiteSpace === "nowrap").filter((one) => {
      const range = document.createRange(); range.selectNodeContents(one);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1;
    }).map((one) => one.textContent).concat([...plans.querySelectorAll(".plan-note")].flatMap((note) => {
      // 余额 turning inside, wherever the note's text nodes hold it.
      const walker = document.createTreeWalker(note, NodeFilter.SHOW_TEXT), found = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) for (let at = node.data.indexOf("余额"); at >= 0; at = node.data.indexOf("余额", at + 1)) {
        const range = document.createRange(); range.setStart(node, at); range.setEnd(node, at + 2);
        if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) found.push(note.textContent.trim());
      }
      return found;
    })),
    fine: cards.map((card) => { const fine = card.querySelector(".plan-fine"); return getComputedStyle(fine).display === "none" ? null : fine.textContent.trim(); }),
    gaps: cards.map((card) => Math.round(card.querySelector(".plan-rule").getBoundingClientRect().top - card.querySelector(".btn").getBoundingClientRect().bottom)),
    wide: document.documentElement.scrollWidth > innerWidth, out };
})()`;
/** The line under Pro's key, which the pricing page shows as the sign-in page and the plan page do; the other two keep the row empty. */
const FINE = { zh: "随时取消自动续费", en: "Cancel auto-renewal anytime" } as const;
/** Each card's room between its key and its rule, by language, theme and width: the pricing page leaves what the sign-in page leaves. */
const GAPS = new Map<string, number[]>();

for (const [path, language] of PAGES) for (const theme of ["light", "dark"] as const) {
  it(`draws three plan cards on ${path}, ${theme}, whole at 320, 390, 740 and 1,280 px: in a row at 1,280, one under another below`, async () => {
    for (const width of [320, 390, 740, 1280]) {
      await chrome.open(join(process.cwd(), path), width, 900);
      await chrome.evaluate(`(document.documentElement.dataset.theme = ${JSON.stringify(theme)}, document.querySelector("#plans, .plans")?.scrollIntoView(), true)`);
      await new Promise((done) => setTimeout(done, 150));
      const seen = await chrome.evaluate<{ ids: string[]; lines: number[]; tops: number[]; level: boolean[]; split: string[]; fine: (string | null)[]; gaps: number[]; wide: boolean; out: string[] }>(READ);
      const at = `${language}, ${theme}, ${String(width)} px`;
      expect(seen.fine, at).toEqual([FINE[language], "", ""]);
      const same = `${language} ${theme} ${String(width)}`;
      if (GAPS.has(same)) expect(seen.gaps, `${at}: the room under the keys, against the other page's`).toEqual(GAPS.get(same));
      else GAPS.set(same, seen.gaps);
      expect(seen.split, `${at}: a held phrase split`).toEqual([]);
      expect(seen.ids, at).toEqual(["plan-pro", "plan-org", "plan-enterprise"]);
      // Pro's twelve and the two any account has, 组织's seven, Enterprise's six.
      expect(seen.lines, at).toEqual([14, 7, 6]);
      expect([seen.wide, seen.out], at).toEqual([false, []]);
      const row = new Set(seen.tops).size === 1;
      expect(row, at).toBe(width >= 1024);
      // In a row, each card's name, price, key, rule and list stand level with the others'.
      if (row) expect(seen.level, at).toEqual([true, true, true, true, true]);
    }
  });
}
