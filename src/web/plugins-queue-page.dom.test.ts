// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIRST_RELEASE, type Backend, type Me, type Package } from "./backend.js";
import { CATALOGUE, OFFICIAL, OURS } from "./canned-catalogue.js";
import { catalogueWith, withRecords } from "./catalogue.js";
import { PlatformBackend } from "./platform-backend.js";
import { REREAD_MS } from "./plugins-clicks.js";
import { PluginsPage } from "./plugins-page.js";
import { clickStub } from "./plugins-test-kit.js";
import { text, type StringKey } from "./strings.js";

// The queue first in Yours, as the Plugins page draws and works it over the platform's list: 取消 and 重试 on its rows, the still ring that
// goes to it from a card, the answer that holds the installs back, and what it tells the line above the message box.
const made = (id: string, name: string) => ({ id, name, author: "ComChatX", section: "extensions" as const, about: { en: "A plugin.", zh: "一个插件。" }, builds: [], box: { package: id, source: `npm:${id}`, skills: [] } });
const RECORDS = [made("lw", "Listing writer"), made("kp", "Keyword planner"), made("pdf", "Product PDF")];
const catalogue = withRecords(CATALOGUE, { plugins: RECORDS });
const settle = async (): Promise<void> => { for (let n = 0; n < 12; n++) await Promise.resolve(); await vi.advanceTimersByTimeAsync(0); };
const pages: PluginsPage[] = [];
afterEach(() => { for (const page of pages.splice(0)) page.leave(); vi.clearAllTimers(); vi.useRealTimers(); document.body.replaceChildren(); location.hash = ""; });

function world(start: readonly Package[] = [], starting?: () => boolean) {
  const box = clickStub(start);
  box.world.hold = true;
  const announced: string[] = [];
  const changed = vi.fn(async () => undefined);
  const listRead = vi.fn();
  const backend = {
    features: FIRST_RELEASE, links: { signIn: "#in", account: "#account", help: "#help" },
    catalogue: async () => catalogue, packages: async () => box.packages(),
    sources: async () => [], models: async () => undefined, accounts: async () => [], providers: async () => [], modelPlugins: async () => [], sells: async () => ({}), chatOffer: async () => undefined,
    readme: async () => undefined, now: () => Date.UTC(2026, 10, 10), npmPackages: async () => ({ packages: [], total: 0, read_at: "2026-11-10T00:00:00Z" }),
    installPackage: (source: string, on: boolean) => box.installPackage(source, on), setPackage: (source: string, on: boolean) => box.setPackage(source, on), updatePackage: (source: string) => box.updatePackage(source),
    cancelClick: vi.fn((id: string) => box.cancelClick(id)), forgetFailure: vi.fn((source: string) => box.forgetFailure(source)),
  } as unknown as Backend & { cancelClick: ReturnType<typeof vi.fn>; forgetFailure: ReturnType<typeof vi.fn> };
  const say = (key: StringKey, values?: Record<string, string | number>): string => text("zh", key, values);
  // The computer as cx's card holds it: starting while the chat's line says so, and otherwise as the box's list last said.
  const power = (): "off" | "starting" | "on" => (starting?.() === true ? "starting" : box.power());
  const page = new PluginsPage({ power, backend, language: () => "zh", say: (key, values) => say(key as StringKey, values), me: () => ({ kind: "signed_in", money: { currency: "USD", unitsPerMinor: 10_000 } }) as Extract<Me, { kind: "signed_in" }>,
    ask: () => undefined, announce: (words) => { announced.push(words); }, changed, listRead, ...(starting === undefined ? {} : { starting }) });
  pages.push(page); document.body.append(page.element);
  return { box, page, say, backend, announced, changed, listRead };
}
const yours = async (page: PluginsPage): Promise<void> => { location.hash = "#/plugins/yours/all"; page.show({ kind: "home", view: "yours", filter: "all" }); await settle(); };
const rows = (page: PluginsPage): readonly string[] => [...page.element.querySelectorAll<HTMLElement>(".pl-queue li")].map((one) => `${one.querySelector("strong")?.textContent} ${one.querySelector(".pl-row-end .pl-q-state-word")?.textContent}`);
const focused = (): string | null => document.activeElement?.getAttribute("data-focus") ?? null;
const pressed = async (box: ReturnType<typeof clickStub>, sources: readonly string[]): Promise<void> => { for (const one of sources) await box.installPackage(one, true); };

