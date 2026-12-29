// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SESSION_PORTS } from "../shared/session-mark.js";
import { App } from "./app.js";
import { liveBackend } from "./live-ports.js";

// Words a sign-in's end kept in the tab go back into the box of whoever wrote them, in the account they wrote them in, and to no one
// else, and nothing sends them but a press: the page's
// own App over its own backend and the tab's own store, the platform and the identity SDK in the test's hands.

type Who = { readonly email: string; readonly account: string; readonly organization?: string };
const ADA: Who = { email: "ada@example.com", account: "acct_ada" };
const ADA_AT_WORK: Who = { email: "ada@example.com", account: "acct_org", organization: "org_1" };
const BEN: Who = { email: "ben@example.com", account: "acct_ben" };
const BEN_AT_WORK: Who = { email: "ben@example.com", account: "acct_org", organization: "org_1" };

let who: Who;
/** Whether the vendor still holds a session: with none, the platform refuses every request and the page goes to the door. */
let standing = true;
/** The account's read answers once with a failure. */
let failsOnce = false;
let prompts: string[] = [];
let left: string[] = [];
/** An answer on its way: the platform reads who asks as the request arrives, and the answer waits here. */
let late: { readonly path: string; readonly until: Promise<void> } | undefined;
const wait = globalThis.setTimeout;
const settle = async (): Promise<void> => { for (let turn = 0; turn < 20; turn++) await new Promise((done) => wait(done, 1)); };
/** What the page now loaded waits on. A page left for another is gone, and nothing it waited on comes. */
let timers: ReturnType<typeof setTimeout>[] = [];
const fresh = (): HTMLElement => {
  for (const timer of timers.splice(0)) clearTimeout(timer);
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  return root;
};

beforeEach(() => {
  who = ADA; standing = true; failsOnce = false; prompts = []; left = []; late = undefined;
  sessionStorage.clear(); localStorage.clear(); document.body.replaceChildren();
  Object.assign(globalThis, { [SESSION_PORTS]: { token: async () => "h.e30.s", session: () => standing } });
  vi.stubGlobal("setTimeout", (...args: Parameters<typeof setTimeout>) => { const timer = wait(...args); timers.push(timer); return timer; });
  vi.spyOn(location, "assign").mockImplementation((url) => { left.push(String(url)); });
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    if (!standing) return Response.json({ error: "signed_out" }, { status: 401 });
    const path = String(input).split("?")[0];
    const held = late !== undefined && late.path === path ? late.until : undefined;
    if (held !== undefined) late = undefined;
    const answered = answer(path, who, init);
    await held;
    return answered;
  });
});
const answer = (path: string | undefined, who: Who, init?: RequestInit): Response => {
  if (path === "/me") {
    if (failsOnce) { failsOnce = false; return Response.json({}, { status: 503 }); }
    return Response.json({ account: { id: who.account, email: who.email, name: who.email }, box: { id: "b", state: "provisioned", machine: "off" }, balance: { available: 5_000_000, open_floor: 1, can_open: true, warning_percent: 20 },
      units_per_dollar: 1_000_000, month: { since: 0, until: 1, credited: 0, spent: { model: 0, sources: 0, box_time: 0, box_storage: 0 } }, held_messages: [], ...(who.organization === undefined ? {} : { organization: { id: who.organization, role: "member", name: "Example Trading" } }) });
  }
  if (path === "/command") {
    const { command } = JSON.parse(String(init?.body)) as { command?: { type: string; message?: string } };
    if (command?.type === "prompt") { prompts.push(`${who.email} ${who.account}: ${command.message}`); return Response.json({ type: "response", success: true, sentAt: 1 }); }
  }
  return Response.json({ error: "box_not_running" }, { status: 409 });
};
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); Reflect.deleteProperty(globalThis, SESSION_PORTS); });

const load = async (as: Who): Promise<{ readonly app: App; readonly root: HTMLElement; readonly draft: HTMLTextAreaElement }> => {
  who = as; standing = true;
  const root = fresh();
  const app = new App(root, liveBackend());
  await app.start();
  await settle();
  return { app, root, draft: root.querySelector<HTMLTextAreaElement>(".composer textarea")! };
};
const type = (draft: HTMLTextAreaElement, words: string): void => { draft.value = words; draft.dispatchEvent(new Event("input", { bubbles: true })); };
/** A message sent as the sign-in ends, and a second one begun behind it: the page goes to the door with both. */
const cutOff = async (as: Who): Promise<void> => {
  const page = await load(as);
  standing = false;
  type(page.draft, "sent as it ended");
  page.draft.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  type(page.draft, "half a thought");
  await settle();
  expect([left, prompts]).toEqual([["/login"], []]);
};
/** The words in the box, whether the page draws the unsent message anywhere else, and what was sent. */
const seen = (page: { readonly root: HTMLElement; readonly draft: HTMLTextAreaElement }) => [page.draft.value, page.root.textContent!.includes("sent as it ended"), prompts];
const BOTH = "sent as it ended\n\nhalf a thought";
const press = (page: { readonly root: HTMLElement }): void => { page.root.querySelector(".composer")!.dispatchEvent(new Event("submit", { cancelable: true })); };

it("back as the same account: both stand in the box, nothing is sent until the press, and then once", async () => {
  await cutOff(ADA);
  const back = await load(ADA);
  expect(seen(back)).toEqual([BOTH, false, []]);
  // Loaded again, they are the box's words as any draft is: there once.
  const again = await load(ADA);
  expect(seen(again)).toEqual([BOTH, false, []]);
  await again.app.refresh();
  expect(seen(again)).toEqual([BOTH, false, []]);
  press(again);
  await settle();
  expect([again.draft.value, prompts]).toEqual(["", [`ada@example.com acct_ada: ${BOTH}`]]);
  expect((await load(ADA)).draft.value).toBe("");
});

