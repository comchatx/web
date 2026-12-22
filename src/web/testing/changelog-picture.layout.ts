import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { browser } from "./browser.js";

// The changelog's five pictures as built, in both languages and themes, at a phone's 320 and 390, a tablet's 768 and a desktop's 1,280:
// each sits whole on its mat, its four margins equal, as Claude centres its stills.
const PAGES = [["site/changelog/index.html", "zh"], ["site/en/changelog/index.html", "en"]] as const;

let chrome: Awaited<ReturnType<typeof browser>>;
beforeAll(async () => { chrome = await browser(); });
afterAll(async () => { await chrome.close(); });

/** Each picture's margins on its mat, left, right, top and foot, rounded to the pixel, once its file has drawn. */
const MARGINS = `Promise.all([...document.querySelectorAll(".cl-mat img")].map(async (img) => {
  img.loading = "eager"; img.scrollIntoView(); await img.decode();
  const mat = img.parentElement.getBoundingClientRect(), box = img.getBoundingClientRect();
  return [box.left - mat.left, mat.right - box.right, box.top - mat.top, mat.bottom - box.bottom].map((one) => Math.round(one));
}))`;

for (const [path, language] of PAGES) for (const theme of ["light", "dark"] as const) {
  it(`centres each of the five changelog pictures on its mat on ${path}, ${theme}, at 320, 390, 768 and 1,280 px: four equal margins`, async () => {
    for (const width of [320, 390, 768, 1280]) {
      await chrome.open(join(process.cwd(), path), width, 900);
      await chrome.evaluate(`(document.documentElement.dataset.theme = ${JSON.stringify(theme)}, true)`);
      const margins = await chrome.evaluate<number[][]>(MARGINS);
      const at = `${language}, ${theme}, ${String(width)} px`;
      expect(margins.length, at).toBe(5);
      for (const [left, right, top, foot] of margins) {
        expect(left, at).toBeGreaterThan(0);
        expect([right, top, foot], at).toEqual([left, left, left]);
      }
    }
  });
}