it("says on an empty Yours that what is installed could not be loaded where the model plugins' read failed, and Try again reads it again", async () => {
  vi.useFakeTimers();
  const { page, backend, say } = world();
  let fails = true;
  (backend as unknown as { modelPlugins: () => Promise<unknown> }).modelPlugins = async () => { if (fails) throw new Error("unreachable"); return []; };
  await page.load();
  await yours(page);
  const empty = (): string => page.element.querySelector(".pl-body .pl-empty")?.textContent ?? "";
  expect(empty()).toBe(`${say("pl.unread")}${say("pl.tryAgain")}`);
  fails = false;
  page.element.querySelector<HTMLButtonElement>(".pl-body .pl-empty button.pl-retry")!.click();
  await settle();
  expect(empty()).toBe(say("pl.noneYours"));
});

it("draws the queue first in Yours, before every shelf, its rows in the order the computer runs them and each where it stands", async () => {
  vi.useFakeTimers();
  const { box, page } = world([{ name: "pdf", version: "1.0.0", source: "npm:pdf", enabled: true } as Package]);
  await pressed(box, ["npm:lw", "npm:kp"]);
  await page.load();
  await yours(page);
  expect(page.element.querySelector(".pl-body > *, .pl-page section")?.id).toBe("queue");
  // What waits is in the queue, not on a shelf, until it lands.
  expect([...page.element.querySelectorAll(".pl-shelf:not(.pl-queue) a.pl-row-link")].map((one) => one.getAttribute("href"))).toEqual(["#/plugins/p/pdf"]);
  expect(rows(page)).toEqual(["Listing writer 正在安装", "Keyword planner 等待安装"]);
});

it("reads the list on while an install runs past four minutes, and again when cx's answer ends, and draws a row that has landed no more", async () => {
  vi.useFakeTimers();
  const { box, page } = world();
  const reads = vi.spyOn(box, "packages");
  await box.installPackage("npm:kp", true);
  await page.load();
  await yours(page);
  expect(rows(page)).toEqual(["Keyword planner 正在安装"]);
  // The answer runs past four minutes: the page reads the list on.
  await vi.advanceTimersByTimeAsync(4 * 60_000 + 10 * REREAD_MS);
  const idle = reads.mock.calls.length;
  await vi.advanceTimersByTimeAsync(10 * REREAD_MS);
  expect(reads.mock.calls.length).toBeGreaterThan(idle);
  // Its end reads the list again, and the row stands where the computer has it.
  page.settled();
  await settle();
  expect([reads.mock.calls.length > idle, rows(page)]).toEqual([true, ["Keyword planner 正在安装"]]);
  // A queue holding nothing reads nothing at an end.
  box.release();
  await vi.advanceTimersByTimeAsync(REREAD_MS); await settle();
  const after = reads.mock.calls.length;
  page.settled();
  await settle();
  expect([rows(page), reads.mock.calls.length]).toEqual([[], after]);
});

it("takes a waiting row back at 取消, says so to a screen reader alone, and gives the keyboard to the next row's 取消", async () => {
  vi.useFakeTimers();
  const { box, page, backend, announced, say } = world();
  await pressed(box, ["npm:pdf", "npm:lw", "npm:kp"]);
  await page.load();
  await yours(page);
  const pdf = rows(page)[0]!.split(" 正在")[0];
  const toast = page.element.querySelector(".pl-toast")?.textContent ?? "";
  page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:lw"]')!.click();
  await settle();
  expect([backend.cancelClick.mock.calls, rows(page), announced, focused(), page.element.querySelector(".pl-toast")?.textContent ?? ""])
    .toEqual([[[box.world.sent[1]!.id]], [`${pdf} 正在安装`, "Keyword planner 等待安装"], [say("pl.q.cancelledInstall", { name: "Listing writer" })], "cancel install npm:kp", toast]);
  page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:kp"]')!.click();
  await settle();
  expect(rows(page)).toEqual([`${pdf} 正在安装`]);
});

