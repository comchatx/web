// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { Me } from "./backend.js";
import { PlatformBackend } from "./platform-backend.js";
import { PluginsPage } from "./plugins-page.js";
import { text, type StringKey } from "./strings.js";

const signedIn = { kind: "signed_in", money: { currency: "USD", unitsPerMinor: 10_000 } } as unknown as Extract<Me, { kind: "signed_in" }>;
const ME = { account: { id: "a", email: "ada@example.com" }, tenant: { id: "t" }, box: { id: "b", state: "provisioned" }, balance: { available: 2_500_000, open_floor: 100_000, can_open: true, warning_percent: 20 }, units_per_dollar: 1_000_000, month: { since: 0, until: 1, credited: 5_000_000, spent: { model: 2_000_000, sources: 14, box_time: 499_986, box_storage: 0 } } };

/** The live backend over a platform that holds the seller's own Anthropic key and, where `served`, serves Claude Opus on the balance. */
function live(ways: readonly string[], served: boolean | readonly object[] = true) {
  const choices = { vendors: ["anthropic"], models: { anthropic: ["~anthropic/claude-opus-latest"] }, plugins: { anthropic: { on: true, ways } } };
  const presence = { providers: [{ id: "anthropic", name: "Anthropic", own_key: true, models: [{ id: "claude-opus-5.5", name: "Claude Opus 5.5" }, ...(typeof served === "object" ? [{ id: "claude-haiku-5.5", name: "Claude Haiku 5.5" }] : [])] }], accounts: [] };
  const fetch = vi.fn(async (path: string | URL | Request) => {
    const route = String(path).split("?")[0];
    if (route === "/me") return Response.json({ ...ME, margin_percent: 30, served_models: typeof served === "object" ? served : served ? [{ provider: "balance", id: "anthropic/claude-opus-5.5", name: "Anthropic: Claude Opus 5.5", price: { input: 5, output: 25 } }] : [] });
    if (route === "/model-providers") return Response.json(presence);
    if (route === "/card-choices") return Response.json({ choices, pending: null });
    return Response.json({ error: "box_unavailable" }, { status: 409 });
  });
  const backend = new PlatformBackend({ fetch: fetch as typeof globalThis.fetch, eventSource: () => { throw new Error("no stream"); }, clientId: "web-tab", go: vi.fn(), leaving: { set: vi.fn(), take: () => false }, renewing: { set: vi.fn(), take: () => undefined }, now: () => 0, zone: () => "UTC" });
  const view = new PluginsPage({ say: (key, values) => text("en", key as StringKey, values), language: () => "en", backend, me: () => signedIn, ask: vi.fn(), announce: vi.fn(), changed: vi.fn(async () => {}) });
  document.body.append(view.element);
  return { view, backend };
}
const settle = async (): Promise<void> => { for (let n = 0; n < 8; n += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };

afterEach(() => { document.body.replaceChildren(); location.hash = ""; });

it("draws on the live backend 概览's member price beside each model the balance serves, whatever way reaches it, and names alone, no column, where the balance serves none", async () => {
  const drawn = async (ways: readonly string[], served: boolean | readonly object[] = true): Promise<readonly string[]> => {
    const { view, backend } = live(ways, served);
    // The app reads /me before the page, and the balance's prices come with it.
    await backend.me();
    await view.load();
    view.show({ kind: "plugin", id: "anthropic", tab: "overview" } as never);
    await settle();
    const table = view.element.querySelector(".pl-models")!;
    const row = [...table.querySelectorAll("tbody tr")].map((one) => [...one.children].map((cell) => cell.textContent ?? "").join("|"));
    document.body.replaceChildren();
    return [[...table.querySelectorAll("thead th")].map((one) => one.textContent).join("|"), ...row];
  };
  // Reached by the key alone, the model still shows the price a member pays on the balance.
  expect(await drawn(["key:anthropic"])).toEqual(["Model|In / out, per M tokens", "Claude Opus 5.5|$6.50 / $32.50"]);
  expect(await drawn(["key:anthropic", "platform"])).toEqual(["Model|In / out, per M tokens", "Claude Opus 5.5|$6.50 / $32.50"]);
  expect(await drawn(["platform", "key:anthropic"], false)).toEqual(["Model", "Claude Opus 5.5"]);
  // A served model the platform catalogued no price for says so beside a priced one.
  const two = [{ provider: "balance", id: "anthropic/claude-opus-5.5", name: "Anthropic: Claude Opus 5.5", price: { input: 5, output: 25 } }, { provider: "balance", id: "anthropic/claude-haiku-5.5", name: "Anthropic: Claude Haiku 5.5" }];
  expect((await drawn(["key:anthropic"], two)).slice(1).sort()).toEqual(["Claude Haiku 5.5|No price yet", "Claude Opus 5.5|$6.50 / $32.50"].sort());
});
