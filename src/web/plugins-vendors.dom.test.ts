import { eventually } from "../shared/eventually.js";
// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { ComputerOff, EVERYTHING, FIRST_RELEASE, type Backend, type Features, type Me } from "./backend.js";
import { CATALOGUE } from "./canned-catalogue.js";
import { type Catalogue } from "./catalogue.js";
import { PluginsPage } from "./plugins-page.js";
import { appRegion, listOf, sellsOf } from "./plugins-test-kit.js";
import { text, type StringKey } from "./strings.js";

/** The page where a model maker is not a plugin: the vendors the platform serves, drawn held, with no switch, ways stored or series. */
const SERVED_ONLY: Features = Object.freeze({ ...FIRST_RELEASE, modelPlugins: false });
const signedIn = { kind: "signed_in", money: { currency: "USD", unitsPerMinor: 10_000 } } as unknown as Extract<Me, { kind: "signed_in" }>;
// The platform's models as `/me` serves them: the platform pays.
const sol = { provider: "openai", id: "gpt-6-sol", name: "GPT-6 Sol", own: "platform" } as const;
const luna = { provider: "openai", id: "gpt-6-luna", name: "GPT-6 Luna", via: "OpenAI" };
const m3 = { provider: "minimax", id: "minimax-m3", name: "MiniMax M3", own: "platform" } as const;

