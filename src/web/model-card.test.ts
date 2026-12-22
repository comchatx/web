import { describe, expect, it, vi } from "vitest";
import type { Account, MenuRow, Model, Models, Provider } from "./backend.js";
import { Picks, bareName, cardView, droppedName, glyphSpec, holds, label, pickLine, sourceOf } from "./model-card.js";
import { WORDS } from "./canned-catalogue.js";

const say = (key: string, values?: Readonly<Record<string, string | number>>): string => `${key}${values === undefined ? "" : JSON.stringify(values)}`;
const model = (provider: string, id: string, name: string, extra: Partial<Model> = {}): Model => ({ provider, id, name, ...extra });
const provider = (id: string, name: string, ownKey: boolean): Provider => ({ id, name, ownKey, platformKey: false, models: [], rates: [] });
const account = (id: string, name: string, signedIn: boolean): Account => ({ id, name, signedIn, models: [] });

/** Claude on the balance, six series of it, and on the person's own key; GPT on their subscription; DeepSeek's key not listed yet. */
const balance = (id: string, name: string, output: number): Model => model("balance", `anthropic/${id}`, `Anthropic: ${name}`, { aggregator: true, own: "platform", price: { input: output / 5, output } });
const claude = [
  balance("claude-opus-4.8", "Claude Opus 4.8", 75), balance("claude-fable-5.2", "Claude Fable 5.2", 100), balance("claude-opus-5.5", "Claude Opus 5.5", 75),
  balance("claude-sonnet-5.5", "Claude Sonnet 5.5", 15), balance("claude-haiku-5.5", "Claude Haiku 5.5", 5), balance("claude-mythos-3", "Claude Mythos 3", 2), balance("claude-lyric-1", "Claude Lyric 1", 1),
];
const keyed = [model("anthropic", "claude-opus-5-5", "Claude Opus 5.5", { via: "Anthropic", own: "key", listPrice: { input: 15, output: 75 } }), model("anthropic", "claude-haiku-5-5", "Claude Haiku 5.5", { via: "Anthropic", own: "key", listPrice: { input: 1, output: 5 } })];
const gpt = [model("openai-codex", "gpt-6-sol", "GPT-6 Sol", { via: "ChatGPT", own: "account" })];
const ROWS: readonly MenuRow[] = [
  { card: "anthropic", way: "key", provider: "anthropic", models: keyed },
  { card: "openai", way: "account", provider: "openai-codex", models: gpt },
  { card: "deepseek", way: "key", provider: "deepseek" },
  { card: "anthropic", way: "platform", provider: "balance", models: claude },
];
const models = (current: Models["current"], fallback: Models["default"] = { provider: "balance", id: "anthropic/claude-haiku-5.5" }): Models => ({ current, available: [...keyed, ...gpt, ...claude], default: fallback });

