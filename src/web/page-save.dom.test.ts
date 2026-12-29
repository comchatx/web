// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { csvButton } from "./page-save.js";
import { PlatformBackend } from "./platform-backend.js";
import { text } from "./strings.js";

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it.each([
  ["spending", (backend: PlatformBackend) => backend.spendingFile("d30")],
  ["record", (backend: PlatformBackend) => backend.recordFile()],
  ["members", (backend: PlatformBackend) => backend.membersFile()],
])("saves the %s CSV by the token of the account the tab drew, under the platform's name, and saves nothing and says so where none is to be had", async (name, path) => {
  let held = true;
  const token = vi.fn(async (organization?: string | null) => { if (!held) throw new Error("the session stays elsewhere"); return `token of ${organization}`; });
  const fetch = vi.fn(async (_path: string | URL | Request, _init?: RequestInit) => new Response("a,b\r\n", { headers: { "content-disposition": `attachment; filename="${name}-1.csv"` } }));
  const backend = new PlatformBackend({ fetch: fetch as typeof globalThis.fetch, eventSource: () => { throw new Error("no stream"); }, clientId: "web", go: () => undefined, leaving: { set: () => undefined, take: () => false }, zone: () => "UTC", token, session: () => true });
  backend.draw("org_a");
  const saved: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { saved.push(this.download); });
  const box = document.createElement("dialog");
  box.setAttribute("open", "");
  const button = csvButton(backend, (key, values) => text("zh", key, values), path(backend), {}, "导出");
  box.append(button);
  document.body.append(box);
  button.click();
  await vi.waitFor(() => expect(saved).toEqual([`${name}-1.csv`]));
  expect([fetch.mock.calls.map(([to]) => to), new Headers(fetch.mock.calls[0]![1]?.headers).get("authorization")]).toEqual([[path(backend)], "Bearer token of org_a"]);
  held = false;
  button.click();
  await vi.waitFor(() => expect(box.querySelector(".f-toast:not([hidden])")?.textContent).toBe("操作未完成，请重试。"));
  expect([fetch.mock.calls.length, saved.length]).toEqual([1, 1]);
});