/** A platform that serves OpenAI and MiniMax, and answers every read a vendor's page could make, so nothing is left out for want of an answer. */
function world(over: { member?: true; chatOn?: string; packagesOff?: boolean; modelsUnread?: boolean; sourcesUnread?: boolean; series?: Record<string, unknown>; features?: Features; ownKey?: boolean; balance?: number; ways?: readonly string[]; signedIn?: boolean; enabled?: boolean; month?: number; language?: "en" | "zh"; catalogue?: Catalogue; account?: "member" | "trial" | "free"; modelMoney?: number; platformServed?: readonly { provider: string; id: string }[] | "unread"; packagesUnread?: boolean; follows?: boolean; held?: boolean; available?: readonly object[]; signsInTo?: readonly object[]; hostKey?: boolean; full?: true | "many"; placed?: readonly string[]; ticked?: readonly string[]; signIn?: Backend["signIn"]; answerSignIn?: Backend["answerSignIn"]; waysGate?: Promise<void>; providers?: readonly object[] } = {}) {
  const calls: string[] = [];
  // What a ways write stored, which the next read of the model plugins answers, as the platform's record would.
  let stored = over.ways;
  /** The writes that are refused, by name; a test adds and removes them as it goes. */
  const fails = new Set<string>();
  let ownKey = over.ownKey === true;
  let subscribed = over.signedIn ?? true;
  let hostKey = over.hostKey;
  let available = over.available ?? [sol, luna, m3];
  let series = over.series as Record<string, readonly { name: string }[]> | undefined;
  let enabled = over.enabled ?? true;
  let added: readonly string[] = [];
  // Held, a read of the model plugins answers what they were when it was asked, once the test lets it.
  let holding = false;
  const gates: PromiseWithResolvers<void>[] = [];
  const changed = vi.fn(async () => {});
  const record = (name: string, then?: (...args: unknown[]) => unknown) => vi.fn(async (...args: unknown[]) => {
    calls.push(`${name}(${args.map((arg) => JSON.stringify(arg)).join(",")})`);
    if (fails.has(name)) throw new Error("refused");
    return then?.(...args);
  });
  const backend = {
    features: over.features ?? FIRST_RELEASE, links: { signIn: "#in", account: "#account", help: "#help" }, readme: async () => undefined,
    sells: async () => sellsOf(series as never),
    catalogue: async () => over.catalogue ?? CATALOGUE, npmPackages: async () => ({ packages: [], total: 0, read_at: "2026-10-17T00:00:00.000Z" }), npmPackage: async () => { throw new Error("unknown_package"); }, packages: async () => { if (over.packagesUnread === true) throw new Error("no answer"); if (over.packagesOff === true) throw new ComputerOff(); return listOf([]); }, sources: async () => { if (over.sourcesUnread === true) throw new Error("no answer"); return []; },
    modelPlugins: async () => {
      if (over.modelsUnread === true) throw new Error("no answer");
      const asked = [...(over.held === false ? [] : [{ id: "openai", enabled, ways: stored ?? ["platform", "account:openai", "key:openai"], month: over.month ?? 800_000 }]), ...added.map((id) => ({ id, enabled: true, ways: ["platform"] }))];
      if (holding) { const gate = Promise.withResolvers<void>(); gates.push(gate); await gate.promise; }
      return asked;
    },
    models: async () => ({ current: over.chatOn === "minimax" ? { provider: "minimax", id: "minimax-m3" } : { provider: "openai", id: "gpt-6-sol" }, available, default: { provider: "minimax", id: "minimax-m3" } }),
    providers: async () => [{ id: "openai", name: "OpenAI", platformKey: true, ownKey, models: [{ id: "gpt-6-luna", name: "GPT-6 Luna", shown: true }], rates: [{ model: "gpt-6-sol", input: 20_000, output: 100_000 }] },
      ...(over.hostKey === undefined ? [] : [{ id: "openrouter", name: "OpenRouter", platformKey: false, ownKey: hostKey, models: [], rates: [] }]), ...(over.providers ?? [])],
    accounts: async () => [{ id: "openai", name: "ChatGPT", signedIn: subscribed, models: [] }],
    ...(over.account === undefined ? {} : { accountMoney: async () => ({ state: over.account, model_figure: over.modelMoney ?? 0 }), platformModels: async () => { if (over.platformServed === "unread") throw new Error("no answer"); return over.platformServed ?? [{ provider: "minimax", id: "minimax-m3" }]; } }),
    now: () => Date.parse("2026-09-28"),
    saveOwnKey: record("saveOwnKey", (provider) => { if (provider === "openrouter") hostKey = true; else ownKey = true; }),
    removeOwnKey: record("removeOwnKey", (provider) => { if (provider === "openrouter") hostKey = false; else ownKey = false; }),
    setModelWays: record("setModelWays", async (_id, ways) => { await over.waysGate; stored = ways as readonly string[]; }), setModel: record("setModel", (_id, on) => { enabled = on as boolean; }), installModel: record("installModel", (id) => { added = [...added, id as string]; }),
    signIn: over.signIn ?? record("signIn", () => { if (over.signsInTo !== undefined) available = over.signsInTo; }), signOut: record("signOut", () => { subscribed = false; }), answerSignIn: over.answerSignIn,
  } as unknown as Backend;
  const view = new PluginsPage({ say: (key, values) => text(over.language ?? "en", key as StringKey, values), language: () => over.language ?? "en", backend, me: () => (over.member === true ? { ...signedIn, organization: { role: "member" } } as typeof signedIn : over.balance === undefined ? signedIn : { ...signedIn, balance: { available: over.balance } } as typeof signedIn), ask: vi.fn(), announce: appRegion(), changed });
  document.body.append(view.element);
  return { backend, view, calls, changed, fails, hold: () => { holding = true; }, gates };
}
const settle = async (): Promise<void> => { for (let n = 0; n < 4; n += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };
async function opened(view: PluginsPage, tab?: string, id = "openai"): Promise<void> {
  await view.load();
  view.show({ kind: "plugin", id, ...(tab === undefined ? {} : { tab }) } as never);
  await settle();
}
const all = (root: ParentNode, selector: string): readonly Element[] => [...root.querySelectorAll(selector)];
const words = (root: ParentNode, selector: string): readonly string[] => all(root, selector).map((one) => one.textContent ?? "");
const tabs = (view: PluginsPage): readonly string[] => words(view.element, ".pl-tabs .pl-tab");

afterEach(() => { document.body.replaceChildren(); location.hash = ""; });

it("draws, where model makers are not plugins, a Models shelf with a card for each vendor the platform serves and each model plugin installed, held, and no row to the models' own page", async () => {
  const { view } = world({ features: SERVED_ONLY });
  await view.load();
  view.show({ kind: "home", view: "discover", filter: "all" });
  const shelf = view.element.querySelector("section.pl-shelf#models") ?? all(view.element, "section.pl-shelf").find((one) => one.querySelector("h3")?.textContent?.startsWith("Models"))!;
  // Jev serves no chat model and is listed all the same: a package that needs a model gets it through Jev's card.
  expect(all(shelf, "a.pl-card-name").map((one) => one.getAttribute("href"))).toEqual(["#/plugins/p/jev", "#/plugins/p/openai", "#/plugins/p/minimax"]);
  // A served vendor is held: its card offers no install.
  expect(all(shelf, "button")).toHaveLength(0);
  expect(all(shelf, ".pl-done-mark")).toHaveLength(3);
  expect(all(view.element, "a").map((one) => one.getAttribute("href"))).not.toContain("#/plugins/models");
  // A vendor the platform serves no model of has no card.
  expect(all(view.element, "a").map((one) => one.getAttribute("href"))).not.toContain("#/plugins/p/z-ai");
});

it("draws, where model makers are not plugins, a vendor whose subscription the platform signs in to though it serves none of its models: its card and its page, where the sign-in is", async () => {
  const { view } = world({ features: SERVED_ONLY, available: [m3], signedIn: false });
  await view.load();
  view.show({ kind: "home", view: "discover", filter: "all" });
  const shelf = all(view.element, "section.pl-shelf").find((one) => one.querySelector("h3")?.textContent?.startsWith("Models"))!;
  expect(all(shelf, "a.pl-card-name").map((one) => one.getAttribute("href"))).toEqual(["#/plugins/p/jev", "#/plugins/p/openai", "#/plugins/p/minimax"]);
  await opened(view, "settings");
  // No model of its to list, and no balance to pay with: the subscription and the key are its ways.
  expect(tabs(view)).toEqual(["Overview", "Settings"]);
  expect(words(view.element, ".pl-way-list strong")).toEqual(["Subscription", "API key"]);
  expect(view.element.querySelector("#way-account .pl-way-act button")!.textContent).toBe("Sign in");
  document.body.replaceChildren();
  // Signed in, its models come through the subscription: still none the balance pays for.
  const signed = world({ features: SERVED_ONLY, available: [m3, { provider: "openai", id: "gpt-6-sol", name: "GPT-6 Sol", via: "ChatGPT" }] });
  await opened(signed.view, "settings");
  expect(words(signed.view.element, ".pl-way-list strong")).toEqual(["Subscription", "API key"]);
});

it("draws no control in a vendor's header where model makers are not plugins, and Installed with ⋮ where they are", async () => {
  const first = world({ features: SERVED_ONLY });
  await opened(first.view);
  expect(first.view.element.querySelector("h1")!.textContent).toBe("GPT");
  expect(all(first.view.element, ".pl-head-tools > *")).toHaveLength(0);
  document.body.replaceChildren();
  const every = world({ features: EVERYTHING });
  await opened(every.view);
  // Where they are, the head says Installed and holds ⋮, and no switch: a vendor is on while it is installed (sheet 3c).
  expect([every.view.element.querySelector(".pl-head-tools [role=switch]"), every.view.element.querySelector(".pl-head-tools .pl-state")?.textContent, every.view.element.querySelector(".pl-head-tools .pl-more") !== null]).toEqual([null, "Installed", true]);
});

it("draws no Usage tab on a vendor's page, at the first release or with every feature on", async () => {
  const first = world();
  await opened(first.view, "usage");
  expect(tabs(first.view)).toEqual(["Overview", "Settings"]);
  document.body.replaceChildren();
  const every = world({ features: EVERYTHING });
  await opened(every.view, "usage");
  expect(tabs(every.view)).not.toContain("Usage");
  expect(every.view.element.querySelector(".pl-media")).toBeNull();
});

it("draws the Subscription way at the first release where the platform signs in to it, on the Overview and in Settings", async () => {
  const first = world();
  await opened(first.view);
  expect(words(first.view.element, ".pl-way-list strong")).toEqual(["Balance", "Subscription", "API key"]);
  await opened(first.view, "settings");
  expect(words(first.view.element, ".pl-way-list strong")).toEqual(["Balance", "Subscription", "API key"]);
  document.body.replaceChildren();
  const every = world({ features: EVERYTHING });
  await opened(every.view);
  expect(words(every.view.element, ".pl-way-list strong")).toContain("Subscription");
});

it("saves and forgets a person's own key from the vendor's Settings, on the key's route alone where model makers are not plugins", async () => {
  const { view, calls } = world({ features: SERVED_ONLY });
  await opened(view, "settings");
  const field = view.element.querySelector<HTMLInputElement>("#way-key input")!;
  field.value = "sk-test";
  field.dispatchEvent(new Event("input"));
  view.element.querySelector<HTMLButtonElement>("#way-key button")!.focus();
  view.element.querySelector<HTMLButtonElement>("#way-key button")!.click();
  await settle(); await settle();
  expect(calls).toEqual(['saveOwnKey("openai","sk-test")']);
  // Saved, the box is gone and no sentence says it; the keyboard is on what replaced Save.
  expect([view.element.querySelector(".pl-said"), view.element.querySelector("#way-key input")]).toEqual([null, null]);
  expect(view.element.querySelector("#way-key")!.contains(document.activeElement)).toBe(true);
  view.element.querySelector<HTMLButtonElement>("#way-key [data-focus=way-key-forget]")!.click();
  await settle(); await settle();
  expect(calls).toEqual(['saveOwnKey("openai","sk-test")', 'removeOwnKey("openai")']);
  expect(document.activeElement).toBe(view.element.querySelector("#way-key input"));
});

it("works a key row from the keyboard: Enter saves, no sentence is said and the keyboard is on what replaced the box, and × goes back to the box", async () => {
  const { view, calls } = world({ features: EVERYTHING, hostKey: false });
  await opened(view, "settings");
  const field = view.element.querySelector<HTMLInputElement>("#way-key input")!;
  expect(field.getAttribute("data-focus")).toBe("way-key-field");
  field.value = "sk-typed";
  field.dispatchEvent(new Event("input"));
  field.focus();
  // Enter while a character is still being composed is the input method's, and saves nothing.
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true }));
  await settle();
  expect(calls).toEqual([]);
  // Safari's Enter as a composition ends says key code 229, not composing: it is the input method's too, and saves nothing.
  const ime = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }); Object.defineProperty(ime, "keyCode", { value: 229 });
  field.dispatchEvent(ime);
  await settle();
  expect(calls).toEqual([]);
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  await settle(); await settle();
  const keyed = (): readonly string[] => calls.filter((call) => call.includes("OwnKey"));
  expect(keyed()).toEqual(['saveOwnKey("openai","sk-typed")']);
  expect([view.element.querySelector("#way-key")!.contains(document.activeElement), view.element.querySelector(".pl-said")]).toEqual([true, null]);
  view.element.querySelector<HTMLButtonElement>("[data-focus=way-key-forget]")!.click();
  await settle(); await settle();
  expect(keyed().at(-1)).toBe('removeOwnKey("openai")');
  expect(document.activeElement).toBe(view.element.querySelector("#way-key input"));
});

