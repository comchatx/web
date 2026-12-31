import type { AccountMoney, Me, PayAnswer, PayForm, Returned } from "./backend.js";
import { dollars } from "../shared/money.js";
import { openRoad, type RoadBackend } from "./road.js";
import { cannedSpaces } from "./canned-spaces.js";
import { SWITCHED } from "./session-ports.js";
import { INVITATION_PARAM, invitationLinkOf, PLANS_BACK } from "../shared/door.js";

// The road from the terms to the chat page over invented account data, no platform behind it: `road.html?state=<state>&lang=zh|en`
// opens it where the state names, and presses through the road's own controls to the state's press. A press that fails answers after
// half a second, so its wait is seen. A read that does not come back: `open-unread` and `return-unread` never answer, `return-wait` is
// still out, and `open-back` and `return-back` fail once and answer at the read after (the chat page's ten seconds). The payment provider's fields are the preview's placeholder; no provider is reached.
// `from-chat` is the plans page as 订阅 under the message box opens it, its trial over. `from-billing`, `from-billing-trial` and `from-billing-lapsed` are the plans page as 调整 in a person's 账单 opens it, for one
// who holds Pro, one on a trial and one whose Pro ended: its way back goes to the canned chat page's 账单, and its 订阅 to Claude's
// payment page, paid into 账单, which offers the card on file as its row. `card-loading` is the road's payment page (`card`) with the provider's fields never ready.
const STATES = ["terms", "terms-fail", "plans", "plans-ended", "from-chat", "from-billing", "from-billing-trial", "from-billing-lapsed", "plans-invited", "plans-invited-used", "card", "card-loading", "card-wait", "card-declined",
  "card-unread", "unpaid", "name", "name-fail", "name-paid", "ask", "ask-some", "ask-back", "ask-next", "ask-next-some", "ask-wait", "ask-failed",
  "open-unread", "open-back", "return-wait", "return-unread", "return-back", "invite", "invite-own", "invite-full", "invite-other", "invite-gone", "handed",
  "create-name", "create-new", "create-noname", "create-seats", "create-most", "create-wait", "create-declined", "create-failed", "created", "founded", "work", "work-public"] as const;
type State = (typeof STATES)[number];

const query = new URLSearchParams(location.search);
// The chat page's ?theme=light|dark here too, so the road's every state has a dark address, as the chat page's do.
const themed = query.get("theme");
if (themed === "light" || themed === "dark") document.documentElement.dataset["theme"] = themed;
const state: State = STATES.find((one) => one === query.get("state")) ?? "terms";
const language = query.get("lang") === "en" ? "en" : "zh";
document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
const UNITS = 1_000_000;
const INVITER = "wa***@example.com";

