import { STEWARD_EXTENSION } from "../shared/reload-command.js";
import { installWays, RULE_SEEN, readCardChoices, wayAt, waysOn, type CardChoices, type PendingPick, type WayOn } from "../shared/card-choices.js";
import type { SurveyAnswers } from "../shared/survey.js";
import { balanceRefusal, ownRefusal } from "../shared/model-offer.js";
import { AddressRefused, BeingMade, type ExtraUsage, type UnpaidExtra, type OrganizationBoard, type People, type Spaces, type SeatsBuy, type InvitedTo, type Member, type MemberRole, type Members, type WaitingInvitation, type InviteAnswer, InvitationsLimited, KeyRefused, type Size, type Offered, type Usage, type UsageBar, type UsageSpan, USAGE_SPANS, ComputerOff, ComputerPending, FIRST_RELEASE, HELP, IDLE_MINUTES, readCatalogued, readMachine, readModels, Refused, SignInEnded, type SignInPorts, type Words, type HeldBundle, type BundleState, type ConnectionCheck, type FieldsCheck, type GrantAccount, type Account, type Backend, type BoardViewer, type OpenedFrom, type OpenRead, type Balance, type Handed, type CheckoutAsk, type Coupon, type Invitations, type EarlierPart, type FoundRow, type HistoryRow, type ListPart, type Stretch, type Features, type Left, type Me, type Model, type Models, type OnImage, type Opened, type Parts, type StorageSet, type Package, type PackageList, type Awake, type AwakeRow, type Click, type ClickEnd, type Written, type Provider, type Readme, type Source, type SourceMonth, type Spending, type MenuRow, type ModelPlugin, type AccountMoney, type ByKind, type LotKind, type MoneyLot, type RecordEntry, type SpanAsk, type SpendBy, type SpanSpending, type Subscription, type SavedCard, type Payment, type Payments, type Terms, type PayForm, type PaymentHandle, type Cover, type PayWay, SPANS_CALENDAR, SPANS_NOW, type Returned, NPM_KINDS, type NpmKind, type NpmOrder, type NpmList, type NpmListed, type NpmPackage, type NpmSection, NotRunning, Unopened, type HeldMessage, type BoardRead, type BoardPageRead, type BoardTabAsk, BoardRefused, type Device, type Organization, type Seats, SEATS_STATES, type SeatsPrice, type SeatsSet, SeatsRefused, Unanswered } from "./backend.js";
import { dollars } from "../shared/money.js";
import { readBoxRates, type BoxRates } from "../shared/box-price.js";
import { makerOf } from "../shared/model-makers.js";
import { plainName } from "../shared/model-series.js";
import { keyProvidersOf } from "../shared/provider-packages.js";
import type { StreamEvent } from "./stream-model.js";
import { DOOR_KEY, DOOR_PATH, WORK_PARAM, type DoorReason, type DoorWork } from "../shared/door.js";
import { OFFICIAL_BUNDLES, type OfficialBundle } from "../shared/bundles.js";
import { readDrawnMark } from "../shared/drawn-mark.js";
import { catalogueWith, sourceWords, type Catalogue } from "./catalogue.js";
import { readWaitingEntry, sendableSource, type BundleBeside } from "../shared/package-request.js";
import type { BoardRows } from "./board-frame.js";
import { BOARD_ROOT, BOARD_TAB, ORGANIZATION_BOARD, PERSON, readBoardFiles, readBoardLabel, readBoardPart, readFileHead, readOpenedFiles, readPageMaker, readParts, readReaches, type BoardFileRow, type OpenedFile } from "../shared/board.js";
import { base64 } from "./file-uploads.js";
import type { DialogAnswer } from "../shared/dialog.js";
import { readSignInFrame, type SignInEnd } from "../shared/sign-in.js";
import { readShipped } from "../shared/shipped.js";
import { UPLOAD_VERB } from "../shared/upload.js";
import { httpsAddress } from "../shared/https-address.js";
import type { Why } from "../shared/cancel-why.js";

/** The part of the browser's `EventSource` the page uses; a test hands in its own. */
export type EventSourceLike = {
  addEventListener(type: string, listener: (event: MessageEvent<string>) => void): void;
  onerror: ((event: Event) => void) | null;
  close(): void;
};

export type PlatformPorts = {
  readonly fetch: typeof fetch;
  /** Opens the live stream; `bearer` is the tab's own token where the SDK gave one. */
  readonly eventSource: (url: string, bearer?: string) => EventSourceLike;
  /** Names this tab to `POST /command`. */
  readonly clientId: string;
  /** Leaves the pages for an address. */
  readonly go: (url: string) => void;
  /**
   * A mark that outlives the round trip a sign-out takes to renew the session: set before it leaves, taken when the pages are back.
   * The mark a sign-out leaves across the session's renewal: `everywhere` where it ends every session of the account.
   */
  readonly leaving: { readonly set: (everywhere?: true) => void; readonly take: () => boolean | "everywhere" };
  /**
   * The session token, asked of the identity SDK through the page's port before each request: it answers from its cache or fetches a new
   * one, and writes the session cookie the request then carries. None is a person signed out; a refusal is a token that could not be had.
   */
  readonly token?: (organization?: string | null) => Promise<unknown> | undefined;
  /** A token minted anew rather than the cached one: the claims it carries are the account's as written now. */
  readonly renew?: (organization?: string | null) => Promise<unknown> | undefined;
  /** Whether the vendor's SDK still holds a session: after a fresh token, a 401 where it holds none is a sign-out. */
  readonly session?: () => boolean;
  /** The person's photo as the vendor's SDK holds it, setting it, and word of a change, through the page's port; none where it is not there. */
  readonly photo?: () => string | undefined;
  readonly setPhoto?: (file: Blob | null) => Promise<void>;
  readonly watchPhoto?: (changed: () => void) => void;
  /** The accounts the sign-in holds, and the switch between them, asked of the identity SDK through the page's ports. */
  readonly spaces?: () => Promise<Spaces | undefined>;
  readonly use?: (organization: string | null) => Promise<unknown>;
  /** 接受邀请, by the identity SDK's own call, through the page's port. */
  readonly accept?: (invitation: string) => Promise<"accepted" | "full" | "gone">;
  /** The mark a switch of account leaves for the next load: set before the pages start again, taken when they are back. */
  readonly switching?: { readonly set: () => void; readonly take: () => boolean };
  readonly now?: () => number;
  /** The seller's time zone, which every read that sums or dates is asked in; the browser's own unless a test names one. */
  readonly zone?: () => string;
  /** The platform marked the page it served as asked with a session. */
  readonly signedInHint?: () => boolean;
  /** The handle `/payment.js` puts on the page for the provider's form; the page's own unless a test names one. */
  readonly payment?: () => PaymentHandle | undefined;
  /** The second site the page at `/` names, where a board's page is drawn; none, no page is drawn. */
  readonly pagesOrigin?: string;
};

/** A checkout is offered where the platform says money can be paid in. */
const PAYING: Features = Object.freeze({ ...FIRST_RELEASE, checkout: true });
/** The events of `GET /stream` the page reads; `end` is read apart, since it closes the connection. */
const FRAMES = ["life", "entry", "entries", "delta", "ui_request", "dialogs", "dialog_ended", "sleep", "turn", "queue", "compaction", "helpers", "work", "packages", "charge", "charges", "board", "machine"] as const;
/** The platform's own test source; production's gate does not serve it, and a person is never shown it. */
const TEST_SOURCE = "cx-fixture";
/** How long an answer of ours that is not whole, or that failed, is kept before a page's own load reads it again: npm's first whole read takes about 40 s. */
export const OURS_SHORT_MS = 30_000;
/** How long a read of the account or its balance waits, the tab's token with it: the page's next look waits on this one, so one never answered would be its last. */
const ACCOUNT_BOUND_MS = 15_000;
/** A tab's list never answered would hold every later read of that list behind it. A page or a file has no bound: either may be long on its way over a slow line. */
const LIST_BOUND_MS = 15_000;
/** A provider as the platform lists it; for one the person holds a key at, the models the platform's catalogue lists there. */
type ProviderPresence = { readonly id: string; readonly name: string; readonly own_key: boolean; readonly tail?: string; readonly signed_in: boolean; readonly models: readonly Model[] };
/** `GET /model-providers` as read: the providers a key is held for, and the ones pi signs in to. */
/** How the account reaches a provider it holds: by its key where one is held, since the gate reads a key first, else by its sign-in. */
const heldAs = (one: ProviderPresence): "key" | "account" => (one.own_key ? "key" : "account");
/** The way a model comes through as a read placed it: the balance, or a key or sign-in at its provider; none where no read placed it. */
const wayOfModel = (model: Model): WayOn | undefined => (model.own === undefined ? undefined : model.own === "platform" ? "platform" : wayAt(model.own, model.provider));
type Presence = { readonly providers: readonly ProviderPresence[]; readonly accounts: readonly Account[] };

/**
 * Each event of a stream the platform itself writes: its name, its own id where it has one, and its `data`, one line of JSON an event, a
 * blank line after it, and nothing else but comments.
 */
async function* frames(body: ReadableStream<Uint8Array>): AsyncGenerator<{ readonly event: string; readonly id: string; readonly data: string }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      // A line may end in CRLF where a proxy rewrote the stream; a pair cut between two reads meets again in `pending`.
      pending = (pending + decoder.decode(value, { stream: true })).replaceAll("\r\n", "\n");
      for (let end = pending.indexOf("\n\n"); end !== -1; end = pending.indexOf("\n\n")) {
        const lines = pending.slice(0, end).split("\n");
        pending = pending.slice(end + 2);
        const field = (name: string): string | undefined => lines.find((line) => line.startsWith(`${name}: `))?.slice(name.length + 2);
        const data = field("data");
        if (data !== undefined) yield { event: field("event") ?? "message", id: field("id") ?? "", data };
      }
    }
  } finally { void reader.cancel().catch(() => undefined); }
}

/**
 * The live stream as a `fetch` that carries the tab's own token, since the browser's `EventSource` can carry no header and would ask as
 * whichever account the browser's one cookie names. Each event goes to its name's listener; an answer that is no event stream, a body
 * that ends and a request or read that fails each end it once, as an `EventSource`'s error does, unless it was closed first.
 */
export function fetchSource(fetching: typeof fetch, url: string, bearer?: string): EventSourceLike {
  const listeners = new Map<string, ((event: MessageEvent<string>) => void)[]>();
  const stopped = new AbortController();
  const source: EventSourceLike = {
    addEventListener: (type, listener) => { listeners.set(type, [...(listeners.get(type) ?? []), listener]); },
    onerror: null,
    close: () => stopped.abort(),
  };
  const failed = (): void => { if (!stopped.signal.aborted) { stopped.abort(); source.onerror?.(new Event("error")); } };
  void (async () => {
    const answer = await fetching(url, { headers: { accept: "text/event-stream", ...(bearer === undefined ? {} : { authorization: `Bearer ${bearer}` }) }, credentials: "same-origin", cache: "no-store", signal: stopped.signal });
    // The platform's stream is a 200 of `text/event-stream`; any other answer is none, and ends it at its headers as an EventSource's does.
    const stream = answer.status === 200 && answer.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() === "text/event-stream";
    if (!stream || answer.body === null) { await answer.body?.cancel().catch(() => undefined); failed(); return; }
    for await (const frame of frames(answer.body)) {
      if (stopped.signal.aborted) return;
      // A listener's throw is reported and the stream reads on, as an EventSource's does: it is the page's, not the stream's.
      for (const listener of listeners.get(frame.event) ?? []) {
        try { listener(new MessageEvent(frame.event, { data: frame.data, lastEventId: frame.id })); } catch (error) { console.error(error); }
      }
    }
    failed();
  })().catch(failed);
  return source;
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const count = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
/** A row or line of a list read: a place, a time, and for a row a title or `null`. */
const placed = (value: unknown): value is Record<string, unknown> & { at: string; time: number; title: string | null } =>
  record(value) && typeof value["at"] === "string" && count(value["time"]) && (!("title" in value) || value["title"] === null || typeof value["title"] === "string");
const parse = (text: string): unknown => { try { return JSON.parse(text) as unknown; } catch { return undefined; } };
const word = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);
const offered = (): Promise<never> => Promise.reject(new Error("not offered on this platform"));
/** What a request that left the page never answers: the page is going, and nothing it would say about the request is true. */
const gone = (): Promise<never> => new Promise<never>(() => undefined);

/** The message of a prompt or a steer, as `POST /command` carries it; a 401 to it means the relay never had it. */
function spoken(body: RequestInit["body"]): string | undefined {
  const command = typeof body === "string" ? parse(body) : undefined;
  const inner = record(command) ? command["command"] : undefined;
  return record(inner) && (inner["type"] === "prompt" || inner["type"] === "steer") && typeof inner["message"] === "string" ? inner["message"] : undefined;
}



/** An answer whose body is not read: dropping it is a courtesy, and a body that errs while it is dropped says nothing about the open. */
const drop = async (answer: Response): Promise<void> => { await answer.body?.cancel().catch(() => undefined); };
/**
 * The vendor asked for its token: a promise of the token, or of nothing where the person is signed out, refused where the token could not
 * be had (the session script or its SDK failed, its load failed, or a session's token call did); or `undefined` where no identity port is
 * wired, as on the canned backend, and the request goes as it was in the same tick.
 */
const asked = (token: (() => Promise<unknown> | undefined) | undefined): Promise<string | undefined> | undefined => {
  if (token === undefined) return undefined;
  const held = (bearer: unknown): string | undefined => (typeof bearer === "string" && bearer !== "" ? bearer : undefined);
  const unheld = (): never => { throw new Error("no token to be had"); };
  try {
    const answer = token();
    return answer === undefined ? undefined : Promise.resolve(answer).then(held, unheld);
  } catch { return Promise.reject(new Error("no token to be had")); }
};
/** Whether a session token names an organization, by the vendor's `o` claim, or `org_id` in its first form; one that cannot be read names nobody and is refused. */
const namesOrganization = (token: string): boolean => {
  const claims: unknown = parse(atob((token.split(".")[1] ?? "").replaceAll("-", "+").replaceAll("_", "/")));
  if (!record(claims)) throw new Error("a token that does not read");
  return (claims["o"] ?? claims["org_id"] ?? undefined) !== undefined;
};
/** What the page answers itself where the tab has no token: no one to ask about, so nothing is sent, and the page reads it as a 401. */
const unasked = (): Response => new Response(null, { status: 401 });
/** What is waited for, until the signal ends the wait. */
const bounded = <T>(waiting: Promise<T>, signal: AbortSignal | null | undefined): Promise<T> => (signal == null ? waiting : Promise.race([waiting, new Promise<never>((_, over) => { signal.addEventListener("abort", () => over(signal.reason), { once: true }); })]));
/** A request's headers as one plain record, whichever form they were given in. */
const plainHeaders = (given: HeadersInit | undefined): Record<string, string> => Object.fromEntries(new Headers(given).entries());
const refusedZone = async (answer: Response): Promise<boolean> => ((await answer.clone().json().catch(() => undefined)) as { readonly error?: unknown } | undefined)?.error === "time_zone";

/** A `/command` answer's JSON, read whole; one that cannot be read is empty. */
async function answerBody(answer: Response): Promise<Record<string, unknown>> {
  const value = parse(await answer.text().catch(() => ""));
  return record(value) ? value : {};
}

const EXTRA_STOPS = ["limit", "failed", "confirm"] as const;
function readBalance(value: unknown): Balance | undefined {
  if (!record(value) || (value["available"] !== undefined && !count(value["available"])) || !count(value["open_floor"]) || typeof value["can_open"] !== "boolean") return undefined;
  const stop = EXTRA_STOPS.find((one) => one === value["stop"]);
  return { ...(count(value["available"]) ? { available: value["available"] } : {}), open_floor: value["open_floor"], can_open: value["can_open"], ...(stop === undefined ? {} : { stop }), ...(count(value["stopped_at"]) ? { stopped_at: value["stopped_at"] } : {}) };
}

/** A message the platform keeps for the box, as `/me` lists it; one that breaks the shape is left out. */
const readHeld = (value: unknown): HeldMessage | undefined =>
  record(value) && typeof value["id"] === "string" && typeof value["message"] === "string" && typeof value["at"] === "number"
    ? { id: value["id"], message: value["message"], at: value["at"], ...(typeof value["refused"] === "string" ? { refused: value["refused"] } : {}), ...(count(value["left"]) ? { left: value["left"] } : {}) }
    : undefined;

/**
 * What an open that was not made came to: admission's 409 and its verdict, which the relay passes on as `{ kind: "refused", reason }`,
 * or anything else, which failed past admission or short of it.
 */
/** The box's own refusals for its state, as management and the steward answer them and the platform passes them on. */
const notRunning = (status: number, body: Record<string, unknown>): boolean =>
  (status === 409 && (body["error"] === "box_not_running" || body["error"] === "box_closing")) || (status === 503 && body["error"] === "management_unavailable" && body["at"] === "control_unavailable");

function unopened(status: number, body: Record<string, unknown>): Unopened["opened"] {
  const reason = word(body["reason"]);
  if (status === 409 && body["kind"] === "refused" && reason !== undefined) return { kind: "refused", reason };
  return { kind: "failed", step: "box", status, reason: reason ?? word(body["error"]) ?? word(body["kind"]) };
}

function readMonth(value: unknown): Spending | undefined {
  // An organization's member is given their own model and source spending alone, with no credit, hours or storage.
  const given = (one: unknown): boolean => one === undefined || count(one);
  if (!record(value) || !given(value["credited"]) || !record(value["spent"])) return undefined;
  const { model, sources, box_time: boxTime, box_storage: boxStorage } = value["spent"];
  return count(model) && count(sources) && given(boxTime) && given(boxStorage)
    ? { ...(count(value["credited"]) ? { credited: value["credited"] } : {}), spent: { model, sources, ...(count(boxTime) ? { boxTime } : {}), ...(count(boxStorage) ? { boxStorage } : {}) } } : undefined;
}

const day = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const LOT_KINDS: readonly LotKind[] = ["included", "top_up", "reward", "sign_up"];
const lotKind = (value: unknown): value is LotKind => LOT_KINDS.some((kind) => kind === value);
const FREE_WHYS = ["trial_ended", "membership_ended"] as const;
const STEPS: readonly SpanSpending["step"][] = ["minute", "five_minutes", "hour", "day", "month"];
const SPEND_KINDS = ["model", "source", "box_time", "box_storage", "box_egress"] as const;
/** A read of 用量 or 账单 that breaks its shape is no answer: the page says it could not be read, never a figure it made up. */
const unreadable = (path: string): Error => new Error(`${path} unreadable`);

function readMoneyLot(value: unknown): MoneyLot | undefined {
  if (!record(value) || !lotKind(value["kind"]) || !day(value["landed_on"]) || !day(value["ends_on"])) return undefined;
  const { units, remainder, used, days_left: daysLeft } = value;
  const invited = value["invited"];
  return count(units) && count(remainder) && count(used) && count(daysLeft) ? {
    kind: value["kind"], landed_on: value["landed_on"], units, remainder, used, ends_on: value["ends_on"], days_left: daysLeft,
    ...(record(invited) ? { invited: typeof invited["by"] === "string" && invited["by"] !== "" ? { by: invited["by"] } : {} } : {}),
  } : undefined;
}