it("keeps Save off while the key's box is empty or holds spaces alone, so neither Save nor Enter saves, in both languages", async () => {
  for (const language of ["en", "zh"] as const) {
    const { view, calls } = world({ language });
    await opened(view, "settings");
    const field = view.element.querySelector<HTMLInputElement>("#way-key input")!;
    const save = (): HTMLButtonElement => view.element.querySelector<HTMLButtonElement>("#way-key button")!;
    expect([save().disabled, field.placeholder, view.element.querySelector("#way-key .pl-field-note")]).toEqual([true, "", null]);
    field.value = "   ";
    field.dispatchEvent(new Event("input"));
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
    expect([save().disabled, calls]).toEqual([true, []]);
    field.value = "sk-1";
    field.dispatchEvent(new Event("input"));
    expect(save().disabled).toBe(false);
    document.body.replaceChildren();
  }
});

it("gives the keyboard to the arriving page's title when a Plugins page is reached from another, by a link or a typed address, between Discover and Yours, and through the load that draws it again; a record's tab pressed keeps it", async () => {
  const { view } = world({ features: EVERYTHING, series: bySeries() });
  await view.load();
  view.show({ kind: "home", view: "discover", filter: "all" });
  await settle();
  const title = (): readonly [string | undefined, string | null | undefined] => [document.activeElement?.tagName, document.activeElement?.textContent];
  expect(title()).toEqual(["H1", "Plugins"]);
  // Discover and Yours are two pages: the view pressed hands the keyboard to the title.
  view.element.querySelector<HTMLElement>(".pl-views [data-key='view:yours']")!.focus();
  view.show({ kind: "home", view: "yours", filter: "all" });
  await settle();
  expect(title()).toEqual(["H1", "Plugins"]);
  view.show({ kind: "plugin", id: "openai" } as never);
  await settle();
  expect(title()).toEqual(["H1", "GPT"]);
  const settings = view.element.querySelector<HTMLElement>(".pl-tab[href$='/settings']")!;
  settings.focus();
  // A tab of the same record is the same page: the keyboard stays on the tab, drawn anew, and through a load's redraw.
  view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
  await settle();
  expect([document.activeElement?.getAttribute("data-focus"), document.activeElement?.getAttribute("aria-selected")]).toEqual(["tab settings", "true"]);
  await view.load();
  view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
  await settle();
  expect(document.activeElement?.getAttribute("data-focus")).toBe("tab settings");
  // The chat or Settings was between: an address typed there lands on the page's title as a link does, and the app's load after the
  // arrival, which draws the record again, leaves it there.
  view.leave();
  (document.activeElement as HTMLElement | null)?.blur();
  view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
  await settle();
  expect(title()).toEqual(["H1", "GPT"]);
  await view.load();
  view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
  await settle();
  expect(title()).toEqual(["H1", "GPT"]);
});