it("each message refused as the sign-in ended comes back, once", async () => {
  const page = await load(ADA);
  standing = false;
  for (const words of ["one", "two"]) { type(page.draft, words); press(page); }
  await settle();
  expect([(await load(ADA)).draft.value, prompts]).toEqual(["one\n\ntwo", []]);
});

it.each([
  ["another person", ADA, BEN], ["the same person's organisation", ADA, ADA_AT_WORK], ["the same person's own account", ADA_AT_WORK, ADA], ["another member of the same organisation", ADA_AT_WORK, BEN_AT_WORK],
] as const)("back as %s: nothing of it is seen or sent, and it is all there when its own account is back", async (_name, writer, other) => {
  await cutOff(writer);
  const page = await load(other);
  expect(seen(page)).toEqual(["", false, []]);
  type(page.draft, "the other's own");
  expect(seen(await load(writer))).toEqual([BOTH, false, []]);
  expect(seen(await load(other))).toEqual(["the other's own", false, []]);
});

it("a page that reads the account and draws no chat, as the road, uses none of it up", async () => {
  await cutOff(ADA);
  standing = true;
  const road = liveBackend();
  await road.me();
  standing = false;
  void road.me();
  await settle();
  expect(seen(await load(ADA))).toEqual([BOTH, false, []]);
});

/** A's words kept, and A's page loading again with one of its answers late. */
const slow = async (path: string) => {
  await cutOff(ADA);
  who = ADA; standing = true;
  const gate = Promise.withResolvers<void>();
  late = { path, until: gate.promise };
  const root = fresh();
  const app = new App(root, liveBackend());
  const started = app.start();
  await settle();
  return { app, root, started, release: gate.resolve };
};

it.each(["/me", "/account/money"])("the browser's sign-in becomes another person's while the first one's %s is on its way: the first one's own page holds their words until its next read, and not one is sent", async (path) => {
  const { app, root, started, release } = await slow(path);
  who = BEN;
  release();
  await started;
  await settle();
  // The page took the first one's account, so it is theirs, its box too; the read that names the other starts it again as them.
  expect([root.querySelector<HTMLTextAreaElement>(".composer textarea")!.value, prompts]).toEqual([BOTH, []]);
  left = [];
  void app.refresh();
  await settle();
  expect([left, prompts]).toEqual([["/"], []]);
  expect(seen(await load(BEN))).toEqual(["", false, []]);
  expect(seen(await load(ADA))).toEqual([BOTH, false, []]);
});

it.each(["/me", "/account/money"])("another person's account taken first, the first one's %s landing after: they see and send nothing of it, and it waits for its own", async (path) => {
  const { app, root, started, release } = await slow(path);
  who = BEN;
  await app.refresh();
  release();
  await started;
  await settle();
  expect([root.querySelector<HTMLTextAreaElement>(".composer textarea")?.value ?? "", prompts, root.textContent!.includes("sent as it ended")]).toEqual(["", [], false]);
  expect(seen(await load(ADA))).toEqual([BOTH, false, []]);
});

it("another member of the same organisation read by an open page: it starts again as them, their own draft stands alone, and the first one's words wait whole", async () => {
  type((await load(BEN_AT_WORK)).draft, "the other's own");
  await cutOff(ADA_AT_WORK);
  left = [];
  const page = await load(ADA_AT_WORK);
  expect(seen(page)).toEqual([BOTH, false, []]);
  who = BEN_AT_WORK;
  void page.app.refresh();
  await settle();
  page.app.draw();
  expect(left).toEqual(["/"]);
  expect(seen(await load(BEN_AT_WORK))).toEqual(["the other's own", false, []]);
  expect(seen(await load(ADA_AT_WORK))).toEqual([BOTH, false, []]);
});

it("a read that leaves the address out is no other person", async () => {
  const page = await load(ADA);
  type(page.draft, "half a thought");
  for (const next of [{ ...ADA, email: "" }, ADA]) { who = next; await page.app.refresh(); }
  expect([page.draft.value, left]).toEqual(["half a thought", []]);
});

it("a draft the version before kept, its owner in it, comes back to them once, and to no one else", async () => {
  sessionStorage.setItem("cmx-draft", JSON.stringify({ at: JSON.stringify([ADA.email, ADA.account, null]), words: "typed before" }));
  expect((await load(BEN)).draft.value).toBe("");
  const page = await load(ADA);
  expect(page.draft.value).toBe("typed before");
  type(page.draft, "");
  expect((await load(ADA)).draft.value).toBe("");
});

it("an account that cannot be read, or names no address, at first gets nothing yet, and all of it at the read that does", async () => {
  await cutOff(ADA);
  for (const first of ["unread", "unnamed"]) {
    failsOnce = first === "unread";
    who = first === "unread" ? ADA : { ...ADA, email: "" }; standing = true;
    const root = fresh();
    const app = new App(root, liveBackend());
    await app.start();
    expect([root.querySelector<HTMLTextAreaElement>(".composer textarea")?.value ?? "", prompts]).toEqual(["", []]);
    // What is typed meanwhile stands behind the kept words, in place of none of them.
    if (first === "unnamed") type(root.querySelector<HTMLTextAreaElement>(".composer textarea")!, "typed meanwhile");
    who = ADA;
    await app.refresh();
    await settle();
    expect(root.querySelector<HTMLTextAreaElement>(".composer textarea")!.value).toBe(first === "unnamed" ? `${BOTH}\n\ntyped meanwhile` : BOTH);
  }
});