/** `/account/sessions`, a device refused where its id or a day is missing: a row with no id could not be signed out. */
/** `/me`'s invitations waiting on the person and the carried link's own state; an invitation that does not read as one is left out. */
export function invitedOf(invited: unknown, link: unknown): { readonly invited?: readonly InvitedTo[]; readonly invitationLink?: "elsewhere" | "gone" } {
  const list = Array.isArray(invited) ? invited.flatMap((one: unknown): InvitedTo[] => {
    if (!record(one) || word(one["id"]) === undefined || !record(one["organization"]) || word(one["organization"]["id"]) === undefined || typeof one["organization"]["name"] !== "string") return [];
    if (one["role"] !== "admin" && one["role"] !== "member") return [];
    const inviter = word(one["inviter"]);
    return [{ id: one["id"] as string, organization: { id: one["organization"]["id"] as string, name: one["organization"]["name"] }, role: one["role"], ...(inviter === undefined ? {} : { inviter }) }];
  }) : undefined;
  return { ...(list === undefined ? {} : { invited: list }), ...(link === "elsewhere" || link === "gone" ? { invitationLink: link } : {}) };
}
/** `/organization/members`: the members and the invitations not yet answered, each as the platform passes the identity provider's on. */
export function readMembers(value: unknown): Members {
  const fail = (): never => { throw unreadable("/organization/members"); };
  if (!record(value) || !Array.isArray(value["members"]) || !Array.isArray(value["invitations"])) return fail();
  const role = (one: unknown): MemberRole => (one === "admin" || one === "member" ? one : fail());
  return {
    members: value["members"].map((one: unknown): Member => {
      if (!record(one)) return fail();
      const id = typeof one["id"] === "string" ? one["id"] : fail(), name = word(one["name"]), email = word(one["email"]);
      const person = typeof one["person"] === "string" && PERSON.test(one["person"]) ? one["person"] : undefined;
      return { id, ...(name === undefined ? {} : { name }), ...(email === undefined ? {} : { email }), role: role(one["role"]), ...(one["you"] === true ? { you: true as const } : {}), ...(one["owner"] === true ? { owner: true as const } : {}), ...(person === undefined ? {} : { person }) };
    }),
    invitations: value["invitations"].map((one: unknown): WaitingInvitation => {
      if (!record(one) || word(one["id"]) === undefined || word(one["email"]) === undefined || !count(one["expires"])) return fail();
      const inviter = word(one["inviter"]), url = typeof one["url"] === "string" && one["url"].startsWith("https://") ? one["url"] : undefined;
      return { id: one["id"] as string, email: one["email"] as string, role: role(one["role"]), ...(inviter === undefined ? {} : { inviter }), expires: one["expires"], ...(url === undefined ? {} : { url }) };
    }),
  };
}
export function readDevices(value: unknown): readonly Device[] {
  const fail = (): never => { throw unreadable("/account/sessions"); };
  if (!record(value) || !Array.isArray(value["sessions"])) return fail();
  const text = (one: unknown): string | undefined => (typeof one === "string" && one.trim() !== "" ? one : undefined);
  const day = (one: unknown): number => { const at = typeof one === "string" ? Date.parse(one) : NaN; return Number.isFinite(at) ? at : fail(); };
  return value["sessions"].map((one: unknown): Device => {
    if (!record(one) || text(one["id"]) === undefined) return fail();
    const named = Object.fromEntries((["device", "browser", "city", "country"] as const).flatMap((key) => { const got = text(one[key]); return got === undefined ? [] : [[key, got]]; }));
    return { id: text(one["id"])!, signedInAt: day(one["signed_in_at"]), activeAt: day(one["active_at"]), current: one["current"] === true, mobile: one["mobile"] === true, ...named };
  });
}

/** Extra usage and its open bill as `/account/money` has them, each whole, left out where the account has none, or the answer refused. */
function readExtra({ extra, unpaid }: Record<string, unknown>, fail: Error): Pick<AccountMoney, "extra" | "unpaid"> {
  const stop = EXTRA_STOPS.find((one) => record(extra) && one === extra["stop"]);
  const optional = (one: unknown): boolean => one === undefined || count(one);
  if (extra !== undefined && (!record(extra) || typeof extra["on"] !== "boolean" || !optional(extra["limit"]) || ![extra["spent"], extra["due"], extra["step"], extra["charged"], extra["counted"], extra["least"]].every(count) || !day(extra["since"]) || !record(extra["charged_on"]) || !day(extra["charged_on"]["renewing"]) || !day(extra["charged_on"]["ending"]) || (extra["stop"] !== undefined && stop === undefined) || !optional(extra["began"]))) throw fail;
  if (unpaid !== undefined && (!record(unpaid) || !count(unpaid["amount"]) || (unpaid["why"] !== "failed" && unpaid["why"] !== "confirm") || !optional(unpaid["with_fee"]))) throw fail;
  return { ...(extra === undefined ? {} : { extra: extra as ExtraUsage }), ...(unpaid === undefined ? {} : { unpaid: unpaid as UnpaidExtra }) };
}
/** `/account/money`, every field the page draws read as served, and the answer refused where one is not. */
export function readAccountMoney(value: unknown): AccountMoney {
  const fail = unreadable("/account/money");
  if (!record(value) || !["member", "trial", "free"].includes(value["state"] as string)) throw fail;
  const { figure, model_figure: modelFigure, debt, blocks, lots, member, free, warning, renewal, next_period: next } = value;
  if (!count(figure) || !count(modelFigure) || !count(debt) || !record(blocks) || !count(blocks["given"]) || !count(blocks["paid"]) || !Array.isArray(lots)) throw fail;
  if (!record(warning) || !count(warning["below"]) || typeof warning["low"] !== "boolean" || typeof warning["model_low"] !== "boolean") throw fail;
  // An organisation's renewal is sent without its price where the vendor gave none: the answer's other facts stand.
  if (!record(renewal) || (renewal["price"] !== undefined && !count(renewal["price"])) || !record(next) || !day(next["last_day"]) || !day(next["renews_on"])) throw fail;
  const read = lots.map(readMoneyLot);
  if (read.some((lot) => lot === undefined)) throw fail;
  if (member !== undefined && (!record(member) || !day(member["last_day"]) || !day(member["renews_on"]))) throw fail;
  const why = record(free) ? FREE_WHYS.find((one) => one === free["why"]) : undefined;
  return {
    state: value["state"] as AccountMoney["state"], figure, model_figure: modelFigure, debt, blocks: { given: blocks["given"], paid: blocks["paid"] }, lots: read as MoneyLot[],
    ...(record(member) ? { member: { last_day: member["last_day"] as string, renews_on: member["renews_on"] as string } } : {}),
    ...(record(free) ? { free: { ...(why === undefined ? {} : { why }), ...(day(free["ended_on"]) ? { ended_on: free["ended_on"] } : {}) } } : {}),
    warning: { below: warning["below"], low: warning["low"], model_low: warning["model_low"] },
    renewal: count(renewal["price"]) ? { price: renewal["price"] } : {},
    next_period: { last_day: next["last_day"], renews_on: next["renews_on"] }, ...readExtra(value, fail),
  };
}


/** `/me`'s seats of an organization: a fact that does not read as one is left out, as the platform leaves out one it could not read. */
export function readSeats(value: unknown): Seats | undefined {
  if (!record(value) || !count(value["least"]) || !count(value["most"])) return undefined;
  const state = SEATS_STATES.find((one) => one === value["state"]);
  const next = value["next_period"];
  return {
    least: value["least"], most: value["most"], ...(count(value["in_use"]) ? { inUse: value["in_use"] } : {}), ...(state === undefined ? {} : { state }),
    ...(count(value["this_period"]) ? { thisPeriod: value["this_period"] } : {}),
    ...(record(next) && count(next["seats"]) && day(next["from"]) ? { nextPeriod: { seats: next["seats"], from: next["from"] } } : {}),
    ...(day(value["on"]) ? { on: value["on"] } : {}),
  };
}
/** Which board an ask names: the member's own, by naming none, or the organization's. */
type BoardOn = { readonly board?: typeof ORGANIZATION_BOARD };
const ON_OWN: BoardOn = Object.freeze({});
const ON_ORGANIZATION: BoardOn = Object.freeze({ board: ORGANIZATION_BOARD });
/** The organization `/me` names, where the session has one active. */
const organizationOf = (value: unknown): { readonly organization?: Organization } => {
  if (!record(value) || word(value["id"]) === undefined) return {};
  const role = value["role"] === "admin" || value["role"] === "member" ? value["role"] : undefined;
  const seats = readSeats(value["seats"]);
  return { organization: { id: value["id"] as string, ...(role === undefined ? {} : { role }), ...(word(value["name"]) === undefined ? {} : { name: value["name"] as string }), ...(seats === undefined ? {} : { seats }), ...(typeof value["board"] === "string" && PERSON.test(value["board"]) ? { board: value["board"] } : {}), ...(value["owner"] === true ? { owner: true as const } : {}) } };
};
/** `/billing/subscription`: a status, and for a charge being tried again its next try, whole or not at all. */
export function readSubscription(value: unknown): Subscription {
  const status = record(value) ? (["none", "active", "cancelling", "retrying"] as const).find((one) => one === value["status"]) : undefined;
  if (status === undefined) throw unreadable("/billing/subscription");
  const retry = (value as Record<string, unknown>)["retry"];
  if (retry === undefined) return { status };
  if (!record(retry) || !day(retry["on"]) || !count(retry["amount"]) || !day(retry["first_day"]) || !day(retry["last_day"])) throw unreadable("/billing/subscription");
  return { status, retry: { on: retry["on"], amount: retry["amount"], first_day: retry["first_day"], last_day: retry["last_day"], ...(retry["confirm"] === true ? { confirm: true as const } : {}) } };
}
export function readCards(value: unknown): readonly SavedCard[] {
  const cards = record(value) && Array.isArray(value["cards"]) ? value["cards"] as unknown[] : undefined;
  const read = cards?.map((one) => (record(one) && word(one["id"]) !== undefined && typeof one["brand"] === "string" && typeof one["last4"] === "string" && count(one["exp_month"]) && count(one["exp_year"]) && typeof one["default"] === "boolean"
    ? { id: one["id"] as string, brand: one["brand"], last4: one["last4"], exp_month: one["exp_month"], exp_year: one["exp_year"], default: one["default"] } : undefined));
  if (read === undefined || read.some((one) => one === undefined)) throw unreadable("/billing/cards");
  return read as SavedCard[];
}
export function readPayments(value: unknown): Payments {
  const rows = record(value) && Array.isArray(value["payments"]) && typeof value["more"] === "boolean" ? value["payments"] as unknown[] : undefined;
  const read = rows?.map((one): Payment | undefined => (record(one) && day(one["on"]) && (one["kind"] === "membership" || one["kind"] === "top_up" || one["kind"] === "seats" || one["kind"] === "extra") && count(one["amount"]) && count(one["debt_repaid"])
    ? { on: one["on"], kind: one["kind"], amount: one["amount"], debt_repaid: one["debt_repaid"], ...(word(one["way"]) === undefined ? {} : { way: one["way"] as string }), ...(word(one["receipt"]) === undefined ? {} : { receipt: one["receipt"] as string }), ...(word(one["pdf"]) === undefined ? {} : { pdf: one["pdf"] as string }) } : undefined));
  if (read === undefined || read.some((one) => one === undefined)) throw unreadable("/billing/payments");
  const { more, total, next } = value as Record<string, unknown>;
  // A page that says there are more names where they go on from, and counts at least what it holds.
  if (!count(total) || total < read!.length || (more === true) !== (word(next) !== undefined)) throw unreadable("/billing/payments");
  return { payments: read as Payment[], more: more as boolean, total, ...(more === true ? { next: next as string } : {}) };
}
export function readReturned(value: unknown): Returned {
  const state = record(value) ? (["paid", "unpaid"] as const).find((one) => one === value["state"]) : undefined;
  const credited = record(value) ? value["credited"] : undefined;
  if (state === undefined) throw unreadable("/billing/return");
  // A seats payment that makes an organisation names it, or that it is still being made, and no credit of its: its money is the organisation's.
  const organization = record(value) ? value["organization"] : undefined;
  if (organization !== undefined) {
    if (state !== "paid" || typeof organization !== "string" || organization === "") throw unreadable("/billing/return");
    return { state, organization };
  }
  if (credited === undefined) return { state };
  const kind = record(credited) ? (["membership", "top_up", "seats"] as const).find((one) => one === credited["kind"]) : undefined;
  if (state !== "paid" || !record(credited) || kind === undefined || !count(credited["amount"]) || !count(credited["debt_repaid"]) || credited["debt_repaid"] > credited["amount"]) throw unreadable("/billing/return");
  const money = record(value) && value["money"] !== undefined ? readAccountMoney(value["money"]) : undefined;
  return { state, credited: { kind, amount: credited["amount"], debt_repaid: credited["debt_repaid"] }, ...(money === undefined ? {} : { money }) };
}
export function readTerms(value: unknown): Terms {
  const fail = unreadable("/terms");
  if (!record(value) || !record(value["trial"])) throw fail;
  const { units_per_dollar: perDollar, price, top_up_from: from, paid_months: months, trial, friends, reward, reward_window_days: window, promotion_last_day: last, seat_price: seat, seats } = value as Record<string, unknown> & { trial: Record<string, unknown> };
  if (!record(seats) || ![seats["least"], seats["most"]].every(count)) throw fail;
  if (![perDollar, price, from, months, trial["direct"], trial["invited"], trial["days"], friends, reward, window].every(count) || (last !== undefined && !day(last)) || (seat !== undefined && !count(seat))) throw fail;
  return {
    units_per_dollar: perDollar as number, price: price as number, top_up_from: from as number, paid_months: months as number,
    trial: { direct: trial["direct"] as number, invited: trial["invited"] as number, days: trial["days"] as number },
    friends: friends as number, reward: reward as number, reward_window_days: window as number, ...(last === undefined ? {} : { promotion_last_day: last as string }), ...(seat === undefined ? {} : { seat_price: seat as number }),
    seats: { least: seats["least"] as number, most: seats["most"] as number },
  };
}

export function readInvitations(value: unknown): Invitations {
  const fail = unreadable("/invitations");
  if (!record(value) || !Array.isArray(value["coupons"]) || (value["link"] !== undefined && word(value["link"]) === undefined)) throw fail;
  const days = ["signed_up_on", "reward_by", "rewarded_on", "reward_ends_on"] as const;
  const coupons = value["coupons"].map((one): Coupon => {
    if (!record(one) || !day(one["signed_up_on"]) || !["waiting", "landed", "none"].includes(one["reward"] as string)) throw fail;
    if (days.some((key) => one[key] !== undefined && !day(one[key])) || (one["friend"] !== undefined && word(one["friend"]) === undefined)) throw fail;
    if (one["slot"] !== undefined && !(Number.isSafeInteger(one["slot"]) && (one["slot"] as number) > 0)) throw fail;
    return {
      ...(one["slot"] === undefined ? {} : { slot: one["slot"] as number }),
      signed_up_on: one["signed_up_on"], reward: one["reward"] as Coupon["reward"],
      ...(one["friend"] === undefined ? {} : { friend: one["friend"] as string }),
      ...Object.fromEntries(days.slice(1).filter((key) => one[key] !== undefined).map((key) => [key, one[key]])),
    };
  });
  return { ...(value["link"] === undefined ? {} : { link: value["link"] as string }), coupons };
}

/** A span named, or days picked as `span=range` with the first and last. */
const spanQuery = (span: SpanAsk): string => (typeof span === "string" ? `span=${span}` : `span=range&from=${span.from}&to=${span.to}`);

function readByKind(value: unknown): ByKind | undefined {
  if (!record(value)) return undefined;
  const { model, source, box_time: boxTime, box_storage: boxStorage, box_egress: boxEgress } = value;
  return count(model) && count(source) && count(boxTime) && count(boxStorage) && count(boxEgress) ? { model, source, box_time: boxTime, box_storage: boxStorage, box_egress: boxEgress } : undefined;
}

/** `/account/spending`, refused whole where a line or a bar breaks its shape: a chart missing a bar would read as a span that spent less. */
/** How a bar names the part of the calendar it holds: under a day, its first instant with the offset it was read at; else its day or its month. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/u;
const STAMPED: Readonly<Record<SpanSpending["step"], RegExp>> = { minute: INSTANT, five_minutes: INSTANT, hour: INSTANT, day: /^\d{4}-\d{2}-\d{2}$/u, month: /^\d{4}-\d{2}$/u };
/** `people` as the platform writes it, each a member's id and amount, the computer's without an id; anything else is not read. */
function readPeople(value: unknown): People | undefined {
  if (!Array.isArray(value)) return undefined;
  const read = value.map((one: unknown) => (record(one) && count(one["units"]) && (one["person"] === undefined || typeof one["person"] === "string")
    ? { ...(typeof one["person"] === "string" ? { person: one["person"] } : {}), units: one["units"] as number } : undefined));
  return read.some((one) => one === undefined) ? undefined : read as People;
}
export function readSpanSpending(value: unknown): SpanSpending {
  const fail = unreadable("/account/spending");
  if (!record(value)) throw fail;
  const span = [...SPANS_NOW, ...SPANS_CALENDAR, "range" as const].find((one) => one === value["span"]);
  const step = STEPS.find((one) => one === value["step"]);
  const kinds = readByKind(value["kinds"]);
  const { first_day: first, last_day: last, from, to, total, lines, other, bars } = value;
  if (span === undefined || step === undefined || kinds === undefined || !day(first) || !day(last) || !count(total) || !Array.isArray(lines) || !Array.isArray(bars)) throw fail;
  const clock = (one: unknown): one is string => typeof one === "string" && /^\d{2}:\d{2}$/.test(one);
  if ((from !== undefined || to !== undefined) && !(clock(from) && clock(to))) throw fail;
  const readLines = lines.map((line: unknown) => (record(line) && SPEND_KINDS.some((kind) => kind === line["kind"]) && count(line["units"]) && (line["name"] === undefined || typeof line["name"] === "string")
    ? { kind: line["kind"] as SpanSpending["lines"][number]["kind"], ...(typeof line["name"] === "string" ? { name: line["name"] } : {}), units: line["units"] } : undefined));
  if (readLines.some((line) => line === undefined)) throw fail;
  if (other !== undefined && (!record(other) || !count(other["from"]) || !count(other["units"]))) throw fail;
  const readBars = bars.map((bar: unknown) => {
    if (!record(bar) || typeof bar["at"] !== "string" || !STAMPED[step].test(bar["at"]) || !count(bar["total"]) || !Array.isArray(bar["lines"])) return undefined;
    const barKinds = readByKind(bar["kinds"]);
    const parts = bar["lines"].map((part: unknown) => (record(part) && count(part["line"]) && Number.isInteger(part["line"]) && part["line"] >= 0 && part["line"] < lines.length && count(part["units"]) ? { line: part["line"], units: part["units"] } : undefined));
    const people = readPeople(bar["people"]);
    return barKinds === undefined || parts.some((part) => part === undefined) ? undefined : { at: bar["at"], total: bar["total"], kinds: barKinds, lines: parts as { line: number; units: number }[], ...(people === undefined ? {} : { people }) };
  });
  if (readBars.some((bar) => bar === undefined)) throw fail;
  const people = readPeople(value["people"]);
  return {
    span, step, first_day: first, last_day: last, ...(clock(from) && clock(to) ? { from, to } : {}), total, kinds,
    lines: readLines as SpanSpending["lines"], ...(record(other) ? { other: { from: other["from"] as number, units: other["units"] as number } } : {}), bars: readBars as SpanSpending["bars"],
    ...(people === undefined ? {} : { people }),
  };
}

