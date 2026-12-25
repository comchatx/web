// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { FIRST_RELEASE, type Backend, type Me, type Package } from "./backend.js";
import { CATALOGUE } from "./canned-catalogue.js";
import { withRecords } from "./catalogue.js";
import { REREAD_MS } from "./plugins-clicks.js";
import { wakes } from "./plugins-item.js";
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
  // 开机's road: none answers until a test says how it ends.
  const starts = { asked: 0, ends: async (): Promise<boolean> => false };
  const wake = (): Promise<boolean> => { starts.asked += 1; return starts.ends(); };
  const page = new PluginsPage({ power: () => power, wake, offWhy: () => ({ key: "cx.computer.failed" }), backend, language: () => language, say: (key, values) => say(key as StringKey, values), me: () => ({ kind: "signed_in", money: { currency: "USD", unitsPerMinor: 10_000 } }) as Extract<Me, { kind: "signed_in" }>, ask: () => undefined, announce: () => undefined, changed: async () => undefined });
  pages.push(page); document.body.append(page.element);
  return { box, page, say, starts, release: (): void => { holding = false; read.resolve(); }, power: (now: "off" | "starting" | "on"): void => { power = now; } };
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
      // cx's computer on, the removal is under way: the row stands, its switch the turning ring, until the list says it ended.
      expect(row(page)?.querySelector(`.f-switch${RUNS}`)).not.toBeNull();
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
    else if (act === "remove") expect(row(page)?.querySelector(`.f-switch${RUNS}`)).not.toBeNull();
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

const pressKey = async (page: PluginsPage, act: "install" | "off" | "remove"): Promise<void> => {
  if (act === "install") page.element.querySelector<HTMLButtonElement>(".pl-head-tools button.primary")!.click();
  else if (act === "off") page.element.querySelector<HTMLButtonElement>(".pl-head .f-switch")!.click();
  else { page.element.querySelector<HTMLButtonElement>(".pl-more")!.click(); page.element.querySelector<HTMLButtonElement>(".pl-head-tools .f-menu [role=menuitem]")!.click(); }
  await settle();
  document.querySelector<HTMLDialogElement>("dialog.pl-card-dialog")?.querySelector<HTMLButtonElement>("button.primary")?.click();
  // The card goes back in history before its work; happy-dom carries out no Back, so the card closes at its own bound.
  await vi.advanceTimersByTimeAsync(1_000);
  await settle();
};

for (const power of ["on", "off", "starting"] as const) for (const act of ["install", "off", "remove"] as const) {
  it(`sends a plugin's ${act} once cx's computer is on, here ${power}: off or starting, the press starts it first, by 开机's own road`, async () => {
    vi.useFakeTimers();
    const { box, page, starts, power: set } = world("en", act === "install" ? [] : [{ ...pack, enabled: true }], power);
    starts.ends = async () => { set("on"); return true; };
    location.hash = RECORD; await page.load();
    await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    await pressKey(page, act);
    expect([box.world.sent.map((click) => [click.op, click.source]), starts.asked]).toEqual([[[act, "npm:rec-click"]], power === "on" ? 0 : 1]);
  });

  if (power !== "on") it(`drops a plugin's ${act} pressed while cx's computer is ${power} once its start fails: nothing sent, the key as it was, the start's own sentence`, async () => {
    vi.useFakeTimers();
    const { box, page, starts } = world("en", act === "install" ? [] : [{ ...pack, enabled: true }], power);
    location.hash = RECORD; await page.load();
    await show(page, RECORD, { kind: "plugin", id: "rec-click" });
    await pressKey(page, act);
    expect([box.world.sent, starts.asked, toast(page), page.element.querySelector(".pl-head-tools [aria-busy=true]"), page.element.querySelector(".pl-head .f-switch")?.getAttribute("aria-checked") ?? null])
      .toEqual([[], 1, text("en", "cx.computer.failed"), null, act === "install" ? null : "true"]);
  });
}