it("moves along a record's tabs by the board strip's keys, the bar one Tab stop, and along Discover and Yours by the set's, the keyboard staying on what a key took", async () => {
  const { view } = world({ features: EVERYTHING });
  await view.load();
  view.show({ kind: "plugin", id: "keepa" } as never);
  await settle();
  const tabs = (): HTMLElement[] => all(view.element, ".pl-tabs [role=tab]") as HTMLElement[];
  const hrefs = tabs().map((one) => one.getAttribute("href")!);
  expect(hrefs.length).toBeGreaterThan(2);
  // One Tab stop: the tab shown; the others are reached by the arrows.
  expect(tabs().map((one) => one.getAttribute("tabindex"))).toEqual([null, ...hrefs.slice(1).map(() => "-1")]);
  const key = (on: HTMLElement, name: string, init: KeyboardEventInit = {}): void => { on.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init })); };
  const go = async (name: string, to: number): Promise<void> => {
    key(document.activeElement as HTMLElement, name);
    expect([location.hash, document.activeElement?.getAttribute("href")]).toEqual([hrefs[to], hrefs[to]]);
    view.show({ kind: "plugin", id: "keepa", tab: hrefs[to]!.split("/").at(-1) } as never);
    await settle();
    expect([document.activeElement?.getAttribute("href"), document.activeElement?.getAttribute("aria-selected"), document.activeElement?.getAttribute("tabindex")]).toEqual([hrefs[to], "true", null]);
  };
  tabs()[0]!.focus();
  await go("ArrowRight", 1);
  await go("End", hrefs.length - 1);
  await go("ArrowRight", 0);
  await go("ArrowLeft", hrefs.length - 1);
  await go("Home", 0);
  // A key with a modifier is not the bar's.
  const at = location.hash;
  key(tabs()[0]!, "ArrowRight", { ctrlKey: true });
  expect([location.hash, document.activeElement?.getAttribute("href")]).toEqual([at, hrefs[0]]);
  // Discover and Yours: a key moves the view and the keyboard stays on it as the other view draws; a press goes to the title.
  view.show({ kind: "home", view: "discover", filter: "all" });
  await settle();
  const discover = view.element.querySelector<HTMLElement>(".pl-views [data-key='view:discover']")!;
  expect([discover.getAttribute("tabindex"), view.element.querySelector(".pl-views [data-key='view:yours']")!.getAttribute("tabindex")]).toEqual(["0", "-1"]);
  discover.focus();
  key(discover, "ArrowRight");
  expect(location.hash).toBe("#/plugins/yours/all");
  view.show({ kind: "home", view: "yours", filter: "all" });
  await settle();
  expect([document.activeElement?.getAttribute("data-key"), document.activeElement?.getAttribute("aria-selected")]).toEqual(["view:yours", "true"]);
  view.element.querySelector<HTMLElement>(".pl-views [data-key='view:discover']")!.click();
  expect(location.hash).toBe("#/plugins/discover/all");
  view.show({ kind: "home", view: "discover", filter: "all" });
  await settle();
  expect(document.activeElement?.tagName).toBe("H1");
});

it("keeps the arriving title's focus without the keyboard's ring after a pointer's press, and draws the ring after a key's", async () => {
  const { view } = world({ features: EVERYTHING, series: bySeries() });
  await view.load();
  const arrive = async (press: "pointerdown" | "keydown", to: { readonly kind: string; readonly id?: string }): Promise<readonly [string | undefined, boolean | undefined]> => {
    view.leave();
    (document.activeElement as HTMLElement | null)?.blur();
    document.dispatchEvent(new Event(press, { bubbles: true }));
    view.show(to as never);
    await settle();
    return [document.activeElement?.tagName, document.activeElement?.hasAttribute("data-pointed")];
  };
  expect(await arrive("pointerdown", { kind: "plugin", id: "openai" })).toEqual(["H1", true]);
  expect(await arrive("keydown", { kind: "plugin", id: "openai" })).toEqual(["H1", false]);
  expect(await arrive("pointerdown", { kind: "home", view: "discover", filter: "all" } as never)).toEqual(["H1", true]);
  // Leaving the title takes its quiet mark with it, so the next focus there is drawn by what brought it.
  const h1 = document.activeElement as HTMLElement;
  h1.blur();
  expect(h1.hasAttribute("data-pointed")).toBe(false);
  const css = readFileSync(join(process.cwd(), "src/web/site/app.css"), "utf8");
  expect(css).toMatch(/h1\[data-pointed\]:focus-visible \{ outline: none; \}/);
});

it("says on a vendor's Overview, in the side card's How you pay, what its card says: the balance pays, at its first priced model's rate", async () => {
  const { view } = world();
  await opened(view);
  const side = view.element.querySelector(".pl-side")!;
  expect([words(side, "h2"), all(side, ".pl-part > p").map((one) => one.textContent)]).toEqual([["How you pay"], ["Answers from your balance", expect.stringMatching(/ per M tokens in \/ out$/)]]);
  expect(view.element.querySelector(".pl-main")!.contains(side)).toBe(false);
});

it("counts no host's key as a way to the maker: an OpenRouter key held leaves GPT on its balance, and the maker's own key is said under its name", async () => {
  const { view } = world({ features: EVERYTHING, ways: ["key", "platform"], hostKey: true });
  await opened(view, "settings");
  // The balance is the one way, its switch on: no sentence above the rows repeats it.
  expect([view.element.querySelector("#way-platform [role=switch]")!.getAttribute("aria-checked"), view.element.textContent!.includes("cx uses")]).toEqual(["true", false]);
  expect(view.element.textContent).not.toContain("OpenRouter");
  document.body.replaceChildren();
  const own = world({ features: EVERYTHING, ways: ["key:openai", "platform"], ownKey: true, hostKey: true });
  await opened(own.view, "settings");
  // The maker's own key pays beside the balance, each by its switch; no order is said.
  expect([own.view.element.querySelector(".pl-order"), own.view.element.textContent!.includes("cx uses"), ...["#way-key", "#way-platform"].map((row) => own.view.element.querySelector(`${row} [role=switch]`)?.getAttribute("aria-checked"))]).toEqual([null, false, "true", "true"]);
});

it("keeps the line that a model with no way is not connected on its own Settings, as round 27 keeps it on every plugin's Settings but SP-API's", async () => {
  for (const language of ["en", "zh"] as const) {
    const { view } = world({ features: EVERYTHING, ways: [], language, signedIn: false });
    await opened(view, "settings");
    expect(view.element.querySelector(".pl-needs span")?.textContent).toBe(text(language, "pl.need.connect"));
    document.body.replaceChildren();
  }
});

it("says nothing of a plan where model makers are not plugins", async () => {
  const { view } = world({ features: SERVED_ONLY });
  await opened(view, "settings");
  // The balance's name says it: no line under it, and none names a plan.
  expect([view.element.querySelector("#way-platform .pl-row-text")!.textContent, view.element.querySelector("#way-platform .pl-row-text > .quiet")]).toEqual(["Balance", null]);
});

it("says nothing of a plan to a member, or where the account's read did not answer, and keeps every price", async () => {
  for (const account of ["member", undefined] as const) {
    const { view } = world({ ...(account === undefined ? {} : { account }), ways: ["account", "platform"] });
    await opened(view);
    expect(view.element.querySelector(".pl-account")).toBeNull();
    expect(words(view.element, "th")).toContain("In / out, per M tokens");
    view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
    await settle();
    expect(view.element.querySelector("#way-platform .pl-row-text")!.textContent).toBe("Balance");
    document.body.replaceChildren();
  }
});

