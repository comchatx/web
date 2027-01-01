// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { renderMarkdown } from "./markdown.js";

const cells = (table: string): readonly CSSStyleDeclaration[] => [...renderMarkdown(table, undefined).querySelectorAll<HTMLElement>("td")].map((one) => one.style);

it("keeps the alignment a table was written with, beside what its Chinese asks for", () => {
  expect(cells("| a | b | c |\n|---|---:|---:|\n| x | 412 | 14 天 |").map((one) => [one.textAlign, one.whiteSpace])).toEqual([["", ""], ["right", "nowrap"], ["right", "nowrap"]]);
});

it("keeps a cell of four Chinese characters whole, four to a line in a longer one, six past twelve, and asks nothing of a cell without any", () => {
  const row = ["四个字的", "这里一共八个汉字", "这一句话比十二个汉字还要再长一点", "kettle blue gift", "空运 600 件"];
  expect(cells(`| ${row.map(() => "a").join(" | ")} |\n|${"---|".repeat(row.length)}\n| ${row.join(" | ")} |`).map((one) => [one.whiteSpace, one.minWidth])).toEqual([["nowrap", ""], ["", "4em"], ["", "6em"], ["", ""], ["", "4em"]]);
});

it("keeps one word of up to 24 letters whole, a product's code with its hyphens; a longer one, an address, breaks where it can", () => {
  const row = ["KETTLE-BLU", "A-CODE-OF-24-LETTERS-XYZ", "A-CODE-OF-25-LETTERS-WXYZ", "blue kettle"];
  expect(row.map((one) => one.length)).toEqual([10, 24, 25, 11]);
  expect(cells(`| ${row.map(() => "a").join(" | ")} |\n|${"---|".repeat(row.length)}\n| ${row.join(" | ")} |`).map((one) => one.whiteSpace)).toEqual(["nowrap", "nowrap", "", ""]);
});