// An organisation's invitation: `invite` meets its card after the terms, `invite-own` and `invite-full` with a computer of the person's own
// (the second answered 已满 on 接受邀请), `invite-other` and `invite-gone` a link for another address or gone.
const INVITED = { id: "orginv_preview", organization: { id: "org_preview_1", name: language === "zh" ? "示例贸易" : "Example Trading" }, role: "member", inviter: language === "zh" ? "王伟" : "Wang Wei" };
const invite = state === "invite-other" ? { invited: [], invitationLink: "elsewhere" } : state === "invite-gone" ? { invited: [], invitationLink: "gone" } : state.startsWith("invite") ? { invited: [INVITED] } : {};
// The pages that make an organisation, from the plans page 调整 opens, by its 组织 card: `create-name` (`&mail=work` as the door's work
// sign-in lands on it), `create-noname`, `create-seats` (`&n=` the count typed in its stepper), `create-most`, and the
// press answered `create-wait` (never), `create-declined` or `create-failed` (no session); `created` (`&n=`, `&mail=work`) the step that
// invites, in the organisation's session; `work` and `work-public` the work address for an account on a public mailbox; `create-new` the
// door's work sign-in for an address new to the platform, which agrees to the terms before it names the organisation; `founded` a person
// who paid and closed the tab, back by the door's work sign-in, taken into the organisation they made (`created` with no `&n=`).
const creating = state.startsWith("create-") || state.startsWith("work");
const workMail = query.get("mail") === "work";
const madeSeats = query.get("n") === "" ? undefined : Number(query.get("n") ?? "2");
const fromChat = state === "from-chat" || state.startsWith("from-billing");
const fromBilling = fromChat || creating;
// What the chat preview left in the tab as 订阅 was pressed there: its address and its account.
const left = JSON.parse(sessionStorage.getItem("cmx-preview-chat") ?? "{}") as { readonly search?: string; readonly account?: string };
const box = state === "invite-own" || state === "invite-full" || state === "invite-gone" || state === "handed" || (fromBilling && state !== "create-new") ? "provisioned" : "pending";
const me = { kind: "signed_in", account: left.account ?? "a1", email: "chen@example.com", box, money: dollars(UNITS),
  // The platform says whether the terms are agreed to only while the account has no computer.
  ...(box === "provisioned" ? {} : { terms: !state.startsWith("terms") && state !== "invite" && state !== "create-new" }), ...invite, ...(state.startsWith("work") ? { email: "chen@qq.com", publicMailbox: true } : workMail ? { email: "chen@trading.example" } : {}),
  ...(state === "created" ? { organization: { id: "org_preview_new", role: "admin", name: language === "zh" ? "示例贸易" : "Example Trading", seats: { least: 2, most: 20, thisPeriod: 2, inUse: 1 } } } : {}),
  // The founder gave a name on their own account's road; a work sign-in that founded an organisation gave none.
  ...(state === "created" && !workMail ? { name: language === "zh" ? "陈静" : "Chen Jing" } : {}),
  // ?told=removed, a person an admin removed from an organisation, landing here.
  ...(query.get("told") === "removed" ? { removedFrom: language === "zh" ? "示例贸易" : "Example Trading" } : {}) } as unknown as Me;
const lot = { kind: "sign_up", landed_on: "2026-11-13", units: UNITS, remainder: UNITS, used: 0, ends_on: "2026-11-20", days_left: 7,
  ...(state === "plans-invited" ? { units: 5 * UNITS, remainder: 5 * UNITS, invited: { by: INVITER } } : state === "plans-invited-used" ? { invited: { by: INVITER } } : {}) };
const trial = { state: "trial", figure: 0, model_figure: 0, debt: 0, blocks: { given: 0, paid: 0 }, warning: { below: 0, low: false, model_low: false },
  lots: [lot], renewal: { price: 10 * UNITS, takes: 0, short: 0 }, next_period: { last_day: "2026-12-12", renews_on: "2026-12-13" } };
const member = (state.startsWith("name") && state !== "name-paid") || state === "from-billing" || creating;
const money = (state === "from-billing-lapsed" ? { ...trial, state: "free", lots: [], free: { why: "membership_ended", ended_on: "2026-11-20" } } : state === "plans-ended" || state === "from-chat" ? { ...trial, state: "free", lots: [], free: { why: "trial_ended", ended_on: "2026-11-20" } } : member ? { ...trial, state: "member" } : trial) as unknown as AccountMoney;

// ?owes=13.40: one whose membership ended, the last period's extra usage never paid. ?debt=0.18: one whose trial ran over, ?debt=1.00: whose computer was stored on after it. What lands pays it.
const owes = Math.round(Number(query.get("owes") ?? "0") * 100) * (UNITS / 100);
const debt = Math.round(Number(query.get("debt") ?? "0") * 100) * (UNITS / 100);
const account = debt > 0 ? { ...money, state: "free", lots: [], figure: -debt, model_figure: -debt, debt, free: { why: "trial_ended", ended_on: "2026-09-20" }, next_period: { last_day: "2026-10-27", renews_on: "2026-10-28" } } as unknown as AccountMoney
  : owes > 0 ? { ...money, state: "free", lots: [], free: { why: "membership_ended", ended_on: "2026-09-25" }, unpaid: { amount: owes, why: "failed", with_fee: 10 * UNITS + owes }, next_period: { last_day: "2026-10-27", renews_on: "2026-10-28" } } as unknown as AccountMoney : money;

