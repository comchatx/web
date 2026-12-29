// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ComputerOff, EVERYTHING, FIRST_RELEASE, type Backend, type Features, type Me, type NpmPackage, type Package, type Source } from "./backend.js";
import { CATALOGUE } from "./canned-catalogue.js";
import { ourRecord, type Catalogue } from "./catalogue.js";
import { PlatformBackend } from "./platform-backend.js";
import { PluginsPage } from "./plugins-page.js";
import { clickStub } from "./plugins-test-kit.js";
import { text, type StringKey } from "./strings.js";

const signedIn = { kind: "signed_in", money: { currency: "USD", unitsPerMinor: 10_000 } } as unknown as Extract<Me, { kind: "signed_in" }>;
const SEPTEMBER = Date.UTC(2026, 8, 1);

/** A platform that lists Keepa as a source and answers every read and write its page makes, holding what was saved as a platform would. */
function world(over: { features?: Features; catalogue?: Catalogue; source?: Partial<Source>; language?: "en" | "zh"; gone?: boolean; held?: string; list?: "off" | "failed" | "row" | "waiting"; modelsUnread?: boolean; sourcesUnread?: boolean; waits?: string; ends?: readonly unknown[]; npm?: (name: string, version?: string) => Promise<NpmPackage> } = {}) {
  const calls: string[] = [];
  /** The writes that are refused, by name; a test adds and removes them as it goes. */
  const fails = new Set<string>();
  let held = over.source?.ownKey?.held === true;
  // Held, a read of the sources answers what they were when it was asked, once the test lets it.
  let holding = false;
  const gates: PromiseWithResolvers<void>[] = [];
  const record = (name: string, then?: (...args: unknown[]) => void) => vi.fn(async (...args: unknown[]) => {
    calls.push(`${name}(${args.map((arg) => JSON.stringify(arg)).join(",")})`);
    if (fails.has(name)) throw new Error("refused");
    then?.(...args);
  });
  const keepa = (): Source => ({
    name: "keepa", supplier: "Keepa", nativeUnit: "tokens", unitsPerNative: 1, enabled: true, spent: 0,
    rawBound: 50,
    month: { since: SEPTEMBER, spent: 11_760 }, ...over.source, ...("ownKey" in (over.source ?? {}) && over.source?.ownKey === undefined ? {} : { ownKey: { held } }),
  }) as unknown as Source;
  const catalogue = over.catalogue ?? CATALOGUE;
  // cx's computer holds Keepa at the version its record was read at, unless the test says another.
  const version = over.held ?? catalogue.plugins.find((one) => one.id === "keepa")?.version ?? "0.1.0";
  const box = clickStub(over.gone === true ? [] : [{ name: "keepa", version, source: "npm:cx-keepa" } as Package]);
  const click = (name: "installPackage" | "setPackage") => { const said = record(name); return async (source: string, on: boolean) => { await said(source, on); return box[name](source, on); }; };
  // The platform's answer from a row that kept no list of the computer's, read by its own adapter: what waits, and no packages.
  const fromRow = new PlatformBackend({
    fetch: (async () => Response.json({ ok: true, waiting: over.waits === "" ? [] : [{ id: "00000000000000a1", op: "install", source: over.waits ?? "npm:cx-sources" }], ends: over.ends ?? [] })) as unknown as typeof globalThis.fetch,
    eventSource: () => { throw new Error("not read"); }, clientId: "web-tab", go: () => undefined,
    leaving: { set: () => undefined, take: () => false }, now: () => Date.now(),
  });
  const backend = {
    features: over.features ?? EVERYTHING, links: { signIn: "#in", account: "#account", help: "#help" }, readme: async () => undefined,
    sells: async () => ({}), catalogue: async () => catalogue, npmPackages: async () => ({ packages: [], total: 0, read_at: "2026-10-17T00:00:00.000Z" }), npmPackage: over.npm ?? (async () => { throw new Error("unknown_package"); }),
    // cx's computer off answers no list, as does one whose read failed; read, the list names Keepa or, gone, nothing.
    packages: over.list === "off" ? async () => { throw new ComputerOff(); } : over.list === "failed" ? async () => { throw new Error("no answer"); } : over.list === "row" ? () => fromRow.packages() : over.list === "waiting" ? async () => ({ packages: [], onImage: [], waiting: [{ id: "00000000000000a1", op: "install" as const, source: over.waits ?? "npm:cx-keepa" }], ends: [] }) : box.packages, sources: async () => { if (over.sourcesUnread === true) throw new Error("no answer"); const asked = [keepa()]; if (holding) { const gate = Promise.withResolvers<void>(); gates.push(gate); await gate.promise; } return asked; },
    modelPlugins: async () => { if (over.modelsUnread === true) throw new Error("no answer"); return []; }, models: async () => ({ current: undefined, available: [] }), providers: async () => [], accounts: async () => [],
    // The clock stands in another month than the source's own, so a month's name can only come from the source's month.
    now: () => Date.parse("2026-10-02"),
    saveSourceKey: record("saveSourceKey", () => { held = true; }), removeSourceKey: record("removeSourceKey", () => { held = false; }),
    installPackage: click("installPackage"), setPackage: click("setPackage"),
  } as unknown as Backend;
  const view = new PluginsPage({ say: (key, values) => text(over.language ?? "en", key as StringKey, values), language: () => over.language ?? "en", backend, me: () => signedIn, ask: vi.fn(), announce: vi.fn(), changed: async () => {}, ...(over.list === "off" ? { power: () => "off" as const } : {}) });
  document.body.append(view.element);
  return { view, backend, calls, fails, hold: () => { holding = true; }, gates };
}
const settle = async (): Promise<void> => { for (let n = 0; n < 4; n += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };
async function opened(view: PluginsPage, tab?: string): Promise<void> {
  await view.load();
  view.show({ kind: "plugin", id: "keepa", ...(tab === undefined ? {} : { tab }) } as never);
  await settle();
}
const all = (root: ParentNode, selector: string): readonly Element[] => [...root.querySelectorAll(selector)];
const words = (root: ParentNode, selector: string): readonly string[] => all(root, selector).map((one) => one.textContent ?? "");
const body = (view: PluginsPage): Element => view.element.querySelector(".pl-tabbody")!;
const headings = (view: PluginsPage): readonly string[] => words(body(view), "section > h2");
const press = async (control: Element | null | undefined): Promise<void> => { (control as HTMLElement).focus(); (control as HTMLElement).click(); await settle(); };
const type = (view: PluginsPage, selector: string, value: string): void => { const field = view.element.querySelector<HTMLInputElement>(selector)!; field.value = value; field.dispatchEvent(new Event("input")); };

afterEach(() => { document.body.replaceChildren(); location.hash = ""; });

it("keeps a source's key saved when a read begun before the save lands after the read the save starts", async () => {
  const { view, calls, hold, gates } = world();
  await opened(view, "settings");
  const pay = (): Element => all(body(view), "section").at(-1)!;
  type(view, "input.pl-key", "k-1");
  hold();
  const stale = view.load();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await press(pay().querySelector("button.primary"));
  expect(calls).toEqual(['saveSourceKey("keepa","k-1")']);
  expect(gates.length).toBeGreaterThanOrEqual(2);
  // The key's row says the key is saved, its field gone, once the save's read lands, and still once the read begun before it lands.
  const keyRow = (): readonly unknown[] => [pay().querySelector("input.pl-key") === null, words(pay(), "[data-focus='way-key']"), words(pay(), "[data-focus='way-platform']")];
  for (const gate of gates.slice(1)) gate.resolve();
  await settle();
  expect(keyRow()).toEqual([true, ["Key saved."], ["Use"]]);
  gates[0]!.resolve();
  await stale;
  await settle();
  expect(keyRow()).toEqual([true, ["Key saved."], ["Use"]]);
});

it("opens a source's key to the account's read whatever cx's computer's list says, and shuts it only where the list was read and names no Keepa", async () => {
  const field = (view: PluginsPage): HTMLInputElement => body(view).querySelector<HTMLInputElement>("input.pl-key")!;
  for (const [list, gone] of [["off", false], ["failed", false], ["off", true], ["failed", true]] as const) {
    const { view, calls } = world({ list, gone });
    await opened(view, "settings");
    // The field is open; Save waits only for a key typed, as it does with the list read.
    expect([body(view).querySelector("#pl-after-install"), field(view).disabled, body(view).querySelector<HTMLButtonElement>("button.primary")!.disabled], `${list} ${gone}`).toEqual([null, false, true]);
    type(view, "input.pl-key", "k-1");
    expect(body(view).querySelector<HTMLButtonElement>("button.primary")!.disabled, `${list} ${gone}`).toBe(false);
    await press(body(view).querySelector("button.primary"));
    expect(calls, `${list} ${gone}`).toEqual(['saveSourceKey("keepa","k-1")']);
    document.body.replaceChildren();
  }
  // Read, a list that names no Keepa is the one place its Settings wait for the install.
  const { view, calls } = world({ gone: true });
  await opened(view, "settings");
  expect([body(view).firstElementChild!.textContent, field(view).disabled]).toEqual(["Install to set these up.", true]);
  await press(body(view).querySelector("button.primary"));
  expect(calls).toEqual([]);
});

it("opens a source's key where the platform answered what waits from a row with no list kept, reading what waits as before", async () => {
  const { view, calls, backend } = world({ list: "row" });
  const read = await backend.packages();
  expect([read.unlisted, read.packages, read.waiting?.map((one) => `${one.op} ${one.source}`)]).toEqual([true, [], ["install npm:cx-sources"]]);
  await opened(view, "settings");
  expect([body(view).querySelector("#pl-after-install"), body(view).querySelector<HTMLInputElement>("input.pl-key")?.disabled]).toEqual([null, false]);
  type(view, "input.pl-key", "k-1");
  await press(body(view).querySelector("button.primary"));
  expect(calls).toEqual(['saveSourceKey("keepa","k-1")']);
});

it("keeps an installed source's ⋮ in its header where only the account's model plugins could not be read: it follows the list and the sources", async () => {
  for (const [over, shown] of [[{ modelsUnread: true }, true], [{ list: "failed" }, false]] as const) {
    const { view } = world(over);
    await opened(view);
    expect(view.element.querySelector(".pl-head-tools .pl-more") !== null, JSON.stringify(over)).toBe(shown);
    document.body.replaceChildren();
  }
});

it("opens a source's key where the account's model plugins could not be read, its sources read", async () => {
  const { view, calls } = world({ modelsUnread: true });
  await opened(view, "settings");
  expect([body(view).querySelector("#pl-after-install"), body(view).querySelector<HTMLInputElement>("input.pl-key")?.disabled]).toEqual([null, false]);
  type(view, "input.pl-key", "k-1");
  await press(body(view).querySelector("button.primary"));
  expect(calls).toEqual(['saveSourceKey("keepa","k-1")']);
});

it("keeps a source's Settings whole once it is not installed, with what was saved for it, and draws them at the first release too", async () => {
  const { view } = world({ gone: true, source: { enabled: false, ownKey: { held: true } } });
  await opened(view, "settings");
  expect(words(view.element, ".pl-tabs .pl-tab")).toEqual(["Overview", "Plugins it uses · 3", "Settings"]);
  expect(headings(view)).toEqual(["How it is paid"]);
  expect(words(body(view), ".pl-way-act > *")).toContain("Key saved.");
  const first = world({ features: FIRST_RELEASE });
  await opened(first.view);
  expect(words(first.view.element, ".pl-tabs .pl-tab")).toEqual(["Overview", "Plugins it uses · 3", "Settings"]);
});

it("draws a source's Settings as who pays, a ruled section, and offers neither a limit on its spending nor how old its data may be", async () => {
  const { view } = world();
  await opened(view, "settings");
  expect([...body(view).children].map((part) => `${part.tagName}.${part.className}`)).toEqual(["SECTION.pl-setting"]);
  expect(headings(view)).toEqual(["How it is paid"]);
  expect(all(body(view), "input, select").map((one) => one.className)).toEqual(["pl-key"]);
  const zh = world({ language: "zh" });
  await opened(zh.view, "settings");
  expect(headings(zh.view)).toEqual(["付费方式"]);
});

it("pays a source from the balance or with the person's own key, one at a time: Save, off while the box is empty, takes the key, Key saved. stands by Remove key, and Use goes back", async () => {
  const { view, calls } = world();
  await opened(view, "settings");
  const pay = (): Element => all(body(view), "section").at(-1)!;
  const rows = (): readonly (readonly string[])[] => all(pay(), "ul.pl-list.pl-way-list > li > div.pl-row.pl-way-row").map((row) => [row.querySelector(".pl-row-text strong")!.textContent!, row.querySelector(".pl-row-text > :is(.pl-cost, .quiet)")!.textContent!, ...[...row.querySelector(".pl-way-act")!.children].map((one) => `${one.tagName}${one.className === "" ? "" : `.${one.className.replace(/ /g, ".")}`}:${one.textContent}`)]);
  // The rows say which pays; no line above them says it again.
  expect(pay().querySelector(":scope > p")).toBeNull();
  expect(rows()).toEqual([
    ["Balance", "Usually under $0.01 / product"],
    ["API key", "Keepa bills your own account; ComChatX charges nothing.", "INPUT.pl-key:", "BUTTON.primary:Save"],
  ]);
  const field = pay().querySelector<HTMLInputElement>("input.pl-key")!;
  expect([field.type, field.placeholder, field.getAttribute("aria-label")]).toEqual(["password", "Paste your Keepa API key", "Paste your Keepa API key"]);
  // Save takes no press while the box is empty, nor while it holds spaces alone.
  type(view, "input.pl-key", "  ");
  expect(pay().querySelector<HTMLButtonElement>("button.primary")!.disabled).toBe(true);
  type(view, "input.pl-key", " k-1 ");
  await press(pay().querySelector("button.primary"));
  expect(calls).toEqual(['saveSourceKey("keepa","k-1")']);
  expect(pay().querySelector(":scope > p")).toBeNull();
  expect(rows()).toEqual([
    ["Balance", "Usually under $0.01 / product", "BUTTON:Use"],
    ["API key", "Keepa bills your own account; ComChatX charges nothing.", "SPAN.quiet:Key saved.", "BUTTON:Remove key"],
  ]);
  // The rows say what was saved: no other word is said.
  expect(view.element.querySelector(".pl-said")).toBeNull();
  expect(headings(view)).toEqual(["How it is paid"]);
  // The keyboard Save had is on the word that the key is saved, which takes no press: the same key pressed twice removes nothing.
  expect([document.activeElement?.tagName, document.activeElement?.textContent, document.activeElement?.getAttribute("tabindex")]).toEqual(["SPAN", "Key saved.", "-1"]);
  (document.activeElement as HTMLElement).click();
  await settle();
  expect(calls).toEqual(['saveSourceKey("keepa","k-1")']);
  expect(all(pay(), "[data-focus]").map((one) => `${one.textContent}:${one.getAttribute("data-focus")}`)).toEqual(["Usually under $0.01 / product:cost", "Use:way-platform", "Key saved.:way-key", "Remove key:way-forget"]);
  await press(all(pay(), "button").find((one) => one.textContent === "Use"));
  expect(calls.at(-1)).toBe('removeSourceKey("keepa")');
  // Use went with the key: the keyboard is in the key's box, where one can be saved again.
  expect(document.activeElement).toBe(pay().querySelector("input.pl-key"));
  type(view, "input.pl-key", "k-2");
  await press(pay().querySelector("button.primary"));
  await press(all(pay(), "button").find((one) => one.textContent === "Remove key"));
  expect([calls.at(-1), document.activeElement === pay().querySelector("input.pl-key")]).toEqual(['removeSourceKey("keepa")', true]);
  expect(headings(view)).toEqual(["How it is paid"]);
  expect(rows()[0]).toEqual(["Balance", "Usually under $0.01 / product"]);
  const zh = world({ source: { ownKey: { held: true } }, language: "zh" });
  await opened(zh.view, "settings");
  expect(body(zh.view).querySelector(".pl-cost-more")?.getAttribute("aria-label")).toBe("每个商品通常不到 $0.01，每 1,000,000 Keepa tokens $1");
  expect(words(all(body(zh.view), "section").at(-1)!, ".pl-way-act > *")).toEqual(["使用", "API Key 已保存。", "移除 API Key"]);
});

it("leaves a key that could not be saved, and one that could not be removed, as a line that stays with the keyboard on the control pressed", async () => {
  const { view, fails } = world();
  await opened(view, "settings");
  fails.add("saveSourceKey");
  type(view, "input.pl-key", "k-1");
  await press(body(view).querySelector(".pl-way-act button.primary"));
  expect(view.element.querySelector(".pl-said")!.textContent).toBe("Not saved. Try again.");
  expect(document.activeElement?.textContent).toBe("Save");
  const keyed = world({ source: { ownKey: { held: true } } });
  await opened(keyed.view, "settings");
  keyed.fails.add("removeSourceKey");
  await press(all(body(keyed.view), ".pl-way-act button").find((one) => one.textContent === "Use"));
  expect(keyed.view.element.querySelector(".pl-said")!.textContent).toBe("Not saved. Try again.");
  expect(document.activeElement?.textContent).toBe("Use");
});

it("offers no key row on a source that takes none", async () => {
  const { view } = world({ source: { ownKey: undefined } as unknown as Partial<Source> });
  await opened(view, "settings");
  expect(words(all(body(view), "section").at(-1)!, ".pl-row-text strong")).toEqual(["Balance"]);
});

it.each(["en", "zh"] as const)("shows one product estimate and gives the supplier price in its tip and spoken label: %s", async (language) => {
  const { view } = world({ language, source: { unitsPerNative: 793 } });
  await opened(view);
  const price = view.element.querySelector<HTMLElement>(".pl-side .pl-cost-more")!;
  expect(price.textContent).toBe(language === "zh" ? "通常不到 $0.01 / 商品" : "Usually under $0.01 / product");
  expect(price.getAttribute("aria-label")).toBe(language === "zh" ? "每个商品通常不到 $0.01，每 1,000 Keepa tokens $0.79" : "Usually under $0.01 a product, $0.79 per 1,000 Keepa tokens");
  expect([price.tabIndex, price.querySelectorAll(".icon").length]).toEqual([0, 1]);
  price.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
  expect(document.querySelector(".f-tip")?.textContent).toBe("$0.79 / 1,000 Keepa tokens");
  price.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
  expect(view.element.querySelector(".pl-table")).toBeNull();
});

it("rounds a changed supplier price up to the cent, so that it is under the figure said and gives the exact price alone without each", async () => {
  const changed = world({ source: { unitsPerNative: 1_100 } });
  await opened(changed.view);
  expect(words(changed.view.element, ".pl-cost")).toEqual(["Usually under $0.02 / product"]);
  const plugins = CATALOGUE.plugins.map((one) => one.id === "keepa" ? { ...one, source: { name: "keepa" } } : one);
  const exact = world({ catalogue: { ...CATALOGUE, plugins }, source: { unitsPerNative: 793 } });
  await opened(exact.view);
  expect(words(exact.view.element, ".pl-cost")).toEqual(["$0.79 / 1,000 tokens"]);
  expect(exact.view.element.querySelector(".pl-cost-more")).toBeNull();
});

it("keeps the README on the left and omits the pricing cell when the person's key pays", async () => {
  const said = (page: PluginsPage): readonly [string, readonly string[]] => {
    const section = page.element.querySelector(".pl-main")!;
    return [section.querySelector(".pl-readme")!.textContent!.trim(), words(page.element, ".pl-side .pl-cost")];
  };
  const keyed = world();
  await opened(keyed.view);
  expect(said(keyed.view)).toEqual([expect.stringMatching(/^cx tells you when your products and rivals/), ["Usually under $0.01 / product"]]);
  const zh = world({ language: "zh" });
  await opened(zh.view);
  // The pinned version ships its README in Chinese too, which stands as the Overview in Chinese.
  expect(said(zh.view)).toEqual([expect.stringMatching(/^竞品和你的商品哪天调价/), ["通常不到 $0.01 / 商品"]]);
  const platform = world({ source: { ownKey: { held: true } } });
  await opened(platform.view);
  expect(said(platform.view)[1]).toEqual([]);
  const first = world({ features: FIRST_RELEASE });
  await opened(first.view);
  expect(said(first.view)[1]).toEqual(["Usually under $0.01 / product"]);
});

describe("a package's Overview, from the README its files hold", () => {
  const BASE = "https://cdn.jsdelivr.net/npm/cx-keepa@0.1.5/";
  const withReadme = (box: Record<string, unknown>) => ({ ...CATALOGUE, plugins: CATALOGUE.plugins.map((one) => (one.id === "keepa" ? { ...one, home: "https://github.com/comchatx/cx-keepa", box: { ...one.box!, readme: undefined, unread: undefined, ...box } } : one)) });
  const overview = async (language: "en" | "zh", box: Record<string, unknown>) => {
    const { view } = world({ language, features: FIRST_RELEASE, catalogue: withReadme(box) as never });
    await opened(view);
    const section = view.element.querySelector(".pl-main")!;
    const side = [...view.element.querySelectorAll(".pl-page-links a")].map((one) => one.getAttribute("href"));
    return { section, readme: section.querySelector(".pl-readme")?.textContent?.trim(), lines: words(section, ":scope > p"), links: [...section.querySelectorAll(":scope > p a")].map((one) => one.getAttribute("href")), side };
  };
  const both = { en: "In English.", zh: "用中文。", base: BASE };

  it.each(["en", "zh"] as const)("draws, in %s, its README in the page's language, the README in English under the Chinese line where it ships that alone, and its line and source without one", async (language) => {
    const line = CATALOGUE.plugins.find((one) => one.id === "keepa")!.about[language];
    expect(await overview(language, { readme: both })).toMatchObject({ readme: language === "en" ? "In English." : "用中文。", lines: [], links: [] });
    expect(await overview(language, { readme: { en: both.en, base: BASE } })).toMatchObject({ readme: "In English.", lines: language === "en" ? [] : [line], links: [] });
    // With no README at that version, its line, and its source in the side's Links alone, one way out to one place; with its README
    // unread, a word that says so under the line.
    expect(await overview(language, {})).toMatchObject({ readme: undefined, lines: [line], links: [] });
    expect((await overview(language, {})).side).toContain("https://github.com/comchatx/cx-keepa");
    expect(await overview(language, { unread: ["readme"] })).toMatchObject({ readme: undefined, lines: [line, text(language, "pl.pkg.readmeUnread")] });
  });

  it("draws its source under its line, as the side card's links draw theirs, where those link another address", async () => {
    const catalogue = withReadme({});
    const mirrored = { ...catalogue, plugins: catalogue.plugins.map((one) => (one.id === "keepa" ? { ...one, onNpm: { name: "cx-keepa", kinds: [], repository: "https://gitlab.com/comchatx/keepa-mirror" } } : one)) };
    const { view } = world({ language: "en", features: FIRST_RELEASE, catalogue: mirrored as never });
    await opened(view);
    const link = (one: Element): readonly unknown[] => [one.className, one.getAttribute("href"), one.getAttribute("target"), one.getAttribute("rel"), one.querySelector("svg") !== null, one.querySelector(".pl-sr")?.textContent];
    const fallback = [...view.element.querySelectorAll(".pl-main > p a")];
    const side = [...view.element.querySelectorAll(".pl-page-links a")].find((one) => one.getAttribute("href") === "https://gitlab.com/comchatx/keepa-mirror");
    expect([fallback.map((one) => one.getAttribute("href")), fallback[0]?.querySelector(".pl-word")?.textContent]).toEqual([["https://github.com/comchatx/cx-keepa"], "View source"]);
    expect(link(fallback[0]!).slice(0, 5)).toEqual([...link(side!).slice(0, 2).map((one, at) => (at === 1 ? "https://github.com/comchatx/cx-keepa" : one)), ...link(side!).slice(2, 5)]);
  });

  it("draws, on the Chinese page, an English README alone for a package of ours whose field declared no Chinese line", async () => {
    const { declaredZh: _declared, ...keepa } = CATALOGUE.plugins.find((one) => one.id === "keepa")!;
    const catalogue = { ...CATALOGUE, plugins: CATALOGUE.plugins.map((one) => (one.id === "keepa" ? { ...keepa, box: { ...keepa.box!, readme: { en: both.en, base: BASE }, unread: undefined } } : one)) };
    const { view } = world({ language: "zh", features: FIRST_RELEASE, catalogue: catalogue as never });
    await opened(view);
    const section = view.element.querySelector(".pl-main")!;
    expect([section.firstElementChild?.classList.contains("pl-readme"), section.querySelector(".pl-readme")?.textContent?.trim(), words(section, ":scope > p")]).toEqual([true, "In English.", []]);
  });

  it.each(["en", "zh"] as const)("draws, in %s, a link to a package's page on npm as that package's page here, in place, in a README of either language, and every other link as a link out", async (language) => {
    // Each README in its own words; the links are the same in both.
    const links = "[pi-subagents](https://www.npmjs.com/package/pi-subagents), [cx-board](https://npmjs.com/package/@comchatx/cx-board/), [a](https://www.npmjs.com/package/@_review/plugin), [b](https://www.npmjs.com/package/@-review/plugin), [c](https://www.npmjs.com/package/@scope/_plugin), [d](https://www.npmjs.com/package/@scope/-plugin), [a version](https://www.npmjs.com/package/pi-subagents/v/0.85.0), [its code](https://www.npmjs.com/package/pi-subagents?activeTab=code), [the list](https://www.npmjs.com/package/), [a name npm refuses](https://www.npmjs.com/package/node_modules) and [the web](https://keepa.com)";
    const written = { en: `# Keepa\n\nWorks with ${links}.`, zh: `# Keepa\n\n可以和这些一起用：${links}。` };
    const outside = text(language, "pl.third.outside");
    const here = (name: string) => [`#/plugins/n/${encodeURIComponent(name)}`, null, undefined];
    const out = (address: string) => [address, "_blank", outside];
    for (const lang of ["en", "zh"] as const) {
      const { section } = await overview(language, { readme: { [lang]: written[lang], base: BASE } });
      expect(section.querySelector(".pl-readme")!.textContent).toContain(lang === "en" ? "Works with" : "可以和这些一起用");
      expect([...section.querySelectorAll(".pl-readme a")].map((one) => [one.getAttribute("href"), one.getAttribute("target"), one.querySelector(".pl-sr")?.textContent])).toEqual([
        here("pi-subagents"), here("@comchatx/cx-board"), here("@_review/plugin"), here("@-review/plugin"), here("@scope/_plugin"), here("@scope/-plugin"),
        out("https://www.npmjs.com/package/pi-subagents/v/0.85.0"), out("https://www.npmjs.com/package/pi-subagents?activeTab=code"), out("https://www.npmjs.com/package/"),
        out("https://www.npmjs.com/package/node_modules"), out("https://keepa.com"),
      ]);
    }
  });

  it("draws a README's pictures its CDN serves and resolves what it writes against its files there, as pi.dev does, leaving out a picture from anywhere else", async () => {
    const readme = { en: "# Keepa\n\n![A chart](docs/chart.png) ![badge](https://img.shields.io/badge.svg)\n\nSee [the guide](docs/guide.md), [the root](/LICENSE) and [the web](https://keepa.com).", base: BASE };
    const { section } = await overview("en", { readme });
    expect([...section.querySelectorAll(".pl-readme img")].map((one) => [one.getAttribute("src"), one.getAttribute("alt")])).toEqual([[`${BASE}docs/chart.png`, "A chart"]]);
    expect([...section.querySelectorAll(".pl-readme a")].map((one) => [one.getAttribute("href"), one.getAttribute("target")])).toEqual([[`${BASE}docs/guide.md`, "_blank"], [`${BASE}LICENSE`, "_blank"], ["https://keepa.com", "_blank"]]);
  });
});

it("draws Keepa's Try it off while its install waits in the queue, and on once it is installed", async () => {
  const keepa = CATALOGUE.plugins.find((one) => one.id === "keepa")!;
  const record = ourRecord({
    name: "cx-keepa", description: "Keepa.", kinds: ["skill"], updated: "", version: "1.0.0", readme: "", readme_cut: false, ours: true, uses: [],
    comchatx: { name: "Keepa", source: keepa.source, prompts: { look: { zh: "看看" } } },
    shipped: { readme: "Keepa.", skills: [], prompts: [{ name: "look", description: "Look it up." }], unread: [] },
  }, (name) => name);
  const tries = async (over: Parameters<typeof world>[0]): Promise<readonly boolean[]> => {
    document.body.replaceChildren();
    const { view } = world({ features: FIRST_RELEASE, catalogue: { plugins: [record], bundles: [], words: {} }, ...over });
    await opened(view);
    return [...view.element.querySelectorAll<HTMLButtonElement>(".pl-try")].map((one) => one.disabled);
  };
  expect([await tries({ list: "waiting", waits: "npm:cx-keepa" }), await tries({})]).toEqual([[true], [false]]);
});

it("draws a package of ours from npm's newest whatever version cx's computer holds, its Overview the newest's README and pictures, and its head and Try it the version held, each in its own Chinese", async () => {
  const keepa = CATALOGUE.plugins.find((one) => one.id === "keepa")!;
  const edition = (version: string, words: string, template: string, zh: string): NpmPackage => ({
    name: "cx-keepa", description: "Keepa.", kinds: ["skill"], updated: "", version, readme: "", readme_cut: false, ours: true, uses: [],
    comchatx: { name: "Keepa", source: keepa.source, prompts: { [template]: { zh } } },
    shipped: { readme: `${words}\n\n![Edition](edition.png)`, skills: [], prompts: [{ name: template, description: `${words} Try it.` }], unread: [] },
  });
  // The record is read at npm's newest; cx's computer holds an older version, or that one.
  const latest = ourRecord(edition("2.0.0", "The newest edition.", "newest-only", "最新版的模板"), (name) => name);
  const asked: string[] = [];
  const older = async (name: string, version?: string): Promise<NpmPackage> => { asked.push(`${name}@${version}`); return edition("0.1.0", "The older edition.", "older-only", "旧版的模板"); };
  for (const held of ["0.1.0", "2.0.0"]) for (const language of ["en", "zh"] as const) {
    const { view } = world({ language, features: FIRST_RELEASE, catalogue: { plugins: [latest], bundles: [], words: {} }, held, npm: older });
    await opened(view);
    expect(view.element.querySelector(".pl-head-meta")?.textContent).toContain(held);
    expect(view.element.querySelector(".pl-readme")?.textContent).toContain("The newest edition.");
    expect(view.element.querySelector(".pl-readme img")?.getAttribute("src")).toBe("https://cdn.jsdelivr.net/npm/cx-keepa@2.0.0/edition.png");
    // What runs is what is held: Try it is the held version's template.
    const mine = held === "2.0.0";
    expect([...view.element.querySelectorAll(".pl-try")].map((one) => one.getAttribute("data-focus"))).toEqual([mine ? "try newest-only" : "try older-only"]);
    expect(words(view.element, ".pl-try")[0]).toContain(language === "en" ? (mine ? "The newest edition. Try it." : "The older edition. Try it.") : mine ? "最新版的模板" : "旧版的模板");
  }
  // The version held is read once on each page held at 0.1.0, for its Try it and its date; none at 2.0.0, the version drawn.
  expect(asked).toEqual(["cx-keepa@0.1.0", "cx-keepa@0.1.0"]);
});

it("asks again for a package of ours whose catalogue record npm answered in part, at that record's version, npm's newest, whatever version is held, through the platform's adapter, and keeps a whole read across tabs", async () => {
  const keepa = CATALOGUE.plugins.find((one) => one.id === "keepa")!;
  for (const held of ["2.0.0", "0.1.0"]) for (const between of ["load", "reopen"] as const) {
    let healthy = false;
    let now = 0;
    const asked: string[] = [];
    const edition = (version: string): NpmPackage => ({
      name: "cx-keepa", description: "Keepa.", kinds: ["skill"], updated: "", version, readme: "", readme_cut: false, ours: true, uses: [],
      comchatx: { name: "Keepa", source: keepa.source },
      shipped: healthy ? { readme: `Recovered cx-keepa@${version}.`, skills: [], prompts: [], unread: [] } : { skills: [], prompts: [], unread: ["readme", "skills", "prompts"] },
    });
    // The platform's own adapter over its routes: the catalogue's record is read at npm's newest, 2.0.0, with every part unread.
    const platform = new PlatformBackend({
      fetch: (async (input: string) => {
        const url = new URL(input, "https://platform.invalid");
        if (url.pathname === "/plugins/ours") return Response.json({ packages: [edition("2.0.0")] });
        if (url.pathname === "/plugins/bundles") return Response.json({ bundles: [] });
        if (url.pathname === "/plugins/npm/cx-keepa") { asked.push(url.searchParams.get("version") ?? "newest"); return Response.json(edition(url.searchParams.get("version") ?? "2.0.0")); }
        throw new Error(`not a route this page reads: ${input}`);
      }) as typeof globalThis.fetch,
      eventSource: () => { throw new Error("not read"); }, clientId: "web-tab", go: () => undefined,
      leaving: { set: () => undefined, take: () => false }, now: () => now,
    });
    const { view, backend } = world({ features: FIRST_RELEASE, catalogue: { plugins: [ourRecord(edition("2.0.0"), (name) => name)], bundles: [], words: {} }, held });
    Object.assign(backend, { catalogue: () => platform.catalogue(), npmPackage: (name: string, version?: string) => platform.npmPackage(name, version) });
    await opened(view);
    expect([held, between, view.element.textContent?.includes(text("en", "pl.pkg.readmeUnread"))]).toEqual([held, between, true]);
    healthy = true;
    // Past the gallery's five-minute keep and retry, as a seller coming back would be.
    now = 300_001;
    if (between === "load") await view.load();
    view.show({ kind: "home", view: "yours", filter: "all" } as never);
    await settle();
    for (const tab of ["overview", "skills", "overview"]) { view.show({ kind: "plugin", id: "keepa", tab } as never); await settle(); }
    // Read whole, the record is drawn from that read and asked no more, however many tabs open after.
    expect([held, between, view.element.querySelector(".pl-readme")?.textContent?.includes("Recovered cx-keepa@2.0.0."), asked]).toEqual([held, between, true, held === "0.1.0" ? ["2.0.0", "0.1.0", "2.0.0"] : ["2.0.0", "2.0.0"]]);
  }
});

describe("each control reads the one read that holds its fact", () => {
  const discover = async (view: PluginsPage): Promise<void> => { await view.load(); view.show({ kind: "home", view: "discover", filter: "all" } as never); await settle(); };
  const yours = async (view: PluginsPage): Promise<void> => { await view.load(); view.show({ kind: "home", view: "yours", filter: "all" } as never); await settle(); };
  /** What stands in Keepa's card's corner: +, ✓, a ring for what waits (the queue's, or the install the page heard turning), or nothing. */
  const corner = (view: PluginsPage): string => {
    const card = all(view.element, "[data-focus='act #/plugins/p/keepa']")[0];
    return card === undefined ? "none" : card.classList.contains("pl-queued") || card.classList.contains("pl-act-doing") ? "waits" : card.tagName === "BUTTON" ? "+" : "✓";
  };
  /** A record header's tools: the ring of what waits, or + Install. */
  const head = (view: PluginsPage): readonly [boolean, readonly string[]] => [view.element.querySelector(".pl-head-tools .pl-queued, .pl-head-tools .pl-act-doing") !== null, words(view.element, ".pl-head-tools button.primary")];

  it("draws neither + nor ✓ on Discover where the platform answered only what waits, the box's list not known", async () => {
    const { view } = world({ list: "row" });
    await discover(view);
    expect(corner(view)).toBe("none");
  });

  it("draws Keepa's ring on Discover and on its record where the platform answered only what waits, and Keepa's install waits", async () => {
    const { view } = world({ list: "row", waits: "npm:cx-keepa" });
    await discover(view);
    expect(corner(view)).toBe("waits");
    await opened(view);
    expect(head(view)).toEqual([true, []]);
  });

  it("says on Yours that what is installed could not be loaded, with Try again, and not that it is empty, where the platform answered only that nothing waits, the box's list not known", async () => {
    const { view } = world({ list: "row", waits: "" });
    await yours(view);
    expect([view.element.textContent?.includes(text("en", "pl.noneYours")), words(view.element, ".pl-body .pl-empty")]).toEqual([false, [`${text("en", "pl.unread")}${text("en", "pl.tryAgain")}`]]);
  });

  it("names no part of a bundle not installed and offers no Install the rest where the box's list is not known", async () => {
    const { view } = world({ list: "row", waits: "npm:cx-nothing-of-its" });
    await view.load();
    const bundle = CATALOGUE.bundles.find((one) => one.members.includes("keepa"))!;
    view.show({ kind: "bundle", id: bundle.id } as never);
    await settle();
    expect([all(view.element, ".pl-head .pl-head-off").length, all(view.element, ".pl-head-tools button").length]).toEqual([0, 0]);
    // A member's own install waiting leaves the bundle as it stood.
    document.body.replaceChildren();
    const waiting = world({ list: "row", waits: "npm:cx-keepa" }).view;
    await waiting.load();
    waiting.show({ kind: "bundle", id: bundle.id } as never);
    await settle();
    expect([all(waiting.element, ".pl-head .pl-head-off").length, all(waiting.element, ".pl-head-tools [aria-busy='true']").length]).toEqual([0, 0]);
  });

  it("says on Keepa's Settings that its source could not be read just now, with Try again, where the sources' read failed", async () => {
    const { view } = world({ sourcesUnread: true });
    await opened(view, "settings");
    expect([words(body(view), "p").join(" "), words(body(view), "button")]).toEqual([`${text("en", "pl.us.unread")} ${text("en", "status.retry")}`, [text("en", "status.retry")]]);
  });

  for (const over of [{ modelsUnread: true }, { sourcesUnread: true }] as const) {
    it(`draws Keepa ✓ on Discover and its row on Yours, with no word that the installed list failed, where only ${Object.keys(over)[0]}`, async () => {
      const { view } = world(over);
      await discover(view);
      expect([corner(view), view.element.textContent?.includes(text("en", "pl.unread"))]).toEqual(["✓", false]);
      await yours(view);
      expect([all(view.element, ".pl-row").length > 0, view.element.textContent?.includes(text("en", "pl.unread"))]).toEqual([true, false]);
    });
  }

  it("says no member of a bundle not installed on its Overview where the platform answered only what waits, its sources read", async () => {
    const { view } = world({ list: "row", waits: "npm:cx-nothing-of-its" });
    await view.load();
    const bundle = CATALOGUE.bundles.find((one) => one.members.includes("keepa"))!;
    view.show({ kind: "bundle", id: bundle.id } as never);
    await settle();
    const rows = words(view.element, ".pl-side-row");
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((one) => one.includes(text("en", "pl.side.notInstalled")))).toEqual([]);
  });

  /** The Overview's line for Keepa on the bundle that installs it, as the record's sources list draws it. */
  const overviewLine = async (view: PluginsPage): Promise<string> => {
    await view.load();
    view.show({ kind: "bundle", id: CATALOGUE.bundles.find((one) => one.members.includes("keepa"))!.id } as never);
    await settle();
    return all(view.element, ".pl-side-row").find((one) => one.getAttribute("href") === "#/plugins/p/keepa")?.textContent ?? "no row";
  };

  it("says nothing of Keepa's installation on its bundle's Overview where the queue holds Keepa's own install, keeping its row", async () => {
    for (const list of ["row", "waiting"] as const) {
      const line = await overviewLine(world({ list, waits: "npm:cx-keepa" }).view);
      expect([line === "no row", line.includes(text("en", "pl.side.notInstalled"))], list).toEqual([false, false]);
      document.body.replaceChildren();
    }
  });

  it("says Keepa is not installed on its bundle's Overview where the list answered without it and the queue holds another's install", async () => {
    const line = await overviewLine(world({ list: "waiting", waits: "npm:cx-nothing-of-its" }).view);
    expect(line.includes(text("en", "pl.side.notInstalled"))).toBe(true);
  });

  it("draws a failed update the queue's ends hold where the platform answered only that nothing waits, the box's list not known", async () => {
    const { view } = world({ list: "row", waits: "", ends: [{ op: "update", source: "npm:cx-keepa", ok: false, reason: "npm_failed", at: 1 }] });
    await yours(view);
    expect(words(view.element, ".pl-q-state-bad")).toEqual([text("en", "pl.fail.updateHere")]);
  });

  it("draws the queue's ring, not + Install, in a record's header where only the account's model plugins could not be read and its install waits", async () => {
    const { view } = world({ list: "waiting", modelsUnread: true });
    await opened(view);
    expect(head(view)).toEqual([true, []]);
  });
});
