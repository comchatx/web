import { describe, expect, it } from "vitest";
import type { Me, Size } from "./backend.js";
import { coresName, largerParts, largerSize, sizeKey, sizeName, sizeOutcome } from "./computer-section.js";
import { text, type StringKey } from "./strings.js";

type SignedIn = Extract<Me, { kind: "signed_in" }>;
const size = (cpus: number, memoryMb: number): Size => ({ kind: "shared", cpus, memoryMb });
const read = (at: Size): SignedIn => ({ kind: "signed_in", size: at }) as SignedIn;
const asked = size(2, 4096), other = size(1, 2048), old = size(1, 1024);

describe("sizeOutcome", () => {
  it("says a change done only where the read after it names the size asked, whatever the platform answered of it", () => {
    for (const answer of [{ kind: "taken" }, { kind: "unread" }, { kind: "unfit", size: asked }, { kind: "unfit", size: other }] as const) expect(sizeOutcome(asked, answer, read(asked))).toEqual({ done: true });
  });

  it("says the account unread where no read came after the change, and a restart that did not come back on, whatever it answered", () => {
    for (const answer of [{ kind: "taken" }, { kind: "unread" }, { kind: "unfit", size: asked }, { kind: "unfit", size: other }] as const) expect(sizeOutcome(asked, answer, undefined)).toEqual({ unread: true });
    expect(sizeOutcome(asked, { kind: "down" }, read(asked))).toEqual({ down: true });
    expect(sizeOutcome(asked, { kind: "down" }, read(old))).toEqual({ down: true });
  });

  it("says no room only for a refusal that names the size asked, beside a read of another; any other read of another size is a failure", () => {
    expect(sizeOutcome(asked, { kind: "unfit", size: asked }, read(old))).toEqual({ unfit: asked });
    expect(sizeOutcome(asked, { kind: "unfit", size: other }, read(other))).toEqual({ refused: "" });
    expect(sizeOutcome(asked, { kind: "unfit", size: other }, read(old))).toEqual({ refused: "" });
    expect(sizeOutcome(asked, { kind: "taken" }, read(old))).toEqual({ refused: "" });
    // An off write whose answer names the size asked is done, whatever the read after it still says, or with none; one naming another is not.
    expect([sizeOutcome(asked, { kind: "taken", size: asked }, read(old)), sizeOutcome(asked, { kind: "taken", size: asked }, undefined)]).toEqual([{ done: true }, { done: true }]);
    expect(sizeOutcome(asked, { kind: "taken", size: other }, read(old))).toEqual({ refused: "" });
    expect(sizeOutcome(asked, { kind: "unread" }, read(old))).toEqual({ refused: "" });
  });

  it("keeps the platform's word that the computer is not open to a change, read or not", () => {
    for (const code of ["no_machine", "not_off"] as const) {
      expect(sizeOutcome(asked, { kind: "refused", code }, undefined)).toEqual({ refused: code });
      expect(sizeOutcome(asked, { kind: "refused", code }, read(old))).toEqual({ refused: code });
    }
  });
});

describe("a dedicated size beside a shared one of the same numbers", () => {
  const dedicated: Size = { kind: "performance", cpus: 1, memoryMb: 2048 };
  it("names only the dedicated one with its word, the processor's and the whole size's alike, and keys each by its kind", () => {
    const zh = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("zh", key, values);
    const en = (key: StringKey, values?: Readonly<Record<string, string | number>>): string => text("en", key, values);
    expect([sizeName(other, zh), sizeName(dedicated, zh), coresName(dedicated, zh), sizeName(asked, zh)]).toEqual(["1 核 2 GB", "独享 1 核 2 GB", "独享 1 核", "2 核 4 GB"]);
    expect([sizeName(other, en), sizeName(dedicated, en), coresName(dedicated, en)]).toEqual(["1 core, 2 GB", "Dedicated 1 core, 2 GB", "Dedicated 1 core"]);
    expect([sizeKey(other), sizeKey(dedicated)]).toEqual(["size-shared-1-2048", "size-performance-1-2048"]);
  });

  it("counts a dedicated core above a shared one of the same numbers, and no size larger that has less of either part", () => {
    expect([largerSize(dedicated, other), largerSize(other, dedicated), largerSize(dedicated, asked), largerSize(asked, dedicated), largerSize(asked, other), largerSize(other, other)])
      .toEqual([true, false, false, true, true, false]);
  });

  it("says which part a larger size on offer gives more of: at shared 1 core 2 GB the dedicated core and no more memory", () => {
    const offered = [old, other, dedicated];
    expect([largerParts(offered, other), largerParts(offered, old), largerParts(offered, dedicated), largerParts(offered, asked)]).toEqual([
      { cpu: true, memory: false }, { cpu: true, memory: true }, { cpu: false, memory: false }, { cpu: false, memory: false }]);
    expect(largerParts([dedicated, size(1, 4096)], dedicated)).toEqual({ cpu: false, memory: true });
  });
});