it("draws a trial's model plugin by what the platform serves it, not by what its balance holds: no line of its own, the Balance row as a member's, and the balance opening the vendor and its prices only where the served models hold one of its own", async () => {
  for (const language of ["en", "zh"] as const) {
    // The balance holds money that may pay a model other than Default, but the platform serves the trial Default alone: GPT is not opened.
    const holding = world({ account: "trial", ways: ["platform"], signedIn: false, modelMoney: 5, language });
    await opened(holding.view);
    expect(holding.view.element.querySelector(".pl-account")).toBeNull();
    expect(holding.view.element.textContent).not.toMatch(language === "en" ? /During the trial/ : /试用期间/);
    expect(words(holding.view.element, "th")).not.toContain(language === "en" ? "In / out, per M tokens" : "输入 / 输出，每百万 token");
    holding.view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
    await settle();
    expect(holding.view.element.querySelector("#way-platform .pl-row-text")!.textContent).toBe(language === "en" ? "Balance" : "余额");
    expect(holding.view.element.textContent).not.toMatch(language === "en" ? /During the trial/ : /试用期间/);
    expect([...holding.view.element.querySelector(".pl-tabbody > section.pl-setting")!.children].map((part) => part.tagName)).toEqual(["H2", "UL"]);
    document.body.replaceChildren();
  }
  // The platform serves the trial one of GPT's models though its balance holds nothing for a model other than Default: the balance opens
  // GPT, and only that model carries a price.
  const served = world({ account: "trial", ways: ["platform"], signedIn: false, platformServed: [{ provider: "openai", id: "gpt-6-sol" }], available: [sol, { provider: "openai", id: "gpt-6-luna", name: "GPT-6 Luna" }, m3] });
  await opened(served.view);
  const priceOf = (name: string): string => [...served.view.element.querySelectorAll("table.pl-models tbody tr")].find((row) => row.firstElementChild?.textContent === name)!.lastElementChild!.textContent!;
  expect(words(served.view.element, "table.pl-models th")).toContain("In / out, per M tokens");
  expect([priceOf("GPT-6 Sol") !== "", priceOf("GPT-6 Luna")]).toEqual([true, ""]);
  document.body.replaceChildren();
  // Signed in, the subscription opens its models, and no price is drawn; no order is said.
  const signed = world({ account: "trial", features: EVERYTHING, ways: ["account", "platform"] });
  await opened(signed.view);
  expect(words(signed.view.element, "th")).not.toContain("In / out, per M tokens");
  signed.view.show({ kind: "plugin", id: "openai", tab: "settings" } as never);
  await settle();
  expect(signed.view.element.textContent).not.toContain("cx uses");
});

it("draws a trial whose served models could not be read as a member's: the balance opens the vendor and every price", async () => {
  for (const language of ["en", "zh"] as const) {
    const { view } = world({ account: "trial", ways: ["platform"], signedIn: false, platformServed: "unread", available: [sol, { provider: "openai", id: "gpt-6-luna", name: "GPT-6 Luna" }, m3], language });
    await opened(view);
    expect(view.element.querySelector(".pl-account")).toBeNull();
    expect(words(view.element, "table.pl-models th")).toContain(language === "en" ? "In / out, per M tokens" : "输入 / 输出，每百万 token");
    const prices = [...view.element.querySelectorAll("table.pl-models tbody tr")].map((row) => row.lastElementChild!.textContent);
    expect(prices.length).toBeGreaterThan(1);
    expect(prices.filter((price) => price === "")).toEqual([]);
    document.body.replaceChildren();
  }
});

it("draws a free account's model plugin as a member's: no line under its title, its Models tab and its order, and its sign-in and key still there", async () => {
  const drawn = async (account: "free" | "member"): Promise<readonly unknown[]> => {
    const { view } = world({ account, features: EVERYTHING, ways: ["account", "platform"] });
    await opened(view, undefined, "openai");
    const said = [view.element.querySelector(".pl-account"), words(view.element, ".pl-tab")];
    document.body.replaceChildren();
    return said;
  };
  const free = await drawn("free");
  expect(free).toEqual(await drawn("member"));
  expect(free[0]).toBeNull();
  const { view } = world({ account: "free", features: EVERYTHING, ways: ["account", "platform"] });
  await opened(view, "settings");
  expect(words(view.element, ".pl-way-list strong")).toEqual(["Balance", "Subscription", "API key"]);
});

it("keeps Settings on a vendor that is not installed, drawn as installed under the line with every control disabled and no Install of its own, and Settings on a data source that is not", async () => {
  const { view, calls } = world({ features: EVERYTHING, series: { ...bySeries(), google: [{ name: "Gemini 3.5", inChat: false, versions: [{ id: "gemini-3.5-flash", name: "Gemini 3.5 Flash", input: 300_000, output: 2_500_000 }] }] }, providers: [{ id: "google", name: "Google", platformKey: true, ownKey: false, models: [], rates: [] }] });
  await opened(view, "settings", "google");
  const tab = view.element.querySelector(".pl-tabbody")!;
  expect([tab.firstElementChild!.id, tab.firstElementChild!.textContent, tab.textContent!.includes("Not installed.")]).toEqual(["pl-after-install", "Install to set these up.", false]);
  // The balance is no way before install: its row names it and who bills it, with no press; the key's field and Save wait.
  expect(words(tab, ".pl-way-list strong")).toEqual(["Balance", "API key"]);
  expect(all(tab, "input, button").map((one) => [one.getAttribute("data-focus"), (one as HTMLInputElement).disabled, one.getAttribute("aria-describedby")])).toEqual([["way-key-field", true, "pl-after-install"], ["way-key", true, "pl-after-install"]]);
  expect([(tab.querySelector("input.pl-key") as HTMLInputElement).getAttribute("aria-label"), all(view.element, "button").filter((one) => one.textContent === "+ Install").length]).toEqual(["Paste your Google API key", 1]);
  all(view.element, "button").find((one) => one.textContent === "+ Install")!.dispatchEvent(new MouseEvent("click"));
  await settle();
  document.querySelector<HTMLButtonElement>("dialog.pl-card-dialog button.primary")?.click();
  await settle();
  expect(calls).toEqual(['installModel("google",true)']);
  await opened(view, undefined, "keepa");
  expect(tabs(view)).toEqual(["Overview", "Plugins it uses · 3", "Settings"]);
});

