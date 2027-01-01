import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { browser } from "./browser.js";

// The changelog's pictures as built, in both languages and themes, at a phone's 320 and 390, a tablet's 768 and a desktop's 1,280: each
// fills its place from edge to edge, 16:9 as its file is, whole at any width. The pictures copy the design and style of Claude's
// changelog, decided 2026-12-15 and 2026-12-22: the flat ground, the shape, the soft shadow and the centring are held in the files.
const PAGES = [["site/changelog/index.html", "zh"], ["site/en/changelog/index.html", "en"]] as const;

let chrome: Awaited<ReturnType<typeof browser>>;
beforeAll(async () => { chrome = await browser(); });
afterAll(async () => { await chrome.close(); });

/** Each picture's margins in its place, left, right, top and foot, and its shape, once its file has drawn. The page shows twenty entries at a time; here every one is shown. */
const PLACED = `(document.querySelectorAll(".cl-day, .cl-post").forEach((one) => { one.hidden = false; }), Promise.all([...document.querySelectorAll(".cl-media img")].map(async (img) => {
  img.loading = "eager"; img.scrollIntoView(); await img.decode();
  const place = img.parentElement.getBoundingClientRect(), box = img.getBoundingClientRect();
  return [...[box.left - place.left, place.right - box.right, box.top - place.top, place.bottom - box.bottom].map((one) => Math.round(one)), Math.round(100 * box.width / box.height), document.documentElement.scrollWidth > innerWidth];
})))`;

for (const [path, language] of PAGES) for (const theme of ["light", "dark"] as const) {
  it(`draws each of the 43 changelog pictures whole and 16:9, edge to edge in its place, on ${path}, ${theme}, at 320, 390, 768 and 1,280 px`, async () => {
    for (const width of [320, 390, 768, 1280]) {
      await chrome.open(join(process.cwd(), path), width, 900);
      await chrome.evaluate(`(document.documentElement.dataset.theme = ${JSON.stringify(theme)}, true)`);
      expect(await chrome.evaluate(PLACED), `${language}, ${theme}, ${String(width)} px`).toEqual(Array(43).fill([0, 0, 0, 0, 178, false]));
    }
  });
}

/** Claude's grounds, as their pictures carry them. */
const GROUNDS = ["#ebc9b7", "#cbcadb", "#dedcd1", "#bcd1ca"];
/**
 * A file's own drawing: its shape, its corners' colours, the piece's margins, found along the middle row and a column right of the middle, where
 * a piece may have a line between its halves, as the first lighter than the ground, and how dark the ground is just under the piece and at the picture's foot, against the bare ground.
 */
const drawn = (png: string): string => `(async () => {
  const img = new Image(); img.src = "data:image/png;base64,${png}"; await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight, canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), pen = canvas.getContext("2d");
  pen.drawImage(img, 0, 0);
  const at = (x, y) => [...pen.getImageData(x, y, 1, 1).data].slice(0, 3), light = (x, y) => at(x, y).reduce((sum, one) => sum + one, 0) / 3, bare = light(0, 0), column = Math.round(w * 5 / 8);
  const first = (n, read) => { for (let k = 0; k < n; k++) if (read(k) > bare + 8) return k; return n; };
  const top = first(h, (k) => light(column, k)), foot = first(h, (k) => light(column, h - 1 - k));
  return { shape: w * 9 === h * 16, corners: [...new Set([[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => "#" + at(x, y).map((one) => one.toString(16).padStart(2, "0")).join("")))],
    left: first(w, (k) => light(k, h >> 1)), right: first(w, (k) => light(w - 1 - k, h >> 1)), top, foot, under: bare - light(column, h - foot + 3), far: bare - light(column, h - 1) };
})()`;

it("holds each file on one of Claude's flat grounds, 16:9, its piece whole and centred, with a soft shadow under it", async () => {
  await chrome.open(join(process.cwd(), PAGES[0][0]), 390, 900);
  const files = readdirSync(join(process.cwd(), "site/assets/changelog")).filter((file) => file.endsWith(".png"));
  expect(files.length).toBe(86);
  for (const file of files) {
    const one = await chrome.evaluate<{ shape: boolean; corners: string[]; left: number; right: number; top: number; foot: number; under: number; far: number }>(drawn(readFileSync(join(process.cwd(), "site/assets/changelog", file)).toString("base64")));
    expect([one.shape, one.corners.length, GROUNDS.includes(one.corners[0]!)], file).toEqual([true, 1, true]);
    expect([one.left > 40, one.top > 40, Math.abs(one.left - one.right) <= 2, Math.abs(one.top - one.foot) <= 2], `${file} ${JSON.stringify(one)}`).toEqual([true, true, true, true]);
    expect(one.under, file).toBeGreaterThan(15);
    expect(one.far, file).toBeLessThan(1);
  }
}, 60_000);
