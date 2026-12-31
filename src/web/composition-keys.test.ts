import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/** The lines that act on Enter or Escape and are never over a composition, with what the key lands on there. */
const NO_FIELD: readonly (readonly [file: string, line: string, on: string])[] = [
  ["app.ts", `return key === "Enter" || key === " ";`, "cx or its computer, a button"],
  ["app.ts", `event.key !== "Escape" || !root.isConnected`, "over the document's own check below it"],
  ["board-strip.ts", `drag?.lifted === true`, "a tab the pointer holds"],
  ["board-split.ts", `drag !== undefined`, "the edge the pointer holds"],
  ["board-view.ts", `event.key === "F2" || event.key === "Enter"`, "a tab"],
  ["board-view.ts", `if (event.key !== "Escape" && event.key !== "Tab") this.ports.pressed`, "any key but these two"],
  ["board-view.ts", `if (event.key === "Enter") { event.preventDefault(); void this.#endRename(true, true); }`, "under the field's own check above it"],
  ["board-view.ts", `if (event.key === "Escape") { event.preventDefault(); void this.#endRename(false, true); }`, "under the field's own check above it"],
  ["forms.ts", `else if (pages() !== null && (event.key === "ArrowLeft" || event.key === "Escape"))`, "a menu's row"],
  ["forms.ts", `else if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }`, "a menu's row"],
  ["forms.ts", `if (event.key !== "Enter" && event.key !== " ") return;`, "a list's row"],
  ["press.ts", `key.repeat && (key.key === "Enter"`, "a button"],
  ["road.ts", `(event as KeyboardEvent).key !== "Enter"`, "a tick box"],
  ["slash-list.ts", `if (event.key === "Escape") { event.preventDefault(); this.#shut`, "under the list's own check above it"],
  ["slash-list.ts", `event.key === "Tab" || (event.key === "Enter"`, "under the list's own check above it"],
  ["welcome.ts", `["Escape", "Enter", " "].includes(event.key)`, "the welcome, which holds the focus and has no field"],
];

const dir = import.meta.dirname;
const found = readdirSync(dir).filter((file) => /\.(?:ts|js)$/.test(file) && !/\.test\.ts$|\.d\.ts$/.test(file)).flatMap((file) =>
  readFileSync(join(dir, file), "utf8").split("\n").filter((line) => /key\b.*["'](?:Enter|Escape)["']/.test(line)).map((line) => ({ file, line: line.trim() })));

it("has no key handler that takes the Enter or the Escape of an input method's composition as a press", () => {
  const bare = found.filter(({ line }) => !(line.includes("isComposing") && line.includes("229")));
  expect(bare.filter(({ file, line }) => !NO_FIELD.some(([where, part]) => where === file && line.includes(part)))).toEqual([]);
  expect(NO_FIELD.filter(([where, part]) => !bare.some(({ file, line }) => file === where && line.includes(part)))).toEqual([]);
  // The checks the named lines stand under are read here too.
  expect(readFileSync(join(dir, "app.ts"), "utf8")).toContain("if (event.isComposing || event.keyCode === 229) { event.preventDefault(); return; }");
  const guard = "if (event.isComposing || event.keyCode === 229) return;";
  expect(readFileSync(join(dir, "board-view.ts"), "utf8").split("\n").some((line) => line.trim() === guard)).toBe(true);
  expect(readFileSync(join(dir, "slash-list.ts"), "utf8")).toContain("event.isComposing || event.keyCode === 229) return false;");
});