it("keeps a vendor's Remove key and Sign out live before install, where the account holds them, and working, while every change waits", async () => {
  const { view, calls } = world({ features: EVERYTHING, held: false, ownKey: true, signedIn: true });
  await opened(view, "settings");
  const tab = view.element.querySelector(".pl-tabbody")!;
  expect(tab.firstElementChild!.textContent).toBe("Install to set these up.");
  expect(all(tab, "button").map((one) => [one.getAttribute("data-focus"), (one as HTMLButtonElement).disabled])).toEqual([["way-account-sign-out", false], ["way-key-forget", false]]);
  await (all(tab, "button").find((one) => one.getAttribute("data-focus") === "way-key-forget") as HTMLButtonElement).click();
  await settle();
  expect(calls).toContain('removeOwnKey("openai")');
  const out = all(view.element, ".pl-tabbody button").find((one) => one.getAttribute("data-focus") === "way-account-sign-out") as HTMLButtonElement;
  out.click();
  await settle();
  // The sign-in is gone: its row offers the sign-in again, waiting for the install like every change.
  expect([calls.filter((one) => one.startsWith("signOut(")), all(view.element, ".pl-tabbody button").some((one) => one.getAttribute("data-focus") === "way-account-sign-out")]).toEqual([['signOut("openai")'], false]);
});

it("draws a vendor's ways as one bordered list, each by its mark, its name over who bills it, and ✓ › or › at the right, and a header line that says who made it, as its card does", async () => {
  const first = world();
  await opened(first.view);
  expect(first.view.element.querySelector(".pl-head-text p")!.textContent).toMatch(/^by ComChatX( · |$)/);
  const rows = all(first.view.element, "ul.pl-list.pl-way-list > li > a.pl-row");
  expect(rows.map((row) => [...row.children].map((part) => part.className))).toEqual([["pl-way-slot", "pl-row-text", "pl-go"], ["pl-way-slot", "pl-row-text", "pl-go"], ["pl-way-slot", "pl-row-text", "pl-go"]]);
  // The balance's name says who bills it; a way that pays ends on ✓ ›, one that does not on ›.
  expect(rows.map((row) => [...[...row.querySelector(".pl-row-text")!.children].map((part) => `${part.tagName}:${part.textContent}`), row.querySelector(".pl-go")!.textContent])).toEqual([
    ["STRONG:Balance", "✓›"], ["STRONG:Subscription", "SPAN:Counts against your ChatGPT subscription.", "✓›"], ["STRONG:API key", "SPAN:OpenAI bills your account.", "›"]]);
  expect(rows.map((row) => row.getAttribute("href"))).toEqual(["#/plugins/p/openai/settings", "#/plugins/p/openai/settings", "#/plugins/p/openai/settings"]);
});

const solNow = { id: "gpt-6-sol", name: "GPT-6 Sol", input: 2_000_000, output: 10_000_000 };
const solWas = { id: "gpt-5.5-sol", name: "GPT-5.5 Sol", input: 2_500_000, output: 12_000_000 };
const terra = { name: "GPT Terra", inChat: false, versions: [{ id: "gpt-6-terra", name: "GPT-6 Terra", input: 1_000_000, output: 6_000_000 }] };
/** OpenAI's series as a platform that lists them would answer: one in chat with an earlier version, two not ticked. */
const bySeries = (sol: { pinned?: string } = {}) => ({
  openai: [
    { name: "GPT Sol", inChat: true, ...sol, versions: [solNow, solWas] },
    { name: "GPT Luna", inChat: false, versions: [{ id: "gpt-6-luna", name: "GPT-6 Luna", input: 100_000, output: 500_000 }] },
    terra,
  ],
  "z-ai": [{ name: "GLM-5", inChat: false, versions: [{ id: "glm-5", name: "GLM-5", input: 600_000, output: 2_200_000 }] }],
});

it("says above a vendor's list, or in place of an empty one, what the seller does first, in each state, in both languages", async () => {
  const listed = { openai: [{ name: "GPT Sol", inChat: false, listed: true, versions: [{ id: "gpt-6-sol", name: "GPT-6 Sol", input: 0, output: 0, ways: ["account"] }] }] };
  // GPT as a vendor reached by a sign-in alone.
  const signInOnly = { ...CATALOGUE, plugins: CATALOGUE.plugins.map((one) => (one.id === "openai" ? { ...one, model: { ...one.model!, ways: ["account"] as const } } : one)) } as Catalogue;
  const line = async (over: Parameters<typeof world>[0], tab?: string, id = "openai"): Promise<readonly string[]> => {
    const { view } = world({ features: EVERYTHING, available: [], signedIn: false, ...over });
    await opened(view, tab, id);
    return [...words(view.element, ".pl-idle"), ...words(view.element, ".pl-tabbody > p.quiet")];
  };
  for (const language of ["en", "zh"] as const) {
    const say = (key: StringKey): string => text(language, key);
    // A vendor that lists its models says nothing over them: the list is what it sells, chosen in the chat's menu.
    expect(await line({ language, series: listed, ways: ["key"] })).toEqual([]);
    // Its list still empty: installed and waiting for the sign-in, or not installed, as Radius is. A vendor the balance reaches that
    // serves nothing and is not installed has no page.
    expect(await line({ language, ways: ["account"], catalogue: signInOnly })).toEqual([say("pl.mo.signInFirst")]);
    expect(await line({ language }, undefined, "radius")).toEqual([say("pl.mo.installFirst")]);
    // Installed, reached by a key it does not hold, and its list empty, as Radius's is: entering the key is what lists it.
    expect(await line({ language, ways: ["key"] })).toEqual([say("pl.mo.keyFirst")]);
    const radius = world({ features: EVERYTHING, available: [], signedIn: false, language });
    await radius.backend.installModel("radius", true);
    await opened(radius.view, undefined, "radius");
    expect(words(radius.view.element, ".pl-idle")).toEqual([say("pl.mo.keyFirst")]);
    // Signed in, and the vendor lists nothing for it: no model today, as before.
    expect(await line({ language, ways: ["account"], catalogue: signInOnly, signedIn: true })).toEqual([say("pl.mo.idle")]);
  }
  const KEYS = ["pl.mo.installFirst", "pl.mo.signInFirst", "pl.mo.keyFirst"] as const;
  expect(KEYS.map((key) => text("zh", key)))
    .toEqual(["安装后，这里会列出可用的模型。", "在「设置」中登录后，这里会列出可用的模型。", "在「设置」中填入 API Key 后，这里会列出可用的模型。"]);
  expect(KEYS.map((key) => text("en", key)))
    .toEqual(["Install it to see the models here.", "Sign in from Settings to see the models here.", "Enter an API key in Settings to see the models here."]);
});