/** `/account/record`, an entry that breaks its shape refusing the record: a missing entry would be a lot the seller held and cannot find. */
export function readRecord(value: unknown): readonly RecordEntry[] {
  const fail = unreadable("/account/record");
  if (!record(value) || !Array.isArray(value["entries"])) throw fail;
  return value["entries"].map((entry: unknown): RecordEntry => {
    if (!record(entry) || !lotKind(entry["kind"]) || !day(entry["landed_on"]) || !count(entry["units"]) || !count(entry["debt_repaid"]) || typeof entry["paid_from_balance"] !== "boolean") throw fail;
    const { invited, done } = entry;
    if (done !== undefined && (!record(done) || (done["how"] !== "used_up" && done["how"] !== "ended") || !day(done["on"]) || !count(done["left"]))) throw fail;
    return {
      kind: entry["kind"], landed_on: entry["landed_on"], units: entry["units"], debt_repaid: entry["debt_repaid"], paid_from_balance: entry["paid_from_balance"],
      ...(record(invited) ? { invited: typeof invited["by"] === "string" ? { by: invited["by"] } : {} } : {}),
      ...(record(done) ? { done: { how: done["how"] as "used_up" | "ended", on: done["on"] as string, left: done["left"] as number } } : {}),
    };
  });
}

/** A source's month from `/sources`, only as the platform gave it: a figure that is not one is no month, never a zero. */
function monthOf(value: unknown): { readonly month?: SourceMonth } {
  if (!record(value) || !count(value["since"]) || !count(value["spent"])) return {};
  const lastAt = count(value["last_at"]) ? { lastAt: value["last_at"] } : {};
  const native = typeof value["native_amount"] === "number" && value["native_amount"] >= 0 && typeof value["native_unit"] === "string" && value["native_unit"] !== ""
    ? { native: { amount: value["native_amount"], unit: value["native_unit"] } } : {};
  return { month: { since: value["since"], spent: value["spent"], ...lastAt, ...native } };
}

function readSource(value: unknown, catalogue: Catalogue): Source | undefined {
  if (!record(value) || typeof value["source"] !== "string" || typeof value["supplier"] !== "string" || typeof value["enabled"] !== "boolean" || !record(value["cost"])) return undefined;
  const { native_unit: nativeUnit, conversion } = value["cost"];
  if (typeof nativeUnit !== "string" || !record(conversion) || !count(conversion["platform_units"]) || !count(conversion["per_native_units"]) || conversion["per_native_units"] <= 0) return undefined;
  const name = value["source"];
  const supplier = value["supplier"];
  const words = sourceWords(catalogue, name);
  const plain = { en: supplier, zh: supplier };
  return {
    name, supplier, nativeUnit, enabled: value["enabled"], spent: 0, ...monthOf(value["month"]),
    ...(conversion["platform_units"] === 0 ? {} : { unitsPerNative: conversion["platform_units"] / conversion["per_native_units"] }),
    about: words?.about ?? plain, description: words?.description ?? plain,
    ...ownOf(value),
    ...keyOf(value, conversion["platform_units"] !== 0),
  };
}

/**
 * A key the person may pay with in place of the balance: a source with a price on the balance that declares one field of its own, held
 * where the gate's list says that field is saved.
 */
function keyOf(value: Record<string, unknown>, priced: boolean): Pick<Source, "ownKey"> {
  const { fields, connections, checks_fields: checksFields } = value;
  if (!priced || connections !== undefined || checksFields === true || !record(fields)) return {};
  const held = Object.values(fields);
  return held.length === 1 && typeof held[0] === "boolean" ? { ownKey: { held: held[0] } } : {};
}

/**
 * What a connection's last check reached, as `/sources` lists it: each by its id, its name, its country as the gate keeps it, and the
 * region whose host listed it where the gate names one; one without a country or an id is left out.
 */
const accountsOf = (listed: readonly unknown[]): readonly GrantAccount[] => listed.flatMap((one) =>
  record(one) && typeof one["country"] === "string" && /^[A-Z]{2}$/.test(one["country"]) && typeof one["id"] === "string" && one["id"] !== ""
    ? [{ country: one["country"], profile: one["id"], name: typeof one["name"] === "string" ? one["name"] : "", ...(typeof one["region"] === "string" && one["region"] !== "" ? { region: one["region"] } : {}) }] : []);

/** What `/sources` lists a source takes as the person's own: its fields' presence, its stores and the regions one may be saved for. */
/**
 * The fields route's answer, read by its shape: `{ok: true}` alone; a check that did not pass, its reason one of the gate's, its words a
 * string and the gate's own message one where given; a field the gate refused, named by a field's word, with the gate's sentence; a
 * field not saved, with the gate's. Anything else is no answer of the route's.
 */
function readFieldsAnswer(status: number, body: unknown): FieldsCheck | undefined {
  if (!record(body)) return undefined;
  const keys = Object.keys(body).sort().join();
  if (status === 200 && keys === "ok" && body["ok"] === true) return { ok: true };
  if (status === 200 && body["ok"] === false && (keys === "ok,reason,words" || keys === "message,ok,reason,words")) {
    const { reason, words, message } = body;
    if ((reason !== "provider_unavailable" && reason !== "provider_rate_limit") || typeof words !== "string" || (message !== undefined && typeof message !== "string")) return undefined;
    // A check that ended at the gate, a wait past its bound, carries the gate's words where the supplier gave none.
    return { ok: false, words: words !== "" ? words : message ?? "" };
  }
  if (status === 400 && keys === "error,field,message" && body["error"] === "field_refused" && typeof body["field"] === "string" && /^[a-z][a-z0-9_]{0,31}$/.test(body["field"]) && typeof body["message"] === "string") return { ok: false, field: body["field"], words: body["message"] };
  if (status === 409 && keys === "error,message" && body["error"] === "key_required" && typeof body["message"] === "string") return { ok: false, words: "", missing: true };
  return undefined;
}

function ownOf(value: Record<string, unknown>): Pick<Source, "fields" | "connections" | "connectionFields" | "regions" | "checksFields" | "secretFields" | "grants" | "paired" | "replacesSecret" | "pairs"> {
  const { fields, connections, connection_fields: connectionFields, regions, checks_fields: checksFields, secret_fields: secretFields, grants, paired, pairs } = value;
  const shown = (one: unknown): one is Record<string, string> => record(one) && Object.values(one).every((held) => typeof held === "string" && held !== "");
  const named = (one: unknown): one is string => typeof one === "string" && one !== "";
  return {
    ...(record(fields) && Object.values(fields).every((held) => typeof held === "boolean") ? { fields: { ...fields as Record<string, boolean> } } : {}),
    // A store with no region yet, or a source's one grant, is listed with none.
    ...(Array.isArray(connections) ? { connections: connections.flatMap((one) => (record(one) && named(one["store"]) && (one["region"] === undefined || named(one["region"])) ? [{
      store: one["store"], ...(named(one["region"]) ? { region: one["region"] } : {}), ...(Array.isArray(one["reached"]) ? { accounts: accountsOf(one["reached"]) } : {}),
      ...(named(one["pair"]) ? { pair: one["pair"] } : {}), ...(Array.isArray(one["silent"]) ? { silent: one["silent"].filter(named) } : {}), ...(one["refused"] === true ? { refused: true as const } : {}),
    }] : [])) } : {}),
    // The fields a connection is saved with, each with whether it is secret, as the source's manifest declares them.
    ...(Array.isArray(connectionFields) ? { connectionFields: connectionFields.flatMap((one) => (record(one) && named(one["name"]) && typeof one["secret"] === "boolean" ? [{ name: one["name"], secret: one["secret"] }] : [])) } : {}),
    ...(grants === true ? { grants: true as const } : {}),
    // A paired source lists its pairs; a pair whose shown fields do not read is listed with none, so its connections still stand under it.
    ...(paired === true && Array.isArray(pairs) ? { paired: true as const, ...(value["replaces_secret"] === true ? { replacesSecret: true as const } : {}), pairs: pairs.flatMap((one) => (record(one) && named(one["name"]) ? [{ name: one["name"], fields: shown(one["fields"]) ? { ...one["fields"] } : {}, ...(one["ended"] === true ? { ended: true as const } : {}) }] : [])) } : {}),
    ...(Array.isArray(regions) ? { regions: regions.filter(named) } : {}),
    ...(checksFields === true ? { checksFields: true as const } : {}),
    ...(Array.isArray(secretFields) ? { secretFields: secretFields.filter(named) } : {}),
  };
}

const CLICK_OPS: readonly Click["op"][] = ["install", "remove", "off", "on", "update"];

/** A package of ours as `/plugins/ours` gives it: its page's facts, its README, and its `comchatx` field as the page reads it (`ourRecord`). */
/** Words in both languages, each a string with something in it. */
const bothWords = (value: unknown): Words | undefined => (record(value) && typeof value["en"] === "string" && typeof value["zh"] === "string" && value["en"].trim() !== "" && value["zh"].trim() !== "" ? { en: value["en"], zh: value["zh"] } : undefined);
/** An official bundle as `GET /plugins/bundles` gives one; one missing a field the page draws is left out. */
function readOfficial(value: unknown): OfficialBundle | undefined {
  if (!record(value) || typeof value["id"] !== "string" || typeof value["name"] !== "string" || value["name"].trim() === "" || !Array.isArray(value["members"]) || !value["members"].every((one) => typeof one === "string")) return undefined;
  const about = bothWords(value["about"]);
  const description = bothWords(value["description"]);
  if (about === undefined || description === undefined) return undefined;
  const drawnMark = readDrawnMark(value["mark"]);
  return { id: value["id"], name: value["name"], ...(typeof value["nameZh"] === "string" && value["nameZh"].trim() !== "" ? { nameZh: value["nameZh"] } : {}), ...(drawnMark === undefined ? {} : { mark: drawnMark }), about, description, members: value["members"] as string[] };
}

/** What a package depends on that is a plugin, by npm name, each as the platform sent it. */
const usesOf = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((one): one is string => typeof one === "string") : []);

function readOurs(value: unknown): NpmPackage | undefined {
  const listed = readListed(value);
  if (listed === undefined || !record(value) || typeof value["version"] !== "string" || typeof value["readme"] !== "string") return undefined;
  const field = value["comchatx"];
  const repository = value["repository"];
  return {
    ...listed, version: value["version"], ...repositoryAt(repository), readme: value["readme"], readme_cut: value["readme_cut"] === true, ours: true, ...(value["library"] === true ? { library: true as const } : {}),
    ...(record(field) ? { comchatx: field } : {}), shipped: readShipped(value["shipped"]), uses: usesOf(value["uses"]),
  };
}

/** The list as the page holds it. A row or an entry that breaks its shape is left out, never the list; a field the platform left out is left out here. */
/** A package's repository where it is an https address, whatever case its scheme is written in; nothing otherwise. */
const repositoryAt = (value: unknown): { readonly repository?: string } => { const repository = httpsAddress(value); return repository === undefined ? {} : { repository }; };
/** A package of the gallery as the platform answers it; one that does not read so is not drawn. */
function readListed(value: unknown): NpmListed | undefined {
  if (!record(value)) return undefined;
  const { name, description, kinds, author, downloads, updated, repository, homepage } = value;
  if (typeof name !== "string" || typeof description !== "string" || typeof updated !== "string" || !Array.isArray(kinds)) return undefined;
  return {
    name, description, updated, kinds: NPM_KINDS.filter((kind) => kinds.includes(kind)),
    ...(typeof author === "string" ? { author } : {}), ...(count(downloads) && downloads >= 0 ? { downloads } : {}),
    ...repositoryAt(repository),
    ...(typeof homepage === "string" ? { homepage } : {}),
  };
}
/** A click's entry with the row's waiting list its answer gave beside it. */
const written = (click: Click, waiting: readonly Click[] | undefined): Written => (waiting === undefined ? click : { ...click, waiting });
/** The account row's waiting clicks as an answer gives them, a model pick's, a card's, a board's, a thinking level's and a reread's entries left out; none where the answer gave no list. */
const rowOf = (value: unknown): readonly Click[] | undefined => (Array.isArray(value)
  ? value.flatMap((one): Click[] => { const entry = readWaitingEntry(one); return entry === undefined || entry.op === "model" || entry.op === "board" || entry.op === "thinking" || entry.op === "awake" || entry.op === "reread" ? [] : [entry]; }) : undefined);

/** The card choices' answer: the choices, the pick waiting, and what the account's list says of the thinking level. */
type ChoicesRecord = { readonly choices: CardChoices | undefined; readonly awake: Awake | undefined; readonly said?: SaidModel };
/** The model and the level the box last answered in use, as the platform keeps them. */
type SaidModel = { readonly provider: string; readonly id: string; readonly name?: string; readonly level?: string };
const readSaidModel = (said: unknown): SaidModel | undefined => !record(said) || typeof said["provider"] !== "string" || typeof said["id"] !== "string" ? undefined : {
  provider: said["provider"], id: said["id"], ...(typeof said["name"] === "string" ? { name: said["name"] } : {}), ...(typeof said["level"] === "string" ? { level: said["level"] } : {}),
};
/** 保持开机 as a list answer gives it: the computer's last word, the switch still waiting and the last one refused. */
const awakeWaiting = (row: unknown): boolean | undefined => (Array.isArray(row) ? row.flatMap((one) => { const entry = readWaitingEntry(one); return entry?.op === "awake" ? [entry.on] : []; }).at(-1) : undefined);
/** The account's idle minutes as the platform says them: a whole number in the range a seller may type, else none. */
const idleMinutes = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value >= IDLE_MINUTES.least && value <= IDLE_MINUTES.most ? value : undefined;
/** When the running computer was switched on, as `/me` says it. */
const onSinceOf = (value: unknown): { readonly onSince?: number } => {
  const at = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(at) ? { onSince: at } : {};
};
/** The computer's parts as `/me` says them: each figure a whole number in its range, else that figure is none. */
/** How the storage is set, where `/me` says all of it; a part missing leaves the whole out, as the platform leaves it out unread. */
const storageSetOf = (said: Readonly<Record<string, unknown>>): { readonly storageSet?: StorageSet } => {
  const gb = (key: string): number | undefined => { const n = said[key]; return typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : undefined; };
  const [ceilingGb, ceilingLeastGb, growsAt, stepGb, mostGb, gbMonthUnits] = ["storage_ceiling_gb", "storage_ceiling_least_gb", "storage_grows_at_pct", "storage_step_gb", "storage_most_gb", "storage_gb_month_units"].map(gb);
  const maySet = said["storage_may_set"];
  if (ceilingGb === undefined || ceilingLeastGb === undefined || growsAt === undefined || stepGb === undefined || mostGb === undefined || typeof maySet !== "boolean") return {};
  return { storageSet: { ceilingGb, ceilingLeastGb, growsAt, stepGb, mostGb, ...(gbMonthUnits === undefined ? {} : { gbMonthUnits }), maySet } };
};
const partsOf = (value: unknown): { readonly parts?: Parts } => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const said = value as Readonly<Record<string, unknown>>;
  const share = (figure: unknown): figure is number => typeof figure === "number" && Number.isInteger(figure) && figure >= 0 && figure <= 100;
  const size = said["storage_gb"];
  const parts: Parts = { ...(share(said["cpu_pct"]) ? { cpu: said["cpu_pct"] } : {}), ...(share(said["ram_pct"]) ? { memory: said["ram_pct"] } : {}),
    ...(typeof size === "number" && Number.isSafeInteger(size) && size > 0 ? { storageGb: size } : {}), ...(share(said["storage_pct"]) ? { storage: said["storage_pct"] } : {}), ...storageSetOf(said) };
  return Object.keys(parts).length === 0 ? {} : { parts };
};
/** A size as the platform names it, else none. */
const sizeOf = (value: unknown): Size | undefined => {
  if (!record(value)) return undefined;
  const { cpu_kind: kind, cpus, memory_mb: memoryMb } = value;
  return (kind === "shared" || kind === "performance") && Number.isSafeInteger(cpus) && (cpus as number) > 0 && Number.isSafeInteger(memoryMb) && (memoryMb as number) > 0
    ? { kind, cpus: cpus as number, memoryMb: memoryMb as number } : undefined;
};
const unitsOf = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined);
const ratesOf = (value: unknown): BoxRates | undefined => { try { return value === undefined ? undefined : readBoxRates(JSON.stringify(value)); } catch { return undefined; } };
/** The computer's size and the sizes on offer, as `/me` says them, with the rates any other size is priced by. */
const sizesOf = (body: Readonly<Record<string, unknown>>): { readonly size?: Size; readonly sizes?: readonly Offered[]; readonly rates?: BoxRates } => {
  const size = sizeOf(body["box_size"]);
  const offered = Array.isArray(body["box_sizes"]) ? body["box_sizes"].flatMap((one): Offered[] => {
    const shape = sizeOf(one), hourUnits = record(one) ? unitsOf(one["hour_units"]) : undefined;
    return shape === undefined || hourUnits === undefined ? [] : [{ ...shape, hourUnits }];
  }) : undefined;
  const rates = ratesOf(body["box_rates"]);
  return { ...(size === undefined ? {} : { size }), ...(offered === undefined ? {} : { sizes: offered }), ...(rates === undefined ? {} : { rates }) };
};
const usageShare = (figure: unknown): figure is number => typeof figure === "number" && Number.isFinite(figure) && figure >= 0 && figure <= 100;
/** `/computer/usage` as the page draws it; throws where the answer is not one. */
export function readUsage(body: unknown): Usage {
  if (!record(body) || !(USAGE_SPANS as readonly unknown[]).includes(body["span"]) || !Number.isSafeInteger(body["step_s"]) || !Array.isArray(body["bars"])) throw new Error("/computer/usage answered no usage");
  const bars = body["bars"].map((bar): UsageBar => {
    if (!record(bar) || typeof bar["at"] !== "number" || !Number.isFinite(bar["at"])) throw new Error("/computer/usage answered no usage");
    return { at: bar["at"] * 1000, ...(usageShare(bar["cpu_pct"]) ? { cpu: bar["cpu_pct"] } : {}), ...(usageShare(bar["ram_pct"]) ? { memory: bar["ram_pct"] } : {}), ...(usageShare(bar["storage_pct"]) ? { storage: bar["storage_pct"] } : {}) };
  });
  return { span: body["span"] as UsageSpan, stepS: body["step_s"] as number, bars };
}
function awakeOf(body: Readonly<Record<string, unknown>>): { readonly awake?: Awake } {
  const waiting = awakeWaiting(body["waiting"]);
  const refused = Array.isArray(body["ends"]) && body["ends"].some((one) => record(one) && one["op"] === "awake" && one["ok"] === false);
  const minutes = idleMinutes(body["minutes"]);
  const awake: Awake = { ...(typeof body["awake"] === "boolean" ? { on: body["awake"] } : {}), ...(waiting === undefined ? {} : { waiting }), ...(refused ? { refused: true as const } : {}), ...(minutes === undefined ? {} : { minutes }) };
  return Object.keys(awake).length === 0 ? {} : { awake };
}

/**
 * Why a read of the gallery failed, as the platform says it: npm not answered, the platform's own guard declining to ask npm now
 * (`npm_busy`, which is no failure of npm's), or a name npm does not know.
 */