const never = new Promise<never>(() => undefined);
const later = <T>(answer: () => T): Promise<T> => new Promise((settle, refuse) => setTimeout(() => { try { settle(answer()); } catch (error) { refuse(error); } }, 500));
const refused = (why: string) => (): never => { throw new Error(why); };
const form = (secret: string): PayForm => ({
  total: { text: "$10.00", minor: 1000 },
  // `card-loading`: the provider's fields never say they are ready, so the fields' shape stays in the box.
  mount: async (box) => { if (state === "card-loading") await never; box.replaceChildren(Object.assign(document.createElement("p"), { className: "tool-note", textContent: `Preview. The payment provider draws ${secret.includes("alipay") ? "Alipay's row" : "the card fields"} here; nothing is wired.` })); },
  pay: () => (state === "card-declined" ? later((): PayAnswer => ({ state: "refused", code: "card_declined" })) : state === "name-paid" || state === "plans" || fromChat ? later((): PayAnswer => ({ state: "paid" })) : never),
});
let reads = 0;
// A person in organisations, ?orgs=1 to 16, on their own account, which has no computer: the plans page's head switches back, and a
// press on an organisation opens the chat preview in it, with the switch's mark, as the platform's pages start again.
const orgs = Number(query.get("orgs"));
const spaces = Number.isInteger(orgs) && orgs >= 1 && orgs <= 16 ? cannedSpaces(orgs, null) : state === "founded" ? cannedSpaces(1, null) : undefined;
const backend = {
  spaces: async () => spaces ?? { active: null, organizations: [] },
  use: async (organization: string | null, landing?: string) => {
    if (organization === null) return;
    if (landing !== undefined) { location.assign(`./road.html?state=created&lang=${language}&n=${new URLSearchParams(landing.split("?")[1]).get("created")}${workMail ? "&mail=work" : ""}${query.get("theme") === null ? "" : `&theme=${query.get("theme")}`}`); return; }
    sessionStorage.setItem(SWITCHED, "1");
    location.assign(`./index.html?lang=${language}&orgs=${orgs}&in=${organization}&own=road`);
  },
  me: async () => { if (state === "open-unread" || (state === "open-back" && reads++ === 0)) throw new Error("/me unreachable"); return me; },
  accountMoney: async () => account,
  // ?pro=renews: the pages that make an organisation for one whose own Pro renews; ?pro=cancelled, for one who has cancelled it.
  subscription: async () => ({ status: query.get("pro") === "renews" ? "active" : query.get("pro") === "cancelled" ? "cancelling" : "none" }),
  acceptTerms: () => later(state === "terms-fail" ? refused("refused") : () => undefined),
  // ?name=hold: the name's write unanswered, so the ↑ stands turning.
  setName: () => (query.get("name") === "hold" ? new Promise<never>(() => undefined) : later(state === "name-fail" ? refused("refused") : () => undefined)),
  startBox: () => (state === "ask-wait" ? never : later(state === "ask-failed" ? refused("refused") : () => true)),
  // The door's work sign-in, its code taken as right: an address new to the platform, whose terms come before the name page.
  leave: async (_everywhere?: boolean, landing?: unknown) => { if (typeof landing === "object" && landing !== null) location.assign(`./road.html?state=create-new&mail=work&lang=${language}`); return "ended" as const; },
  terms: async () => ({ units_per_dollar: UNITS, price: 10 * UNITS, top_up_from: 10, paid_months: 1, trial: { direct: UNITS, invited: 5 * UNITS, days: 7 }, friends: 3, reward: 5 * UNITS, reward_window_days: 30, seat_price: 20 * UNITS, seats: { least: 2, most: 20 } }),
  invite: (emails: readonly string[]) => later(() => ({ sent: emails, refused: [], full: [], known: [] })),
  seatsPrice: (seats: number) => later(() => ({ due: seats * 20 * UNITS, at: 1 })),
  acceptInvitation: () => later(() => (state === "invite-full" ? "full" : "accepted")),
  declineInvitation: () => later(() => undefined),
  features: { checkout: true },
  // The plans from 账单 are an account's that has paid before: its card on file stands as the payment page's row.
  cards: async () => (fromBilling ? [{ id: "pm_preview", brand: "visa", last4: "4242", exp_month: 4, exp_year: 2029, default: true }] : []),
  returned: async (session: string): Promise<Returned> => {
    if (state === "return-wait") return never;
    if (state === "return-unread" || (state === "return-back" && reads++ === 0)) throw new Error("/billing/return unreachable");
    if (creating || session.startsWith("cs_preview_seats")) return reads++ === 0 ? { state: "paid", organization: "pending" } : { state: "paid", organization: "org_preview_new" };
    return state === "return-back" ? { state: "paid", credited: { kind: "membership", amount: 10 * UNITS, debt_repaid: 0 } } : { state: "unpaid" };
  },
  payIn: async (ask: { readonly kind: string; readonly seats?: number }, way: string) => {
    if (state === "create-failed") throw new Error("/billing/checkout answered 502");
    return ask.kind === "seats" ? `cs_preview_seats_${ask.seats}_secret_x` : `cs_preview_${way}`;
  },
  payForm: async (secret: string) => {
    if (state === "card-unread") throw new Error("payment form unavailable");
    const seats = /^cs_preview_seats_(\d+)/.exec(secret)?.[1];
    if (seats === undefined) return form(secret);
    const minor = Number(seats) * 2000;
    return { ...form(secret), total: { text: `$${(minor / 100).toFixed(2)}`, minor },
      pay: () => (state === "create-declined" ? later((): PayAnswer => ({ state: "refused", code: "card_declined" })) : state === "create-wait" ? never : later((): PayAnswer => ({ state: "paid" }))) };
  },
} as unknown as RoadBackend;

