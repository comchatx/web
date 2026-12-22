// @vitest-environment happy-dom
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { CARD_MARKS, cardMark } from "./card-marks.js";

const NETWORKS = ["visa", "mastercard", "amex", "discover", "jcb", "unionpay", "diners"] as const;

it("draws each of the seven networks' own coloured cards in its owner's colours, each its own drawing, decoration a screen reader skips", () => {
  expect(Object.keys(CARD_MARKS).sort()).toEqual([...NETWORKS].sort());
  const drawn = NETWORKS.map((brand) => cardMark(brand));
  expect(drawn.map((one) => [one.getAttribute("data-brand"), one.getAttribute("aria-hidden"), one.classList.contains("plain"), one.textContent])).toEqual(NETWORKS.map((brand) => [brand, "true", false, ""]));
  for (const one of drawn) {
    const fills = [...one.querySelectorAll("[fill]")].map((part) => part.getAttribute("fill")!).filter((fill) => fill !== "none");
    // Its colours are its own: no fill follows the text's ink.
    expect(fills.length).toBeGreaterThan(0);
    expect(fills.some((fill) => /currentcolor/i.test(fill))).toBe(false);
  }
  expect(new Set(drawn.map((one) => one.innerHTML)).size).toBe(NETWORKS.length);
  // Each card fills a square: its own ground, as the set draws it, runs on above and below the 780 by 500 card, which stays whole.
  const grounds = { visa: "#1434CB", mastercard: "#253747", amex: "#2557D6", discover: "#4D4D4D", jcb: "#0E4C96", unionpay: "#FFF", diners: "#0079BE" };
  expect(drawn.map((one) => { const ground = one.querySelector("svg > rect")!; return [one.querySelector("svg")!.getAttribute("viewBox"), ground.getAttribute("y"), ground.getAttribute("width"), ground.getAttribute("height"), ground.getAttribute("fill")]; }))
    .toEqual(NETWORKS.map((brand) => ["0 -140 780 780", "-140", "780", "780", grounds[brand]]));
  expect(drawn.every((one, at) => one.querySelector("svg")!.innerHTML.slice(one.querySelector("svg > rect")!.outerHTML.length).includes(`fill="${grounds[NETWORKS[at]!]}"`))).toBe(true);
  // A gradient a mark draws with is named for that mark alone, so it never takes another drawing's.
  const ids = drawn.flatMap((one) => [...one.querySelectorAll("[id]")].map((part) => part.id));
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.every((id) => /^cm-(visa|mastercard|amex|discover|jcb|unionpay|diners)-/.test(id))).toBe(true);
});

it("draws the plain card for a brand the set has no mark for, never another network's", () => {
  for (const brand of ["eftpos_au", "unknown", "", "toString", "__proto__", "VISA"]) {
    const one = cardMark(brand);
    expect([one.getAttribute("data-brand"), one.classList.contains("plain"), one.getAttribute("aria-hidden")]).toEqual(["plain", true, "true"]);
    expect(one.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(NETWORKS.some((network) => one.innerHTML.includes(cardMark(network).querySelector("svg")!.innerHTML))).toBe(false);
  }
});

it("ships the set's licence and Lucide's beside the site's drawings, each named with its revision", () => {
  const notices = readFileSync(join(import.meta.dirname, "site/assets/third-party-notices.txt"), "utf8");
  expect(notices).toContain("are the `flat` drawings of svg-credit-card-payment-icons\n(https://github.com/aaronfagan/svg-credit-card-payment-icons) at 6dd023ae32415ed7b01bf809f15a25613a52098c");
  expect(notices).toContain("https://github.com/lucide-icons/lucide)\nat c7977adf07596b573bb01ff83e9c29501d1e341b");
  const blocks = [...notices.matchAll(/={80}\n\n([\s\S]*?)={80}/g)].map((found) => found[1]!);
  // The set's LICENSE at that revision whole, its sha256 that file's (11,357 bytes); then Lucide's ISC licence, without its Feather list.
  expect(blocks.map((block) => createHash("sha256").update(block).digest("hex"))).toEqual(["c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4", "8284cdd9d63b57341875ae52c388355a2f8ebc7e09fbaf64548e2c2df39a226c"]);
  expect(blocks[1]).toMatch(/^ISC License\n\nCopyright \(c\) 2026 Lucide Icons and Contributors\n/);
});
