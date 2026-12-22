// @vitest-environment happy-dom
import { runInNewContext } from "node:vm";
import { setFlagsFromString } from "node:v8";
import { expect, it, vi } from "vitest";

// What one test leaves behind on a document, the next finds taken back: each `it` here reads what the one before it left.
const heard: string[] = [];
const kept = vi.fn();
let ticking = 0;

it("leaves a listener on the window, the document and a media query, an interval, a frame, a timeout after restoring every mock, and a mock's calls", () => {
  window.addEventListener("resize", () => { heard.push("window"); });
  window.matchMedia("(max-width: 10px)").addEventListener("change", () => { heard.push("media"); });
  document.addEventListener("visibilitychange", () => { heard.push("document"); });
  setInterval(() => { ticking += 1; }, 5);
  requestAnimationFrame(() => { heard.push("frame"); });
  vi.restoreAllMocks();
  setTimeout(() => { heard.push("timeout"); }, 5);
  kept({ page: document.createElement("div") });
  expect(kept).toHaveBeenCalledTimes(1);
});

it("finds every one of them taken back once that test ended", async () => {
  // A width the media query comes to match: its listener, were it there, would hear the change.
  (window as unknown as { happyDOM: { setViewport: (size: { width: number }) => void } }).happyDOM.setViewport({ width: 0 });
  document.dispatchEvent(new Event("visibilitychange"));
  const was = ticking;
  await new Promise((resolve) => { setTimeout(resolve, 30); });
  expect([heard, ticking - was, kept.mock.calls]).toEqual([[], 0, []]);
  expect(vi.isMockFunction(setTimeout)).toBe(true);
});

// A page drawn into the body, its scroll listener hung on the body as on its scroller, as a test's page is where the test gives it no
// scroller of its own.
let drawn: WeakRef<object> | undefined;

it("draws a page into the body, which it scrolls, the focus on one of its buttons", () => {
  const page = { element: document.createElement("button"), rows: Array.from({ length: 1000 }, (_, at) => `row ${at}`) };
  page.element.addEventListener("click", () => page.rows.length);
  document.body.addEventListener("scroll", () => page.rows.length, { passive: true });
  document.body.append(page.element);
  page.element.focus();
  expect(document.activeElement).toBe(page.element);
  drawn = new WeakRef(page);
});

/** Collects garbage until what `held` reads is gone, or five times over. */
const collected = async (held: () => unknown): Promise<void> => {
  setFlagsFromString("--expose-gc");
  const collect = runInNewContext("gc") as () => void;
  for (let tries = 0; tries < 5 && held() !== undefined; tries++) {
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    collect();
  }
};

it("finds that page let go once that test ended: nothing the next test can reach holds it", async () => {
  await collected(() => drawn?.deref());
  expect([drawn === undefined, drawn?.deref()]).toEqual([false, undefined]);
});

// A page that watches its own tree, and a test that spies on the page's backend and restores what it spied on.
let watched: WeakRef<object> | undefined;
let spied: WeakRef<object> | undefined;

it("leaves an observer observing a page it drew, and restores a spy on another page's backend, which it answered once", () => {
  const page = { element: document.createElement("div"), rows: Array.from({ length: 1000 }, (_, at) => `row ${at}`) };
  new MutationObserver(() => page.rows.length).observe(page.element, { childList: true });
  document.body.append(page.element);
  const backend = { rows: Array.from({ length: 1000 }, (_, at) => `row ${at}`), me: (): string => "signed out" };
  vi.spyOn(backend, "me").mockReturnValueOnce("signed in");
  expect(backend.me()).toBe("signed in");
  vi.restoreAllMocks();
  watched = new WeakRef(page);
  spied = new WeakRef(backend);
});

it("finds both let go once that test ended", async () => {
  await collected(() => watched?.deref() ?? spied?.deref());
  expect([watched === undefined, watched?.deref(), spied === undefined, spied?.deref()]).toEqual([false, undefined, false, undefined]);
});

it("asks nothing of the network when a test presses a link to another site, in a new tab or in the page, or puts in a script, a sheet or a frame from one", async () => {
  type Settings = { fetch: { interceptor: unknown } };
  const settings = (window as unknown as { happyDOM: { settings: Settings } }).happyDOM.settings;
  const asked: string[] = [];
  // Every request the page would make is counted here and answered with nothing, so the witness itself leaves the machine for none.
  settings.fetch.interceptor = {
    beforeAsyncRequest: async ({ request }: { request: { url: string } }) => { asked.push(request.url); return new Response("", { status: 204 }); },
    beforeSyncRequest: ({ request }: { request: { url: string } }) => { asked.push(request.url); return { status: 204, statusText: "", ok: true, url: request.url, redirected: false, headers: new Headers(), body: Buffer.from("") }; },
  };
  try {
    const away = Object.assign(document.createElement("a"), { href: "https://example.invalid/away", target: "_blank" });
    const here = Object.assign(document.createElement("a"), { href: "https://example.invalid/here" });
    const script = Object.assign(document.createElement("script"), { src: "https://example.invalid/a.js" });
    const sheet = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "https://example.invalid/a.css" });
    const frame = Object.assign(document.createElement("iframe"), { src: "https://example.invalid/frame" });
    document.body.append(away, here, script, sheet, frame);
    away.click();
    here.click();
    await new Promise((resolve) => { setTimeout(resolve, 30); });
    expect(asked).toEqual([]);
  } finally {
    settings.fetch.interceptor = null;
    document.body.replaceChildren();
  }
});