async function npmRefusal(answer: Response, path: string, named = false): Promise<Error> {
  const body = await answer.json().catch(() => undefined) as unknown;
  const code = record(body) ? body["error"] : undefined;
  // A name the platform refuses as no name npm takes is one npm holds no package by.
  const unknown = (answer.status === 404 && code === "unknown_package") || (named && answer.status === 400 && code === "malformed");
  return new Error(unknown ? "unknown_package" : answer.status === 503 ? (code === "npm_busy" ? "npm_busy" : "npm_unreachable") : `${path} answered ${answer.status}`);
}

function readList(body: Readonly<Record<string, unknown>> & { readonly packages: readonly unknown[] }): PackageList {
  const packages: Package[] = [];
  const onImage: OnImage[] = [];
  for (const row of body.packages) {
    // A source no click can name is not drawn: it stays in the seller's own settings, where cx reads and repairs it.
    if (!record(row) || !sendableSource(row["source"])) continue;
    const source = row["source"];
    const name = typeof row["name"] === "string" ? row["name"] : source;
    const version = typeof row["version"] === "string" ? row["version"] : undefined;
    if (row["origin"] === "seller") {
      const said = typeof row["description"] === "string" ? row["description"] : "";
      // `filtered` is pi's word for a package partly loaded: it is on.
      packages.push({ name, version: version ?? "", source, enabled: row["state"] !== "off", ...(typeof row["author"] === "string" ? { author: row["author"] } : {}), ...(row["missing"] === true ? { missing: true as const } : {}), about: { en: said, zh: said }, description: { en: said, zh: said } });
    } else if (row["origin"] === "image") onImage.push({ name, source, ...(version === undefined ? {} : { version }) });
  }
  const waiting = rowOf(body["waiting"]);
  const ends = Array.isArray(body["ends"]) ? body["ends"].flatMap((value): ClickEnd[] => {
    if (!record(value)) return [];
    const { op, source, ok, at, reason, detail } = value;
    const known = CLICK_OPS.find((one) => one === op);
    return known === undefined || typeof source !== "string" || typeof ok !== "boolean" || typeof at !== "number" ? [] : [{ op: known, source, ok, at, ...(typeof reason === "string" ? { reason } : {}), ...(typeof detail === "string" && detail.trim() !== "" ? { detail } : {}) }];
  }) : undefined;
  return { packages, onImage, asleep: typeof body["answered_at"] === "number", ...(waiting === undefined ? {} : { waiting }), ...(ends === undefined ? {} : { ends }), ...awakeOf(body) };
}

/**
 * The pages' world on the platform's own origin: `/me`, the person's box through `POST /command`, its stream through `GET /stream`, and
 * the person's data sources. Every request is same-origin, carries the session cookie the browser holds, and is never cached. What the
 * trial has no route for is not offered (`features`), and asking for it anyway is refused here without a request.
 */

/** The reads that sum or date, asked in the seller's zone; a route's trip is the route's, whatever zone it was asked in. */
const ZONED: ReadonlySet<string> = new Set(["/me", "/sources", "/account/money", "/account/spending", "/account/record", "/billing/subscription", "/billing/payments", "/billing/return", "/terms", "/invitations"]);
const browserZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;
/** For a message, which goes without a zone where the browser will not say one. */
const zoneOrNone = (zone: () => string): string | undefined => { try { return zone(); } catch { return undefined; } };

