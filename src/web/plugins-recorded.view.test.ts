// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { FIRST_RELEASE, type Backend, type Me, type Package } from "./backend.js";
import { CATALOGUE } from "./canned-catalogue.js";
import { withRecords } from "./catalogue.js";
import { REREAD_MS } from "./plugins-clicks.js";
import { heldWhy } from "./plugins-item.js";
import { PluginsPage } from "./plugins-page.js";
import { clickStub } from "./plugins-test-kit.js";
import { text, type StringKey } from "./strings.js";

const plugin = { id: "rec-click", name: "Rec click", author: "ComChatX", section: "extensions" as const, about: { en: "A click's fixture", zh: "A click's fixture" }, builds: [], box: { package: "rec-click", source: "npm:rec-click", skills: [] } };
const catalogue = withRecords(CATALOGUE, { plugins: [plugin] });
const pack = { name: "rec-click", source: "npm:rec-click", version: "1.0.0", enabled: true } as Package;
const RECORD = "#/plugins/p/rec-click";
const settle = async (): Promise<void> => { for (let n = 0; n < 12; n++) await Promise.resolve(); await vi.advanceTimersByTimeAsync(0); };
const pages: PluginsPage[] = [];
afterEach(() => { for (const page of pages.splice(0)) page.leave(); vi.clearAllTimers(); vi.useRealTimers(); document.body.replaceChildren(); location.hash = ""; });

/**
 * A page over a box that ends nothing until released, whose list read after a click is written down is held until `read` is resolved:
 * what the page draws in between is what the platform's record alone says.
 */
function world(language: "en" | "zh", start: readonly Package[], at: "off" | "starting" | "on" = "on") {
  let power = at;
  const box = clickStub(start); box.world.hold = true;
  const read = Promise.withResolvers<void>();
  let holding = false;
  const send = async (kind: "installPackage" | "setPackage", source: string, on: boolean) => { const click = await box[kind](source, on); holding = true; return click; };
  const backend = {
    features: FIRST_RELEASE, links: { signIn: "#in", account: "#account", help: "#help" },
    catalogue: async () => catalogue, packages: async () => { if (holding) await read.promise; return box.packages(); },
    sources: async () => [], models: async () => undefined, accounts: async () => [], providers: async () => [], modelPlugins: async () => [], sells: async () => ({}), chatOffer: async () => undefined,
    readme: async () => undefined, now: () => Date.UTC(2026, 9, 22), npmPackages: async () => ({ packages: [], total: 0, read_at: "2026-10-22T00:00:00Z" }),
    installPackage: (source: string, on: boolean) => send("installPackage", source, on), setPackage: (source: string, on: boolean) => send("setPackage", source, on),
  } as unknown as Backend;
  const say = (key: StringKey, values?: Record<string, string | number>): string => text(language, key, values);
  const page = new PluginsPage({ power: () => power, backend, language: () => language, say: (key, values) => say(key as StringKey, values), me: () => ({ kind: "signed_in", money: { currency: "USD", unitsPerMinor: 10_000 } }) as Extract<Me, { kind: "signed_in" }>, ask: () => undefined, announce: () => undefined, changed: async () => undefined });
  pages.push(page); document.body.append(page.element);
  return { box, page, say, release: (): void => { holding = false; read.resolve(); }, power: (now: "off" | "starting" | "on"): void => { power = now; } };
}

/** What stands in ✓'s place for an install the computer runs at once: the turning ring. */
const RUNS = "[aria-busy=true]";
const toast = (page: PluginsPage): string => page.element.querySelector(".pl-toast")?.textContent ?? "";
const row = (page: PluginsPage): HTMLElement | null => page.element.querySelector<HTMLElement>(`a.pl-row-link[href="${RECORD}"]`)?.closest("li") ?? null;
const show = async (page: PluginsPage, hash: string, route: Parameters<PluginsPage["show"]>[0]): Promise<void> => { location.hash = hash; page.show(route); await settle(); };