const storage = sessionStorage;
if (state === "unpaid" || state.startsWith("return")) storage.setItem("cmx-paying", JSON.stringify({ what: "plan", units: 10 * UNITS, page: "subscribe", session: "cs_preview", account: me.kind === "signed_in" ? me.account : "" }));
else storage.removeItem("cmx-paying");
// 跳过 and 开始使用 go to the chat page: the canned preview's, for an account whose computer is not yet set up.
const own = state === "invite-own" || state === "invite-full" || state === "invite-gone" || state === "handed";
const chat = own ? `./index.html?lang=${language}` : `./index.html?state=box_pending&lang=${language}`;
// Paid, the chat preview as it was left, with Pro's money; left with `late=1`, its money still what it was.
const back = new URLSearchParams(left.search ?? `?lang=${language}`);
const walkedFrom = `./index.html?${back}${sessionStorage.getItem(PLANS_BACK) ?? ""}`;
if (back.get("late") !== "1") back.set("money", state === "created" ? "fee-org" : "fee-small");
// Made from the chat preview, an organisation ends there too, in its own session.
if (state === "created") { back.set("orgs", "1"); back.set("in", "org_preview_1"); }
const paidChat = `./index.html?${back}`;
const figure = document.querySelector<HTMLTemplateElement>("#road-cx");
// `handed`: the chat page's move from `/?link=…`, its answer on the address as the live road reads it; this page's own read carries no link.
const handed = invitationLinkOf(query.get(INVITATION_PARAM));
await openRoad(document.querySelector<HTMLElement>("#road")!, {
  ...((state === "create-name" || state === "create-new") && workMail ? { create: true as const } : state === "founded" ? { create: true as const } : {}),
  ...(state === "created" ? { created: { ...(madeSeats === undefined ? {} : { seats: madeSeats }), work: workMail } } : {}),
  ...(handed === undefined ? {} : { link: handed }),
  backend, language, year: 2026, go: () => location.assign(fromChat || (state === "created" && left.search !== undefined) ? paidChat : chat), skip: () => undefined, storage,
  cx: () => figure?.content.firstElementChild?.cloneNode(true) ?? document.createElement("span"),
  ...(state === "unpaid" || state.startsWith("return") ? { checkout: "cs_preview" } : {}),
  ...(fromChat && left.search !== undefined ? { billing: walkedFrom } : fromBilling ? { billing: `./index.html?lang=${language}&money=${state === "from-billing" ? "member" : state === "from-billing-trial" ? "trial" : "free-lapsed"}#/settings/billing` } : {}),
});