it("reads the list again after a removal ends until it is the computer's own, so a plugin removed leaves 我的 though a kept list still named it", async () => {
  vi.useFakeTimers();
  const pkg = (name: string): Package => ({ name, version: "1.0.0", source: `npm:${name}`, about: { en: "", zh: "" }, description: { en: "", zh: "" } }) as unknown as Package;
  const { box, page } = world([pkg("lw"), pkg("kp")]);
  await page.load();
  await yours(page);
  const listed = (): boolean => page.element.querySelector('a.pl-row-link[href="#/plugins/p/lw"]') !== null;
  expect(listed()).toBe(true);
  await box.installPackage("npm:lw", false);
  await page.load();
  // The computer ends the removal; the platform's next answer is the list it kept, which still names the plugin.
  box.release();
  const after = box.world.list.packages;
  box.world.list = { ...box.world.list, asleep: true, packages: [...after, pkg("lw")] };
  await page.load();
  expect(listed()).toBe(true);
  box.world.list = { ...box.world.list, asleep: false, packages: after };
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  await settle();
  expect(listed()).toBe(false);
});

it("says a 取消 the platform could not take back in the page's toast, the row standing and the keyboard back on its 取消", async () => {
  vi.useFakeTimers();
  const { box, page, backend, say } = world();
  await pressed(box, ["npm:pdf", "npm:lw"]);
  await page.load();
  await yours(page);
  const before = rows(page);
  backend.cancelClick.mockImplementationOnce(async () => { throw new Error("kept_unavailable"); });
  page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:lw"]')!.click();
  await settle();
  expect([rows(page), focused(), page.element.querySelector(".pl-toast")?.textContent ?? ""]).toEqual([before, "cancel install npm:lw", say("pl.toastNotDone")]);
});

it("turns 取消 where it stood while its take-back is out, taking no second press, and the row goes once the list is read again", async () => {
  vi.useFakeTimers();
  const { box, page, backend } = world();
  await pressed(box, ["npm:lw", "npm:kp"]);
  await page.load();
  await yours(page);
  let answer = (): void => undefined;
  backend.cancelClick.mockImplementationOnce((id: string) => new Promise((done) => { answer = () => done(box.cancelClick(id)); }));
  const cross = (): HTMLButtonElement | null => page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:kp"]');
  cross()!.click();
  await settle();
  expect([cross()?.getAttribute("aria-busy"), cross()?.querySelector(".pl-spin") !== null]).toEqual(["true", true]);
  cross()!.click();
  await settle();
  expect(backend.cancelClick).toHaveBeenCalledTimes(1);
  answer();
  await settle();
  expect([rows(page).length, cross()]).toEqual([1, null]);
});

it("draws a row the computer began before 取消 reached it as the list says it until a read says it runs, the keyboard on the row", async () => {
  vi.useFakeTimers();
  const { box, page, announced } = world();
  await pressed(box, ["npm:lw", "npm:kp"]);
  await page.load();
  await yours(page);
  // The list read after the answer is behind the computer: it still names the first install ahead.
  box.world.started = box.world.sent[1]!.id;
  page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:kp"]')!.click();
  await settle();
  const cancel = page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:kp"]');
  // The page keeps no running of its own: the list read after the answer still says it waits, and so does the row.
  expect([rows(page), announced, focused()]).toEqual([["Listing writer 正在安装", "Keyword planner 等待安装"], [], "queue install npm:kp"]);
  expect(cancel).not.toBeNull();
  // Once it ends the list names it no more.
  box.release();
  await page.load();
  expect(rows(page)).toEqual([]);
});