for (const language of ["en", "zh"] as const) for (const act of ["install", "off", "on", "remove"] as const) {
  it(`draws ${act} as clicked on every surface the moment the platform writes it down, before the list read after it answers: ${language}`, async () => {
    vi.useFakeTimers();
    const { box, page, say, release } = world(language, act === "install" ? [] : [{ ...pack, enabled: act !== "on" }]);
    location.hash = RECORD; await page.load();
    if (act === "remove") await show(page, "#/plugins/yours/all", { kind: "home", view: "yours", filter: "all" });
    await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    if (act === "install") page.element.querySelector<HTMLButtonElement>(".pl-head-tools button.primary")!.click();
    else if (act === "off" || act === "on") page.element.querySelector<HTMLButtonElement>(".pl-head .f-switch")!.click();
    else { page.element.querySelector<HTMLButtonElement>(".pl-more")!.click(); page.element.querySelector<HTMLButtonElement>(".pl-head-tools .f-menu [role=menuitem]")!.click(); }
    await settle();
    const dialog = document.querySelector<HTMLDialogElement>("dialog.pl-card-dialog");
    if (dialog !== null) history.replaceState({}, "", location.href);
    dialog?.querySelector<HTMLButtonElement>("button.primary")?.click();
    await settle();
    expect(box.world.sent.map((click) => click.op)).toEqual([act]);
    // Written down; the list read after it has not answered.
    if (act === "install") {
      // In the queue, not installed: it runs at once, the turning ring in ✓'s place; and the one sentence every press says.
      expect([page.element.querySelector(`.pl-head-tools ${RUNS}`) !== null, page.element.querySelector(".pl-done") === null]).toEqual([true, true]);
      expect(toast(page)).toBe(say("pl.q.added"));
    } else if (act === "remove") {
      expect(location.hash).toBe("#/plugins/yours/all");
      await show(page, "#/plugins/yours/all", { kind: "home", view: "yours", filter: "all" });
      expect(row(page)).toBeNull();
    } else {
      expect(page.element.querySelector(".pl-head .f-switch")?.getAttribute("aria-checked")).toBe(String(act === "on"));
      await show(page, "#/plugins/yours/all", { kind: "home", view: "yours", filter: "all" });
      // The row's switch says it, with no Off beside the name (sheet 1).
      expect([row(page)?.querySelector(".f-switch")?.getAttribute("aria-checked"), row(page)?.textContent?.includes(say("pl.off"))]).toEqual([String(act === "on"), false]);
      await show(page, RECORD, { kind: "plugin", id: "rec-click" });
      expect(page.element.querySelector(".pl-head .f-switch")?.getAttribute("aria-checked")).toBe(String(act === "on"));
    }
    // The list then answers: what the record drew stands, and the sentence is not said a second time.
    page.element.querySelector(".pl-toast")!.textContent = "";
    release(); await vi.advanceTimersByTimeAsync(REREAD_MS); await settle();
    if (act === "install") { expect(page.element.querySelector(`.pl-head-tools ${RUNS}`)).not.toBeNull(); expect(toast(page)).toBe(""); }
    else if (act === "remove") expect(row(page)).toBeNull();
    else expect(page.element.querySelector(".pl-head .f-switch")?.getAttribute("aria-checked")).toBe(String(act === "on"));
  });
}

for (const language of ["en", "zh"] as const) {
  it(`says an install from Discover's + went to the queue the moment it is written down, and once, its card's corner the turning ring: ${language}`, async () => {
    vi.useFakeTimers();
    const { box, page, say, release } = world(language, []);
    location.hash = RECORD; await page.load();
    await show(page, "#/plugins/discover/plugins/extensions", { kind: "home", view: "discover", filter: "plugins", shelf: "extensions" });
    page.element.querySelector(`a.pl-card-name[href="${RECORD}"]`)?.closest(".pl-card")?.querySelector<HTMLButtonElement>("button.pl-act")!.click();
    await settle();
    expect(box.world.sent.map((click) => click.op)).toEqual(["install"]);
    expect(toast(page)).toBe(say("pl.q.added"));
    const corner = page.element.querySelector(`a.pl-card-name[href="${RECORD}"]`)?.closest(".pl-card")?.querySelector<HTMLElement>(RUNS);
    expect([corner?.getAttribute("aria-label"), corner?.getAttribute("href")]).toEqual([say("pl.doing.installName", { name: plugin.name }), null]);
    page.element.querySelector(".pl-toast")!.textContent = "";
    release(); await vi.advanceTimersByTimeAsync(REREAD_MS); await settle();
    expect(toast(page)).toBe("");
  });
}