const tick = (ms = 80): Promise<void> => new Promise((settle) => setTimeout(settle, ms));
const control = <T extends HTMLElement>(selector: string): T | null => document.querySelector<T>(selector);
await tick();
if (state === "terms-fail") { control<HTMLInputElement>("#agree")?.click(); await tick(); control<HTMLButtonElement>(".cl-formButtonPrimary")?.click(); }
if (state.startsWith("card") || state === "name-paid") { control<HTMLButtonElement>(".plan .btn-primary")?.click(); await tick(); }
if (state === "card-wait" || state === "card-declined" || state === "name-paid") { await tick(); control<HTMLInputElement>("[data-key='agree']")?.click(); control<HTMLButtonElement>("[data-key='card-yes']")?.click(); }
if (state === "name-fail" || state.startsWith("ask")) {
  if (state.startsWith("ask")) { control<HTMLButtonElement>(".trial button")?.click(); await tick(); }
  const field = control<HTMLInputElement>("#call")!;
  field.value = "陈";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  control<HTMLFormElement>("form.road-name")!.requestSubmit();
}
if (state.startsWith("ask")) {
  for (let waited = 0; waited < 4000 && control(".road-asks") === null; waited += 50) await tick(50);
  // A choice is made as a person makes it, by pressing the block: the page holds it across its two questions.
  const choose = (...at: readonly number[]): void => { const blocks = document.querySelectorAll<HTMLInputElement>(".f-block input"); for (const n of at) blocks[n]?.click(); };
  if (state !== "ask") choose(0, 3, 4);
  if (state !== "ask" && state !== "ask-some") {
    control<HTMLButtonElement>(".road-ask-acts .road-go")?.click();
    await tick();
    if (state !== "ask-next") choose(0, 3);
    if (state !== "ask-next") { const line = control<HTMLInputElement>("#ask-line")!; line.value = language === "zh" ? "希望能看懂广告报表" : "I'd like to read my ad reports"; line.dispatchEvent(new Event("input", { bubbles: true })); }
    if (state === "ask-back") control<HTMLButtonElement>(".road-ask-acts .road-link")?.click();
    if (state === "ask-wait" || state === "ask-failed") control<HTMLButtonElement>(".road-ask-acts .road-go")?.click();
  }
}

// The organisation's pages, reached by the presses a seller makes from the plans page.
if (creating && !((state === "create-name" || state === "create-new") && workMail)) {
  for (let waited = 0; waited < 3000 && control("[data-key='create-org']") === null; waited += 50) await tick(50);
  control<HTMLButtonElement>("[data-key='create-org']")?.click();
  await tick();
}
const typeIn = (field: HTMLInputElement | null, value: string): void => { if (field === null) return; field.value = value; field.dispatchEvent(new Event("input", { bubbles: true })); };
if (state === "work-public") { typeIn(control<HTMLInputElement>("#work-email"), "chen@gmail.com"); control<HTMLButtonElement>("[data-key='work-go']")?.click(); }
// ?name=<words> types those instead, so a name near its bound shows its count: ?state=create-name&name=….
if (state.startsWith("create-") && state !== "create-noname" && state !== "create-new") typeIn(control<HTMLInputElement>("#org-name"), query.get("name") ?? (language === "zh" ? "示例贸易" : "Example Trading"));
if (state === "create-noname") control<HTMLButtonElement>("[data-key='name-go']")?.click();
if (state.startsWith("create-") && state !== "create-name" && state !== "create-noname" && state !== "create-new") {
  control<HTMLButtonElement>("[data-key='name-go']")?.click();
  await tick();
  const n = query.get("n");
  if (state === "create-seats" && n !== null) typeIn(control<HTMLInputElement>("[data-key='seats-count']"), n);
  if (state === "create-most") { typeIn(control<HTMLInputElement>("[data-key='seats-count']"), "20"); control<HTMLButtonElement>("[data-step='more']")?.click(); }
  if (state === "create-wait" || state === "create-declined") {
    for (let waited = 0; waited < 3000 && control("[data-key='card-yes']:not(:disabled)") === null; waited += 50) await tick(50);
    control<HTMLInputElement>("[data-key='agree']")?.click();
    control<HTMLButtonElement>("[data-key='card-yes']")?.click();
  }
}