/** The switch on the record's head, or on its row in Yours. */
const switchOn = (page: PluginsPage, surface: "record" | "row"): HTMLElement | null =>
  surface === "record" ? page.element.querySelector<HTMLElement>(".pl-head .f-switch") : row(page)?.querySelector<HTMLElement>(".f-switch") ?? null;
/** How a switch is drawn: the side it shows, whether it is busy, and which of the two busy looks it has. */
const looks = (one: HTMLElement | null): readonly unknown[] => [one?.getAttribute("aria-checked"), one?.getAttribute("aria-busy") ?? null, one?.classList.contains("f-wakes"), one?.classList.contains("f-asked")];
const open = async (page: PluginsPage, surface: "record" | "row"): Promise<void> => {
  location.hash = RECORD; await page.load();
  if (surface === "record") await show(page, RECORD, { kind: "plugin", id: "rec-click" });
  else await show(page, "#/plugins/yours/all", { kind: "home", view: "yours", filter: "all" });
};

for (const surface of ["record", "row"] as const) for (const was of [true, false]) {
  it(`draws a switch pressed while cx's computer is on as pressed from the press on, with no busy look while its write is out, and as the list says once it ends: ${surface}, ${was ? "on to off" : "off to on"}`, async () => {
    vi.useFakeTimers();
    const { box, page, release } = world("zh", [{ ...pack, enabled: was }], "on");
    const write = Promise.withResolvers<void>();
    const set = box.setPackage;
    box.setPackage = async (source, on) => { await write.promise; return set(source, on); };
    await open(page, surface);
    switchOn(page, surface)!.click();
    await settle();
    // The write is out: the switch shows the side pressed, takes no second press, and is drawn with nothing more.
    expect(looks(switchOn(page, surface))).toEqual([String(!was), "true", false, true]);
    // Written down, it is drawn as the click the list says waits, with nothing busy, as before.
    write.resolve(); await settle();
    expect(looks(switchOn(page, surface))).toEqual([String(!was), null, false, false]);
    release(); await vi.advanceTimersByTimeAsync(REREAD_MS); await settle();
    expect(looks(switchOn(page, surface))).toEqual([String(!was), null, false, false]);
  });

  it(`puts a switch pressed while cx's computer is on back where it stood when the platform refuses the write, and says so as main does: ${surface}, ${was ? "on to off" : "off to on"}`, async () => {
    vi.useFakeTimers();
    const { box, page, say } = world("zh", [{ ...pack, enabled: was }], "on");
    box.world.refuse = "refused";
    await open(page, surface);
    switchOn(page, surface)!.click();
    await settle();
    await vi.advanceTimersByTimeAsync(100); await settle();
    // A row says it in main's toast; the record's head in its own failure line, with 重试.
    const said = surface === "row" ? toast(page) : page.element.querySelector(".pl-failed")?.textContent ?? "";
    const words = surface === "row" ? say(was ? "pl.toastNotOff" : "pl.toastNotOn", { name: plugin.name }) : `${say(was ? "pl.fail.off" : "pl.fail.on", { name: plugin.name })}${say("pl.tryAgain")}`;
    expect([looks(switchOn(page, surface)), box.world.sent, said]).toEqual([[String(was), null, false, false], [], words]);
  });

  it(`keeps a switch pressed while cx's computer is off where it stood, the busy ring turning in its thumb, and draws it pressed once the computer is on: ${surface}, ${was ? "on to off" : "off to on"}`, async () => {
    vi.useFakeTimers();
    const { box, page, starts, power, release } = world("zh", [{ ...pack, enabled: was }], "off");
    const started = Promise.withResolvers<boolean>();
    starts.ends = () => started.promise;
    await open(page, surface);
    switchOn(page, surface)!.click();
    await settle();
    expect([looks(switchOn(page, surface)), box.world.sent, starts.asked]).toEqual([[String(was), "true", true, false], [], 1]);
    power("on"); started.resolve(true); await settle();
    expect([looks(switchOn(page, surface)), box.world.sent.map((click) => click.op)]).toEqual([[String(!was), null, false, false], [was ? "off" : "on"]]);
    release(); await vi.advanceTimersByTimeAsync(REREAD_MS); await settle();
    expect(looks(switchOn(page, surface))).toEqual([String(!was), null, false, false]);
  });
}