it("draws a served model with its name and price alone, and nothing of a rating an older platform's record still carries", async () => {
  const rated = { ...sol, rating: { intelligenceIndex: 43, costPerTask: 0.37, speed: 95.4 }, ratedOn: "2026-10-26" };
  const luna = { provider: "openai", id: "gpt-6-luna", name: "GPT-6 Luna" };
  const { view } = world({ features: SERVED_ONLY, available: [rated, luna, m3] });
  await opened(view, "models");
  const headers = all(view.element, ".pl-models thead th").map((one) => one.textContent);
  const rows = all(view.element, ".pl-models tbody tr");
  expect(rows.map((row) => [...row.children].reduce((width, cell) => width + Number(cell.getAttribute("colspan") ?? "1"), 0))).toEqual(rows.map(() => headers.length));
  expect([all(view.element, ".pl-meter"), view.element.querySelector(".pl-credit")]).toEqual([[], null]);
  expect(view.element.textContent).not.toMatch(/Not rated yet|Artificial Analysis|tok\/s|\$0\.37/);
});

it("keeps a model plugin installed from Discover installed when a read begun before the install lands after the read it starts", async () => {
  const { view, calls, hold, gates } = world({ features: EVERYTHING, series: bySeries() });
  await view.load();
  view.show({ kind: "home", view: "discover", filter: "all" });
  await settle();
  const plus = (): HTMLButtonElement | undefined => [...view.element.querySelectorAll<HTMLButtonElement>("button")].find((one) => one.getAttribute("aria-label") === "Install GLM");
  hold();
  const stale = view.load();
  await settle();
  plus()!.click();
  await settle();
  document.querySelector<HTMLButtonElement>("dialog.pl-card-dialog button.primary")?.click();
  await settle();
  expect(calls).toEqual(['installModel("z-ai",true)']);
  for (const gate of gates.slice(1)) gate.resolve();
  await settle();
  expect(plus()).toBeUndefined();
  gates[0]!.resolve();
  await stale;
  await settle();
  expect(plus()).toBeUndefined();
});

it("draws a vendor under Plugins it uses and on a bundle's Plugins tab, read or not, as its row in Yours: who made it and what it is, with no reason", async () => {
  const user = { ...CATALOGUE.plugins.find((one) => one.id === "cx-sources")!, id: "asks", name: "Asks", builds: [{ on: "openai", need: "optional" as const, why: { en: "It asks GPT.", zh: "它会问 GPT。" } }] };
  const catalogue: Catalogue = { ...CATALOGUE, plugins: [...CATALOGUE.plugins, user], bundles: [{ ...CATALOGUE.bundles[0]!, id: "starter", members: ["openai"] }] };
  const openai = CATALOGUE.plugins.find((one) => one.id === "openai")!;
  const line = `by ${openai.author === "" ? "ComChatX" : openai.author} · ${openai.about.en}`;
  const rowLine = (view: PluginsPage): readonly string[] => all(view.element, ".pl-tabbody a.pl-row-link").map((one) => `${one.getAttribute("href")} ${one.closest("li")!.querySelector(".pl-row-line")!.textContent}`);
  const read = world({ features: EVERYTHING, series: bySeries(), catalogue });
  await read.view.load();
  read.view.show({ kind: "plugin", id: "asks", tab: "deps" } as never);
  await settle();
  expect([rowLine(read.view), read.view.element.querySelector(".pl-tabbody")!.textContent!.includes("It asks GPT."), all(read.view.element, ".pl-news")]).toEqual([[`#/plugins/p/openai ${line}`], false, []]);
  read.view.show({ kind: "home", view: "yours", filter: "all" });
  expect(all(read.view.element, "a.pl-row-link").find((one) => one.getAttribute("href") === "#/plugins/p/openai")!.closest("li")!.querySelector(".pl-row-line")!.textContent).toBe(line);
  expect(all(read.view.element, ".pl-news-row")).toEqual([]);
  read.view.show({ kind: "bundle", id: "starter", tab: "plugins" } as never);
  await settle();
  expect([rowLine(read.view), all(read.view.element, ".pl-news")]).toEqual([[`#/plugins/p/openai ${line}`], []]);
  document.body.replaceChildren();
  const unread = world({ features: EVERYTHING, series: bySeries(), catalogue, packagesUnread: true });
  await unread.view.load();
  unread.view.show({ kind: "plugin", id: "asks", tab: "deps" } as never);
  await settle();
  expect([all(unread.view.element, ".pl-tabbody a.pl-row-link").map((one) => one.getAttribute("href")), all(unread.view.element, ".pl-news")]).toEqual([["#/plugins/p/openai"], []]);
});

it("draws a model on a bundle's Plugins tab as its row in Yours, with no price of its own there, and installs no model with the bundle", async () => {
  // Keepa is bought with the bundle, so its install card opens.
  const catalogue: Catalogue = { ...CATALOGUE, bundles: [{ ...CATALOGUE.bundles[0]!, id: "starter", members: ["openai", "keepa"] }] };
  const { view } = world({ features: EVERYTHING, catalogue, held: false });
  await view.load();
  view.show({ kind: "bundle", id: "starter", tab: "plugins" } as never);
  await settle();
  const row = view.element.querySelector('.pl-tabbody a.pl-row-link[href="#/plugins/p/openai"]')!.closest("li")!;
  expect([row.querySelector(".pl-price"), row.querySelector(".pl-row-end [data-focus^='act ']")?.getAttribute("aria-label")]).toEqual([null, "Install GPT"]);
  view.element.querySelector<HTMLButtonElement>(".pl-head-tools button.primary")!.click();
  await settle();
  // A press installs the packages on the list and what they cannot work without: the model is not on the card.
  expect(words(document.querySelector("dialog")!, ".pl-card-rows .pl-row-name strong")).toEqual(["Keepa API", "Data Source Core"]);
});

