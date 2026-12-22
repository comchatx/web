import { describe, expect, it } from "vitest";
import { begins, forMember, heldOfPartTwo, loadStep, memberEnd, memberLoad, partTwo, questionFor, skipFrom, stepFor, type PartTwo, type Seen, type Step } from "./guide-road.js";
import { STRINGS, type StringKey } from "./strings.js";

const AT_START: Seen = { page: "chat", installCard: false, opened: undefined, power: "off", some: false, card: undefined, item: undefined, settings: false, keepa: false, seller: false, store: false };
const seen = (over: Partial<Seen>): Seen => ({ ...AT_START, ...over });

describe("the tutorial's first part", () => {
  it("begins only where 1.1 stands: the chat, nothing open, the computer off and nothing installed", () => {
    expect(begins(AT_START)).toBe(true);
    expect([seen({ page: "plugins" }), seen({ opened: "computer" }), seen({ power: "starting" }), seen({ some: true })].map(begins)).toEqual([false, false, false, false]);
  });

  it("walks 1.1 to 1.11 on the seller's presses while the computer starts: from cx Core Bundle's install straight to cx's card, and the first question with the card shut", () => {
    const walk: readonly (readonly [Seen, Step])[] = [
      [AT_START, "1.2"],
      [seen({ opened: "computer" }), "1.3"],
      [seen({ power: "starting" }), "1.4"],
      [seen({ page: "plugins", power: "starting" }), "1.5"],
      [seen({ page: "plugins", installCard: true, power: "starting" }), "1.6"],
      // 安装 pressed: no stop at 我的 or at 对话; cx's card is next, in the chat.
      [seen({ page: "plugins", power: "starting", some: true }), "1.9"],
      [seen({ power: "starting", some: true }), "1.9"],
      [seen({ opened: "cx", power: "starting", some: true }), "1.10"],
      [seen({ power: "starting", some: true }), "1.11"],
      [seen({ power: "on", some: true }), "1.11"],
    ];
    let at: Step = "1.1";
    for (const [now, next] of walk) {
      at = stepFor(at, now);
      expect(at).toBe(next);
    }
  });

  it("goes back to the step that asked when its press is taken back: the window shut, the install card cancelled, an install that came to nothing", () => {
    expect(stepFor("1.3", AT_START)).toBe("1.2");
    expect(stepFor("1.6", seen({ page: "plugins", power: "starting" }))).toBe("1.5");
    expect(stepFor("1.9", seen({ page: "plugins", power: "starting" }))).toBe("1.5");
    expect([stepFor("1.5", seen({ power: "starting" })), stepFor("1.6", seen({ power: "starting", some: true }))]).toEqual(["1.4", "1.9"]);
  });

  it("takes a start that failed back to 1.4's 重试 from cx's card, the first question and its answer, and holds 1.4 there", () => {
    const failed = (over: Partial<Seen>): Seen => seen({ power: "off", some: true, failed: true, ...over });
    expect((["1.9", "1.10", "1.11", "1.12", "1.4"] as const).map((at) => stepFor(at, failed({})))).toEqual(["1.4", "1.4", "1.4", "1.4", "1.4"]);
    expect(stepFor("1.12", failed({ page: "plugins" }))).toBe("1.4");
    expect(stepFor("1.4", seen({ power: "starting", some: true }))).toBe("1.9");
  });

  it("waits at cx's card while it is open, and moves on from the first question only by what the seller sends or skips; 插件 after the answer is part two's beginning", () => {
    expect(stepFor("1.10", seen({ opened: "cx", power: "on", some: true }))).toBe("1.10");
    expect(stepFor("1.10", seen({ page: "plugins", power: "on", some: true }))).toBe("1.10");
    for (const at of ["1.11", "1.12"] as const) expect(stepFor(at, seen({ page: "plugins", power: "on", some: true }))).toBe(at);
    for (const at of ["1.13", "1.11′"] as const) {
      expect(stepFor(at, seen({ power: "on", some: true }))).toBe(at);
      expect(stepFor(at, seen({ page: "plugins", power: "on", some: true }))).toBe("2.1");
      expect(stepFor(at, seen({ page: "plugins", power: "starting", some: true, storeComing: true }))).toBe("2.4");
    }
  });

  it("takes the computer's own start where the seller found its window another way: the next step is the one the page shows", () => {
    expect(stepFor("1.2", seen({ power: "starting" }))).toBe("1.4");
    expect(stepFor("1.2", seen({ page: "plugins", power: "starting", some: true }))).toBe("1.9");
  });

  it("closes the tutorial for good from 跳过 at the opening, from a later step goes to cx at its desk, from there to the wait for the computer, past the first question, and after the answer closes it", () => {
    expect((["1.1", "1.2", "1.3"] as const).map((at) => skipFrom(at))).toEqual(["closed", "closed", "closed"]);
    expect((["1.4", "1.5", "1.6"] as const).map((at) => skipFrom(at))).toEqual(["1.9", "1.9", "1.9"]);
    expect((["1.9", "1.10"] as const).map((at) => skipFrom(at))).toEqual(["1.10", "1.10"]);
    expect(skipFrom("1.11")).toBe("1.11′");
    expect((["1.12", "1.13", "1.11′"] as const).map((at) => skipFrom(at))).toEqual(["closed", "closed", "closed"]);
  });

  it("takes at a load the step the page shows, as a draw does: 1.1, the computer's or the Plugins page's step, cx's card, the first question or, once the seller has spoken, the way to 插件; part two's step or the last scene", () => {
    const at = (over: Partial<Seen>, spoke = false): Step => loadStep(seen(over), spoke);
    expect([at({}), at({ power: "starting" }), at({ power: "on" }), at({ page: "plugins", power: "on" }), at({}, true)]).toEqual(["1.1", "1.4", "1.4", "1.5", "1.4"]);
    expect([at({ page: "plugins", power: "on", some: true }), at({ page: "plugins", power: "starting", some: true })]).toEqual(["1.9", "1.9"]);
    expect([at({ power: "starting", some: true }), at({ power: "on", some: true }), at({ power: "off", some: true }), at({ opened: "cx", power: "on", some: true })]).toEqual(["1.9", "1.11", "1.9", "1.10"]);
    expect([at({ power: "on", some: true }, true), at({ power: "off", some: true }, true)]).toEqual(["1.11′", "1.11′"]);
    // Part two short of a store connected holds its step, unseen in the chat until the Plugins page.
    expect([at({ power: "on", some: true, keepa: true }), at({ power: "on", some: true, storeComing: true, keepa: true, seller: true }, true), at({ page: "plugins", power: "on", some: true, storeIn: true, keepa: true })]).toEqual(["2.1", "2.2", "2.6"]);
    expect([at({ power: "on", some: true, storeIn: true, keepa: true, seller: true, store: true }), at({ page: "plugins", power: "on", some: true, storeIn: true, keepa: true, seller: true, store: true })]).toEqual(["2.8", "2.8"]);
  });
});