for (const power of ["on", "off", "starting"] as const) for (const act of ["install", "off", "remove"] as const) {
  it(`sends a plugin's ${act} only while cx's computer is on, here ${power}: off or starting, the press does nothing, and nothing waits for the next start`, async () => {
    vi.useFakeTimers();
    const { box, page } = world("en", act === "install" ? [] : [{ ...pack, enabled: true }], power);
    location.hash = RECORD; await page.load();
    await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    if (act === "install") page.element.querySelector<HTMLButtonElement>(".pl-head-tools button.primary")!.click();
    else if (act === "off") page.element.querySelector<HTMLButtonElement>(".pl-head .f-switch")!.click();
    else { page.element.querySelector<HTMLButtonElement>(".pl-more")!.click(); page.element.querySelector<HTMLButtonElement>(".pl-head-tools .f-menu [role=menuitem]")!.click(); }
    await settle();
    document.querySelector<HTMLDialogElement>("dialog.pl-card-dialog")?.querySelector<HTMLButtonElement>("button.primary")?.click();
    // The card goes back in history before its work; happy-dom carries out no Back, so the card closes at its own bound.
    await vi.advanceTimersByTimeAsync(1_000);
    await settle();
    // On, the same press sends its one click: the steps above reach the send.
    if (power === "on") expect(box.world.sent.map((click) => [click.op, click.source])).toEqual([[act, "npm:rec-click"]]);
    else expect([box.world.sent, toast(page), page.element.querySelector(".pl-head-tools [aria-busy=true], .pl-head-tools a.pl-queued")]).toEqual([[], "", null]);
  });
}

const shownTip = (): string | undefined => [...document.querySelectorAll<HTMLElement>(".f-tip")].find((one) => !one.hidden)?.textContent ?? undefined;
const held = (key: Element | null | undefined): readonly (string | null | undefined)[] => [key?.getAttribute("aria-disabled"), key?.getAttribute("aria-describedby"), document.getElementById("pl-held-why")?.textContent];

for (const power of ["off", "starting"] as const) for (const act of ["install", "off", "remove"] as const) {
  it(`holds a plugin's ${act} key off while cx's computer is ${power}: the page's off look, kept in reach, the one tip at its press, no card and nothing sent`, async () => {
    vi.useFakeTimers();
    const { box, page } = world("en", act === "install" ? [] : [{ ...pack, enabled: true }], power);
    location.hash = RECORD; await page.load();
    await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    if (act === "remove") page.element.querySelector<HTMLButtonElement>(".pl-more")!.click();
    const key = page.element.querySelector<HTMLElement>(act === "install" ? ".pl-head-tools button.primary" : act === "off" ? ".pl-head .f-switch" : ".pl-head-tools .f-menu [role=menuitem]")!;
    expect(held(key)).toEqual(["true", "pl-held-why", text("en", "pl.offManage")]);
    key.click();
    await settle();
    // A press says why, and the menu that holds 移除 stays open over it.
    expect([shownTip(), document.querySelector("dialog[open]"), box.world.sent, page.element.querySelector(".pl-head .f-switch")?.getAttribute("aria-checked") ?? null, act === "remove" ? page.element.querySelector<HTMLElement>(".pl-head-tools .f-menu")?.hidden : false])
      .toEqual([text("en", "pl.offManage"), null, [], act === "install" ? null : "true", false]);
  });
}

it("holds a record's keys off as cx's computer goes off with the record on screen, and lets them go as it comes on", async () => {
  vi.useFakeTimers();
  const { page, power } = world("en", []);
  location.hash = RECORD; await page.load();
  await show(page, RECORD, { kind: "plugin", id: "rec-click" });
  const install = (): HTMLElement | null => page.element.querySelector<HTMLElement>(".pl-head-tools button.primary");
  expect(install()?.hasAttribute("aria-disabled")).toBe(false);
  power("off"); page.draw();
  expect(held(install())).toEqual(["true", "pl-held-why", text("en", "pl.offManage")]);
  power("on"); page.draw();
  expect(install()?.hasAttribute("aria-disabled")).toBe(false);
});

it("draws the chat's install key held off once told cx's computer's power moved, and pressable again as it comes on", async () => {
  vi.useFakeTimers();
  const { page, power, box } = world("en", []);
  await page.load();
  const rows = page.chatRows(["rec-click"], {});
  document.body.append(rows);
  await settle();
  const add = (): HTMLElement | null => rows.querySelector<HTMLElement>(".pc-add");
  expect(add()?.hasAttribute("aria-disabled")).toBe(false);
  power("off");
  page.powered();
  expect(held(add())).toEqual(["true", "pl-held-why", text("en", "pl.offManage")]);
  add()!.click();
  await settle();
  expect([shownTip(), document.querySelector("dialog[open]"), box.world.sent]).toEqual([text("en", "pl.offManage"), null, []]);
  power("on");
  page.powered();
  expect(add()?.hasAttribute("aria-disabled")).toBe(false);
});