it("keeps a sign-in's chosen answer turning through the card drawn anew, and takes a press of it drawn anew as none", async () => {
  const taken = Promise.withResolvers<boolean>();
  const answers: string[] = [];
  const w = world({ features: EVERYTHING, signedIn: false,
    signIn: (_account, steps) => { steps?.heard?.({ kind: "ask", masked: false, dialog: { id: "s:2", method: "select", title: "Which plan?", options: ["Plus", "Pro"] } }); return new Promise(() => {}); },
    answerSignIn: async (_account, _id, answer) => { answers.push(JSON.stringify(answer)); return taken.promise; } });
  await opened(w.view, "settings");
  w.view.element.querySelector<HTMLButtonElement>("#way-account .pl-way-act button")!.click();
  await settle();
  const pro = (): HTMLButtonElement => all(w.view.element, ".dialog-options button").find((one) => one.textContent?.startsWith("Pro"))! as HTMLButtonElement;
  const first = pro();
  first.click();
  await settle();
  // Sending redraws the card: the answer drawn anew still turns, and a press of it is no second answer.
  const again = pro();
  expect(again).not.toBe(first);
  again.click();
  await settle();
  expect([answers, again.getAttribute("aria-busy"), again.querySelector(".pl-spin") !== null, all(w.view.element, ".dialog-options button").filter((one) => one !== again).map((one) => one.getAttribute("aria-disabled"))])
    .toEqual([['{"value":"Pro"}'], "true", true, ["true"]]);
  taken.resolve(true);
  await settle();
  expect(answers).toHaveLength(1);
});

it("gives a sign-in's card back whole when its answer is refused after the card was drawn anew, the keyboard on the answer pressed throughout", async () => {
  const taken = Promise.withResolvers<boolean>();
  const answers: string[] = [];
  const w = world({ features: EVERYTHING, signedIn: false,
    signIn: (_account, steps) => { steps?.heard?.({ kind: "ask", masked: false, dialog: { id: "s:2", method: "select", title: "Which plan?", options: ["Plus", "Pro"] } }); return new Promise(() => {}); },
    answerSignIn: async (_account, _id, answer) => { answers.push(JSON.stringify(answer)); return taken.promise; } });
  await opened(w.view, "settings");
  w.view.element.querySelector<HTMLButtonElement>("#way-account .pl-way-act button")!.click();
  await settle();
  const options = (): HTMLButtonElement[] => [...w.view.element.querySelectorAll<HTMLButtonElement>(".dialog-options button")];
  const first = options()[1]!;
  first.focus();
  first.click();
  await settle();
  // Sending draws the card anew: the keyboard is on the new Pro, which turns.
  const pressed = options()[1]!;
  expect([pressed !== first, document.activeElement === pressed, pressed.getAttribute("aria-busy")]).toEqual([true, true, "true"]);
  taken.resolve(false);
  await settle();
  // Refused, every answer of the card as it stands is pressable again, the keyboard still on the one pressed.
  const after = options();
  expect([after.map((one) => [one.getAttribute("aria-busy"), one.getAttribute("aria-disabled"), one.querySelector(".pl-spin") !== null]), document.activeElement === after[1]])
    .toEqual([[[null, null, false], [null, null, false]], true]);
  after[0]!.click();
  await settle();
  expect(answers).toEqual(['{"value":"Pro"}', '{"value":"Plus"}']);
});


it("offers the balance's switch, off, on a card whose balance is switched off, and a press writes it on", async () => {
  const { view, calls } = world({ features: EVERYTHING, ways: [] });
  await opened(view, "settings");
  const turn = view.element.querySelector<HTMLElement>("#way-platform [role=switch]");
  expect(turn?.getAttribute("aria-checked")).toBe("false");
  turn!.click();
  await eventually(() => { expect(calls).toContain('setModelWays("openai",["platform"])'); });
});

it("keeps both of two switches a seller turns off on one card before the first is answered, in the record and on the page", async () => {
  const gate = Promise.withResolvers<void>();
  const { view, calls } = world({ features: EVERYTHING, ways: ["platform", "key:openai"], ownKey: true, waysGate: gate.promise });
  await opened(view, "settings");
  const turn = (row: string): HTMLElement => view.element.querySelector<HTMLElement>(`${row} [role=switch]`)!;
  turn("#way-platform").click();
  turn("#way-key").click();
  gate.resolve();
  await eventually(() => { expect(calls.filter((one) => one.startsWith("setModelWays"))).toEqual(['setModelWays("openai",["key:openai"])', 'setModelWays("openai",[])']); });
  await eventually(() => { expect(["#way-platform", "#way-key"].map((row) => turn(row).getAttribute("aria-checked"))).toEqual(["false", "false"]); });
});

it("ticks in Overview a key held but switched off as not connected, and a member is not told of it", async () => {
  const ticked = async (member?: true): Promise<readonly string[]> => {
    const { view } = world({ features: EVERYTHING, ways: ["platform"], ownKey: true, signedIn: false, ...(member === undefined ? {} : { member }) });
    await opened(view);
    const rows = all(view.element, ".pl-way-list li").map((one) => `${one.querySelector("strong")?.textContent ?? ""}${one.querySelector(".pl-on") === null ? "" : " ✓"}`);
    document.body.replaceChildren();
    return rows;
  };
  expect(await ticked()).toEqual(["Balance ✓", "Subscription", "API key"]);
  expect(await ticked(true)).toEqual(["Balance ✓"]);
});

it("turns a model plugin's way and keeps its settings open where the account's sources could not be read, its model plugins read", async () => {
  const { view, calls } = world({ features: EVERYTHING, ways: [], sourcesUnread: true });
  await opened(view, "settings");
  const tab = view.element.querySelector(".pl-tabbody")!;
  expect(all(tab, "[role=switch]").length > 0).toBe(true);
  // Nothing is shut that is not shut with every read answered: a key's Save waits for a key typed, as ever.
  const shut = (root: Element): readonly string[] => all(root, "input, button").filter((one) => (one as HTMLInputElement).disabled).map((one) => one.getAttribute("data-focus") ?? one.textContent ?? "");
  const plain = world({ features: EVERYTHING, ways: [] });
  await opened(plain.view, "settings");
  expect(shut(tab)).toEqual(shut(plain.view.element.querySelector(".pl-tabbody")!));
  view.element.querySelector<HTMLElement>("#way-platform [role=switch]")!.click();
  await eventually(() => { expect(calls).toContain('setModelWays("openai",["platform"])'); });
});

// A model plugin is the account's: with cx's computer off its ways turn and its header's tools work as with it on.
for (const list of ["read", "off", "failed"] as const) {
  it(`turns a model plugin's way and keeps its header's tools whatever cx's computer's list says: list ${list}`, async () => {
    const { view, calls } = world({ features: EVERYTHING, ways: [], packagesOff: list === "off", packagesUnread: list === "failed" });
    await opened(view, "settings");
    expect(all(view.element, ".pl-head-tools button").length > 0).toBe(true);
    view.element.querySelector<HTMLElement>("#way-platform [role=switch]")!.click();
    await eventually(() => { expect(calls).toContain('setModelWays("openai",["platform"])'); });
  });
}