it("forgets a failed row at 取消, and sends it again at 重试 to the queue's end, said as every press is, the keyboard following it", async () => {
  vi.useFakeTimers();
  const { box, page, backend, say } = world();
  box.world.detail = "npm error code ETIMEDOUT";
  box.world.fail = "pi_failed";
  await box.installPackage("npm:lw", true); await box.installPackage("npm:kp", true);
  box.release();
  box.world.fail = undefined;
  await page.load();
  await yours(page);
  expect(rows(page)).toEqual(["Listing writer 安装失败。", "Keyword planner 安装失败。"]);
  page.element.querySelector<HTMLButtonElement>('[data-focus="cancel install npm:lw"]')!.click();
  await settle();
  expect([backend.forgetFailure.mock.calls, rows(page)]).toEqual([[["npm:lw"]], ["Keyword planner 安装失败。"]]);
  page.element.querySelector<HTMLButtonElement>('[data-focus="retry install npm:kp"]')!.click();
  await settle();
  expect([box.world.sent.at(-1)?.source, rows(page), page.element.querySelector(".pl-toast")?.textContent, focused()]).toEqual(["npm:kp", ["Keyword planner 正在安装"], say("pl.q.added"), "queue install npm:kp"]);
});

it("goes from a card's ring that stands still to the queue, the keyboard on the plugin's row", async () => {
  vi.useFakeTimers();
  const { box, page, say } = world();
  await pressed(box, ["npm:lw", "npm:kp"]);
  await page.load();
  location.hash = "#/plugins/discover/plugins/extensions";
  page.show({ kind: "home", view: "discover", filter: "plugins", shelf: "extensions" });
  await settle();
  const ring = page.element.querySelector<HTMLAnchorElement>('a.pl-queued[data-focus="act #/plugins/p/kp"]')!;
  expect([ring.getAttribute("aria-label"), ring.getAttribute("href")]).toEqual([say("pl.q.inQueue", { name: "Keyword planner" }), "#/plugins/yours/all"]);
  // Waiting its turn is a ring that does not turn (ruled 2026-11-13).
  expect([ring.querySelector(".pl-spin.pl-still") !== null, ring.querySelector("svg")]).toEqual([true, null]);
  ring.click();
  await yours(page);
  expect(focused()).toBe("queue install npm:kp");
});

it("names the install cx's computer runs for the line above the message box, and tells it each time a list is read", async () => {
  vi.useFakeTimers();
  const { box, page, listRead } = world();
  await box.installPackage("npm:lw", true); await box.installPackage("npm:kp", true);
  await page.load();
  expect([page.installing(), listRead.mock.calls.length > 0]).toEqual([{ name: "Listing writer", act: "install" }, true]);
  box.end(box.world.sent[0]!);
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(page.installing()).toEqual({ name: "Keyword planner", act: "install" });
  box.release();
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  expect(page.installing()).toBeUndefined();
});

it("draws what waits while cx's computer is off or starting as waiting, nothing running and no line, reads it no more while off, and runs the first once the computer is on", async () => {
  vi.useFakeTimers();
  let starting = false;
  const { box, page, backend } = world([], () => starting);
  await pressed(box, ["npm:lw", "npm:kp"]);
  // The computer closed with both waiting: the platform answers the list it kept, with what waits beside it.
  box.world.power = "off";
  box.world.list = { ...box.world.list, asleep: true };
  const reads = vi.fn(() => box.packages());
  (backend as { packages: () => Promise<unknown> }).packages = reads;
  await page.load();
  await yours(page);
  const cancels = (): readonly boolean[] => [...page.element.querySelectorAll<HTMLButtonElement>(".pl-queue li .pl-row-end button")].map((one) => one.disabled);
  expect([rows(page), cancels(), page.installing()]).toEqual([["Listing writer 等待安装", "Keyword planner 等待安装"], [false, false], undefined]);
  const read = reads.mock.calls.length;
  await vi.advanceTimersByTimeAsync(10 * REREAD_MS);
  expect(reads.mock.calls.length).toBe(read);
  // Starting, still nothing runs.
  starting = true;
  page.heard();
  await settle();
  expect([rows(page), page.installing()]).toEqual([["Listing writer 等待安装", "Keyword planner 等待安装"], undefined]);
  // On, the computer's own list: it has taken the first.
  starting = false;
  box.world.power = "on";
  box.world.list = { ...box.world.list, asleep: false };
  page.heard();
  await vi.advanceTimersByTimeAsync(REREAD_MS);
  await settle();
  expect([rows(page), cancels(), page.installing()]).toEqual([["Listing writer 正在安装", "Keyword planner 等待安装"], [true, false], { name: "Listing writer", act: "install" }]);
});