describe("the menu's view", () => {
  it("is a row for each card and way the backend hands, in its order, named by the card, each list split by the short list's rule", () => {
    const view = cardView(ROWS, models(undefined), WORDS);
    expect(view.vendors.map((vendor) => [vendor.card, vendor.name, vendor.way, vendor.provider])).toEqual([
      ["anthropic", "Claude", "key", "anthropic"], ["openai", "GPT", "account", "openai-codex"], ["deepseek", "DeepSeek", "key", "deepseek"], ["anthropic", "Claude", "platform", "balance"],
    ]);
    // The balance's Claude: the five newest series at their newest version, dearest first; the older version and the sixth series under 更多模型.
    const onBalance = view.vendors[3]!;
    expect([onBalance.short?.map((one) => one.id), onBalance.rest?.map((one) => one.id)]).toEqual([
      ["anthropic/claude-fable-5.2", "anthropic/claude-opus-5.5", "anthropic/claude-sonnet-5.5", "anthropic/claude-haiku-5.5", "anthropic/claude-mythos-3"],
      ["anthropic/claude-opus-4.8", "anthropic/claude-lyric-1"],
    ]);
    // A key's list ranks by pi's own list price, which the balance's price does not reach.
    expect(view.vendors[0]!.short?.map((one) => one.id)).toEqual(["claude-opus-5-5", "claude-haiku-5-5"]);
  });

  it("gives a row pi has not listed no list, which the menu draws as being read", () => {
    const deepseek = cardView(ROWS, models(undefined), WORDS).vendors[2]!;
    expect([deepseek.short, deepseek.rest]).toEqual([undefined, undefined]);
  });

  it("knows the model in use by the row that lists it, which names the way that pays it: the key's Opus and the balance's are two models", () => {
    const onKey = cardView(ROWS, models({ provider: "anthropic", id: "claude-opus-5-5" }), WORDS);
    const onBalance = cardView(ROWS, models({ provider: "balance", id: "anthropic/claude-opus-5.5" }), WORDS);
    expect([onKey.current, onBalance.current]).toEqual([
      { provider: "anthropic", id: "claude-opus-5-5", name: "Claude Opus 5.5", way: "key", served: true },
      { provider: "balance", id: "anthropic/claude-opus-5.5", name: "Claude Opus 5.5", way: "platform", served: true },
    ]);
    expect(onKey.vendors.map((vendor) => holds(vendor, onKey.current))).toEqual([true, false, false, false]);
    expect(onBalance.vendors.map((vendor) => holds(vendor, onBalance.current))).toEqual([false, false, false, true]);
  });

  it("keeps the model in use out of 更多模型, an older version in its series' place", () => {
    const older = cardView(ROWS, models({ provider: "balance", id: "anthropic/claude-opus-4.8" }), WORDS);
    const newest = cardView(ROWS, models({ provider: "balance", id: "anthropic/claude-opus-5.5" }), WORDS);
    expect([holds(older.vendors[3]!, older.current, true), holds(newest.vendors[3]!, newest.current, true)]).toEqual([false, false]);
    expect(older.vendors[3]!.short?.map((one) => one.id)).toContain("anthropic/claude-opus-4.8");
  });

  it("keeps a model no row offers as the one in use, said as not served, under the name the box gave it, its way from its record", () => {
    const gone = cardView(ROWS, { current: { provider: "balance", id: "anthropic/claude-gone", name: "Anthropic: Claude Gone" }, available: [] }, WORDS);
    expect(gone.current).toEqual({ provider: "balance", id: "anthropic/claude-gone", name: "Claude Gone", served: false });
    expect(cardView([], models({ provider: "anthropic", id: "claude-opus-5-5" }), WORDS).current).toEqual({ provider: "anthropic", id: "claude-opus-5-5", name: "Claude Opus 5.5", way: "key", served: true });
  });

  it("holds the platform's default by provider and id with the way that pays it, and says choose on the line while no model is in use, the default while the computer is off", () => {
    const view = cardView(ROWS, models(undefined), WORDS);
    expect([view.default, label(view, say)]).toEqual([{ provider: "balance", id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", way: "platform" }, "model.choose"]);
    expect(label({ ...view, off: true }, say)).toBe("Claude Haiku 5.5");
    expect(label(cardView(ROWS, models({ provider: "balance", id: "anthropic/claude-opus-5.5" }), WORDS), say)).toBe("Claude Opus 5.5");
    // A chat not on the default is not drawn as following it, whatever the settings hold.
    const at = (id: string) => cardView(ROWS, { ...models({ provider: "balance", id }), follows: true }, WORDS).follows;
    expect([at("anthropic/claude-haiku-5.5"), at("anthropic/claude-opus-5.5")]).toEqual([true, undefined]);
  });
});

describe("a model's name in its vendor's list", () => {
  it("drops the vendor's own word, as Claude's list reads Opus 5.5, and keeps a name that is no more than it or runs on in other words", () => {
    expect([bareName("Claude", "Anthropic: Claude Opus 5.5"), bareName("Gemini", "Gemini 3.6 Flash"), bareName("DeepSeek", "DeepSeek V4 Pro")]).toEqual(["Opus 5.5", "3.6 Flash", "V4 Pro"]);
    expect([bareName("GPT", "GPT-6 Sol"), bareName("Kimi", "Kimi"), bareName("Claude", "Claudette 2")]).toEqual(["GPT-6 Sol", "Kimi", "Claudette 2"]);
  });
});

describe("where a model comes from", () => {
  const providers = [provider("anthropic", "Anthropic", true), provider("openai", "OpenAI", false)];
  const accounts = [account("openai", "ChatGPT", true)];
  it("is the platform's where a read says the platform pays, their key ahead of their account with a credential, and no one's where no read said", () => {
    expect(sourceOf(claude[0]!, providers, accounts)).toBe("platform");
    expect(sourceOf({ provider: "openai", id: "gpt-6-sol", name: "GPT-6 Sol" }, [], [])).toBeUndefined();
    expect(sourceOf({ provider: "anthropic", id: "x", name: "X", via: "own key" }, providers, accounts)).toBe("key");
    expect(sourceOf({ provider: "openai", id: "x", name: "X", via: "ChatGPT" }, providers, accounts)).toBe("account");
    expect(sourceOf({ provider: "openai", id: "x", name: "X", via: "ChatGPT" }, providers, [])).toBe("key");
  });
});

describe("the dropped default's name", () => {
  it("names the model as the list does where it still holds it, else by its own id without the platform's route", () => {
    const listed = [{ provider: "balance", id: "moonshotai/kimi-k2.6", name: "MoonshotAI: Kimi K2.6" }];
    expect(droppedName("balance/moonshotai/kimi-k2.6", listed)).toBe("Kimi K2.6");
    expect(droppedName("balance/moonshotai/kimi-k2.6", [])).toBe("moonshotai/kimi-k2.6");
    expect(droppedName("anthropic/claude-opus-5-5", [])).toBe("claude-opus-5-5");
    expect(droppedName("lone", [])).toBe("lone");
  });
});

describe("a vendor's glyph", () => {
  it("is a shape its id picks, the same every time, and its name's first letter in capitals", () => {
    expect(glyphSpec({ id: "anthropic", name: "anthropic" })).toEqual(glyphSpec({ id: "anthropic", name: "Anthropic" }));
    expect(glyphSpec({ id: "anthropic", name: "anthropic" }).letter).toBe("A");
    expect(glyphSpec({ id: "x", name: "  " }).letter).toBe("?");
    expect(glyphSpec({ id: "kimi", name: "月之暗面" }).letter).toBe("月");
    const shapes = new Set(["anthropic", "openai", "minimax", "moonshot", "zhipu", "google", "deepseek", "xai"].map((id) => glyphSpec({ id, name: id }).shape));
    expect(shapes.size).toBeGreaterThan(1);
  });
});

describe("the person's picks", () => {
  it("go one call each, pi's answer the word on them: a pick pi took or holds, or one whose outcome is unknown, is read again and claims nothing; pi's refusal is said until the next pick; a computer gone off says nothing", async () => {
    const sent: string[] = [];
    const answered = vi.fn();
    const picks = new Picks(async ({ modelId }) => {
      sent.push(modelId!);
      if (modelId === "taken" || modelId === "handed") return modelId;
      throw new Error(modelId);
    }, answered);
    await Promise.all([picks.choose("p", "taken"), picks.choose("p", "handed")]);
    expect(sent).toEqual(["taken", "handed"]);
    expect(answered.mock.calls).toEqual([[{ provider: "p", modelId: "taken" }, true], [{ provider: "p", modelId: "handed" }, true]]);
    expect(picks.failed).toBeUndefined();
    for (const [code, words] of [["model_refused", "model.pickRefused"], ["box_unreachable", undefined], ["/model-pick answered 500", undefined], ["computer_off", undefined]] as const) {
      await picks.choose("p", code);
      expect(picks.failed, code).toBe(words);
    }
    // The two whose outcome is unknown are read again, the account first; the refusal and the computer off are not.
    expect(answered.mock.calls.slice(2)).toEqual([[{ provider: "p", modelId: "box_unreachable" }, false], [{ provider: "p", modelId: "/model-pick answered 500" }, false]]);
    await picks.choose("p", "model_refused");
    void picks.choose("p", "taken");
    expect(picks.failed).toBeUndefined();
    // pi's words on a refusal are kept beside it, until the next pick.
    const worded = new Picks(async () => { throw Object.assign(new Error("model_refused"), { detail: "Model not found: p/x" }); }, () => undefined);
    await worded.choose("p", "x");
    expect([worded.failed, worded.detail]).toEqual(["model.pickRefused", "Model not found: p/x"]);
  });

  it("go as the model alone, by the provider that names the way that pays it", async () => {
    const sent: unknown[] = [];
    await new Picks(async (pick) => { sent.push(pick); return "taken"; }, () => undefined).choose("balance", "anthropic/claude-opus-5.5");
    expect(sent).toEqual([{ provider: "balance", modelId: "anthropic/claude-opus-5.5" }]);
  });

  it("say a refused pick under the model's row, naming the model the computer kept", () => {
    const view = cardView(ROWS, models({ provider: "anthropic", id: "claude-opus-5-5" }), WORDS);
    expect(pickLine(undefined, view, say)).toBeUndefined();
    expect(pickLine("model.pickRefused", view, say)).toBe('model.pickRefused{"model":"Claude Opus 5.5"}');
  });
});