it("opens nothing and says nothing where an address names the card of a key held off, the page's list kept from before the computer went off", async () => {
  vi.useFakeTimers();
  const { box, page, power } = world("en", [{ ...pack, enabled: true }]);
  location.hash = RECORD; await page.load();
  await show(page, RECORD, { kind: "plugin", id: "rec-click" });
  power("off"); page.draw();
  await show(page, `${RECORD}?card=remove:p:rec-click`, { kind: "plugin", id: "rec-click" });
  expect([location.hash, shownTip(), document.querySelector("dialog[open]"), box.world.sent, page.element.querySelector<HTMLElement>(".pl-head-tools .f-menu")?.hidden])
    .toEqual([RECORD, undefined, null, [], true]);
});

it("takes the held install key's tip away with the key as cx's computer comes on, the chat's new key pressable and saying nothing", async () => {
  vi.useFakeTimers();
  const { page, power } = world("en", [], "starting");
  await page.load();
  const rows = page.chatRows(["rec-click"], {});
  document.body.append(rows);
  await settle();
  rows.querySelector<HTMLElement>(".pc-add")!.click();
  expect(shownTip()).toBe(text("en", "pl.offManage"));
  power("on"); page.powered();
  expect([shownTip(), rows.querySelector(".pc-add")?.hasAttribute("aria-disabled")]).toEqual([undefined, false]);
});

it("holds off what changes cx's computer while it is not on, a bundle too, and never a model plugin's keys, which are the account's", () => {
  const say = (key: StringKey): string => text("en", key);
  const model = { ...plugin, id: "model-one", model: {} } as unknown as Parameters<typeof heldWhy>[1];
  const bundle = CATALOGUE.bundles[0]!;
  expect([heldWhy("off", plugin, say), heldWhy("starting", bundle, say), heldWhy("on", plugin, say), heldWhy(undefined, plugin, say), heldWhy("off", model, say)])
    .toEqual([text("en", "pl.offManage"), text("en", "pl.offManage"), undefined, undefined, undefined]);
});

for (const language of ["en", "zh"] as const) for (const origin of ["record", "discover"] as const) {
  it(`says a failed install nowhere but the queue, which keeps it by its mark and words with no reason, the retry mark and ×, wherever the press began; the record offers Install again: ${language}, ${origin}`, async () => {
    vi.useFakeTimers();
    const { box, page, say, release } = world(language, []);
    location.hash = RECORD; await page.load();
    if (origin === "record") await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    else await show(page, "#/plugins/discover/plugins/extensions", { kind: "home", view: "discover", filter: "plugins", shelf: "extensions" });
    const press = origin === "record" ? page.element.querySelector<HTMLButtonElement>(".pl-head-tools button.primary")
      : page.element.querySelector(`a.pl-card-name[href="${RECORD}"]`)?.closest(".pl-card")?.querySelector<HTMLButtonElement>("button.pl-act");
    press!.click(); await settle();
    expect(box.world.sent).toHaveLength(1);
    await show(page, "#/plugins/p/cx-sources", { kind: "plugin", id: "cx-sources" });
    box.world.fail = "pi_failed"; box.release(); release(); await vi.advanceTimersByTimeAsync(REREAD_MS); await settle();
    // No toast says it (as ruled): the queue does.
    expect(toast(page)).not.toContain(say("pl.fail.install", { name: plugin.name }));
    await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    // Its head says it where + Install stood, with 重试 and ✕ (correction 2), and no line of its own.
    expect([page.element.querySelector(".pl-head-tools button.primary"), page.element.querySelector(".pl-head-tools .pl-q-state-bad")?.textContent, page.element.querySelectorAll(".pl-head-tools .f-marks .f-icon").length, page.element.querySelector(".pl-failed")])
      .toEqual([null, say("pl.fail.installHere"), 2, null]);
    await show(page, "#/plugins/yours/all", { kind: "home", view: "yours", filter: "all" });
    const failed = page.element.querySelector<HTMLElement>('.pl-queue li[data-source="npm:rec-click"]');
    expect([failed?.querySelector(".pl-q-state-bad")?.textContent, failed?.textContent?.includes("pi_failed")]).toEqual([say("pl.fail.installHere"), false]);
    expect([...failed!.querySelectorAll("button")].map((button) => button.getAttribute("aria-label"))).toEqual([say("pl.q.retryInstall", { name: plugin.name }), say("pl.q.cancelInstall", { name: plugin.name })]);
  });
}