it("draws an install pressed while cx's computer is off or starting as waiting from the press, with what it needs, offers neither again, over an older failure too, and writes each down once when the computer is on; one that does not come on leaves what stood before", async () => {
  for (const [comes, failed] of [[true, false], [false, false], [true, true], [false, true]] as const) {
    vi.useFakeTimers();
    let starting = false;
    const { box, page, backend } = world([], () => starting);
    const set = { ...made("set", "Listing set"), builds: [{ on: "kp", need: "required" as const, why: { en: "w", zh: "w" } }] };
    (backend as unknown as { catalogue: () => Promise<unknown> }).catalogue = async () => withRecords(CATALOGUE, { plugins: [...RECORDS, set] });
    if (failed) { box.world.fail = "pi_failed"; await box.installPackage("npm:kp", true); box.release(); box.world.fail = undefined; }
    const before = box.world.sent.length;
    box.world.power = "off";
    box.world.list = { ...box.world.list, asleep: true };
    let came: (on: boolean) => void = () => undefined;
    Object.assign((page as unknown as { ports: object }).ports, { wake: () => { starting = true; return new Promise<boolean>((done) => { came = done; }); } });
    await page.load();
    const discover = async (): Promise<void> => { location.hash = "#/plugins/discover/plugins/extensions"; page.show({ kind: "home", view: "discover", filter: "plugins", shelf: "extensions" }); await settle(); };
    const control = (id: string): Element => page.element.querySelector(`[data-focus="act #/plugins/p/${id}"]`)!;
    await discover();
    (control("set") as HTMLElement).click();
    await settle();
    document.querySelector<HTMLButtonElement>("dialog .pl-card-acts button.primary")!.click();
    await settle();
    // Neither the plugin pressed nor what it needs offers + while it waits: each goes to the queue, so a second press sends nothing.
    expect(["set", "kp", "lw"].map((id) => control(id).classList.contains("pl-queued"))).toEqual([true, true, false]);
    for (const id of ["set", "kp"]) { (control(id) as HTMLElement).click(); await settle(); }
    await yours(page);
    for (const id of ["set", "kp"]) { page.element.querySelector<HTMLButtonElement>(`[data-focus="retry install npm:${id}"]`)?.click(); await settle(); }
    // Nothing is written down yet, so there is nothing for × to take back.
    expect([rows(page), [...page.element.querySelectorAll<HTMLButtonElement>(".pl-queue li .pl-row-end button")].map((one) => one.disabled), box.world.sent.length - before]).toEqual([["Keyword planner 等待安装", "Listing set 等待安装"], [true, true], 0]);
    starting = false;
    if (comes) { box.world.power = "on"; box.world.list = { ...box.world.list, asleep: false }; }
    came(comes);
    await settle();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    expect([rows(page), box.world.sent.slice(before).map((one) => one.source)]).toEqual(comes ? [["Keyword planner 正在安装", "Listing set 等待安装"], ["npm:kp", "npm:set"]] : [failed ? ["Keyword planner 安装失败。"] : [], []]);
    page.leave(); vi.clearAllTimers(); vi.useRealTimers(); document.body.replaceChildren();
  }
});