const names = (value: unknown): value is string[] => Array.isArray(value) && value.every((name) => typeof name === "string");
export class PlatformBackend implements Backend {
  /** Whether the platform names billing, as `/me` last said; until it has, nothing is offered. */
  #billing = false;
  get features(): Features { return this.#billing ? PAYING : FIRST_RELEASE; }
  readonly links = Object.freeze({ signIn: DOOR_PATH, help: HELP });
  #renewed: boolean | "everywhere" = false;
  readonly #now: () => number;
  #leaving = false;
  #refused: (message: string) => void = () => undefined;
  /** The models the platform's key serves, as `/me` last named them; pi lists every model it could reach, and that list is not the platform's. */
  #served: readonly (Omit<Model, "name"> & { readonly name?: string })[] | undefined;
  /** Whether the last read of the models was pi's own list, the computer answering, or the platform's while it did not. */
  #piListed = false;
  /** The model a session starts on, as `/me` last named it: the card's default row returns to it. */
  #default: { readonly provider: string; readonly id: string } | undefined;
  #presence: Promise<Presence | undefined> | undefined;
  #modelsReading: Promise<Models> | undefined;
  #recordReading: Promise<ChoicesRecord> | undefined;
  #writing: Promise<void> = Promise.resolve();
  /** A write of the record, a pick or a level: a read asked after it is a read of its own, never one already out before it. */
  #moved(): void { this.#modelsReading = this.#recordReading = undefined; }
  constructor(readonly ports: PlatformPorts) {
    this.#now = ports.now ?? Date.now;
  }

  /**
   * The vendor's session token lives a minute, and its SDK renews it on a timer a hidden tab may not run; so before each request the page
   * asks the SDK for its token, which answers from its cache or fetches a new one and writes the cookie the request carries (ruled
   * 2026-11-04). A 401 after that is read from the vendor's own state: where it holds no session the person is signed out, and the page
   * goes to its door with what the composer held — and a message whose own command was refused so, since the platform refuses before the
   * relay has it; a message whose answer the page did not wait for is not carried, since it may have arrived. Where the vendor still holds a
   * session, the 401 is that route's refusal, and the read's.
   */
  /**
   * The account the page drew: an organization's id, `null` for the person's own account, as the app sets it where it draws one (`draw`);
   * none before, when a token is asked for the account the SDK holds. Each token is asked for it, whatever another tab switched the
   * session to since.
   */
  #drawn: string | null | undefined;
  draw(organization: string | null): void { this.#drawn = organization; }
  /**
   * The token port asking for the drawn account. An ask refused sends nothing; `/me` alone, the page's read of where it stands, is
   * asked again with none, and the app draws what it names by its own path.
   */
  #token(mine = false): (() => Promise<unknown> | undefined) | undefined {
    const token = this.ports.token;
    if (token === undefined) return undefined;
    return () => {
      const drawn = this.#drawn;
      const asking = token(drawn);
      if (drawn === null && asking !== undefined) return this.#asPerson(asking);
      if (!mine || typeof drawn !== "string" || asking === undefined) return asking;
      return Promise.resolve(asking).catch(() => token(null));
    };
  }

  /** Whether the person's own switch is on its way: a request still going out beside it never moves the session back. */
  #switching = false;
  /**
   * The person's own token. Asked for `null`, the vendor answers for the account the session is in, which another tab may have moved to an
   * organization: the session is then moved to the person's own account and a token minted anew, and one that still names an organization
   * is refused, as one that does not read is at either ask, so nothing the page sends as the person reaches an organization.
   * A tab on the person's own account that sends in the second or two between another tab's switch and its own reload so undoes that switch:
   * the other tab's corner shows it, and a second press mends it.
   */
  async #asPerson(asking: Promise<unknown>): Promise<unknown> {
    const held = word(await asking);
    if (held === undefined || !namesOrganization(held)) return held;
    if (this.#switching) throw new Error("the page is switching account");
    await this.ports.use?.(null);
    const own = word(await this.ports.renew?.(null));
    if (own !== undefined && namesOrganization(own)) throw new Error("the session stays in an organization");
    return own;
  }

  async #call(path: string, init: RequestInit = {}, renewable = true, carrying?: () => string | undefined): Promise<Response> {
    // The token the tab's own SDK answers names the account this tab is in; the cookie is one for the whole browser and names whichever
    // tab wrote it last, so a request that asks for a token goes only with one, and without one it is not sent.
    const send = (to: string, bearer?: string): Promise<Response> => {
      const headers = bearer !== undefined ? { ...plainHeaders(init.headers), authorization: `Bearer ${bearer}` } : init.headers;
      return this.ports.fetch(to, { ...init, ...(headers === undefined ? {} : { headers }), credentials: "same-origin", cache: "no-store", redirect: init.redirect ?? "error" });
    };
    // Each fetch on a route the page may renew asks the vendor first, the UTC fallback's too: the token port waits for the session script
    // and its SDK's load, so a page's first requests carry the tab's token too. Where it settles with none, the SDK loaded and holds no
    // session, the request is not sent and is read as a 401, the door. Where the token could not be had it is not sent either, and the
    // call fails as a request with no answer does, so each page draws its failed read. A port that answers nothing at once is no identity
    // port, and the request goes as it was.
    const token = renewable ? this.#token(path === "/me") : undefined;
    const ask = (to: string): Promise<Response> => { const waiting = asked(token); return waiting === undefined ? send(to) : bounded(waiting, init.signal).then((bearer) => (bearer === undefined ? unasked() : send(to, bearer))); };
    const zone = ZONED.has(path.split("?")[0]!) ? (this.ports.zone ?? browserZone)() : undefined;
    const zoned = (name: string): string => `${path}${path.includes("?") ? "&" : "?"}tz=${encodeURIComponent(name)}`;
    let answer = await ask(zone === undefined ? path : zoned(zone));
    // A zone the platform's runtime cannot read is asked once more in UTC, the charter's fixed zone for times, and that answer is the read's.
    if (zone !== undefined && zone !== "UTC" && answer.status === 400 && await refusedZone(answer)) { await drop(answer); answer = await ask(zoned("UTC")); this.#inUtc.add(answer); }
    // Whatever asked, a session of a deleted organization, or of one the person was removed from, goes to the person's own account, as a
    // switch to it does; nothing is asked again, and this page waits to be left.
    if (answer.status === 410) {
      const said: unknown = await answer.clone().json().catch(() => undefined);
      // A deletion's answer names the organization, and the member's own page says it once, by its own line (app.ts, ENDED_KEY); a
      // removal is said by their own account's /me.
      if (record(said) && (said["error"] === "organization_deleted" || said["error"] === "organization_left")) {
        await drop(answer);
        if (typeof said["name"] === "string") { try { sessionStorage.setItem("cmx-organization-ended", said["name"]); } catch { /* nothing is said */ } }
        await this.use(null);
        return await new Promise<never>(() => {});
      }
    }
    if (!renewable || answer.status !== 401 || this.ports.session === undefined || this.ports.session()) return answer;
    await drop(answer);
    // A message waiting on an open the platform refused so is carried as one whose own command was refused: neither reached the relay.
    const unsent = path === "/command" ? spoken(init.body) ?? carrying?.() : undefined;
    if (this.#leaving && unsent === undefined) return gone();
    if (unsent !== undefined) this.#refused(unsent);
    if (!this.#leaving) { this.#leaving = true; this.ports.go(this.links.signIn); }
    return gone();
  }
  async #post(body: Readonly<Record<string, unknown>>, carrying?: () => string | undefined, signal?: AbortSignal): Promise<Response> {
    return this.#call("/command", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_id: this.ports.clientId, ...body }), ...(signal === undefined ? {} : { signal }) }, true, carrying);
  }
  /** A pi command and pi's own answer to it. */
  async #ask(command: Readonly<Record<string, unknown>>, hold?: string): Promise<unknown> {
    // A message may be what starts a computer that never had a zone.
    const answer = await this.#post({ command, ...(hold === undefined ? {} : { hold_id: hold }), ...(command["type"] === "prompt" ? { tz: zoneOrNone(this.ports.zone ?? browserZone) } : {}) }).catch((error: unknown) => { throw new Unanswered(String(error)); });
    if (!answer.ok) {
      const body = await answerBody(answer);
      if (body["unopened"] === true) throw new Unopened(unopened(answer.status, body));
      // Read so on an upload alone, which waits for the box and goes again: every other command keeps its answer as it was.
      if (command["type"] === UPLOAD_VERB && notRunning(answer.status, body)) throw new NotRunning();
      if (answer.status === 502 || answer.status === 504) throw new Unanswered(`command answered ${answer.status}`);
      throw new Error(`command answered ${answer.status}`);
    }
    const body = await answer.json().catch((error: unknown) => { throw new Unanswered(String(error)); }) as unknown;
    if (record(body) && body["success"] === false) throw new Refused(typeof body["error"] === "string" && body["error"].trim() !== "" ? body["error"] : undefined);
    return body;
  }

  async me(): Promise<Me> {
    this.#presence = undefined;
    const answer = await this.#call("/me", { signal: AbortSignal.timeout(ACCOUNT_BOUND_MS) });
    if (answer.status === 401) { await drop(answer); return { kind: "signed_out" }; }
    // An account whose deletion was asked for is served nothing more; its session is ended, and the page goes to the door as any sign-out's.
    if (answer.status === 410) { await drop(answer); await this.leave().catch(() => undefined); return { kind: "signed_out" }; }
    if (!answer.ok) { await drop(answer); throw new Error(`/me answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    if (!record(body) || !record(body["box"]) || !count(body["units_per_dollar"]) || body["units_per_dollar"] <= 0) throw new Error("/me unreadable");
    const state = body["box"]["state"];
    const served = body["served_models"];
    // A price is drawn only as the seller pays it: with the margin the platform names, and none where it names none.
    const margin = count(body["margin_percent"]) && body["margin_percent"] >= 0 ? body["margin_percent"] : undefined;
    const perMillion = (model: Record<string, unknown>): Model["price"] | undefined => {
      const price = model["price"];
      if (margin === undefined || !record(price) || !count(price["input"]) || !count(price["output"])) return undefined;
      const paid = (dollarsPerMillion: number): number => Math.ceil(Number((dollarsPerMillion * (body["units_per_dollar"] as number) * (100 + margin) / 100).toFixed(6)));
      return { input: paid(price["input"]), output: paid(price["output"]) };
    };
    this.#served = Array.isArray(served) ? served.flatMap((model) => {
      if (!record(model) || typeof model["provider"] !== "string" || typeof model["id"] !== "string") return [];
      const price = perMillion(model);
      return [{ provider: model["provider"], id: model["id"], ...(typeof model["name"] === "string" ? { name: model["name"] } : {}), ...readCatalogued(model), ...(price === undefined ? {} : { price }) }];
    }) : undefined;
    const named = body["default_model"];
    this.#default = record(named) && typeof named["provider"] === "string" && typeof named["id"] === "string" ? { provider: named["provider"], id: named["id"] } : undefined;
    const account = record(body["account"]) ? body["account"] : {};
    this.#billing = body["billing"] === true;
    return {
      kind: "signed_in", account: word(account["id"]) ?? "", email: word(account["email"]), name: word(account["name"]), ...(typeof account["created_at"] === "number" ? { madeAt: account["created_at"] } : {}), ...(account["public_mailbox"] === true ? { publicMailbox: true as const } : {}), ...(typeof account["terms"] === "boolean" ? { terms: account["terms"] } : {}), ...(account["guide_closed"] === true ? { guideClosed: true as const } : {}),
      box: state === "provisioned" ? "provisioned" : "pending", machine: readMachine(body["box"]["machine"]), ...(body["box"]["newer"] === true ? { newer: true } : {}), ...onSinceOf(body["box"]["on_since"]), ...partsOf(body["box"]["parts"]),
      ...(typeof body["box_hour_units"] === "number" && Number.isFinite(body["box_hour_units"]) && body["box_hour_units"] >= 0 ? { hourUnits: body["box_hour_units"] } : {}), balance: readBalance(body["balance"]),
      money: dollars(body["units_per_dollar"]), spending: readMonth(body["month"]), ...sizesOf(body),
      ...(Array.isArray(body["held_messages"]) ? { held: body["held_messages"].flatMap((one) => readHeld(one) ?? []) } : {}),
      ...organizationOf(body["organization"]),
      ...invitedOf(body["invited"], body["invitation_link"]),
      ...(word(body["removed_from"]) === undefined ? {} : { removedFrom: body["removed_from"] as string }),
      ...(typeof body["board_shown"] === "boolean" ? { boardShown: body["board_shown"] } : {}),
    };
  }

  /**
   * Admission refuses with 409 and its verdict, which the relay passes on as `{ kind: "refused", reason }`; anything else that is not an
   * open — the platform's own answer before the box, the routing step's, a 5xx, or no answer at all — failed past admission or short of it.
   */
  async open(carrying?: () => string | undefined, computer?: { readonly on: boolean; readonly came: () => void }): Promise<Opened> {
    const zone = (this.ports.zone ?? browserZone)();
    let box = computer?.on === true ? new Response("{}") : await this.#post({ box: "open", tz: zone }, carrying).catch(() => undefined);
    // The box's clock follows the seller's zone; one the platform cannot read opens the box in UTC, as a read that dates is asked again.
    if (box !== undefined && zone !== "UTC" && box.status === 400 && await refusedZone(box)) { await drop(box); box = await this.#post({ box: "open", tz: "UTC" }, carrying).catch(() => undefined); }
    if (box === undefined) return { kind: "failed", step: "box", status: undefined, reason: undefined };
    if (!box.ok) return unopened(box.status, await answerBody(box));
    await drop(box);
    computer?.came();
    const open: Opened = { kind: "open" };
    const session = await this.#post({ session: "open" }, carrying).catch(() => undefined);
    if (session === undefined) return { kind: "failed", step: "session", status: undefined, reason: undefined };
    if (session.ok) { await drop(session); return open; }
    const body = await answerBody(session);
    const error = word(body["error"]);
    // A second open of a session that is open is refused by the box as an error; for the page it is the session it wanted. One still
    // being opened is not open yet.
    if (session.status === 500 && error !== undefined && /already opening$/.test(error)) return { kind: "opening" };
    if (session.status === 500 && error !== undefined && /already open$/.test(error)) return open;
    // pi names the file it refused first; of two plugins with a tool of one name, that is the one loaded second. The steward's own is no plugin.
    const [, path, words] = /Failed to load extension "([^"\n]+)": ([^\n]+)/.exec(word(body["detail"]) ?? "") ?? [];
    return { kind: "failed", step: "session", status: session.status, reason: error, ...(path !== undefined && words !== undefined && path !== STEWARD_EXTENSION ? { unloaded: { path, words } } : {}) };
  }

  async holdAnswer(command: Readonly<Record<string, unknown>>, id: string, hold: number): Promise<number | undefined> {
    const answer = await this.#post({ command, hold_id: id, hold, tz: zoneOrNone(this.ports.zone ?? browserZone) }).catch((error: unknown) => { throw new Unanswered(String(error)); });
    const body = await answerBody(answer);
    if (!answer.ok) throw answer.status === 502 || answer.status === 504 ? new Unanswered(`command answered ${answer.status}`) : new Error(`command answered ${answer.status}`);
    const left = record(body["held"]) ? readHeld(body["held"])?.left : undefined;
    // An answer cut short says neither that it waits nor that it went.
    if (left === undefined && body["success"] !== true) throw new Unanswered("hold answered nothing");
    return left;
  }

  async takeBack(id: string): Promise<"back" | "taken"> {
    const answer = await this.#post({ take_back: id });
    const body = answer.ok ? (await drop(answer), {}) : await answerBody(answer);
    if (answer.ok) return "back";
    if (answer.status === 409 && body["error"] === "taken") return "taken";
    throw new Error(`take-back answered ${answer.status}`);
  }

  async cancelClick(id: string): Promise<"cancelled" | "started" | "gone"> {
    const answer = await this.#post({ cancel: { entry: id } });
    const body = answer.ok ? (await drop(answer), {}) : await answerBody(answer);
    if (answer.ok) return "cancelled";
    if (answer.status === 409 && (body["error"] === "started" || body["error"] === "gone")) return body["error"];
    throw new Error(`cancel answered ${answer.status}`);
  }

  async forgetFailure(source: string): Promise<void> {
    const answer = await this.#post({ cancel: { failed: source } });
    const body = answer.ok ? (await drop(answer), {}) : await answerBody(answer);
    // One no longer kept is gone already, which is what was asked.
    if (!answer.ok && !(answer.status === 409 && body["error"] === "gone")) throw new Error(`cancel answered ${answer.status}`);
  }

  async restart(size?: Size): Promise<Size | undefined> {
    const answer = await this.#post({ box: "restart", tz: (this.ports.zone ?? browserZone)(), ...(size === undefined ? {} : { size: { cpu_kind: size.kind, cpus: size.cpus, memory_mb: size.memoryMb } }) });
    if (!answer.ok) { await drop(answer); throw new Error(`restart answered ${answer.status}`); }
    return sizeOf((await answerBody(answer))["size_unfit"]);
  }

  async close(): Promise<"closed" | "unanswered"> {
    const answer = await this.#post({ box: "close" }).catch(() => undefined);
    if (answer === undefined) return "unanswered";
    const body = answer.ok ? (await drop(answer), {}) : await answerBody(answer);
    // `box_closing` is an earlier press's close, still under way.
    if ((answer.status === 502 && body["error"] === "box_unreachable") || (answer.status === 409 && body["error"] === "box_closing")) return "unanswered";
    if (!answer.ok) throw new Error(`close answered ${answer.status}`);
    return "closed";
  }

  /** A connection of its own every time: the browser's own reconnect would send the last entry's id and never `<epoch>:0`, which only the page knows. */
  stream(since: string | undefined, listener: (event: StreamEvent) => void, broken: () => void): () => void {
    const url = since === undefined ? "/stream" : `/stream?since=${encodeURIComponent(since)}`;
    let over = false;
    let source: EventSourceLike | undefined;
    const close = (): void => { over = true; source?.close(); };
    const open = (bearer?: string): void => {
      const opened = this.ports.eventSource(url, bearer);
      source = opened;
      for (const name of FRAMES) {
        opened.addEventListener(name, (event) => {
          if (over) return;
          // A new life's pi is another pi: a models read shared from before it answers for the last one, so the next caller asks anew.
          if (name === "life") this.#modelsReading = undefined;
          // Only an entry's own id, or a batch's, is a place to resume from.
          listener({ event: name, data: parse(event.data), ...((name === "entry" || name === "entries") && event.lastEventId !== "" ? { id: event.lastEventId } : {}) });
        });
      }
      opened.addEventListener("end", (event) => { if (over) return; close(); listener({ event: "end", data: parse(event.data) }); });
      opened.onerror = () => { if (over) return; close(); broken(); };
    };
    // The stream asks as the tab's own token names it, by the rule every other call keeps, asked anew at each connection: with none, or
    // none to be had, it is not opened and ends as a broken one does, whose road reads the account. A port that answers nothing at once is
    // no identity port.
    const waiting = asked(this.#token());
    const unopened = (): void => { if (over) return; close(); broken(); };
    if (waiting === undefined) open();
    else void waiting.then((bearer) => { if (over) return; if (bearer === undefined) unopened(); else open(bearer); }, unopened);
    return close;
  }

  command(command: Readonly<Record<string, unknown>>, hold?: string): Promise<unknown> {
    return this.#ask(command, hold);
  }

  /**
   * The box is the one source of the model in use and of the models pi offers. When it does not answer it names no model in use, and
   * what can be chosen is what the platform itself knows: the models it serves, and at each vendor the person holds a key for, the models
   * its catalogue lists there — read afresh, so a key removed takes its models with it. The page keeps no offer of its own.
   * Awake, what is offered is pi's list as pi answers it, which the platform already narrows to the account's offer. The page never moves a session's model behind the person:
   * a model that can no longer be served stays the current one, drawn as it is, and the call on it is refused with its reason.
   */
  models(): Promise<Models> {
    if (this.#modelsReading !== undefined) return this.#modelsReading;
    const reading: Promise<Models> = this.#readModels().finally(() => { if (this.#modelsReading === reading) this.#modelsReading = undefined; });
    return this.#modelsReading = reading;
  }

  async platformModels(): Promise<readonly { readonly provider: string; readonly id: string }[]> {
    if (this.#served === undefined && (await this.me()).kind === "signed_out") throw new Error("/me answered 401");
    if (this.#served === undefined) throw new Error("/me named no served models");
    return this.#served.map(({ provider, id }) => ({ provider, id }));
  }

  async #readModels(): Promise<Models> {
    const [models, providers] = await Promise.all([
      Promise.all([this.#ask({ type: "get_state" }), this.#ask({ type: "get_available_models" })]).then(async ([state, available]) => readModels({
        get_state: state, get_available_models: available,
        // The levels come in the same answer, asked of the pi that named a level, so the level and its choices are one read's.
        ...(typeof (state as { readonly data?: { readonly thinkingLevel?: unknown } } | undefined)?.data?.thinkingLevel === "string" ? { get_available_thinking_levels: await this.#ask({ type: "get_available_thinking_levels" }).catch(() => undefined) } : {}),
      }), () => undefined),
      this.#providerPresence(),
    ]);
    const served = this.#served ?? [];
    const fallback = this.#default === undefined ? {} : { default: this.#default };
    this.#piListed = models !== undefined;
    if (models === undefined) {
      const platformOwn = served.map((one) => ({ ...one, name: one.name ?? one.id, own: "platform" as const }));
      const brought = (providers ?? []).filter((one) => one.own_key || one.signed_in).flatMap((one) => one.models.map((model) => ({ ...model, via: one.name, own: heldAs(one) })));
      // With no pi to list them, the page offers what the platform would let pi list: the one rule, `offer()`'s.
      const kept = await this.#record().catch(() => undefined);
      const inputs = { record: kept?.choices, held: Object.fromEntries((providers ?? []).filter((one) => one.own_key || one.signed_in).map((one) => [one.id, heldAs(one)])) };
      const fixed = { provider: this.#default?.provider ?? "", model: this.#default?.id ?? "" };
      const available = [...brought.filter((model) => ownRefusal(inputs, model.provider) === undefined && !platformOwn.some((one) => one.provider === model.provider && one.id === model.id)),
        ...platformOwn.filter((model) => balanceRefusal(inputs, model.provider, model.id, fixed) === undefined)];
      // What the computer last had in use, kept by the platform, names the model and the level while it does not answer, the level with no levels
      // to choose where the catalogue lists none for it. The list is the Plugins page's; the chat's row opens nothing while the computer is off.
      const said = kept?.said;
      const levels = said === undefined ? undefined : available.find((one) => one.provider === said.provider && one.id === said.id)?.thinkingLevels;
      return {
        current: said === undefined ? undefined : { provider: said.provider, id: said.id, ...(said.name === undefined ? {} : { name: said.name }) }, available, ...fallback,
        ...(said?.level === undefined ? {} : { thinkingLevel: said.level, thinkingLevels: levels ?? [] }),
      };
    }
    // The menu is pi's list as pi answers it: a model the platform serves named and priced as `/me` names it, one of the person's own as their credential.
    const thinking = { ...(models.thinkingLevel === undefined ? {} : { thinkingLevel: models.thinkingLevel }), ...(models.thinkingLevels === undefined ? {} : { thinkingLevels: models.thinkingLevels }) };
    const available = models.available.map((model) => {
      const serving = served.find((one) => one.provider === model.provider && one.id === model.id);
      if (serving !== undefined) return { ...model, ...serving, name: serving.name ?? model.name, own: "platform" as const };
      const own = providers?.find((one) => one.id === model.provider && (one.own_key || one.signed_in));
      return own === undefined ? model : { ...model, via: own.name, own: heldAs(own) };
    });
    return { current: models.current, available, ...fallback, ...thinking, ...(models.follows === true ? { follows: true as const } : {}) };
  }

  #held(): Promise<Presence | undefined> {
    return this.#presence ??= this.#readPresence().catch(() => undefined);
  }

  async #providerPresence(): Promise<readonly ProviderPresence[] | undefined> {
    return (await this.#held())?.providers;
  }

  async #readPresence(): Promise<Presence> {
    const answer = await this.#call("/model-providers");
    if (!answer.ok) { await answer.body?.cancel(); throw new Error(`providers answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    if (!record(body) || !Array.isArray(body["providers"])) throw new Error("providers unreadable");
    const providers = body["providers"].map((value) => {
      if (!record(value) || typeof value["id"] !== "string" || typeof value["name"] !== "string" || typeof value["own_key"] !== "boolean") throw new Error("providers unreadable");
      const id = value["id"];
      const listed = Array.isArray(value["models"]) ? value["models"] : [];
      const models = listed.flatMap((model: unknown) => (record(model) && typeof model["id"] === "string" && typeof model["name"] === "string" ? [{ provider: id, id: model["id"], name: model["name"], ...readCatalogued(model) }] : []));
      return { id, name: value["name"], own_key: value["own_key"], ...(typeof value["tail"] === "string" ? { tail: value["tail"] } : {}), signed_in: value["signed_in"] === true, models };
    });
    // A platform that runs no sign-in lists none, and the page offers none.
    const accounts = (Array.isArray(body["accounts"]) ? body["accounts"] : []).flatMap((value: unknown): Account[] => {
      if (!record(value) || typeof value["id"] !== "string" || typeof value["name"] !== "string") return [];
      const ended = value["state"] === "signed_out" && typeof value["words"] === "string" ? value["words"] : undefined;
      return [{ id: value["id"], name: value["name"], signedIn: value["state"] === "signed_in", models: [], ...(ended === undefined ? {} : { ended }) }];
    });
    return { providers, accounts };
  }

  async providers(): Promise<readonly Provider[]> {
    const providers = await this.#providerPresence();
    if (providers === undefined) throw new Error("providers unavailable");
    return providers.map(({ id, name, own_key, tail }) => ({ id, name, platformKey: this.#served?.some((model) => model.provider === id) ?? false, ownKey: own_key, ...(own_key && tail !== undefined ? { tail } : {}), models: [], rates: [] }));
  }

  async #ownKey(provider: string, method: "PUT" | "DELETE", value?: string): Promise<void> {
    const answer = await this.#call(`/model-providers/${encodeURIComponent(provider)}/credential`, {
      method, headers: { "content-type": "application/json" }, ...(method === "PUT" ? { body: JSON.stringify({ value }) } : {}),
    }).finally(() => { this.#presence = undefined; });
    if (answer.status === 400) {
      const body = await answer.json().catch(() => undefined) as unknown;
      const code = record(body) ? body["error"] : undefined;
      if (code === "invalid_api_key") throw new KeyRefused(record(body) && typeof body["message"] === "string" && body["message"] !== "" ? body["message"] : undefined);
      throw new Error(code === "unknown_provider" || code === "malformed" ? code : "key_change_failed");
    }
    await answer.body?.cancel();
    if (!answer.ok) throw new Error(`key change answered ${answer.status}`);
  }

  saveOwnKey(provider: string, key: string): Promise<void> { return this.#ownKey(provider, "PUT", key); }
  removeOwnKey(provider: string): Promise<void> { return this.#ownKey(provider, "DELETE"); }

  async history(epoch: string, before: number): Promise<EarlierPart> {
    const answer = await this.#call(`/history?before=${encodeURIComponent(`${epoch}:${before}`)}`);
    if (!answer.ok) { await drop(answer); throw new Error(`/history answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    if (!record(body) || body["epoch"] !== epoch || !Array.isArray(body["entries"]) || !count(body["from"]) || typeof body["earlier"] !== "boolean") throw new Error("/history unreadable");
    return { epoch, entries: body["entries"], from: body["from"], earlier: body["earlier"], ...(Array.isArray(body["charges"]) ? { charges: body["charges"] } : {}) };
  }

  async historyAt(place: string): Promise<Stretch> {
    const answer = await this.#call(`/history?at=${encodeURIComponent(place)}`);
    if (!answer.ok) { await drop(answer); throw new Error(`/history answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    if (!record(body) || body["epoch"] !== place.slice(0, place.lastIndexOf(":")) || !Array.isArray(body["entries"]) || !count(body["from"]) || typeof body["earlier"] !== "boolean" || typeof body["later"] !== "boolean") throw new Error("/history unreadable");
    return { epoch: body["epoch"], entries: body["entries"], from: body["from"], earlier: body["earlier"], later: body["later"], ...(Array.isArray(body["charges"]) ? { charges: body["charges"] } : {}) };
  }

  async #list<T>(path: string, params: Readonly<Record<string, string | undefined>>, row: (value: unknown) => T | undefined): Promise<ListPart<T>> {
    const query = new URLSearchParams(Object.entries(params).filter((pair): pair is [string, string] => pair[1] !== undefined));
    const answer = await this.#call(`${path}${query.size > 0 ? `?${query}` : ""}`);
    if (!answer.ok) { await drop(answer); throw new Error(`${path} answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    if (!record(body) || typeof body["epoch"] !== "string" || !Array.isArray(body["items"]) || (body["next"] !== undefined && typeof body["next"] !== "string")) throw new Error(`${path} unreadable`);
    const items = body["items"].map(row);
    if (items.some((item) => item === undefined)) throw new Error(`${path} unreadable`);
    return { epoch: body["epoch"], items: items as T[], ...(typeof body["next"] === "string" ? { next: body["next"] } : {}), ...(body["titled"] === false ? { titled: false as const } : {}) };
  }

  topics(epoch: string, before?: string): Promise<ListPart<HistoryRow>> {
    return this.#list("/topics", before === undefined ? { epoch } : { before }, (value) => {
      if (!placed(value) || typeof value["id"] !== "string" || !Array.isArray(value["messages"])) return undefined;
      const messages = value["messages"].filter((line): line is Record<string, unknown> & { at: string; time: number; line: string } => placed(line) && typeof line["line"] === "string");
      return messages.length === value["messages"].length ? { at: value["at"], id: value["id"], time: value["time"], title: value["title"], messages: messages.map(({ at, time, line }) => ({ at, time, line })) } : undefined;
    });
  }

  board(before?: string, tab?: string): Promise<BoardRead> { return this.#board(ON_OWN, before, tab); }
  boardNamed(tab: string | undefined, files: readonly string[]): Promise<BoardRead> { return this.#board(ON_OWN, undefined, tab, files); }

  /** The organization's board: each ask the member's own board's, naming the organization's. */
  readonly organizationBoard: OrganizationBoard = Object.freeze({
    board: (before?: string, tab?: string) => this.#board(ON_ORGANIZATION, before, tab),
    boardPage: (tab: string) => this.#boardPage(ON_ORGANIZATION, tab),
    boardFiles: (tab: string) => this.#boardFiles(ON_ORGANIZATION, tab),
    boardFile: (tab: string, file: string) => this.#boardFile(ON_ORGANIZATION, tab, file),
    boardRows: (tab: string, files: readonly string[]) => this.#boardRows(ON_ORGANIZATION, tab, files),
    boardWrite: (tab: string, file: string, text: string, at?: number) => this.#boardWrite(ON_ORGANIZATION, tab, file, text, at),
    boardCommand: (tab: string, by: string, name: string, text: string, person?: string) => this.#boardCommand(ON_ORGANIZATION, tab, by, name, text, person),
    boardCount: (tab: string, n: number, words: string | undefined) => this.#boardCount(ON_ORGANIZATION, tab, n, words),
  });

  async #board(on: BoardOn, before?: string, tab?: string, files?: readonly string[]): Promise<BoardRead> {
    const answer = await this.#call(`/board?${new URLSearchParams({ ...on, ...(tab === undefined ? {} : { tab }), ...(before === undefined ? {} : { before }), ...(files === undefined ? {} : { files: JSON.stringify(files) }) })}`);
    if (!answer.ok) { await drop(answer); throw new Error(`/board answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    const part = record(body) && body["shown"] === true ? readBoardPart(body) : undefined;
    if (!record(body) || typeof body["shown"] !== "boolean" || (body["shown"] && part === undefined)) throw unreadable("/board");
    const tabOf = typeof body["tab"] === "string" && BOARD_TAB.test(body["tab"]) ? body["tab"] : undefined;
    const counts = record(body["counts"]) ? Object.fromEntries(Object.entries(body["counts"]).flatMap(([tab, one]) => (BOARD_TAB.test(tab) && record(one) && Number.isSafeInteger(one["n"]) && (one["n"] as number) > 0 ? [[tab, { n: one["n"] as number, ...(typeof one["words"] === "string" && one["words"] !== "" ? { words: one["words"] } : {}) }]] : []))) : undefined;
    const pages = Array.isArray(body["pages"]) ? body["pages"].flatMap((one) => { const by = record(one) && typeof one["tab"] === "string" && BOARD_TAB.test(one["tab"]) ? readPageMaker(one["by"]) : undefined; const name = by === undefined ? undefined : readBoardLabel((one as Record<string, unknown>)["name"]); return by === undefined ? [] : [{ tab: (one as Record<string, unknown>)["tab"] as string, by, ...(name === undefined ? {} : { name }) }]; }) : undefined;
    return { shown: body["shown"], ...(tabOf === undefined ? {} : { tab: tabOf }), ...(part?.tabs === undefined ? {} : { tabs: part.tabs }), ...(pages === undefined ? {} : { pages }), entries: part?.entries ?? [], ...(part?.next === undefined ? {} : { next: part.next }), ...(typeof body["kept_at"] === "number" ? { keptAt: body["kept_at"] } : {}), ...(counts === undefined ? {} : { counts }), ...(typeof body["root"] === "string" && body["root"].startsWith(`${BOARD_ROOT}/`) && PERSON.test(body["root"].slice(BOARD_ROOT.length + 1)) ? { root: body["root"] } : {}) };
  }

  get pagesOrigin(): string | undefined { return this.ports.pagesOrigin; }
  get filmOrigin(): string | undefined { return this.ports.pagesOrigin; }

  async film(name: string, version: string): Promise<string> {
    const answer = await this.#call(`/plugins/film?${new URLSearchParams({ name, version })}`);
    if (!answer.ok) { await drop(answer); throw new Error(`/plugins/film answered ${answer.status}`); }
    const body: unknown = await answer.json().catch(() => undefined);
    if (!record(body) || typeof body["html"] !== "string") throw unreadable("/plugins/film");
    return body["html"];
  }

  boardPage(tab: string): Promise<BoardPageRead> { return this.#boardPage(ON_OWN, tab); }

  async #boardPage(on: BoardOn, tab: string): Promise<BoardPageRead> {
    const answer = await this.#call(`/board/page?${new URLSearchParams({ ...on, tab })}`);
    if (!answer.ok) { await drop(answer); throw new Error(`/board/page answered ${answer.status}`); }
    // The page's head line, then the page as written; an answer cut short breaks the read, and the page did not load.
    const text = await answer.text();
    const at = text.indexOf("\n");
    let head: unknown;
    try { head = at === -1 ? undefined : JSON.parse(text.slice(0, at)); } catch { head = undefined; }
    const by = record(head) ? readPageMaker(head["by"]) : undefined;
    const kit = record(head) ? head["kit"] : undefined;
    const reaches = record(head) ? readReaches(head["reaches"]) : undefined;
    const parts = record(head) ? readParts(head["parts"]) : undefined;
    if (by === undefined || reaches === null || parts === null || (kit !== undefined && (!record(kit) || typeof kit["css"] !== "string" || typeof kit["js"] !== "string"))) throw unreadable("/board/page");
    return { html: text.slice(at + 1), by, ...(kit === undefined ? {} : { kit: { css: kit["css"] as string, js: kit["js"] as string } }), ...(reaches === undefined ? {} : { reaches }), ...(parts === undefined ? {} : { parts }) };
  }

  async boardOpen(path: string, from: OpenedFrom, bytes: boolean): Promise<OpenRead> {
    const answer = await this.#call(`/board/open?${new URLSearchParams({ path, from, ...(bytes ? { as: "bytes" } : {}) })}`);
    if (answer.ok) {
      // The file's head line, then the file as written; an answer cut short breaks the read, and the file did not read.
      const all = await answer.arrayBuffer().then((one) => new Uint8Array(one), () => undefined);
      const at = all?.indexOf(0x0a) ?? -1;
      let parsed: unknown;
      try { parsed = all === undefined || at === -1 ? undefined : JSON.parse(new TextDecoder().decode(all.subarray(0, at))); } catch { parsed = undefined; }
      const head = readFileHead(parsed);
      if (all === undefined || head === undefined) return { kind: "unreadable" };
      const rest = all.subarray(at + 1);
      return { kind: "file", ...head, ...(bytes ? { bytes: await base64(new Blob([rest])) } : { text: new TextDecoder().decode(rest) }) };
    }
    const body = await answer.json().catch(() => undefined) as unknown;
    const facts = record(body) && Number.isSafeInteger(body["size"]) && typeof body["modified"] === "number" ? { size: body["size"] as number, modified: body["modified"] } : undefined;
    const error = record(body) ? body["error"] : undefined;
    // Only a box on an image older than the read's stream refuses a file for its size.
    if (answer.status === 413 && facts !== undefined) return { kind: "large", ...facts };
    if (answer.status === 404 && error === "no_file") return { kind: "gone" };
    if (answer.status === 503 && error === "box_not_running") return { kind: "off" };
    return { kind: "unreadable" };
  }


  async boardViewer(kind: string): Promise<BoardViewer | undefined> {
    const answer = await this.#call(`/board/viewer?${new URLSearchParams({ kind })}`);
    const body = await answer.json().catch(() => undefined) as unknown;
    if (answer.status === 404 && record(body) && body["error"] === "no_viewer") return undefined;
    // The viewer lives on cx's computer too: one that is off is said as the file's own read says it.
    if (answer.status === 503 && record(body) && body["error"] === "box_not_running") throw new BoardRefused("box_not_running");
    const by = record(body) ? readPageMaker(body["by"]) : undefined;
    const kit = record(body) ? body["kit"] : undefined;
    if (!answer.ok || !record(body) || typeof body["html"] !== "string" || by === undefined || (kit !== undefined && (!record(kit) || typeof kit["css"] !== "string" || typeof kit["js"] !== "string"))) throw unreadable("/board/viewer");
    return { html: body["html"], by, ...(kit === undefined ? {} : { kit: { css: kit["css"] as string, js: kit["js"] as string } }), ...(body["bytes"] === true ? { bytes: true } : {}) };
  }

  async boardOpened(paths: readonly string[]): Promise<readonly OpenedFile[]> {
    const query = new URLSearchParams();
    for (const path of paths) query.append("path", path);
    const files = readOpenedFiles(await this.#boardAsk(await this.#call(`/board/opened?${query}`)));
    if (files === undefined) throw new BoardRefused("unreadable");
    return files;
  }

  boardFiles(tab: string): Promise<readonly BoardFileRow[]> { return this.#boardFiles(ON_OWN, tab); }

  async #boardFiles(on: BoardOn, tab: string): Promise<readonly BoardFileRow[]> {
    const body = await this.#boardAsk(await this.#call(`/board/files?${new URLSearchParams({ ...on, tab })}`, { signal: AbortSignal.timeout(LIST_BOUND_MS) }));
    const files = readBoardFiles(body);
    if (files === undefined) throw new BoardRefused("unreadable");
    return files;
  }

  boardFile(tab: string, file: string): Promise<string> { return this.#boardFile(ON_OWN, tab, file); }

  async #boardFile(on: BoardOn, tab: string, file: string): Promise<string> {
    const answer = await this.#call(`/board/file?${new URLSearchParams({ ...on, tab, file })}`);
    if (!answer.ok) await this.#boardAsk(answer);
    // A head line, then the file's words as written; an answer cut short breaks the read.
    const text = await answer.text().catch(() => undefined);
    const at = text?.indexOf("\n") ?? -1;
    if (text === undefined || at === -1) throw new BoardRefused("unreadable");
    return text.slice(at + 1);
  }

  boardRows(tab: string, files: readonly string[]): Promise<BoardRows> { return this.#boardRows(ON_OWN, tab, files); }

  async #boardRows(on: BoardOn, tab: string, files: readonly string[]): Promise<BoardRows> {
    const body = await this.#boardAsk(await this.#call(`/board?${new URLSearchParams({ ...on, tab, files: JSON.stringify(files) })}`));
    const part = record(body) && body["shown"] === true ? readBoardPart(body) : undefined;
    if (part === undefined) throw new BoardRefused(record(body) && body["shown"] === false ? "no_board" : "unreadable");
    return { rows: part.entries.filter((one) => files.includes(one.file)).map(({ file, modified, text }) => ({ file, modified, ...(text === undefined ? {} : { text }) })) };
  }

  boardWrite(tab: string, file: string, text: string, at?: number): Promise<{ readonly modified: number; readonly size: number }> { return this.#boardWrite(ON_OWN, tab, file, text, at); }

  async #boardWrite(on: BoardOn, tab: string, file: string, text: string, at?: number): Promise<{ readonly modified: number; readonly size: number }> {
    const body = await this.#boardAsk(await this.#call("/board/write", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...on, tab, file, text, ...(at === undefined ? {} : { at }) }) }));
    if (!record(body) || typeof body["modified"] !== "number" || typeof body["size"] !== "number") throw new BoardRefused("unreadable");
    return { modified: body["modified"], size: body["size"] };
  }

  boardCommand(tab: string, by: string, name: string, text: string, person?: string): Promise<void> { return this.#boardCommand(ON_OWN, tab, by, name, text, person); }

  boardCount(tab: string, n: number, words: string | undefined): Promise<void> { return this.#boardCount(ON_OWN, tab, n, words); }

  async #boardCount(on: BoardOn, tab: string, n: number, words: string | undefined): Promise<void> {
    await this.#boardAsk(await this.#call("/board/count", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...on, tab, n, ...(words === undefined ? {} : { words }) }) }));
  }

  async #boardCommand(on: BoardOn, tab: string, by: string, name: string, text: string, person?: string): Promise<void> {
    const answer = await this.#call("/board/command", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...on, tab, by, name, text, ...(person === undefined ? {} : { person }) }) });
    if (!answer.ok) {
      const body = await answer.clone().json().catch(() => undefined) as unknown;
      if (record(body) && body["error"] === "command_error" && typeof body["words"] === "string") throw new BoardRefused(`command_error: ${body["words"]}`);
      // A platform from before the route answers it as no route at all: the opening is not there, as on an older box.
      if (record(body) && body["error"] === "unknown_route") throw new BoardRefused("unavailable");
    }
    const body = await this.#boardAsk(answer);
    if (!record(body) || body["handled"] !== true) throw new BoardRefused("unreadable");
  }

  async boardTab(ask: BoardTabAsk): Promise<void> {
    await this.#boardAsk(await this.#call("/board/tab", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(ask) }));
  }

  /** A page's ask answered: its body, or `BoardRefused` with the platform's word for why, and a board's count now where it says one. */
  async #boardAsk(answer: Response): Promise<unknown> {
    const body = await answer.json().catch(() => undefined) as unknown;
    if (answer.ok) return body;
    const now = record(body) && Number.isSafeInteger(body["n"]) && typeof body["newest"] === "number" ? { n: body["n"] as number, newest: body["newest"] } : undefined;
    const present = record(body) && body["error"] === "moved" && typeof body["modified"] === "number" ? { modified: body["modified"], ...(typeof body["text"] === "string" ? { text: body["text"] } : {}) } : undefined;
    throw new BoardRefused(record(body) && typeof body["error"] === "string" ? body["error"] : `status_${answer.status}`, now, present);
  }

  search(epoch: string, words: string, before?: string): Promise<ListPart<FoundRow>> {
    return this.#list("/search", before === undefined ? { q: words, epoch } : { q: words, before }, (value) => {
      if (!placed(value) || typeof value["id"] !== "string" || !Array.isArray(value["matched"])) return undefined;
      const matched = value["matched"].filter((hit): hit is Record<string, unknown> & { who: "seller" | "cx"; at: string; time: number; stretch: string } => placed(hit) && typeof hit["stretch"] === "string" && (hit["who"] === "seller" || hit["who"] === "cx"));
      const span = value["span"];
      const spans = record(span) && typeof span["from"] === "number" && typeof span["to"] === "number" && span["from"] <= span["to"] ? { span: { from: span["from"], to: span["to"] } } : {};
      return matched.length === value["matched"].length ? { at: value["at"], id: value["id"], time: value["time"], title: value["title"], byTitle: value["byTitle"] === true, matched: matched.map(({ who, at, time, stretch }) => ({ who, at, time, stretch })), ...(typeof value["line"] === "string" ? { line: value["line"] } : {}), ...spans } : undefined;
    });
  }

  signedInHint(): boolean { return this.ports.signedInHint?.() ?? false; }

  async sources(): Promise<readonly Source[]> {
    const [answer, catalogue] = await Promise.all([this.#call("/sources"), this.catalogue()]);
    if (!answer.ok) { await drop(answer); throw new Error(`/sources answered ${answer.status}`); }
    const body = await answer.json() as unknown;
    if (!record(body) || !Array.isArray(body["sources"])) throw new Error("/sources unreadable");
    return body["sources"].flatMap((value) => { const source = readSource(value, catalogue); return source === undefined || source.name === TEST_SOURCE ? [] : [source]; });
  }



  /**
   * Signing out is a post the platform answers by ending the session and sending the browser to the door, whose address says which
   * sign-out it was; the page then goes there. A session whose token lapsed is renewed first by the platform's round trip, once, and the
   * pages post again when they are back; any other answer is a sign-out that did not finish, and the person may still be signed in.
   */
  again(): void { this.ports.go("/"); }

  async spaces(): Promise<Spaces | undefined> { return await this.ports.spaces?.(); }

  async use(organization: string | null, landing?: string): Promise<void> {
    this.#switching = true;
    try { await this.ports.use?.(organization); } catch (error) { this.#switching = false; throw error; }
    this.ports.switching?.set();
    if (landing === undefined) this.again(); else this.ports.go(landing);
  }

  switched(): boolean { return this.ports.switching?.take() === true; }

  async leave(everywhere = false, landing?: DoorReason | DoorWork): Promise<Left> {
    const renewed = this.#renewed;
    this.#renewed = false;
    const all = everywhere || renewed === "everywhere";
    const answer = await this.#call("/sign-out", { method: "POST", redirect: "follow", ...(all ? { headers: { "content-type": "application/json" }, body: JSON.stringify({ everywhere: true }) } : {}) }, false);
    await drop(answer);
    // Only the reason is taken from where the answer was sent; the page goes to its own door whatever origin the address named.
    if (answer.redirected) {
      const asked = landing === undefined ? new URL(answer.url).search : typeof landing === "string" ? `?${DOOR_KEY}=${landing}` : `?${new URLSearchParams({ [WORK_PARAM]: landing.work })}`;
      this.ports.go(`${this.links.signIn}${asked}`);
      return "ended";
    }
    if (answer.status === 409 && renewed === false) { this.ports.leaving.set(...(all ? [true as const] : [])); this.ports.go("/refresh"); return "renewing"; }
    throw new Error(`sign-out answered ${answer.status}`);
  }

  leaving(): boolean | "everywhere" {
    this.#renewed = this.ports.leaving.take();
    return this.#renewed;
  }

  hold(refused: (message: string) => void): void { this.#refused = refused; }

  /** The list, as long as the platform takes to answer it: the platform holds the one clock on it, and answers `box_slow` when it lapses. */
  async packages(): Promise<PackageList> {
    const answer = await this.#post({ package: { op: "list" } });
    const body = await answer.json().catch(() => undefined) as unknown;
    if (answer.status === 200 && record(body) && body["ok"] === true && Array.isArray(body["packages"])) return readList({ ...body, packages: body["packages"] });
    // What waits and ended, with no list: the platform answered from the row with no list of the computer's kept.
    if (answer.status === 200 && record(body) && body["ok"] === true && !("packages" in body)) return { ...readList({ ...body, packages: [] }), unlisted: true };
    // The computer's own word for why it could not list, or the platform's that it did not answer in time.
    if ((answer.status === 200 || answer.status === 504) && record(body) && body["ok"] === false && typeof body["reason"] === "string") throw new Error(body["reason"]);
    if (answer.status === 409 && record(body) && (body["error"] === "box_not_running" || body["error"] === "box_closing")) throw new ComputerOff();
    if (answer.status === 409 && record(body) && body["error"] === "box_pending") throw new ComputerPending();
    throw new Error(record(body) && typeof body["error"] === "string" ? body["error"] : `packages answered ${answer.status}`);
  }
  async #click(op: Click["op"], source: string): Promise<Written> {
    const answer = await this.#post({ package: { op, source } });
    const body = await answer.json().catch(() => undefined) as unknown;
    const entry = answer.status === 202 && record(body) ? readWaitingEntry(body["waiting"]) : undefined;
    if (entry !== undefined && entry.op !== "model" && entry.op === op) return written(entry, record(body) ? rowOf(body["row_waiting"]) : undefined);
    const code = record(body) ? body["error"] : undefined;
    if ((answer.status === 409 && code === "waiting_full") || (answer.status === 503 && code === "sources_unavailable") || (answer.status === 502 && code === "box_unreachable")) throw new Error(code);
    throw new Error(`click answered ${answer.status}`);
  }
  installPackage(source: string, installed: boolean): Promise<Written> { return this.#click(installed ? "install" : "remove", source); }
  /** A bundle's press or its Remove, one request: its answer is every entry it wrote, one per source, in the order sent. */
  async #bundleClick(key: "press" | "bundle_remove", bundle: string, listed: readonly string[], beside?: BundleBeside): Promise<readonly Written[]> {
    const sources = [...listed, ...(beside?.sources ?? [])];
    const answer = await this.#post({ [key]: { bundle, sources: listed, ...(beside === undefined ? {} : { beside }) } });
    const body = await answer.json().catch(() => undefined) as unknown;
    const op = key === "press" ? "install" : "remove";
    const entries = answer.status === 202 && record(body) && Array.isArray(body["waiting"]) ? body["waiting"].map((value) => readWaitingEntry(value)) : undefined;
    const clicks = entries?.flatMap((entry) => (entry !== undefined && entry.op === op ? [entry] : []));
    if (clicks !== undefined && clicks.length === sources.length && clicks.every((click, n) => click.source === sources[n])) { const row = record(body) ? rowOf(body["row_waiting"]) : undefined; return clicks.map((click) => written(click, row)); }
    const code = record(body) ? body["error"] : undefined;
    if ((answer.status === 409 && (code === "waiting_full")) || (answer.status === 503 && code === "sources_unavailable") || (answer.status === 502 && code === "box_unreachable")) throw new Error(code);
    throw new Error(`click answered ${answer.status}`);
  }
  /** A press may write the record on the platform, its model plugins: it takes its turn among the page's own writes, which put the record whole. */
  pressBundle(bundle: string, sources: readonly string[], beside?: BundleBeside): Promise<readonly Written[]> {
    const press = this.#writing.catch(() => undefined).then(() => { this.#moved(); return this.#bundleClick("press", bundle, sources, beside); }).finally(() => this.#moved());
    this.#writing = press.then(() => undefined, () => undefined);
    return press;
  }
  removeBundle(bundle: string, sources: readonly string[]): Promise<readonly Written[]> { return this.#bundleClick("bundle_remove", bundle, sources); }
  /** `/me` read for its bundle fields alone: a record it cannot read is none, and a mark it does not state is not held. */
  async bundleState(): Promise<BundleState> {
    const answer = await this.#call("/me");
    if (!answer.ok) { await drop(answer); throw new Error(`/me answered ${answer.status}`); }
    const body = await answer.json().catch(() => undefined) as unknown;
    if (!record(body)) throw new Error("/me unreadable");
    const held = Array.isArray(body["held_bundles"]) ? body["held_bundles"].flatMap((one): HeldBundle[] => (record(one) && typeof one["bundle"] === "string" && count(one["at"]) && Array.isArray(one["brought"]) && one["brought"].every((name) => typeof name === "string")
      ? [{ bundle: one["bundle"], at: one["at"], ...(count(one["since"]) ? { since: one["since"] } : {}), brought: one["brought"] as string[], ...(names(one["shown"]) ? { shown: one["shown"] } : {}) }] : [])) : [];
    return { held };
  }
  async showBundle(bundle: string): Promise<void> {
    const answer = await this.#post({ bundle_shown: { bundle } });
    await drop(answer);
    if (!answer.ok) throw new Error(`bundle_shown answered ${answer.status}`);
  }
  setPackage(source: string, enabled: boolean): Promise<Written> { return this.#click(enabled ? "on" : "off", source); }
  updatePackage(source: string): Promise<Written> { return this.#click("update", source); }
  async readme(source: string): Promise<Readme | undefined> {
    const answer = await this.#post({ package: { op: "readme", source } });
    const body = await answer.json().catch(() => undefined) as unknown;
    if (answer.status === 200 && record(body)) {
      const readme = body["readme"];
      if (body["ok"] === true && readme === null) return undefined;
      if (body["ok"] === true && record(readme) && typeof readme["name"] === "string" && typeof readme["text"] === "string") return { name: readme["name"], text: readme["text"] };
      if (body["ok"] === false && body["reason"] === "readme_too_large") throw new Error("readme_too_large");
    }
    throw new Error(`readme answered ${answer.status}`);
  }
  async npmPackages(kind: NpmKind | "all", order: NpmOrder, from: number, section: NpmSection = "pi", sought?: string): Promise<NpmList> {
    const words = sought?.trim() ?? "";
    const answer = await this.#call(`/plugins/npm?kind=${kind}&order=${order}&from=${from}${section === "pi" ? "" : `&section=${section}`}${words === "" ? "" : `&q=${encodeURIComponent(words)}`}`);
    if (!answer.ok) throw await npmRefusal(answer, "/plugins/npm");
    const body = await answer.json().catch(() => undefined) as unknown;
    if (!record(body) || !Array.isArray(body["packages"]) || !count(body["total"]) || typeof body["read_at"] !== "string") throw unreadable("/plugins/npm");
    return { packages: body["packages"].flatMap((one) => readListed(one) ?? []), total: body["total"], read_at: body["read_at"] };
  }
  async npmPackage(name: string, version?: string): Promise<NpmPackage> {
    // The scope's slash stays a slash: the route reads the name as written. A `.` or `..` part is never sent: the URL folds it before
    // any server sees it, so the ask would leave this route. Such a name is none npm takes, and is answered as the platform answers those.
    const parts = name.split("/");
    if (parts.some((part) => part === "." || part === "..")) throw new Error("unknown_package");
    const answer = await this.#call(`/plugins/npm/${parts.map((part) => encodeURIComponent(part)).join("/")}${version === undefined ? "" : `?version=${encodeURIComponent(version)}`}`);
    if (!answer.ok) throw await npmRefusal(answer, "/plugins/npm/", true);
    const body = await answer.json().catch(() => undefined) as unknown;
    const listed = readListed(body);
    if (listed === undefined || !record(body) || typeof body["version"] !== "string" || typeof body["readme"] !== "string" || typeof body["readme_cut"] !== "boolean" || typeof body["ours"] !== "boolean") throw unreadable("/plugins/npm/");
    const repository = body["repository"];
    // Its own `comchatx` field is kept whoever made it: one made for ComChatX by someone else declares its shelf there, as ours do.
    const field = body["comchatx"];
    return { ...listed, version: body["version"], readme: body["readme"], readme_cut: body["readme_cut"], ours: body["ours"], ...repositoryAt(repository), ...(record(field) ? { comchatx: field } : {}), shipped: readShipped(body["shipped"]), uses: usesOf(body["uses"]) };
  }
  async accounts(): Promise<readonly Account[]> {
    const held = await this.#held();
    if (held === undefined) throw new Error("providers unavailable");
    return held.accounts;
  }
  /** The platform runs the sign-in and answers with its steps as a stream, which ends with how the sign-in ended; one that ends unsaid did not sign in. */
  async signIn(account: string, steps?: SignInPorts): Promise<void> {
    const cancelled = (): boolean => steps?.signal?.aborted === true;
    const answer = await this.#call(`/model-providers/${encodeURIComponent(account)}/login`, {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}", ...(steps?.signal === undefined ? {} : { signal: steps.signal }),
    }).catch(() => undefined);
    if (answer === undefined) throw new SignInEnded(cancelled() ? "cancelled" : "unavailable");
    if (!answer.ok || answer.body === null) {
      const body = await answer.json().catch(() => undefined) as unknown;
      const code = record(body) ? body["error"] : undefined;
      throw new SignInEnded(code === "busy" || code === "crowded" || code === "too_often" ? code : "unavailable");
    }
    let end: SignInEnd | undefined;
    try {
      for await (const { data } of frames(answer.body)) {
        let frame: unknown;
        try { frame = JSON.parse(data); } catch { continue; }
        const read = readSignInFrame(frame);
        if (read === undefined) continue;
        if ("step" in read) { steps?.heard(read.step); continue; }
        // The end is the sign-in's: what the platform does after it on the same answer is not the person's to wait for.
        end = read.end;
        break;
      }
    } catch { /* A stream that broke ended unsaid. */ } finally { this.#presence = undefined; }
    if (end?.state === "signed_in") return;
    if (end === undefined) throw new SignInEnded(cancelled() ? "cancelled" : "unavailable");
    throw new SignInEnded(end.reason, end.reason === "refused" ? end.words : undefined, end.reason === "timed_out" ? end.minutes : undefined);
  }
  async answerSignIn(account: string, id: string, answer: DialogAnswer): Promise<boolean> {
    if ("confirmed" in answer) return false;
    const taken = await this.#call(`/model-providers/${encodeURIComponent(account)}/login/answer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, ...answer }) });
    await taken.body?.cancel();
    return taken.ok;
  }
  async signOut(account: string): Promise<void> {
    const answer = await this.#call(`/model-providers/${encodeURIComponent(account)}/login`, { method: "DELETE" }).finally(() => { this.#presence = undefined; });
    await answer.body?.cancel();
    if (!answer.ok) throw new Error(`sign out answered ${answer.status}`);
  }
  /**
   * The person's card choices, kept at the gate, with `awake` and `said_model`: one answer of the platform's, read once for the reads made
   * together.
   */
  #record(): Promise<ChoicesRecord> {
    if (this.#recordReading !== undefined) return this.#recordReading;
    const reading: Promise<ChoicesRecord> =
      this.#readRecord().finally(() => { if (this.#recordReading === reading) this.#recordReading = undefined; });
    return this.#recordReading = reading;
  }
  async #readRecord(): Promise<ChoicesRecord> {
    const answer = await this.#call("/card-choices", { signal: AbortSignal.timeout(ACCOUNT_BOUND_MS) });
    if (!answer.ok) { await drop(answer); throw new Error(`card choices answered ${answer.status}`); }
    const body = await answer.json().catch(() => undefined) as unknown;
    if (!record(body) || !("choices" in body)) throw new Error("card choices unreadable");
    const choices = body["choices"] === null ? undefined : readCardChoices(body["choices"]);
    if (body["choices"] !== null && choices === undefined) throw new Error("card choices unreadable");
    const said = readSaidModel(body["said_model"]);
    return { choices, awake: record(body["awake"]) ? awakeOf(body["awake"]).awake ?? {} : undefined, ...(said === undefined ? {} : { said }) };
  }
  async #choices(): Promise<CardChoices | undefined> { return (await this.#record()).choices; }
  async keptAwake(): Promise<Awake | undefined> { return (await this.#record()).awake; }
  chooseThinking(level: string): Promise<Handed> { return this.#hand("/thinking-level", { level }, "thinking_refused"); }
  pick(pick: PendingPick): Promise<Handed> { return this.#hand("/model-pick", pick, "model_refused"); }
  /** A pick or a level handed to the running computer, answered with what pi did; a refusal and the computer being off reject with their codes. */
  async #hand(path: string, body: object, refused: string): Promise<Handed> {
    this.#moved();
    const answer = await this.#call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).finally(() => this.#moved());
    const said = await answer.json().catch(() => undefined) as unknown;
    if (answer.ok && record(said) && (said["state"] === "taken" || said["state"] === "handed")) return said["state"];
    const code = record(said) ? said["error"] : undefined;
    // A refusal carries the computer's own words where it gave some, for the page to quote as given.
    const detail = code === refused && record(said) && typeof said["detail"] === "string" && said["detail"].trim() !== "" ? said["detail"] : undefined;
    throw Object.assign(new Error(code === refused || code === "computer_off" ? code : `${path} answered ${answer.status}`), detail === undefined ? {} : { detail });
  }
  async ruleSeen(): Promise<boolean> { return (await this.#choices())?.seen?.[RULE_SEEN] !== undefined; }
  async seeRule(): Promise<void> {
    await this.#change((held) => (held.seen?.[RULE_SEEN] !== undefined ? held : { ...held, seen: { ...held.seen, [RULE_SEEN]: [] } }));
  }
  /**
   * Every write of the record, one after another: each reads the record as the last write left it, changes it, and puts it whole, with the
   * providers whose keys and sign-ins go in the same write. A read asked after a write is a read of its own; one already out when the write
   * began answers what it found, and is not read again.
   */
  #change(change: (held: CardChoices) => CardChoices, forget: readonly string[] = []): Promise<void> {
    const write = this.#writing.catch(() => undefined).then(async () => {
      const held = (await this.#readRecord()).choices ?? { vendors: [], models: {} };
      const next = change(held);
      if (next === held && forget.length === 0) return;
      this.#moved();
      const answer = await this.#call("/card-choices", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(forget.length === 0 ? { choices: next } : { choices: next, forget }) });
      await answer.body?.cancel();
      if (!answer.ok) throw new Error(`card choices answered ${answer.status}`);
    }).finally(() => this.#moved());
    this.#writing = write;
    return write;
  }
  /** What a page keeps of ours: the newest entry's read, which stands for that read's answer or, where it fails, for the one kept before it. */
  #ours: Promise<Catalogue> | undefined;
  /** The last answer that was not whole, which a read that fails while no whole answer is kept does not take away. */
  #oursKnown: Catalogue | undefined;
  /** When the kept answer came in not whole or failed with no whole one before it, so that it is kept a while before the next read. */
  #oursShortAt: number | undefined;
  /**
   * The catalogue with ours as npm holds them, read once a page while the platform's answer is whole, and again when asked `again`: the
   * platform keeps npm's read, so a page asks it only then. A read that fails or is not whole stands for the whole answer kept before it,
   * and nothing asks again until the next `again`. With no whole answer kept, one not whole is drawn as `partial`; where it could not be
   * read, the last answer stands, else none of ours as `failed`; the console says why; and that answer is kept for `OURS_SHORT_MS`, so
   * the page's own loads, every few seconds while the computer is set up or a queue waits, ask again only past it or on `again`.
   */
  catalogue(again = false): Promise<Catalogue> {
    const short = this.#oursShortAt !== undefined && this.#now() - this.#oursShortAt >= OURS_SHORT_MS;
    if (!again && !short && this.#ours !== undefined) return this.#ours;
    const before = this.#ours;
    this.#oursShortAt = undefined;
    const instead = async (own: () => Catalogue): Promise<Catalogue> => {
      const kept = await before?.catch(() => undefined);
      if (kept !== undefined && kept.oursRead === undefined) return kept;
      if (this.#ours === mine) this.#oursShortAt = this.#now();
      return own();
    };
    const read = Promise.all([this.#call("/plugins/ours").then(async (answer) => {
      const body = answer.ok ? await answer.json().catch(() => undefined) as unknown : undefined;
      if (!record(body) || !Array.isArray(body["packages"])) throw unreadable("/plugins/ours");
      return { ours: body["packages"].flatMap((one) => readOurs(one) ?? []), whole: body["whole"] !== false };
    }), this.#official()]).then(([{ ours, whole }, official]) => ({ catalogue: catalogueWith(ours, official), whole }));
    const mine = read.then(({ catalogue, whole }) => (whole ? catalogue : instead(() => (this.#oursKnown = { ...catalogue, oursRead: "partial" }))), (error: unknown) => {
      console.warn("Plugins: ours could not be read:", error);
      return instead(() => this.#oursKnown ?? { ...catalogueWith([]), oursRead: "failed" });
    });
    this.#ours = mine;
    return mine;
  }
  /**
   * The official bundles as the platform serves them, in its order; where it does not answer, or answers what cannot be read, the code's
   * own list, which is the one the platform serves (`shared/bundles.ts`).
   */
  async #official(): Promise<readonly OfficialBundle[]> {
    const answer = await this.#call("/plugins/bundles").catch(() => undefined);
    if (answer?.ok !== true) { if (answer !== undefined) await drop(answer); return OFFICIAL_BUNDLES; }
    const body = await answer.json().catch(() => undefined) as unknown;
    return record(body) && Array.isArray(body["bundles"]) ? body["bundles"].flatMap((one) => readOfficial(one) ?? []) : OFFICIAL_BUNDLES;
  }
  // What the Plugins page reads and the platform has no route for yet: the features keep each control that needs one undrawn here.
  uploadPlugin(): Promise<string> { return offered(); }
  /** The model plugins the person installed, from the one record the card's choices are kept in. */
  async modelPlugins(): Promise<readonly ModelPlugin[]> {
    return Object.entries((await this.#choices())?.plugins ?? {}).map(([id, plugin]) => ({ id, enabled: plugin.on, ways: waysOn(plugin, id) }));
  }
  /**
   * Installs a maker's plugin on, with each key and sign-in the person holds at its providers on and the balance off, or, holding none, the
   * balance on where it reaches the card. Removing it takes it from the record, and in the same write the person's keys and sign-ins at
   * the maker's own providers: a host's reach other makers too, so they stay.
   */
  async installModel(id: string, installed: boolean): Promise<void> {
    if (!installed) {
      await this.#change((held) => {
        const { [id]: _plugin, ...plugins } = held.plugins ?? {};
        const { [id]: _models, ...models } = held.models;
        const { [id]: _seen, ...seen } = held.seen ?? {};
        const { [id]: _pins, ...pins } = held.pins ?? {};
        return { vendors: held.vendors.filter((one) => one !== id), models, pins, plugins, seen };
      }, keyProvidersOf(id));
      this.#presence = undefined;
      return;
    }
    const presence = await this.#held();
    const ways = installWays(id, {
      key: new Set(presence?.providers.flatMap((one) => (one.own_key ? [one.id] : []))), account: new Set(presence?.accounts.flatMap((one) => (one.signedIn ? [one.id] : []))),
    });
    await this.#change((held) => (held.plugins?.[id] !== undefined ? held
      : { ...held, plugins: { ...held.plugins, [id]: { on: true, ways } } }));
  }
  async setModel(id: string, enabled: boolean): Promise<void> {
    await this.#change((held) => (held.plugins?.[id] === undefined ? held : { ...held, plugins: { ...held.plugins, [id]: { ...held.plugins[id]!, on: enabled } } }));
  }
  async setModelWays(id: string, ways: readonly WayOn[]): Promise<void> {
    await this.#change((held) => (held.plugins?.[id] === undefined ? held : { ...held, plugins: { ...held.plugins, [id]: { ...held.plugins[id]!, ways: [...new Set(ways)] } } }));
  }
  /** The key is the one field the source declares as the person's own, saved and checked as a form of one field; a refusal rejects with the gate's words, or the platform's word. */
  async saveSourceKey(name: string, key: string): Promise<void> {
    const own = Object.keys((await this.sources()).find((source) => source.name === name)?.fields ?? {});
    if (own.length !== 1) throw new Error("unknown_field");
    const check = await this.saveSourceFields(name, { [own[0]!]: key });
    if (!check.ok) throw new Error(check.words === "" ? (check.missing === true ? "key_required" : "refused") : check.words);
  }
  /** Answered `{}` and nothing else; a refusal rejects with the platform's word, and any other answer as unread. */
  async removeSourceKey(name: string): Promise<void> {
    const answer = await this.#call(`/sources/${encodeURIComponent(name)}/fields`, { method: "DELETE" });
    const body = await answer.json().catch(() => undefined) as unknown;
    if (answer.status === 200 && record(body) && Object.keys(body).length === 0) return;
    throw new Error(!answer.ok && record(body) && typeof body["error"] === "string" ? body["error"] : `fields removal answered ${answer.status}`);
  }
  /**
   * One request: the platform saves each field at the gate and asks the source's check. The gate's refusal of a value names the field, in
   * its words; a field not saved yet is said by the page's own line; any other refusal rejects with the platform's word.
   */
  async saveSourceFields(name: string, fields: Readonly<Record<string, string>>): Promise<FieldsCheck> {
    const answer = await this.#call(`/sources/${encodeURIComponent(name)}/fields`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ fields }) });
    const body = await answer.json().catch(() => undefined) as unknown;
    const read = readFieldsAnswer(answer.status, body);
    if (read !== undefined) return read;
    throw new Error(!answer.ok && record(body) && typeof body["error"] === "string" ? body["error"] : `fields answered ${answer.status}`);
  }
  async removeConnection(name: string, store: string): Promise<void> {
    await this.#own(`/sources/${encodeURIComponent(name)}/connections/${encodeURIComponent(store)}`, "DELETE");
  }
  /**
   * One connect's request and its answer: the supplier's, or no words for a pair not saved, with the name the platform made for the
   * connection where it made one; any other answer rejects, with the platform's word where it gave one.
   */
  async #connect(path: string, sent: unknown): Promise<ConnectionCheck> {
    const answer = await this.#call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sent) });
    const body = await answer.json().catch(() => undefined) as unknown;
    // The gate's words on a missing saved field are not Amazon's: the page says its refusal line alone.
    if (answer.status === 409 && record(body) && body["error"] === "key_required") return { ok: false, words: "" };
    if (answer.ok && record(body) && typeof body["ok"] === "boolean") {
      if (!body["ok"]) return { ok: false, words: typeof body["words"] === "string" ? body["words"] : "", ...(body["reason"] === "no_profiles" ? { none: true as const } : {}) };
      return { ok: true, ...(typeof body["connection"] === "string" && body["connection"] !== "" ? { connection: body["connection"] } : {}), ...(body["notYet"] === true ? { notYet: true as const } : {}) };
    }
    throw new Error(!answer.ok && record(body) && typeof body["error"] === "string" ? body["error"] : `connect answered ${answer.status}`);
  }
  addPair(name: string, sent: { readonly fields: Readonly<Record<string, string>>; readonly connection: Readonly<Record<string, string>> }): Promise<ConnectionCheck> {
    return this.#connect(`/sources/${encodeURIComponent(name)}/pairs/new`, sent);
  }
  connectUnder(name: string, pair: string, connection: Readonly<Record<string, string>>): Promise<ConnectionCheck> {
    return this.#connect(`/sources/${encodeURIComponent(name)}/connections/new/connect`, { pair, connection });
  }
  replaceSecret(name: string, pair: string, fields: Readonly<Record<string, string>>): Promise<ConnectionCheck> {
    return this.#connect(`/sources/${encodeURIComponent(name)}/pairs/${encodeURIComponent(pair)}/secret`, { fields });
  }
  async removePair(name: string, pair: string): Promise<void> {
    await this.#own(`/sources/${encodeURIComponent(name)}/pairs/${encodeURIComponent(pair)}`, "DELETE");
  }
  /** A write of the person's own, at a source or on the account: answered with nothing, or refused with the platform's word as the message. */
  async #own(path: string, method: "PUT" | "DELETE", body?: Readonly<Record<string, string>>): Promise<void> {
    const answer = await this.#call(path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (answer.ok) { await answer.body?.cancel(); return; }
    const said = await answer.json().catch(() => undefined) as unknown;
    throw new Error(record(said) && typeof said["error"] === "string" ? said["error"] : `${method} ${path.split("/").slice(0, 3).join("/")} answered ${answer.status}`);
  }
  /**
   * The chat's menu: each installed card that is on, a row for each of its ways that is on and lists a model there, by the provider it comes
   * through, the person's own ways first and then the balance. A key or sign-in on and held that the running computer's pi has not listed
   * yet is a row with no list.
   */
  async menu(): Promise<readonly MenuRow[]> {
    const [{ available }, choices, presence] = await Promise.all([this.models(), this.#choices(), this.#held()]);
    const plugins = choices?.plugins ?? {};
    const rows: { readonly card: string; readonly way: Model["own"] & string; readonly provider: string; readonly models: Model[] }[] = [];
    for (const model of available) {
      const card = makerOf(model.provider, model.id);
      const way = wayOfModel(model);
      const plugin = card === undefined ? undefined : plugins[card];
      if (card === undefined || way === undefined || plugin?.on !== true || !waysOn(plugin, card).includes(way)) continue;
      const row = rows.find((one) => one.card === card && one.provider === model.provider && one.way === model.own)
        ?? rows[rows.push({ card, way: model.own!, provider: model.provider, models: [] }) - 1]!;
      row.models.push(model);
    }
    const holds = (kind: "key" | "account", provider: string): boolean => kind === "key"
      ? presence?.providers.some((one) => one.id === provider && one.own_key) === true
      : presence?.providers.some((one) => one.id === provider && one.signed_in) === true || presence?.accounts.some((one) => one.id === provider && one.signedIn) === true;
    const reading: MenuRow[] = !this.#piListed ? [] : Object.entries(plugins).filter(([, plugin]) => plugin.on).flatMap(([card, plugin]) => waysOn(plugin, card).flatMap((way): MenuRow[] => {
      const door = /^(key|account):(.+)$/.exec(way);
      if (door === null) return [];
      const kind = door[1] as "key" | "account", provider = door[2]!;
      return holds(kind, provider) && !rows.some((one) => one.provider === provider && one.way === kind) ? [{ card, way: kind, provider }] : [];
    }));
    return [...rows.filter((row) => row.way !== "platform"), ...reading, ...rows.filter((row) => row.way === "platform")];
  }
  /**
   * What each card sells, by its plugin id: an installed card, what its ways that are on reach, each model by the way it comes through; a
   * card not installed, what the balance serves of its maker, priced.
   */
  async sells(): Promise<Readonly<Record<string, readonly Model[]>>> {
    const [{ available }, choices] = await Promise.all([this.models(), this.#choices()]);
    const plugins = choices?.plugins ?? {};
    const sold: Record<string, Model[]> = Object.fromEntries(Object.keys(plugins).map((card) => [card, []]));
    // Each row carries the price the balance serves its model at, whatever way reaches it now: the member's price, where `/me` names one.
    const served = (card: string, model: Model): Model["price"] | undefined =>
      (this.#served ?? []).find((one) => makerOf(one.provider, one.id) === card && plainName(one.name ?? one.id) === plainName(model.name))?.price;
    for (const model of available) {
      const card = makerOf(model.provider, model.id);
      const way = wayOfModel(model);
      const price = card === undefined || model.price !== undefined ? undefined : served(card, model);
      if (card !== undefined && way !== undefined && plugins[card] !== undefined && waysOn(plugins[card], card).includes(way)) sold[card]!.push(price === undefined ? model : { ...model, price });
    }
    for (const one of this.#served ?? []) {
      const card = makerOf(one.provider, one.id);
      if (card !== undefined && plugins[card] === undefined) (sold[card] ??= []).push({ ...one, name: one.name ?? one.id, own: "platform" });
    }
    return sold;
  }
  now(): number { return this.#now(); }

  /** The answers read in UTC because the platform could not read the browser's zone. */
  readonly #inUtc = new WeakSet<Response>();
  async #read<T>(path: string, reader: (value: unknown) => T, init?: RequestInit): Promise<T> {
    const answer = await this.#call(path, init);
    if (!answer.ok) { await drop(answer); throw new Error(`${path.split("?")[0]!} answered ${answer.status}`); }
    return reader(await answer.json().catch(() => undefined));
  }
  accountMoney(): Promise<AccountMoney> { return this.#read("/account/money", readAccountMoney, { signal: AbortSignal.timeout(ACCOUNT_BOUND_MS) }); }
  terms(): Promise<Terms> { return this.#read("/terms", readTerms); }
  invitations(): Promise<Invitations> { return this.#read("/invitations", readInvitations); }
  async setAwake(on: boolean, minutes?: number): Promise<AwakeRow | undefined> {
    const answer = await this.#call("/account/awake", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(minutes === undefined ? { on } : { on, minutes }), signal: AbortSignal.timeout(ACCOUNT_BOUND_MS) }).finally(() => this.#moved());
    if (answer.status !== 200) { await drop(answer); throw new Error(`/account/awake answered ${answer.status}`); }
    const body: unknown = await answer.json().catch(() => undefined);
    const kept = record(body) ? idleMinutes(body["minutes"]) : undefined;
    return record(body) && typeof body["awake"] === "boolean" ? { on: body["awake"], ...(kept === undefined ? {} : { minutes: kept }) } : undefined;
  }
  async deleteAccount(owed: number): Promise<number | undefined> {
    const answer = await this.#call("/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ extra: owed }) });
    const body: unknown = answer.status === 409 ? await answer.json().catch(() => undefined) : await drop(answer);
    if (record(body) && body["error"] === "changed" && typeof body["extra"] === "number" && body["extra"] >= 0) return body["extra"];
    if (!answer.ok) throw new Error(`/account/delete answered ${answer.status}`);
    return undefined;
  }
  async renameOrganization(name: string): Promise<string> {
    const answer = await this.#call("/organization/name", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    const body: unknown = await answer.json().catch(() => undefined);
    if (!answer.ok || !record(body) || word(body["name"]) === undefined) throw new Error(`/organization/name answered ${answer.status}`);
    return body["name"] as string;
  }
  async seatsPrice(seats: number): Promise<SeatsPrice> {
    const answer = await this.#call(`/billing/seats/price?seats=${seats}`);
    const body: unknown = await answer.json().catch(() => undefined);
    if (answer.status === 409 && record(body) && word(body["error"]) !== undefined) throw new SeatsRefused(body["error"] as string, word(body["message"]));
    if (!answer.ok || !record(body) || !count(body["due"]) || (body["next"] !== undefined && !count(body["next"])) || !count(body["at"])) throw new Error(`/billing/seats/price answered ${answer.status}`);
    return body["next"] === undefined ? { due: body["due"], at: body["at"] } : { due: body["due"], next: body["next"] as number, at: body["at"] };
  }
  async setSeats(seats: number, held: number, at?: number, cover?: Cover): Promise<SeatsSet> {
    const { answer, body } = await this.#raising("/billing/seats", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ seats, held, at }) }, seats, cover);
    if (answer.status === 409 && record(body) && word(body["error"]) !== undefined) throw new SeatsRefused(body["error"] as string, word(body["message"]));
    if (!answer.ok || !record(body) || !count(body["seats"]) || (body["next"] !== undefined && !count(body["next"]))) throw new Error(`/billing/seats answered ${answer.status}`);
    return body["next"] === undefined ? { seats: body["seats"] } : { seats: body["seats"], next: body["next"] as number };
  }
  members(): Promise<Members> { return this.#read("/organization/members", readMembers); }
  membersFile(): string { return "/organization/members.csv"; }
  async csv(path: string): Promise<{ readonly name: string; readonly blob: Blob }> {
    const answer = await this.#call(path);
    if (!answer.ok) { await drop(answer); throw new Error(`${path.split("?")[0]!} answered ${answer.status}`); }
    return { name: /filename="([^"]+)"/.exec(answer.headers.get("content-disposition") ?? "")?.[1] ?? "export.csv", blob: await answer.blob() };
  }
  async invite(emails: readonly string[], role: MemberRole, buy?: SeatsBuy, cover?: Cover): Promise<InviteAnswer> {
    const { answer, body } = await this.#raising("/organization/invitations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(buy === undefined ? { emails, role } : { emails, role, seats: buy.seats, at: buy.at }) }, buy?.seats ?? 0, cover);
    // Paid at the bank, nothing is sent yet: the invitations are asked for alone, with no count to buy.
    if (record(body) && count(body["seats"])) return { ...await this.invite(emails, role), seats: { seats: body["seats"] } };
    if (answer.status === 409 && record(body) && word(body["error"]) !== undefined) throw new SeatsRefused(body["error"] as string, word(body["message"]));
    if (answer.status === 429) throw new InvitationsLimited();
    const list = (key: string): readonly string[] | undefined => (record(body) && Array.isArray(body[key]) && body[key].every((one) => typeof one === "string") ? body[key] as string[] : undefined);
    const [sent, refused, full, known] = [list("sent"), list("refused"), list("full"), list("known")];
    if (!answer.ok || sent === undefined || refused === undefined || full === undefined || known === undefined) throw new Error(`/organization/invitations answered ${answer.status}`);
    const seats = record(body) && record(body["seats"]) && count(body["seats"]["seats"]) ? { seats: body["seats"]["seats"] as number } : undefined;
    return { sent, refused, full, known, ...(seats === undefined ? {} : { seats }) };
  }
  async acceptInvitation(id: string): Promise<"accepted" | "full" | "gone"> {
    if (this.ports.accept === undefined) throw new Error("no identity script");
    return await this.ports.accept(id);
  }
  declineInvitation(id: string): Promise<void> { return this.#write("/invitation/decline", { id }); }
  /** True where the provider sent the address again; refused or past the bound, the old one is already taken off and nothing was sent. */
  async resendInvitation(id: string): Promise<boolean> {
    const answer = await this.#call("/organization/invitations/resend", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
    const body: unknown = await answer.json().catch(() => undefined);
    if (!answer.ok || !record(body) || !Array.isArray(body["sent"])) throw new Error(`/organization/invitations/resend answered ${answer.status}`);
    return body["sent"].length > 0;
  }
  revokeInvitation(id: string): Promise<void> { return this.#write("/organization/invitations/revoke", { id }); }
  removeMember(id: string): Promise<void> { return this.#write("/organization/members", { id }, "DELETE"); }
  transferOwner(id: string): Promise<void> { return this.#write("/organization/owner", { id }, "PUT"); }
  /** The road's 创建账户: the terms agreed to, and whether the person takes the promotional email. */
  acceptTerms(news: boolean): Promise<void> { return this.#write("/account/terms", { news }); }
  /** What the person asked to be called, which the identity provider keeps as their name. */
  /**
   * The session token carries the name from its next minting, and the chat page the road opens next reads the account at its load: a token
   * minted now, once the name is written, is what that read carries, so cx greets the person by it.
   */
  async setName(name: string): Promise<void> {
    await this.#write("/account/name", { name });
    // A vendor that cannot mint leaves the name written: the token carries it from its next renewal.
    const renew = this.ports.renew;
    await asked(renew === undefined ? undefined : () => renew(this.#drawn))?.catch(() => undefined);
  }
  closeGuide(): Promise<void> { return this.#write("/account/guide", {}); }
  devices(): Promise<readonly Device[]> { return this.#read("/account/sessions", readDevices); }
  endDevice(id: string): Promise<void> { return this.#write("/account/sessions/end", { id }); }
  photo(): string | undefined { return this.ports.photo?.(); }
  async setPhoto(file: Blob | null): Promise<void> {
    if (this.ports.setPhoto === undefined) throw new Error("no identity script");
    await this.ports.setPhoto(file);
  }
  watchPhoto(changed: () => void): void { this.ports.watchPhoto?.(changed); }
  /**
   * 开始使用 or 跳过: the survey's answers where any were given, and the computer set up with Essentials; whether it was.
   * A computer held for the account's money or the platform's limit, or one whose setting up failed, is a press that did not go through,
   * as is one that was never answered.
   */
  async startBox(answers?: SurveyAnswers): Promise<boolean> {
    const answer = await this.#call("/account/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(answers === undefined ? {} : { answers }) }).catch(() => undefined);
    if (answer === undefined) return false;
    await drop(answer);
    return answer.ok;
  }
  async #write(path: string, body: Readonly<Record<string, unknown>>, method = "POST"): Promise<void> {
    const answer = await this.#call(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    await drop(answer);
    if (!answer.ok) throw new Error(`${path} answered ${answer.status}`);
  }
  /** A platform without billing has no subscription to read, and none is held. */
  async subscription(): Promise<Subscription> {
    if (!this.#billing) return { status: "none" };
    return this.#read("/billing/subscription", readSubscription);
  }
  /** A platform without billing keeps no card and took no payment. */
  async cards(): Promise<readonly SavedCard[]> { return this.#billing ? this.#read("/billing/cards", readCards) : []; }
  async receiptsTo(): Promise<string | undefined> { return this.#billing ? this.#read("/billing/receipts", (body) => (record(body) ? word(body["email"]) : undefined)) : undefined; }
  async setReceiptsTo(email: string): Promise<string> {
    if (!this.#billing) return offered();
    const answer = await this.#call("/billing/receipts", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
    const read = await answerBody(answer), kept = word(read["email"]);
    if (read["error"] === "email_invalid") throw new AddressRefused("email_invalid");
    if (!answer.ok || kept === undefined) throw new Error(`/billing/receipts answered ${answer.status}`);
    return kept;
  }
  async payments(after?: string): Promise<Payments> {
    if (!this.#billing) return { payments: [], more: false, total: 0 };
    return this.#read(after === undefined ? "/billing/payments" : `/billing/payments?after=${encodeURIComponent(after)}`, readPayments);
  }
  async payIn(ask: CheckoutAsk, way: PayWay): Promise<string> { return this.#secret("/billing/checkout", { ...ask, way }); }
  async saveCard(replace: boolean, pays = false): Promise<string> {
    if (pays) this.#taken = (await this.payments()).total;
    return this.#secret("/billing/card", { replace, ...(pays ? { pay: true } : {}) });
  }
  /** How many payments the account had as the last press set out to pay what is open: a payment is only one the platform lists. */
  #taken = 0;
  async cardPaid(charges: number): Promise<boolean> { return this.#paid(charges, 10); }
  /** Read every two seconds, `times` at most, until `charges` more payments are listed, and then until the platform says how cx stands with them. */
  async #paid(charges: number, times: number): Promise<boolean> {
    const later = (): Promise<void> => new Promise((done) => { setTimeout(done, 2_000); });
    for (let time = 0; time < times; time += 1) {
      if (((await this.payments().catch(() => undefined))?.total ?? 0) >= this.#taken + charges) {
        // The gate hears of the payment a moment after the list has it.
        for (let more = 0; more < 3; more += 1) {
          const me = await this.me().catch(() => undefined), balance = me?.kind === "signed_in" ? me.balance : undefined;
          if (balance?.can_open === true || balance?.stop !== undefined) break;
          await later();
        }
        return true;
      }
      await later();
    }
    return false;
  }
  async payForm(secret: string): Promise<PayForm> {
    const handle = this.#payment();
    if (handle === undefined) throw new Error("payment form unavailable");
    return handle.open(secret);
  }
  #payment(): PaymentHandle | undefined { return (this.ports.payment ?? (() => (globalThis as { readonly cmxPayment?: PaymentHandle }).cmxPayment))(); }
  /**
   * A call that may raise the seats to `seats`: where the bank asks the buyer to confirm the charge, its step opens over the page and, confirmed,
   * the account is read until it holds them, the page covered, and `body` is `{seats}`, the count held. Nothing is asked a second time: however
   * late the page comes back, it changes nothing planned since. Refused, left or closed, the raise is declined and lapses at the provider.
   */
  async #raising(path: string, init: RequestInit, seats: number, cover: Cover | undefined): Promise<{ readonly answer: Response; readonly body: unknown }> {
    const answer = await this.#call(path, init);
    const body: unknown = await answer.json().catch(() => undefined);
    if (answer.status !== 409 || !record(body) || body["error"] !== "confirm") return { answer, body };
    const secret = word(body["secret"]), handle = this.#payment();
    if (secret === undefined || handle === undefined) throw new SeatsRefused("declined");
    const uncover = cover?.();
    try {
      const step = await handle.next(secret);
      if (step.state !== "paid") throw new SeatsRefused("declined", step.state === "refused" ? step.message : undefined);
      // A page that slept past a renewal at fewer seats waits until it is loaded again.
      for (;;) {
        const me = await this.me().catch(() => undefined), held = me?.kind === "signed_in" ? me.organization?.seats?.thisPeriod : undefined;
        if (held !== undefined && held >= seats) return { answer: new Response(), body: { seats: held } };
        await new Promise((done) => setTimeout(done, 2_000));
      }
    } finally { uncover?.(); }
  }
  async returned(session: string): Promise<Returned> {
    const answer = await this.#call(`/billing/return?session=${encodeURIComponent(session)}`);
    const body: unknown = await answer.json().catch(() => undefined);
    if (answer.status === 404 && record(body) && body["error"] === "unknown_session") return { state: "unknown" };
    if (!answer.ok) throw new Error(`/billing/return answered ${answer.status}`);
    return readReturned(body);
  }
  cancelRenewal(): Promise<void> { return this.#move("/billing/cancel", "POST", {}); }
  resumeRenewal(): Promise<void> { return this.#move("/billing/resume", "POST", {}); }
  extraUsage(set: { readonly on?: boolean; readonly limit?: number }): Promise<void> { return this.#move("/billing/extra", "PUT", set); }
  async confirmCharge(): Promise<number | false> {
    this.#taken = (await this.payments()).total;
    const answer = await this.#call("/billing/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const read = await answerBody(answer), secret = word(read["secret"]), sum = read["amount"];
    // Refused by the card outright, or nothing left to confirm: the account read again says which.
    if (answer.status === 409) return false;
    if (!answer.ok || !count(sum) || (secret === undefined && read["paid"] !== true)) throw new Error(word(read["error"]) ?? `/billing/confirm answered ${answer.status}`);
    if (secret !== undefined) {
      const handle = this.#payment();
      if (handle === undefined) throw new Error("payment form unavailable");
      if ((await handle.next(secret)).state !== "paid") return false;
    }
    // The bank's yes is a payment, whenever the platform lists it.
    await this.#paid(1, 30);
    return sum;
  }
  cancelReason(why: Why, more: string | undefined): Promise<void> { return this.#move("/billing/cancel/reason", "POST", more === undefined ? { why } : { why, more }); }
  /** A move of the account's billing: refused here where the platform names none, and with the platform's own word where it refuses. */
  async #move(path: string, method: string, body: object): Promise<void> {
    if (!this.#billing) return offered();
    const answer = await this.#call(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const read = await answerBody(answer);
    if (!answer.ok) throw new Error(word(read["error"]) ?? `${path} answered ${answer.status}`);
  }
  async #secret(path: string, body: object): Promise<string> {
    if (!this.#billing) return offered();
    const answer = await this.#call(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const read = await answerBody(answer);
    const secret = word(read["client_secret"]);
    if (read["error"] === "being_made") throw new BeingMade(String(read["session"]), Number(read["seats"]));
    if (!answer.ok || secret === undefined) throw new Error(word(read["error"]) ?? `${path} answered ${answer.status}`);
    return secret;
  }
  async spending(span: SpanAsk, by: SpendBy = "maker", person?: string): Promise<SpanSpending> {
    const path = `/account/spending?${spanQuery(span)}${by === "model" ? "&by=model" : ""}${person === undefined ? "" : `&person=${encodeURIComponent(person)}`}`;
    const answer = await this.#call(path);
    if (!answer.ok) { await drop(answer); throw new Error(`/account/spending answered ${answer.status}`); }
    const read = readSpanSpending(await answer.json().catch(() => undefined));
    // Its days and clocks are the zone it was asked in: UTC where the browser's was refused.
    return this.#inUtc.has(answer) ? { ...read, zone: "UTC" } : read;
  }
  record(): Promise<readonly RecordEntry[]> { return this.#read("/account/record", readRecord); }
  computerUsage(span: UsageSpan): Promise<Usage> { return this.#read(`/computer/usage?span=${span}`, readUsage); }
  async resize(size: Size): Promise<{ readonly size: Size; readonly hourUnits: number }> {
    const answer = await this.#call("/computer/size", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ cpu_kind: size.kind, cpus: size.cpus, memory_mb: size.memoryMb }) });
    const read = await answerBody(answer);
    const now = sizeOf(read["box_size"]), hourUnits = unitsOf(read["box_hour_units"]);
    if (!answer.ok || now === undefined || hourUnits === undefined) throw new Error(word(read["error"]) ?? `/computer/size answered ${answer.status}`);
    return { size: now, hourUnits };
  }
  async storage(change: { readonly sizeGb: number } | { readonly ceilingGb: number }): Promise<void> {
    const answer = await this.#call("/computer/storage", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify("sizeGb" in change ? { size_gb: change.sizeGb } : { ceiling_gb: change.ceilingGb }) });
    if (!answer.ok) throw new Error(word((await answerBody(answer))["error"]) ?? `/computer/storage answered ${answer.status}`);
  }
  spendingFile(span: SpanAsk, by: SpendBy = "maker", person?: string): string { return `/account/spending.csv?${spanQuery(span)}${by === "model" ? "&by=model" : ""}${person === undefined ? "" : `&person=${encodeURIComponent(person)}`}&tz=${encodeURIComponent((this.ports.zone ?? browserZone)())}`; }
  recordFile(): string { return `/account/record.csv?tz=${encodeURIComponent((this.ports.zone ?? browserZone)())}`; }
}