it("draws a record's keys as when on while cx's computer is off: no off look and no tip", async () => {
  vi.useFakeTimers();
  const { page } = world("en", [], "off");
  location.hash = RECORD; await page.load();
  await show(page, RECORD, { kind: "plugin", id: "rec-click" });
  const install = page.element.querySelector<HTMLElement>(".pl-head-tools button.primary");
  expect([install?.getAttribute("aria-disabled"), install?.getAttribute("aria-describedby"), document.getElementById("pl-held-why")]).toEqual([null, null, null]);
});

it("sends the chat card's install while cx's computer is off once the start it asks is on, watched as any press: nothing is answered while it waits", async () => {
  vi.useFakeTimers();
  const { page, power, box, starts } = world("en", [], "off");
  starts.ends = async () => { power("on"); return true; };
  await page.load();
  const ended = vi.fn();
  const pressed = vi.fn(() => ended);
  const rows = page.chatRows(["rec-click"], { pressed });
  document.body.append(rows);
  await settle();
  const add = rows.querySelector<HTMLElement>(".pc-add")!;
  expect(add.hasAttribute("aria-disabled")).toBe(false);
  add.click();
  await settle();
  document.querySelector<HTMLDialogElement>("dialog.pl-card-dialog")?.querySelector<HTMLButtonElement>("button.primary")?.click();
  await vi.advanceTimersByTimeAsync(1_000);
  await settle();
  expect([box.world.sent.map((click) => click.op), starts.asked, pressed.mock.calls.length, ended.mock.calls]).toEqual([["install"], 1, 1, []]);
});

it("numbers each card's opened parts apart, so a chevron names its own card's part where one asking is drawn in two places", async () => {
  vi.useFakeTimers();
  const { page } = world("en", [], "on");
  await page.load();
  const cards = [page.chatRows(["rec-click"], {}), page.chatRows(["rec-click"], {})];
  document.body.append(...cards);
  await settle();
  for (const card of cards) {
    const part = document.getElementById(card.querySelector(".pc-open")!.getAttribute("aria-controls")!);
    expect(part !== null && card.contains(part)).toBe(true);
  }
});

it("starts cx's computer for a press while it is not on, a bundle's too, and never for a model plugin's keys, which are the account's", () => {
  const model = { ...plugin, id: "model-one", model: {} } as unknown as Parameters<typeof wakes>[1];
  const bundle = CATALOGUE.bundles[0]!;
  expect([wakes("off", plugin), wakes("starting", bundle), wakes("on", plugin), wakes(undefined, plugin), wakes("off", model)]).toEqual([true, true, false, false, false]);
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

for (const power of ["off", "starting"] as const) it(`draws a computer that never started, its list empty, as one holding nothing the seller installed while it is ${power}: + on Discover, Yours empty, a + starting it`, async () => {
  vi.useFakeTimers();
  const { box, page, say, starts, power: set } = world("zh", [], power);
  starts.ends = async () => { set("on"); return true; };
  location.hash = "#/plugins/yours/all"; await page.load();
  await show(page, "#/plugins/yours/all", { kind: "home", view: "yours", filter: "all" });
  const yours = page.element.textContent ?? "";
  expect([yours.includes(say("pl.noneYours")), yours.includes(say("pl.unreadAsleep"))]).toEqual([true, false]);
  await show(page, "#/plugins/discover/plugins/extensions", { kind: "home", view: "discover", filter: "plugins", shelf: "extensions" });
  page.element.querySelector(`a.pl-card-name[href="${RECORD}"]`)?.closest(".pl-card")?.querySelector<HTMLButtonElement>("button.pl-act")!.click();
  await vi.advanceTimersByTimeAsync(1_000); await settle();
  expect([box.world.sent.map((click) => click.op), starts.asked]).toEqual([["install"], 1]);
});