describe("around a start, the list is read again as on a computer that was on, whether or not anyone looks at the page", () => {
  const installed = [{ name: "lw", version: "1.0.0", source: "npm:lw", enabled: true }, { name: "kp", version: "1.0.0", source: "npm:kp", enabled: true }] as Package[];
  /** Two updates waiting, the computer then starting, and every read of the list counted. */
  const pressedOff = async () => {
    vi.useFakeTimers();
    let starting = false;
    const made = world(installed, () => starting);
    const { box, backend } = made;
    await box.updatePackage("npm:lw"); await box.updatePackage("npm:kp");
    const reads = vi.fn(() => box.packages());
    (backend as { packages: () => Promise<unknown> }).packages = reads;
    return { ...made, reads, start: () => { starting = true; }, end: () => { starting = false; } };
  };
  it("stops reading again once the start is over and nothing waits", async () => {
    const { box, page, reads, start, end } = await pressedOff();
    start();
    await page.load();
    box.release();
    end();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    const after = reads.mock.calls.length;
    await vi.advanceTimersByTimeAsync(10 * REREAD_MS);
    expect(reads.mock.calls.length).toBe(after);
  });

  /** The document hidden or shown, as a tab put behind another and brought back. */
  let hidden = false;
  const look = (away: boolean): void => {
    hidden = away;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  };
  afterEach(() => { hidden = false; delete (document as { hidden?: boolean }).hidden; });

  it("reads the list again on its own clock while the page is hidden, as it does while someone looks", async () => {
    const { page, reads, start } = await pressedOff();
    start();
    look(true);
    await page.load();
    const before = reads.mock.calls.length;
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    await settle();
    expect(reads.mock.calls.length).toBe(before + 1);
  });
});

describe("ours while the queue runs", () => {
  const newer = OURS.map((one) => ({ ...one, version: "99.0.0" }));
  /** The live backend's catalogue over a platform whose answers to `/plugins/ours` come in turn, counted. */
  const live = (answers: readonly (() => Response)[]) => {
    let asked = 0;
    const fetch = async (path: string | URL | Request): Promise<Response> => (String(path) === "/plugins/ours" ? answers[asked++]!() : Response.json({ bundles: OFFICIAL }));
    const backend = new PlatformBackend({ fetch: fetch as typeof globalThis.fetch, eventSource: () => { throw new Error("no stream"); }, clientId: "web-tab", go: vi.fn(), leaving: { set: vi.fn(), take: () => false }, renewing: { set: vi.fn(), take: () => undefined }, now: () => 0, zone: () => "UTC" });
    return { backend, asked: () => asked };
  };

  it("asks the platform for ours no second time at the queue's reads: on a whole answer, and after an entry whose read failed or was not whole", async () => {
    for (const entry of [undefined, () => Response.json({ error: "npm_unreachable" }, { status: 503 }), () => Response.json({ packages: [], whole: false })] as const) {
      vi.useFakeTimers();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { box, page, backend } = world();
      const platform = live([() => Response.json({ packages: OURS }), ...(entry === undefined ? [] : [entry]), () => Response.json({ packages: newer })]);
      const whole = await platform.backend.catalogue();
      if (entry !== undefined) expect(await platform.backend.catalogue(true)).toEqual(whole);
      const asked = platform.asked();
      // The page's reads go through the live catalogue; the queue's records are this file's.
      backend.catalogue = async (again?: boolean) => { await platform.backend.catalogue(again); return catalogue; };
      const list = vi.spyOn(box, "packages");
      await box.installPackage("npm:kp", true);
      await page.load();
      await yours(page);
      expect(rows(page)).toHaveLength(1);
      const read = list.mock.calls.length;
      await vi.advanceTimersByTimeAsync(REREAD_MS);
      await settle();
      expect(list.mock.calls.length).toBeGreaterThan(read);
      expect([platform.asked(), await platform.backend.catalogue()]).toEqual([asked, catalogueWith(OURS, OFFICIAL)]);
      for (const one of pages.splice(0)) one.leave();
      vi.clearAllTimers();
      vi.useRealTimers();
      warn.mockRestore();
      document.body.replaceChildren();
    }
  });
});
