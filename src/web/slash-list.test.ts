import { describe, expect, it } from "vitest";
import { RELOAD_COMMAND, STEWARD_EXTENSION } from "../shared/reload-command.js";
import { narrowed, readCommands, typedName } from "./slash-list.js";

const NAMES = ["skill:cx-sources", "skill:keepa", "skill:amazon-sp-api"] as const;
const lines = (names: readonly string[]): readonly { readonly name: string }[] => names.map((name) => ({ name }));
const named = (typed: string, names: readonly string[]): readonly string[] => narrowed(typed, lines(names)).map((line) => line.name);

describe("the / list's names", () => {
  it("narrows by the name with skill: aside: its start first, then a stretch inside it, then its letters in order, each in pi's order", () => {
    expect(named("", NAMES)).toEqual(NAMES);
    expect(named("a", NAMES)).toEqual(["skill:amazon-sp-api", "skill:keepa"]);
    expect(named("p", ["skill:keepa", "skill:amazon-sp-api", "skill:pricing"])).toEqual(["skill:pricing", "skill:keepa", "skill:amazon-sp-api"]);
    expect(named("asa", NAMES)).toEqual(["skill:amazon-sp-api"]);
    expect(named("ea", ["skill:keepa", "skill:sea", "skill:eagle"])).toEqual(["skill:eagle", "skill:sea", "skill:keepa"]);
    expect(named("KEE", NAMES)).toEqual(["skill:keepa"]);
    expect(named("price", NAMES)).toEqual([]);
  });

  it("narrows by skill: only when typed from the start: /ke finds keepa and not cx-sources through the k of skill:", () => {
    expect(named("ke", NAMES)).toEqual(["skill:keepa"]);
    expect(named("skill:", NAMES)).toEqual(NAMES);
    expect(named("skill:k", NAMES)).toEqual(["skill:keepa"]);
  });

  it("is read from a / that starts the box, up to the caret and before any space", () => {
    expect(typedName("/", 1)).toBe("");
    expect(typedName("  /ke", 5)).toBe("ke");
    expect(typedName("/keepa now", 3)).toBe("ke");
    expect(typedName("/keepa now", 10)).toBeUndefined();
    expect(typedName("cost/unit", 5)).toBeUndefined();
  });

  it("reads pi's answer to get_commands less every command the steward's own extension registers, each with pi's description and its package's source, and an answer it cannot read as none", () => {
    const info = (source: unknown): unknown => ({ path: "/home/cx/SKILL.md", source, scope: "project", origin: "package" });
    const own = { path: STEWARD_EXTENSION, source: "local", scope: "temporary", origin: "top-level" };
    const answer = { type: "response", success: true, data: { commands: [
      { name: RELOAD_COMMAND, source: "extension", sourceInfo: own }, { name: "cx-way-moved", description: "Record that cx moved this chat to the next way", source: "extension", sourceInfo: own }, { name: "skill:keepa", description: " for the model ", source: "skill", sourceInfo: info("npm:cx-keepa") },
      { name: "skill:bare", description: "  ", source: "skill" }, { name: "skill:odd", source: "skill", sourceInfo: info(7) }, { name: 7 }, { name: "" }, null,
    ] } };
    expect(readCommands(answer)).toEqual([{ name: "skill:keepa", description: "for the model", source: "npm:cx-keepa" }, { name: "skill:bare" }, { name: "skill:odd" }]);
    expect([readCommands(undefined), readCommands({ success: false }), readCommands({ data: { commands: "x" } })]).toEqual([[], [], []]);
  });
});