describe("the tutorial's part two, on the Plugins page", () => {
  const ON = seen({ page: "plugins", power: "on", some: true });
  const two = (over: Partial<Seen>): Seen => ({ ...ON, ...over });

  it("walks Amazon SP-API's + and card, then at once Keepa API's and Amazon Seller Bundle's, then back to Amazon SP-API's 设置 and 连接, whether its install has landed or not", () => {
    for (const store of [{ storeComing: true }, { storeIn: true }]) {
      const walk: readonly (readonly [Seen, PartTwo])[] = [
        [ON, "2.1"],
        [two({ card: "p:amazon-sp-api" }), "2.1′"],
        [two({ ...store }), "2.4"],
        [two({ ...store, card: "p:keepa" }), "2.5"],
        [two({ ...store, keepa: true }), "2.6"],
        [two({ ...store, keepa: true, card: "b:amazon-seller" }), "2.7"],
        [two({ ...store, keepa: true, seller: true }), "2.2"],
        [two({ ...store, keepa: true, seller: true, item: "amazon-sp-api" }), "2.2"],
        [two({ ...store, keepa: true, seller: true, item: "amazon-sp-api", settings: true }), "2.3"],
        [two({ ...store, keepa: true, seller: true, item: "amazon-sp-api", settings: true, store: true }), "2.8"],
      ];
      let at: Step = "2.1";
      for (const [now, next] of walk) {
        at = stepFor(at, now);
        expect([JSON.stringify(store), at]).toEqual([JSON.stringify(store), next]);
      }
    }
  });

  it("reads each step from its own plugin's fact: another plugin's card or page moves nothing", () => {
    expect([two({ card: "p:keepa" }), two({ card: "b:amazon-seller" }), two({ item: "amazon-sp-api", settings: true })].map(partTwo)).toEqual(["2.1", "2.1", "2.1"]);
    expect([two({ storeComing: true, card: "p:amazon-sp-api" }), two({ storeComing: true, card: "b:amazon-seller" }), two({ storeComing: true, item: "amazon-sp-api", settings: true })].map(partTwo)).toEqual(["2.4", "2.4", "2.4"]);
    expect([two({ storeComing: true, keepa: true, seller: true, item: "keepa", settings: true }), two({ storeComing: true, keepa: true, seller: true, card: "p:keepa" })].map(partTwo)).toEqual(["2.2", "2.2"]);
  });

  it("passes a step whose fact already holds: a seller who holds Keepa API stands at Amazon SP-API's + still, one whose store is connected at the bundle or the last scene", () => {
    expect([two({ keepa: true }), two({ storeIn: true, seller: true }), two({ store: true }), two({ store: true, keepa: true, seller: true })].map(partTwo)).toEqual(["2.1", "2.4", "2.4", "2.8"]);
  });

  it("goes back a step when a press is taken back: an install card cancelled, the plugin's page left, its 设置 left", () => {
    expect(stepFor("2.1′", ON)).toBe("2.1");
    expect(stepFor("2.5", two({ storeComing: true }))).toBe("2.4");
    expect(stepFor("2.7", two({ storeComing: true, keepa: true }))).toBe("2.6");
    expect(stepFor("2.3", two({ storeIn: true, keepa: true, seller: true, item: "amazon-sp-api" }))).toBe("2.2");
  });

  it("goes on past the store where 跳过 left it for later, and to the store's 设置 where 跳过 left Keepa API and the bundle", () => {
    expect([two({ storeLater: true }), two({ storeLater: true, keepa: true }), two({ storeLater: true, keepa: true, seller: true })].map(partTwo)).toEqual(["2.4", "2.6", "2.8"]);
    expect([two({ storeComing: true, restLater: true }), two({ storeComing: true, restLater: true, item: "amazon-sp-api", settings: true })].map(partTwo)).toEqual(["2.2", "2.3"]);
    expect(partTwo(two({ storeComing: true, restLater: true, store: true }))).toBe("2.8");
  });

  const STEPS = ["2.1", "2.1′", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"] as const;

  it("moves nothing while the seller looks at the chat from part two's steps", () => {
    for (const held of [{}, { storeComing: true }, { keepa: true, seller: true, storeIn: true }]) expect(STEPS.map((at) => stepFor(at, seen({ power: "on", some: true, ...held }))), JSON.stringify(held)).toEqual([...STEPS]);
  });

  it("keeps the last scene in the chat, and on the Plugins page with a store connected; short of a store, the Plugins page is part two's step again", () => {
    expect(stepFor("2.8", seen({ power: "on", some: true, keepa: true }))).toBe("2.8");
    expect(stepFor("2.8", two({ storeIn: true, keepa: true, seller: true, store: true }))).toBe("2.8");
    expect(stepFor("2.8", two({ storeIn: true, keepa: true }))).toBe("2.6");
    expect(stepFor("2.8", two({ storeIn: true, keepa: true, seller: true, item: "amazon-sp-api" }))).toBe("2.2");
  });

  it("offers the question for what the account holds: Q1 with a store connected, Q1n with Amazon Seller Bundle and no store, Q1k with Keepa API alone, none with none of them; and counts Amazon SP-API on its way as part two held", () => {
    expect([{ seller: true, store: true }, { seller: false, store: true }, { seller: true, store: false }, { seller: false, store: false }].map((one) => questionFor({ ...one, keepa: true }))).toEqual(["Q1", "Q1", "Q1n", "Q1k"]);
    expect([questionFor({ keepa: false, seller: false, store: false }), questionFor({ keepa: false, seller: false, store: true }), questionFor({ keepa: false, seller: true, store: false })]).toEqual([undefined, "Q1", "Q1n"]);
    const none = { keepa: false, seller: false, store: false };
    expect([heldOfPartTwo(none), heldOfPartTwo({ ...none, keepa: true }), heldOfPartTwo({ ...none, seller: true }), heldOfPartTwo({ ...none, store: true }), heldOfPartTwo({ ...none, storeIn: true }), heldOfPartTwo({ ...none, storeComing: true })]).toEqual([false, true, true, true, true, true]);
  });

  it("goes from 跳过 at the store's install to Keepa API, from Keepa API's and the bundle's steps to the store's 设置 where the store waits, else to the last scene; with nothing held it closes", () => {
    expect([skipFrom("2.1", false), skipFrom("2.1′", true)]).toEqual(["2.4", "2.4"]);
    const rest = ["2.4", "2.5", "2.6", "2.7"] as const;
    expect(rest.map((at) => skipFrom(at, true, true))).toEqual(Array(4).fill("2.2"));
    expect(rest.map((at) => skipFrom(at, true, false))).toEqual(Array(4).fill("2.8"));
    expect(rest.map((at) => skipFrom(at, false, false))).toEqual(Array(4).fill("closed"));
    expect([skipFrom("2.2", true, true), skipFrom("2.3", true, true), skipFrom("2.2", false)]).toEqual(["2.8", "2.8", "closed"]);
    expect([skipFrom("2.8", true), skipFrom("2.8", false)]).toEqual(["closed", "closed"]);
    // Part one's 跳过 is not moved by what is held.
    expect((["1.3", "1.5", "1.9", "1.11", "1.13"] as const).map((at) => skipFrom(at, true, true))).toEqual(["closed", "1.9", "1.10", "1.11′", "closed"]);
  });
});

// W9 and W10 as signed: spikes/first-run/lines.js at 68bcad4ba (branch spike/first-run), copied whole.
const SIGNED = {
  W9: { zh: { title: "你的问题", lines: ["发送后，我在电脑上查资料，在对话里回答。"], press: "点击「发送」" }, en: { title: "Your question", lines: ["Once sent, I research on my computer and answer in the chat."], press: "Click Send" } },
  W10: { zh: { title: "数据源", lines: ["网上搜不到的数据，比如竞品的价格和排名走势，要靠数据源插件。", "有了它们，我的判断才有数据撑着。"], press: "去「插件」" }, en: { title: "Data sources", lines: ["Data you can't find on the web, like competitors' price and rank history, comes from data-source plugins.", "With them, my calls rest on data."], press: "Go to Plugins" } },
} as const;

describe("the first question's bubbles", () => {
  it("are W9 and W10 as signed, title, each line and press, in both languages", () => {
    for (const [name, n] of [["W9", 9], ["W10", 10]] as const) {
      for (const language of ["zh", "en"] as const) {
        const of = (part: string): string | undefined => STRINGS[`guide.w${n}.${part}` as StringKey]?.[language];
        const lines = ["line1", "line2", "line3"].map(of).filter((line) => line !== undefined);
        expect({ title: of("title"), lines, press: of("press") }, `${name} ${language}`).toEqual(SIGNED[name][language]);
      }
    }
  });
});

describe("a member's road", () => {
  it("stands at the member's next station where the admin's road reaches one of the admin's: cx's card in part one, the computer's 重试 kept", () => {
    expect((["1.4", "1.5", "1.6"] as const).map((step) => forMember(step, seen({ power: "starting" })))).toEqual(["1.9", "1.9", "1.9"]);
    expect([forMember("1.4", seen({ failed: true })), forMember("1.4", seen({ failed: true, page: "plugins" }))]).toEqual(["1.4", "1.9"]);
    expect((["1.1", "1.2", "1.3", "1.9", "1.10", "1.11", "1.12", "2.8"] as const).map((step) => forMember(step, AT_START))).toEqual(["1.1", "1.2", "1.3", "1.9", "1.10", "1.11", "1.12", "2.8"]);
  });

  it("goes on after the example to the last scene only where the organisation's store is connected, and ends there for Keepa API alone or Amazon Seller Bundle with no store", () => {
    const after = ["1.13", "1.11′", "2.1", "2.1′", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7"] as const;
    expect(after.map((step) => forMember(step, seen({ store: true })))).toEqual(after.map(() => "2.8"));
    expect([seen({}), seen({ keepa: true }), seen({ seller: true }), seen({ keepa: true, seller: true })].map((one) => [memberEnd(one), forMember("1.13", one)]))
      .toEqual([["closed", "closed"], ["closed", "closed"], ["closed", "closed"], ["closed", "closed"]]);
    expect(memberEnd(seen({ store: true, keepa: true, seller: true }))).toBe("2.8");
  });

  it("begins at the greeting in the chat and at cx's card elsewhere, and past the first question once the member has spoken", () => {
    expect([memberLoad(AT_START, false), memberLoad(seen({ page: "plugins" }), false)]).toEqual(["1.1", "1.9"]);
    expect([memberLoad(seen({ store: true }), true), memberLoad(seen({ keepa: true }), true)]).toEqual(["2.8", "closed"]);
  });
});
