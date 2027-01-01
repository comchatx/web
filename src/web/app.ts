import { BoardRefused, Unanswered, ComputerOff, ComputerPending, MONEY_AS, isDefault, isMember, type Unloaded, type Account, type Member, type OrganizationBoard, type Awake, type AccountMoney, type Backend, type Me, type MenuRow, type OpenedFrom, type Models, type Parts, type Provider, type Source, type Spaces, type Subscription, type Size } from "./backend.js";
import { makerOf, PROVIDERS } from "../shared/model-makers.js";
import { formatMoney } from "../shared/money.js";
import type { DoorReason, InvitationLink } from "../shared/door.js";
import { answerTitle, HELPERS_PACKAGE, readCard, type BoardChange, type BoardFileRow, type CardRow } from "../shared/board.js";
import { fileName, isFileKey, tabAddress } from "./board-files.js";
import { BoardHistory, holdsBoard, type BoardPlace } from "./board-history.js";
import { FileNames, type BoardName } from "./paths.js";
import { lineTone } from "./box-state.js";
import { OFFER, balanceLine, cause, closedLine, linked, stoppedSince, unlinked, type BoxLine } from "./box-words.js";
import { extraStep } from "./extra-usage.js";
// cx is a classic script that sets one global; imported here so the bundle carries it (`cx.d.ts`).
import "./cx.js";
import type { CxScene } from "./cx.js";
import { fit, standAt, tabBeside, teach, type Teach } from "./guide-bubble.js";
import { ESSENTIALS_ID } from "../shared/bundles.js";
import { forMember, heldOfPartTwo, KEEPA_ID, loadStep, memberEnd, memberLoad, partTwo, questionFor, SELLER_ID, skipFrom, stepFor, STORE_ID, type At, type Seen, type Step } from "./guide-road.js";
import { giveWay, union, wordsUnder, type Band } from "./guide-band.js";
import { box as placeBox, deskOf, EDGE, GAP, inter, obstacles, placeBeside, placeOutside, type Avoid, type Placed } from "./guide-place.js";
import { fillParts, fillPlace } from "./guide-fill.js";
import { ripple } from "./ripple.js";
import { ACT_WORDS, begins, kindOf, MINUTE_MS, scene, type Act, type Kind, type Said as Word, type Scene, type Stay } from "./cx-scene.js";
import { fill, h, keep, keepAttribute, svg, type Child } from "./dom.js";
import { MODEL_GONE } from "../shared/model-gone.js";
import { SITE_PAGES } from "./site-pages.js";
import { markedRetry } from "./marked.js";
import { readAgain } from "./reconnect.js";
import { chevron, giveBack, hideTipWithin, menu, menuPages, tip, tipWouldStand, toast } from "./forms.js";
import { Waits } from "./waiting.js";
import { accountGroup, firstLetter, inUseName, switchable } from "./account-switch.js";

/** A control named by its `aria-label`, whose drawn tip says that name as it stands when shown (`forms.ts`); it carries no `title`. */
const named = <T extends HTMLElement>(control: T): T => tip(control, () => [control.getAttribute("aria-label") ?? ""]);
import { perFrame, rested } from "./frame.js";
import { pickLine, NO_VIEW, Picks, cardView, droppedName, type Level } from "./model-card.js";
import type { Bundle } from "./catalogue.js";
import { cardOf, connected, holds, href, installed, installsIn, pressable, pressOf, route as catalogueRoute } from "./plugins-model.js";
import { packageNamed, type Plugin } from "./catalogue.js";
import type { CardWords, NoticeHeadings } from "../shared/maker-words.js";
import { HOME, PENDING_AGAIN_MS, PluginsPage } from "./plugins-page.js";
import { FeatureCard, featureDue, keepShown, lastShown, pagesOf, putAway, type FeatureWorld } from "./feature-card.js";
import { FilmFrame, frameKit } from "./film-frame.js";
import { DEFAULT_PACKAGES, defaultSource, isOurs } from "../shared/package-names.js";
import { failedUnder, failureUnder, noteWaited, rowKey, unloadedUnder, type QueueRow } from "./plugins-queue.js";
import { ignoreHeld, twice } from "./press.js";
import { organizationAddress, PAYING_READ_MS, SettingsWindow, sectionOf, underOf, windowAddress, type WindowPorts } from "./settings-window.js";
import { writer, type Writer } from "./settings-words.js";
import { SourcesBar, rowTotal } from "./sources-bar.js";
import { PurchaseNews } from "./purchase-reports.js";
import { SourcesReads } from "./sources-reads.js";
import { contextFill, type ContextFill } from "./context-usage.js";
import { clockTime, dayAndTime, dayName, fullDate, rowTime } from "./days.js";
import { ComputerWindow, type WindowAct, type WindowView } from "./computer-window.js";
import { hourPrice } from "./computer-section.js";
import { nextUp } from "./size-mix.js";
import { BoardColumn, type ShownBoard } from "./board-column.js";
import { fromBoard, readFromBoard, tabNow, unmarked, workOf } from "./board-message.js";
import { BoardDoor } from "./board-door.js";
import type { FrameAsks, Person, Quoted, Who } from "./board-frame.js";
import { CARD_EDGE, CARD_GAP, FaceCard, CX_SIZE } from "./face-card.js";
import { cardFor, PageCard, readCardFacts, type Chosen } from "./page-card.js";
import { saveFile } from "./page-save.js";
import { BoardView, type FileOwner } from "./board-view.js";
import { offOf, type Off } from "./board-off.js";
import { FileUploads, type FileCard, type FileUploadsPorts, type UploadWhy } from "./file-uploads.js";
import { addIcon, MessageRows, sendIcon, stopIcon, type Said } from "./message-rows.js";
import { boardSource, sentWith, unquoted, type Held, type Quote, type QuoteFrom } from "./quote.js";
import { BoxFiles } from "./box-files.js";
import { fileSaid } from "./file-card.js";
import { QuoteBox } from "./quote-box.js";
import { SlashList } from "./slash-list.js";
import { lastThinkingRecord, type Thinking } from "./thinking-level.js";
import { markWords, QuotePick, wordsIn } from "./quote-pick.js";
import { HistoryView } from "./history-view.js";
import { CROSS, icon } from "./spend-chart.js";
import { CX_SAYS, earlier, EMPTY, failureWords, joined, lastSaid, lastSeq, later, stretch, TurnEnds, type Item, type StreamEvent, type StreamState } from "./stream-model.js";
import { GUIDE_LINES, guideLength, guidePieces, type GuideLine } from "./guide-lines.js";
import { isOptionCard } from "../shared/dialog.js";
import { PLUGINS_FORM } from "../shared/option-form.js";
import { StreamView, type Asking, type ChatCardRow, type Say, type Settled } from "./stream-view.js";
import { HELPERS, LineClock, atWork, drawnLine, lineOf, sentOf, stepsUnderWay, type Line } from "./step-line.js";
import { boardCard, stepTime, type BoardCard } from "./chat-model.js";
import { preferredLanguage, sayAround, STRINGS as STRINGS_BY_KEY, text, type Language, type StringKey } from "./strings.js";
import { fitsOneCommand, Visit, type Asked, type Connection, holdId, prompt } from "./visit.js";
import { avatar, inviting, type ReadyPort } from "./account-pages.js";
import { ownModel } from "./usage-page.js";
import { messageBox } from "../shared/message-box.js";

type SignedIn = Extract<Me, { kind: "signed_in" }>;
const LANGUAGE_KEY = "cmx-language";
const SITE_ROWS = [["pricing", "menu.pricing"], ["terms", "menu.terms"], ["privacy", "sw.privacy"], ["usage", "menu.usage"]] as const;
/** Models that name none: the row of a first glance whose own models answer was another life's, until this life's answer comes. */
const NO_MODELS: Models = Object.freeze({ current: undefined, available: Object.freeze([]) });
const SIDEBAR_KEY = "cmx-sidebar";
/** The life the page last showed, kept per origin so a reload or a reopened tab asks the store for it at once (`placeWord`). */
const PLACE_KEY = "cmx-place";
const READY_KEY = "cmx-answer-ready";
/** When cx last said that a new version waits, per account: one value in this browser, so two accounts here never share it, and a second browser
 * says it once more. */
const NEWER_KEY = "cmx-newer-said";
/** cx says it once, and not again for this long (sheet 1). */
const NEWER_AGAIN_MS = 7 * 24 * 60 * 60 * 1000;
/** How long words said for a screen reader alone stay in the page. */
const HEARD_MS = 1500;
/** How often the processor and the memory are read while cx's computer is shown and on: the supplier samples them as often. */
const LOAD_EVERY_MS = 15_000;
/** Narrower than this the sidebar lies over the page and starts closed: tool output, tables and code need the width. */
const WIDE = "(min-width: 56rem)";

type Glance = { readonly sources: readonly Source[]; readonly models: Models; readonly providers: readonly Provider[] | undefined; readonly accounts: readonly Account[]; readonly menu?: readonly MenuRow[] | undefined };
/** cx's size above the composer: the sidebar size of the character spike. */
/** How long cx keeps typing after the person's last keystroke. */
const TYPING_MS = 1200;
/** How long cx says what a person can do nothing about, and for the balance gone under one unit, said once. */
const READY_WORD_MS = 4000;
const ASKED_WORDS = { compact: "cx.compact", close: "cx.off", restart: "sw.restart" } as const satisfies Record<Asked, string>;
const CX_TARGETS = ["computer", "cx"] as const;
/** Each step of the tutorial's first part that has a bubble, by its words' number (sheet 9, W1–W8). */
const ROAD_WORDS: Partial<Record<Step, number>> = { "1.2": 1, "1.3": 2, "1.4": 3, "1.5": 4, "1.6": 5, "1.9": 8, "1.11": 9, "1.13": 10, "1.11′": 10, "2.1": 14, "2.1′": 5, "2.2": 15, "2.3": 16, "2.4": 11, "2.5": 12, "2.6": 13, "2.7": 5 };
/** A step whose press line is another step's words: Amazon SP-API's own + (W14's title and lines) says W11's 「点击 +，安装它」. */
const ROAD_PRESS: Partial<Record<Step, number>> = { "2.1": 11 };
/** The way back to 对话 from the Plugins page that says words at the sidebar's entry: part one's to cx's card, part two's to the last scene. */
const WAY_WORDS: Partial<Record<Step, number>> = { "1.9": 18, "2.8": 19 };
/** What cx says in the conversation as a step begins, before its bubble stands (sheet 9): the opening, the computer on, part two ahead. */
const ROAD_SAYS: Partial<Record<Step, readonly GuideLine[]>> = { "1.2": ["T1n", "T2"], "1.11": ["T6"], "1.13": ["T7"], "1.11′": ["T7"], "2.8": ["T10"] };
/** The status line while the tutorial's answer plays: an answer being written, timed, with no place in the stream to go to. */
/** The tutorial lines sheet 9 has cx write beside: the opening (1.2) and the played answer (1.12). */
const BESIDE: ReadonlySet<GuideLine> = new Set(["T1", "T1n", "T2", "A1", "A2"]);
const PLAYED_LINE = { id: "road:answer", key: "line.answering", values: {}, timed: true, target: undefined, card: undefined } as const;
/** How long a line takes to be written whole, as the prototype writes cx's message, and how often it grows. */
const GROW_MS = 2_200;
const GROW_TICK_MS = 50;
/** cx Core Bundle's + on Discover, by the slot the keyboard is given back to after its press. */
const ESSENTIALS_HREF = "#/plugins/b/comchatx-essentials";
/** The steps that stand in the chat, which the Plugins page leads to; and those whose key is on the Plugins page's Discover. */
const CHAT_STEPS: ReadonlySet<Step> = new Set(["1.9", "1.10", "1.11", "2.8"]);
const HOME_STEPS: ReadonlySet<Step> = new Set(["1.5", "2.1", "2.4", "2.6"]);
/** Which key it is, whichever draw made it: 插件's entry and a page's own way back can have one address. */
const nameOfKey = (key: Element | null): string => (key === null ? "" : key.getAttribute("data-focus") ?? key.getAttribute("data-key") ?? key.getAttribute("data-target") ?? `${key.getAttribute("class") ?? ""} ${key.getAttribute("href") ?? ""}`);
const PART_TWO_HREF = { keepa: `#/plugins/p/${KEEPA_ID}`, seller: `#/plugins/b/${SELLER_ID}`, store: `#/plugins/p/${STORE_ID}` } as const;
type CxTarget = (typeof CX_TARGETS)[number];
/** What the computer's window reads as it opens: 永不 and the idle minutes, the month's figure in units, and the plugins installed. */
/** What the computer's window read at an opening, `opened` the count of that opening. */
/** `rate` is the hourly price of the account answer the window last took its parts from: `units` absent where that answer had none. */
type ComputerRead = { readonly opened?: number; readonly awake?: Awake; readonly month?: number; readonly plugins?: number; readonly parts?: Parts; readonly rate?: { readonly units?: number }; readonly reading?: boolean };
/** The least height the computer's window keeps where the room over the computer is shorter: its body scrolls within it. */
const WINDOW_LEAST = 160;
/** How far left of cx its card stands, as the signed prototype places it. */
const CC_TAIL = 8;
/** The least room, in the line's ems, the status row's words keep beside Back to latest: a little more than "Running a command 8 sec ›". */
const LINE_ROOM_EMS = 15;
/** How long what is open over cx follows it frame by frame after cx is sent somewhere: a hop and the glide after it. */
const FOLLOW_MS = 1500;
/** How far a finger goes down the screen, at the top of the stream, before it is a reach for what came earlier rather than a tap. */
const SWIPE_PX = 12;
/** A field the key is typed into, where an arrow moves the caret and not the stream. */
const typesIn = (target: EventTarget | null): boolean => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
/** Whether the keyboard brought the focus: a pointer's press, or a card that closed, leaves one that says nothing. */
const byKeyboard = (target: Element): boolean => { try { return target.matches(":focus-visible"); } catch { return false; } };
const failedMark = (): SVGElement => svg("svg", { class: "cx-failed-mark", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "2.4", "stroke-linecap": "round" }, svg("path", { d: "M12 6v7M12 17.5v.01" }));
const noSignal = (): SVGElement => svg("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": "1.4", "stroke-linecap": "round" },
  svg("path", { d: "M3 7.2a7 7 0 0 1 10 0M5.2 9.6a4 4 0 0 1 5.6 0" }), svg("circle", { cx: "8", cy: "12", r: "0.9", fill: "currentColor", stroke: "none" }), svg("path", { class: "cx-nosignal-cross", d: "M3 3l10 10" }));

/**
 * One surface and a way in: the stream with its composer is the product, settings is the one page behind it, and the sidebar holds entries
 * and state to glance at — never a form, and never a list of conversations, because there is one stream. The route is the address's
 * fragment, so the pages stay plain files the platform serves from its own origin with no route of its own per page.
 */
/** The room past a screen a far stretch reaches below the place gone to, so the place opens the view with no line of the end showing. */
const FILL_MARGIN = 48;

/** The side a card's picture is drawn at, twice over for a sharp screen. */
const THUMBNAIL_PX = 96;
/**
 * A small copy of an image file for its card, as a `data:` address: the page's policy draws images from itself and `data:` alone, and a
 * copy this size costs little however large the file. None where the browser cannot read the picture.
 */
async function thumbnail(file: File): Promise<string | undefined> {
  if (typeof createImageBitmap !== "function") return undefined;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, THUMBNAIL_PX / Math.min(bitmap.width, bitmap.height));
  const canvas = h("canvas", { width: String(Math.max(1, Math.round(bitmap.width * scale))), height: String(Math.max(1, Math.round(bitmap.height * scale))) });
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/png");
}
/**
 * A step of the tutorial as cx leads it: its bubble's words, the key cx stands by, and what 跳过 does. `within` is the control a key
 * that is only words stands in (the place to fill in, in the message box): the keyboard goes from it to 跳过, and nothing ripples.
 */
export type GuideStep = {
  /** Null where cx stands with no words: a way to where the step's key is, or a wait beside what is being installed. */
  readonly words: Teach | null;
  readonly key: () => Element | null; readonly skipped: () => void; readonly within?: () => Element | null;
  /** The key cannot be pressed yet: cx stands by it, its arm at rest, and nothing ripples. */
  readonly rest?: boolean;
  /** The card floating over the page that holds the key: cx and its bubble stand outside it, at its side. */
  readonly card?: () => Element | null;
  /** cx is at its desk and says there what it says with no step standing (a start that failed). */
  readonly own?: boolean;
};
/**
 * How a step stands on what the page shows. `step`: its bubble at its key. `lean`: its bubble without the press line,
 * while the key cannot be pressed yet. `way`: no words; cx leads to the press that goes to where the key is. `wait`: no words; cx stands
 * by what is being installed. `again`: a start that failed: cx, at its desk, says so as it does with no step standing, and points at its
 * computer, whose window holds 重试. `unseen`: nothing. `saying`: cx writes the step's lines in the conversation first.
 */
type Stand = "step" | "lean" | "way" | "back" | "wait" | "again" | "unseen" | "saying";
/** Where the pages send an account without a computer: the road, unless 跳过 on it left its word for this page load. */
/** The road from the chat page: to its next step, the link's answer going with the move since `/me` gave it once and the road's own read no longer carries it; or to its plans page, `from` the address it comes back to. `welcomed`: a welcome stands over the page as it opens, until it answers. */
export type RoadTurn = { readonly skipped: boolean; readonly amazon?: string | undefined; go(checkout?: string, link?: InvitationLink): void; plans?(from: string): void; readonly welcomed?: Promise<void> };

/**
 * What a refusal of pi's says, as one line of at most `PI_WORDS` characters: pi's words are drawn as pi wrote them, in English — except
 * that a package's command that threw hands pi its own message, which can be in any language and is still marked English.
 */
const PI_WORDS = 160;
export const piWords = (words: string | undefined): string | undefined => {
  const line = words?.replace(/\s+/g, " ").trim();
  if (line === undefined || line === "") return undefined;
  return line.length <= PI_WORDS ? line : `${line.slice(0, PI_WORDS - 1).trimEnd()}…`;
};

/** The plugin pi would not start for, drawn once the list that names it is read again; `off` from its key's press until pi's next word. */
type Broken = { readonly at: Unloaded; plugin?: Plugin | undefined; read: boolean; off: boolean };
/** A card the chat holds: its row as last read, the file's time it was read at, whether it was read, and how often a write told it since. */
/** A page's answer or a card naming the organization's board carries its tab so: a tab's name holds no "/", so none is misread. */
const ORGANIZATION_TAB = "@org/";
/** How long after a held answer's time the account is read: its window has taken it by then. */
const HELD_READ_MS = 700;
/** The prefix the organization's board keeps its browser-stored state under, apart from the member's own board. */
const ORGANIZATION_STORE = "org:";
/** Where the browser keeps the board the column showed last. */
const SHOWN_BOARD = "cmx-board-shown";
type HeldCard = { row: CardRow | undefined; text?: string | undefined; modified?: number | undefined; state: "new" | "read" | "failed"; told: number };

/** Where the ids of the messages a tab sent wait for its reload: an entry for each person, account and organisation they were sent in. */
const SENT_KEY = "cmx-sent";
/** Where a deleted organization's name waits for the person's own page, across the switch's load. */
const GONE_KEY = "cmx-organization-deleted";
/** Where the name of an organization its owner deleted waits for a member's own page, across the switch's load. */
const ENDED_KEY = "cmx-organization-ended";
/** The words in the message box not yet sent, kept in this tab across a reload and an ended sign-in: an entry for each person, account and organisation they were written in. */
export const DRAFT_KEY = "cmx-draft";

/** The whole board in a window of its own: `#/board`, or `#/board/<address>` for the tab it opens on (`tabAddress`) or the file, `<tab>/<file>`. */
const BOARD_WINDOW = "#/board";
const BOARD_WINDOW_NAME = "cmx-board";
/** The tab a window of the board is asked to open on, `""` for none; undefined where the address is no board's window. */
export function boardWindowKey(hash: string): string | undefined {
  if (hash === BOARD_WINDOW) return "";
  if (!hash.startsWith(`${BOARD_WINDOW}/`)) return undefined;
  try { return decodeURIComponent(hash.slice(BOARD_WINDOW.length + 1)); } catch { return ""; }
}

/** How long a page hidden asks its stream again when shown: a sleep or a network that changed meanwhile can leave it silent. */
const AWAY_MS = 60_000;

/** An answer a page had held: the platform's id for it, its tab as a message names it, its card, until when, and since when this page knows it. */
type HeldAnswer = { readonly id: string; readonly tab: string; readonly card: string; readonly words: string; readonly until: number; readonly since: number };

export class App {
  language: Language;
  readonly #visit: Visit;
  #me: Me | undefined;
  /** The account's money as `/account/money` said at the last read of the account, and a lapsed account's membership as the provider holds it. */
  #money: AccountMoney | undefined;
  #subscription: Subscription | undefined;
  /** The account is offered the invitation sheet, as its last read said: a member, or a lapsed account with a friend's reward to come. */
  #inviting = false;
  /** Browser notifications when an answer is ready, the person's choice kept by this browser. */
  readonly #ready: ReadyPort = {
    on: () => { try { return localStorage.getItem(READY_KEY) === "on"; } catch { return false; } },
    set: (on) => { try { if (on) localStorage.setItem(READY_KEY, "on"); else localStorage.removeItem(READY_KEY); } catch { /* the choice is not kept */ } },
    permission: () => (typeof Notification === "undefined" ? "unsupported" : Notification.permission),
    ask: () => Notification.requestPermission(),
  };
  readonly #turnEnds = new TurnEnds();
  #glance: Glance | undefined;
  /** Each card's words as the catalogue's makers' packages give them, by which the model card and the stream name a maker; none until it answers. */
  #makers: CardWords = {};
  #headings: NoticeHeadings = new Map();
  /** pi's last word of its level and the levels its model takes, as the models answer brought them, with pi's last record of a level the page had then, which a later record is drawn over. */
  #thinkingWord: { readonly level: string; readonly levels: readonly string[]; readonly seen: string | undefined } | undefined;
  /** pi refused the person's last press of a level: said under the level, awake, until the next press. */
  #thinkingKept = false;
  /** Each wake of the box and each life it begins: a models answer asked before the latest is another pi's, and is dropped. */
  #lives = 0;
  /** The newest models answer taken, with the wake or life it answers for: a first glance read across a later one draws it. */
  #modelsTaken: { readonly lives: number; readonly models: Models } | undefined;
  #accountAsked = 0;
  #accountTaken = 0;
  /** The account this page was drawn for: what it holds is theirs. */
  #person: string | undefined;
  /** Their address: two members of one organisation act as one account. */
  #address: string | undefined;
  /**
   * The files the board lists, by tab, once read, none for a tab whose list has not yet answered; and the read out for them, read again at
   * its end where the board changed meanwhile.
   */
  #namesBy: ReadonlyMap<string, readonly BoardName[] | undefined> | undefined;
  #names = new FileNames([]);
  #namesReading: { again: boolean; done?: Promise<void> } | undefined;
  /** What words that name files wait for: the newest reading of the names, or the end of the two seconds that the readings still out have between them. */
  #namesWait: Promise<void> = Promise.resolve();
  #namesLeft: Promise<void> | undefined;
  #namesTabs = "";
  /** The platform said the page was asked with a session: its frame is drawn before the account answers. */
  readonly #presumed: boolean;
  /** The first place the view held when the page last looked whether the person is at the top. */
  #fromSeen: number | undefined;
  // A pick pi took or holds is read again from pi, where the model in use lives; one whose outcome is unknown reads the account first,
  // which says whether the computer is on, and then pi.
  readonly #picks = new Picks((pick) => this.backend.pick(pick), (_pick, known) => { void (known ? this.#readModels() : this.#visit.look()); });
  #sidebarOpen: boolean;
  /** The corner's button and the account menu it opens, the set's menu (`forms.ts`): one each for the page's life, so a redraw keeps them. */
  readonly #accountButton = tip(h("button", { type: "button", class: "account-button" }), () => (this.#menuOpen ? [] : [this.#accountWho]));
  readonly #accountList = h("div", { class: "f-menu account-menu", role: "menu" });
  readonly #accountMenu = menu(this.#accountButton, this.#accountList, { order: ["above", "below"] });
  /** Who the corner names in full, the email where there is one: the button's tip. */
  #accountWho = "";
  /** The accounts this sign-in holds, as the provider last said: a person in an organisation switches between them in the corner's menu. */
  #spaces: Spaces | undefined;
  /** Names given in this page load to the organisations the identity SDK lists, which keeps the name it read until the page loads again. */
  readonly #renamed = new Map<string, string>();
  /** These pages were started by a switch of account: the keyboard goes back to the corner once it is drawn. */
  #switched: boolean;
  /** What the menu's rows were drawn from: rows are drawn again only when it changes, so the keyboard's row stays under a redraw. */
  #accountRows = "";
  get #menuOpen(): boolean { return !this.#accountList.hidden; }
  #leaveFailed = false;
  readonly #leaving = new Waits(() => this.#accountList);
  #unsent = false;
  /** Nobody answered the message given back, so the page cannot say it was not sent: the line says it cannot connect. */
  #unanswered = false;
  /** A message whose answer was lost, by its id, and the box as it came back alone: cx may have it, which its record says. Let go at any change of the box. */
  #lost: { readonly id: string; readonly box: string } | undefined;
  /**
   * pi's own words for the message it refused, drawn after the line that says it was not sent, at most a line's worth; or the box's word
   * that the chosen model is gone, which the page says in its own words.
   */
  #unsentWhy: string | typeof MODEL_GONE | undefined;
  /** A stretch of the conversation read from a far place, drawn in place of the live view while the reader is there. */
  #away: { readonly state: StreamState; readonly later: boolean } | undefined;
  /** The place a jump waits on, while its stretch is read. */
  #jumping: string | undefined;
  /** The place a jump could not read: said where its stretch would be, with a way to ask again. */
  #jumpFailed: string | undefined;
  /** Where the page itself last scrolled the conversation to: a scroll event that finds it there is the page's, not the reader's. */
  #pageTop: number | undefined;
  /** The place the reader went to from History, until they are back at the latest message. */
  #reading: string | undefined;
  /** Whether History last drew its entry to the chat as current: a change from it draws History again. */
  #currentDrawn = false;
  /** Which read of the far stretch is on its way: what follows it, or what comes before it. */
  #awayReading: "later" | "earlier" | undefined;
  /** The part of the far stretch that every try failed to read: only its key asks for it again. */
  #awayFailed: "later" | "earlier" | undefined;
  /** Each jump's turn: an answer for a jump since replaced, or left for the latest, is dropped. */
  #jumps = 0;
  readonly #wide = window.matchMedia(WIDE);
  readonly #say: Say = (key, values) => text(this.language, key, values);
  readonly #sidebar = h("aside", { class: "sidebar", "data-zone": "pane" });
  readonly #backdrop = h("div", { class: "backdrop", onclick: () => this.#setSidebar(false) });
  // The key that opened or closed the sidebar is drawn no more: the focus goes to the one that undoes it, never to the page's body.
  readonly #opener = named(h("button", { type: "button", class: "sidebar-open", onclick: () => { this.#setSidebar(true); if (this.#wide.matches) giveBack(this.#closer); } }, "☰"));
  /** The sidebar's close, one for the page's life: a redraw of the sidebar keeps it, and the tip it shows. */
  readonly #closer = named(h("button", { type: "button", class: "sidebar-close", onclick: () => { this.#setSidebar(false); giveBack(this.#opener); } }, "‹"));
  readonly #history: HistoryView;
  /** Back to the latest message, under the conversation's view while it shows, in room of its own so it never lies over the words. */
  readonly #toLatest = h("button", { type: "button", class: "to-latest", onclick: () => { this.#backToLatest(); } });
  readonly #latestSlot = h("div", { class: "latest-slot" }, this.#toLatest);
  readonly #foot = h("div", { class: "sidebar-foot" });
  readonly #main = h("main", {});
  /** The chat's top: the sidebar's opener while the sidebar is closed, and the column's page icons at its right end while the board shows. */
  /**
   * On the Plugins pages while cx's computer starts, the chat's line for the start (`.step-line`: the dot, the words, the time) with the
   * computer card's sentence, where nothing scrolls (#placePower). A screen reader hears the sentence once, from the unseen status in the
   * top row; the line itself is hidden from it.
   */
  readonly #powerWords = h("span", { class: "step-words f-working" });
  readonly #powerTime = h("span", { class: "step-time" });
  readonly #powerLine = h("span", { class: "step-line pl-power", hidden: true, "aria-hidden": "true" }, h("span", { class: "dot" }), this.#powerWords, this.#powerTime);
  readonly #powerSaid = h("p", { class: "unseen pl-power-said", role: "status" });
  #powerTicker: ReturnType<typeof setInterval> | undefined;
  /** The computer's state the board's place was last drawn for, none while the board is read. */
  #boardOff: Off | undefined;
  readonly #chatTop = h("div", { class: "page-top" }, this.#opener, this.#powerLine, this.#powerSaid);
  readonly #page = h("div", { class: "page" }, this.#chatTop, this.#main);
  // The column shows one of two boards: the person's own, or their organization's, which every member reads and changes alike.
  readonly #ownBoard: BoardView;
  readonly #orgBoard: BoardView | undefined;
  #showing: ShownBoard = "own";
  get #board(): BoardView { return this.#showing === "organization" && this.#orgBoard !== undefined ? this.#orgBoard : this.#ownBoard; }
  /** The organization's board's cards the chat names, as last read. */
  readonly #orgRows = new Map<string, { row: CardRow | undefined }>();
  /** The organization's members as last read, for whom a page names. */
  #people: readonly Member[] | undefined;
  #peopleOf: string | undefined;
  /** The board's names the stream was last drawn with. */
  #namesDrawn: ReadonlyMap<string, unknown> | undefined;
  readonly #column: BoardColumn;
  /** The page is the whole board in a window of its own (`#/board`), opened by 在新窗口中打开. */
  readonly #boardWindowed = boardWindowKey(location.hash) !== undefined;
  /** The tab the window was asked to show, shown once the board is read for the account. */
  #windowShows = holdsBoard(history.state) ? undefined : boardWindowKey(location.hash) || undefined;
  /** The tab the window's address asked for, until the window shows it or the seller chooses another: the address names it meanwhile. */
  #windowAsked = this.#windowShows === undefined ? undefined : tabAddress(this.#windowShows);
  /** The tab that address led to, or left the window on. */
  #windowStands: string | undefined;
  /** The window goes where its address says: nothing drawn on the way is a step of the seller's. */
  #addressing = false;
  /** The board cards the chat draws rows for, as last read: `fresh` until the board's files change, or a page writes the card. */
  /** The chat's board cards by tab, then by file: each as last read, at the file's time its tab's list gave, and how often it was told since. */
  readonly #cardRows = new Map<string, Map<string, HeldCard>>();
  /** The tabs whose cards are being read, and those told to read again once that read is done. */
  readonly #cardTabs = new Map<string, { again: boolean }>();
  /** The door a page asks through for its board to be shown. */
  readonly #door = new BoardDoor();
  /** Whether the column is being opened by a page's ask, not by the seller. */
  #doorOpening = false;
  /** Whether cx was at work when the visit last changed. */
  #wasRunning = false;
  /**
   * cx at its computer above the composer at its left edge. Each of the two is a target that opens the one card: a line saying what
   * that one is doing now and, under a rule, what can be done now. What cx says is in its bubble, and a hover's label is the card's title.
   */
  readonly #cxSlot = h("span", { class: "cx-slot" });
  /** cx's word, and the status a screen reader hears: always in the tree, so a word written into it is spoken; with nothing to show it is out of sight. */
  readonly #cxBubble = h("span", { class: "cx-bubble quiet", role: "status" });
  readonly #cxTip = h("div", { class: "cx-tip", hidden: true });
  readonly #cxMark = h("span", { class: "cx-nosignal", "aria-hidden": "true", hidden: true }, noSignal());
  /** A choice of 自动关机 that was not saved, heard of after its window was shut. */
  #unsaved = false;
  #undone: "failed" | "awake" | "close" | "restart" | undefined;
  readonly #cxPlace = h("div", { class: "cx-place" }, this.#cxSlot, this.#cxBubble, this.#cxMark, this.#cxTip);
  readonly #cx = CxCharacter.mount(this.#cxSlot, { size: CX_SIZE, state: "sleeping", scene: true });
  /** The window of cx's computer, which a press on the computer opens, and what it reads as it opens. */
  readonly #computer: ComputerWindow;
  #computerRead: ComputerRead = {};
  /** 「cx 的电脑」 is shown in Settings. */
  #sectionWatched = false;
  #loadTimer: ReturnType<typeof setTimeout> | undefined;
  #computerAsk = 0;
  #awakeSet = 0;
  /** A restart asked from the window that has not ended: the window says the computer is restarting. */
  #restarting = false;
  /** A switch-off asked from the window, 关机 or 停止并关机: its key turns until the computer is no longer on, or the close was not taken. */
  #shutting = false;
  /** The sources bought from most recently, under the sidebar's Plugins entry, and the receipt a purchase sends from its row to cx. */
  readonly #bar = new SourcesBar({
    say: (key, values) => this.#say(key, values),
    motion: CxCharacter.MOTION,
    money: (units) => (this.#me?.kind === "signed_in" ? formatMoney(units, this.#me.money, MONEY_AS) : ""),
    total: (units) => (this.#me?.kind === "signed_in" ? rowTotal((key, values) => this.#say(key, values), this.#me.money, MONEY_AS)(units) : ""),
    // A row opens what it counts: the month's spending in Settings.
    href: () => "#/settings/usage",
    name: (source) => this.#catalogue.nameFor("source", source),
    scene: () => this.#cx.scene!,
    reduced: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    changed: () => this.#drawCx(),
  });
  /** The reads of `/sources`, a refresh's and the rows' after a `cx raw` call ends, each answer applied as it comes. */
  readonly #sourcesReads = new SourcesReads(() => this.backend.sources(), (sources) => {
    if (this.#glance !== undefined) this.#glance = { ...this.#glance, sources };
    this.#bar.sources(sources);
    this.#tellPages();
  });
  /** The account's reads at a turn's end; `#readAccount` draws the newest answer taken. */
  readonly #accountReads = new SourcesReads(async () => {
    const me = await this.#readAccount();
    if (me === undefined) throw new Error("no account");
    return me;
  }, () => this.draw());
  readonly #news = new PurchaseNews({
    sources: () => void this.#sourcesReads.refresh(),
    account: () => void this.#accountReads.refresh(),
    held: () => this.#windowed,
  });
  #scene: Scene | undefined;
  /** The target whose card is open, and the one whose label shows. */
  #opened: CxTarget | undefined;
  #tipped: CxTarget | undefined;
  /** The actions the card holds as drawn: they are the same elements until they change, so the focus on one outlasts a change of words. */
  #offered: string | undefined;
  /** What cx is saying, how it goes, and when a word that goes by itself does. */
  #said: { readonly key: StringKey; readonly stays: Stay; readonly until: number } | undefined;
  #teaching: { readonly step: GuideStep; readonly end: () => void } | undefined;
  /** The tutorial's first part on this page (guide-road.ts): its step, and whether cx Core Bundle's step is done: held at the start, installed since, or passed by 跳过. */
  #roadAt: At;
  #roadSome: boolean | undefined;
  #roadAsked = false;
  /** A member's road waits for the organisation's plugins and store as the Plugins page reads them: its last scene is theirs only where a question is true of them. */
  #memberRead = false;
  /** A member's list read again from cx's computer, once it is on, for the last scene's T10. */
  #relisted = false;
  #roadSoon = false;
  /** The steps whose lines cx has said; the played answer's start while it plays (1.12); a 1.11′ that waits for the seller's own turn. */
  readonly #roadSaid = new Set<Step>();
  /** A member's greeting is said: their road opens with it wherever its first step stands. */
  #greeted = false;
  #played = false;
  #roadHeld = false;
  /** The tutorial's end is written, or on its way (`#endRoad`). */
  #roadEnded = false;
  /** 1.11 stands with the tutorial's first question offered in the box (`#firstQuestion`). */
  #firstOffered = false;
  /** The tutorial line cx stands beside while it writes it (`BESIDE`). */
  #writing: string | undefined;
  /** The road's read after each press, while it leads; taken off the page when the road ends or is closed. */
  readonly #roadPressed = (): void => { setTimeout(() => { if (this.#road?.includes(".") === true) this.#followRoad(); }); };
  /** At 2.7 the road is read again as the store's fields are typed in. */
  readonly #roadTyped = (event: Event): void => { if (this.#road === "2.3" && event.target instanceof HTMLInputElement && event.target.classList.contains("pl-store-field")) this.#followRoad(); };
  #keyless = false;
  /** The last scene stood while cx's computer installed: 「一切就绪」 (T10) is said once the installs end, unless the question went first. */
  #t10AtEnd = false;
  /**
   * The question sent at the last scene, until cx's computer has it, when the tutorial closes for the account (#roadWent). Taken back
   * with ✕ before then, it is the seller's again and the last scene stands as before the send (#roadBack).
   */
  #roadSent: { readonly message: string; readonly key?: string } | undefined;
  /** How the step stands as last drawn; a 跳过 on the Plugins page that leads to the chat, until the seller is there. */
  #stood: Stand | undefined;
  #skippedAway = false;
  /** The first question was sent during the start: its answer plays once the computer is on. */
  #answerHeld = false;
  /** 跳过 at the store's steps: part two goes on without connecting the store. */
  #storeLater = false;
  /** 跳过 at Keepa API's or Amazon Seller Bundle's steps: part two goes on to the store's 设置. */
  #restLater = false;
  /** Where cx and its bubble stand beside a step's key, and where the key was then. */
  #stands: { readonly step: GuideStep; readonly placed: Placed; readonly home: Element; readonly key: DOMRect } | null = null;
  /** Which key cx was last placed by: a draw makes the same key anew, another view or the drawer has another one. */
  #standsBy = "";
  readonly #besideSoon = perFrame((then) => requestAnimationFrame(then), () => this.#keepBeside());
  /** How much higher the computer's window stands over the computer, for cx and its bubble under it. */
  #windowBand = 0;
  /**
   * The last scene (2.8): the question the page put in the message box in this visit and its place to fill in, as placed; and where cx
   * stands, by the place while it is still in the box, at 发送 once it is typed over, nowhere off the chat or while cx's line is written.
   */
  #placed: { readonly words: string; readonly fill: string } | undefined;
  #lastAt: "fill" | "send" | "none" | "saying" | undefined;
  readonly #fill = fillParts();
  #fillBox = "";
  /** The words kept for whoever writes here were looked for: once, at the first account that names them. */
  #draftSought = false;
  /** The messages refused as the sign-in ended, kept with the draft: they come back to the box, and nothing sends them but the person. */
  readonly #refused = new Set<string>();
  /** The board's tab, and the card, whose page's send put words in the box that could not go then: the box's send names them, until the box is emptied or another draft replaces them. */
  #drafted: { readonly tab: string; readonly card?: string } | undefined;
  /** The answers pages had held that have not gone to cx: each by its board's tab and its card, the platform's id for it, until when, and since when this page knows it. */
  #held: readonly HeldAnswer[] = [];
  /** Those taken back here: an account read asked for before that may still name them. */
  readonly #takenBack = new Set<string>();
  /** The cards whose answer the platform was asked to hold: a second page's ask for one is refused. With an id, no answer came, and the next account read frees it. */
  readonly #holding = new Map<string, string | undefined>();
  #heldTimer: ReturnType<typeof setTimeout> | undefined;
  readonly #keyWatch = new MutationObserver(() => this.#roadLater());
  /** The history's list, drawn again as it is read, while a bubble stands at 对话, its last row: the bubble goes with it, as cx does. */
  readonly #entryWatch = new MutationObserver(() => this.#besideSoon());
  readonly #ripple = ripple(document);
  #typing: ReturnType<typeof setTimeout> | undefined;
  #wasOut = false;
  #following = 0;
  #cxTimer: ReturnType<typeof setTimeout> | undefined;
  /** When the armed redraw falls due, and what the bubble last said: a draw that changes neither leaves them, so a stream delta rewrites no live region. */
  #cxDue: number | undefined;
  #bubbleSaid: string | undefined;
  /** That a new version waits is being said in this page, and the seller has answered it: pressed it, typed, opened a card or restarted. */
  #newerSaying = false;
  #newerHushed = false;
  /** 永不 as the account holds it was asked of the platform for the new version's word, before any opening of the window read it. */
  /** cx placed beside the last line once per frame, however many deltas, scrolls and resizes ask for it within one. */
  readonly #placeSoon = perFrame((then) => requestAnimationFrame(then), () => this.#placeCx());
  readonly #statusText = h("span", { class: "status-text", role: "status" });
  // The line beside cx's desk while cx works: a way to the step's card while it names one, words alone while it names none. The time and
  // › are the eye's: the card says the time, and a ticking second would read the line out again.
  readonly #lineWords = h("span", { class: "step-words" });
  readonly #lineTime = h("span", { class: "step-time", "aria-hidden": "true" });
  readonly #lineGo = h("span", { class: "step-go", "aria-hidden": "true" });
  readonly #lineDot = h("span", { class: "dot", "aria-hidden": "true" });
  readonly #lineButton = h("button", { type: "button", class: "step-line", hidden: true, onclick: () => this.#toStep() });
  readonly #lineText = h("span", { class: "step-line", hidden: true });
  readonly #lineClock = new LineClock();
  #lineNow: { readonly line: Line; readonly since: number } | undefined;
  #lineTicker: ReturnType<typeof setInterval> | undefined;
  /** Whether the line was last drawn for a computer that starts, and whether a start was drawn whose end the list has not been read at. */
  #lineStarting = false;
  #startSeen = false;
  /** The installs and updates each message the platform held waited behind, by when it was said; and those of them seen failed (4A). */
  readonly #waitedBehind = new Map<string, Set<string>>();
  readonly #seenFailed = new Set<string>();
  /** The rows whose 重试 under a message was pressed and has not been answered: each turns where its 重试 stood. */
  readonly #retrying = new Set<string>();
  /** What the bank's step has just paid of what cx waited on, and whether cx may go on: the line's words until the next message. */
  #paid: { readonly units: number; readonly goesOn: boolean } | undefined;
  /** The message box was shut for the money and takes messages again: what the last answer ended on is past, until the next message. */
  #reopened = false;
  /** Why the message box takes no message, first on the line beside cx in the box's ink; the box below it stays one to write in. */
  readonly #closed = h("p", { class: "status-reason", hidden: true });
  readonly #statusWords = h("div", { class: "status-words" }, this.#closed, this.#statusText, this.#lineButton, this.#lineText);
  readonly #status = h("div", { class: "status" }, this.#cxPlace, this.#statusWords);
  readonly #draft = h("textarea", { rows: "2" });
  /** The one control at the message box's edge. It is one element for as long as the page lives, so the focus on it outlasts every drawing. */
  readonly #control = named(h("button", { type: "button", class: "control", onclick: (event) => this.#press(event) }));
  readonly #dayWords = (): { readonly today: string; readonly yesterday: string } => ({ today: this.#say("stream.today"), yesterday: this.#say("stream.yesterday") });
  readonly #quoteBox = new QuoteBox({
    say: this.#say, draft: this.#draft,
    when: (time) => dayAndTime(time, Date.now(), this.language, this.#dayWords()),
    changed: () => { this.#streamView.resized(); this.#placeSoon(); this.#drawControl(); },
    files: { cards: () => this.#uploads.cards, remove: (id) => this.#uploads.remove(id), retry: (id) => this.#uploads.retry(id) },
  });
  /**
   * The / list: pi's `get_commands` while cx's computer runs, and while it sleeps the Plugins page's list, so typing / wakes nothing. A
   * skill shows the words a seller reads for it on Plugins, found by the package pi names as its source; a command the catalogue has no
   * words for shows pi's own, which are English.
   */
  readonly #slash = new SlashList({
    say: this.#say, draft: this.#draft,
    awake: () => this.#visit.awake,
    // The package list is read beside it, so a skill's words are found for a record that names its package and not its source.
    commands: async () => (await Promise.all([this.backend.command({ type: "get_commands" }), this.#catalogue.readPackages().catch(() => undefined)]))[0],
    line: ({ name, description, source }) => {
      const skill = /^skill:(.+)$/.exec(name)?.[1];
      const words = skill === undefined || source === undefined ? undefined : this.#catalogue.skillWords(source, skill)?.[this.language];
      return words !== undefined ? { name, about: words } : description !== undefined ? { name, about: description, lang: "en" } : { name };
    },
    picked: () => this.#drawControl(),
  });
  /** Whether cx's computer ran when the / list was last drawn: a change asks an open list again. */
  #slashAwake = false;
  /** The files in the message box, each going up to the top of the seller's files as it is added. */
  readonly #filePorts = {
    command: (command) => this.backend.command(command),
    wake: () => this.#visit.wake(),
    // Stopped by more than the balance, the line beside cx says why, and the file only that it did not go up.
    why: () => { const why = this.#offWhy(); return why === "cx.say.balance" && this.#shortLine() !== undefined ? undefined : why; },
    found: () => this.#visit.found,
    notThere: (found) => this.#visit.notThere(found),
    tell: (cards) => this.#tellFiles(cards),
    picture: (file) => thumbnail(file),
  } satisfies Omit<FileUploadsPorts, "changed">;
  readonly #uploads = new FileUploads({ ...this.#filePorts, changed: () => { this.#quoteBox.draw(); this.#streamView.resized(); this.#placeSoon(); this.#drawControl(); } });
  /** The files in the boxes the board's pages ask for. */
  readonly #boxFiles = new BoxFiles({ ...this.#filePorts, say: this.#say, pasted: (file) => this.#pastedName(file) });
  /** The message box: its keys, and the files chosen with its picker or pasted into it. */
  readonly #box = messageBox(document, {
    field: this.#draft, send: () => this.#send(), before: (event) => this.#slash.key(event),
    files: {
      take: (files, pasted) => { this.#uploads.add(files as readonly File[], pasted ? (file) => this.#pastedName(file) : undefined); this.#filesAdded(); },
      words: (event) => this.#longPaste(event as ClipboardEvent),
    },
  });
  readonly #picker = this.#box.picker as unknown as HTMLInputElement;
  /** + at the box's lower left: a press opens the system's file picker. */
  readonly #add = named(h("button", { type: "button", class: "add f-icon", onclick: () => this.#picker.click() }, addIcon()));
  /** Over the box while files are dragged over the conversation. */
  readonly #dropSaid = h("p", { class: "drop-said", hidden: true });
  #dragging = 0;
  /** Words for a screen reader alone: what a control did, said once. */
  readonly #announce = h("span", { class: "unseen", role: "status" });
  /** The closed box's sentence as last drawn, empty for an open box; unset until an account is first drawn. */
  #closedSaid: StringKey | "" | undefined;
  readonly #farQuoted = new Map<string, Promise<Extract<Item, { kind: "user" | "assistant" }> | undefined>>();
  readonly #rows = new MessageRows({
    say: this.#say, clock: (time) => rowTime(time, Date.now(), this.language, this.#dayWords()), fullDate: (time) => fullDate(time, this.language),
    said: (quote) => this.#saidBy(this.#itemAt(quote.at)),
    saidFar: async (quote) => this.#saidBy(await this.#quotedFar(quote.at)),
    grew: () => this.#streamView.resized(),
    quote: (quote) => this.#quoteBox.add(quote),
    jump: (quote) => { if (quote.from !== undefined) this.#toQuoted(quote.from); else void this.#jumpToQuote(quote); },
    copy: (words) => navigator.clipboard?.writeText(words).then(() => true, () => false) ?? Promise.resolve(false),
    cancel: (key) => { void this.#visit.withdraw(key); },
    // The control goes with pi's record of the message, so the focus moves now to where the next thing is written.
    sendNow: () => { this.#toBox(); void this.#visit.stop("now"); },
    announce: (words) => { this.#announce.textContent = words; },
    later: (ms, then) => { setTimeout(then, ms); },
  });
  readonly #composer = h("form", { class: "composer", "data-zone": "" }, this.#slash.element, this.#quoteBox.element, this.#draft, this.#dropSaid, h("div", { class: "composer-row" }, this.#add, this.#picker, this.#control));
  // A refused pick is said here, under the line it corrects, whatever the status line says.
  readonly #pickSaid = h("p", { class: "pick-said", role: "status" });
  readonly #thinkingSaid = h("p", { class: "pick-said", role: "status" });
  /** Levels chosen and not yet answered: the ring stands beside the level while any is out. */
  #levelsOut = 0;
  readonly #aiNote = h("p", { class: "cc-note" });
  /**
   * cx's card: what cx is doing, and what a seller sets about cx, in one place. A press on cx opens it, with cx's face and a tail; its
   * title is cx's state and, while cx works, Stop stands beside it. Its rows, from what cx is doing now to what is set once: how full
   * the context is, with Summarise while cx is at rest, while the computer is on; the model, as the control that opens the model card;
   * the thinking level, where the model takes more than one; what the computer answered a pick under the row it was made in; and at the
   * foot, quiet, the note that cx is an AI. Nothing of it stands under the message box.
   */
  readonly #ccTitle = h("p", { class: "cc-title", id: "cc-title", role: "status" });
  readonly #ccHeadActs = h("span", { class: "cc-acts" });
  readonly #ccContextActs = h("span", { class: "cc-acts" });
  readonly #ccCard = h("div", { class: "cc-card", "data-zone": "", id: "cc-card", role: "dialog", tabindex: "-1", "aria-labelledby": "cc-title", hidden: true });
  readonly #cc = new FaceCard({
    say: this.#say, element: this.#ccCard, title: this.#ccTitle,
    choose: (provider, modelId, follow) => this.#choose(provider, modelId, follow),
    // A press goes to the account's list for the box, as a pick does, and the button says the level drawn.
    pick: (level) => this.#chooseThinking(level),
    add: () => { location.hash = "#/plugins/discover/shelf/models"; },
    own: { acts: this.#ccHeadActs, contextActs: this.#ccContextActs, modelSaid: this.#pickSaid, levelSaid: this.#thinkingSaid, note: this.#aiNote },
  });
  /** The card a page of the board asked for, the last one opened: open until it is put away. */
  #pageCard: PageCard | undefined;
  /** The head's acts drawn since cx's card opened: one with nothing more to do stays where it stood, greyed, until the card closes, so nothing under the hand moves. */
  #ccHeld: readonly Act[] = [];
  /** How full the context is, as pi last answered while cx's card was open; `undefined` until it answers with a figure. */
  #context: ContextFill;
  /** The newest read of it: an older answer that lands after a newer ask is not drawn. */
  #contextAsk = 0;
  /** What the figure was read after: the compactions heard and whether cx was at work. A change while the card is open reads it again. */
  #contextAfter: string | undefined;
  /** Whether the press under way landed in a card or on a target, as read before it acted. */
  #pressedIn = false;
  /** The focus was in cx's card as what it offers changed: it stays in the card if the action it was on is gone. */
  #refocus = false;
  /** The models the box last offered, in this page's memory only, so a sleeping box's card offers what it offered awake. */
  readonly #streamView: StreamView;
  readonly #pick: QuotePick;
  readonly #scroller = h("div", { class: "scroller" });
  readonly #bottom = h("footer", { class: "bottom" }, this.#status, this.#composer);
  readonly #afieldFoot = h("footer", { class: "bottom afield" });
  readonly #window: SettingsWindow;
  /** 组织设置, the person's window's peer, which the admin of the organization in use opens. */
  readonly #organizationWindow: SettingsWindow;
  readonly #catalogue: PluginsPage;
  /** The card of what is new in the seller's plugins: asked once at the page's first opening of the conversation, put away for the day. */
  #feature: FeatureCard | undefined;
  #featureAsked = false;
  /** The card was held back while the tutorial led in this load. */
  #featureHeld = false;
  #focusDraft = false;
  /** The stretch of the composer's words to select when it takes the focus: an example's first gap, so the person types over it. */
  #draftSelect: readonly [number, number] | undefined;
  /** Words that replace the box's once the chat is drawn: the browser edits only a box on the page. */
  #draftWords: string | undefined;
  /** The sentence that replaced the box's words: the line says so while the box holds it, on the chat, unwritten in and unsent. */
  #replaced: string | undefined;
  /** What the composer holds when it is empty and untouched; the canned preview names the next recorded message here. */
  suggestion: () => string | undefined = () => undefined;

  constructor(readonly root: HTMLElement, readonly backend: Backend, readonly road?: RoadTurn) {
    this.language = preferredLanguage(localStorage.getItem(LANGUAGE_KEY), navigator.languages);
    this.#switched = backend.switched();
    // A switch was pressed in the open sidebar, and the pages it starts open it again to give the keyboard back to the corner.
    this.#sidebarOpen = this.#switched || (this.#wide.matches && localStorage.getItem(SIDEBAR_KEY) !== "closed");
    this.#presumed = backend.signedInHint();
    this.#streamView = new StreamView({
      say: this.#say,
      language: () => this.language,
      account: () => (this.#me?.kind === "signed_in" ? this.#me.account : undefined),
      member: () => isMember(this.#me?.kind === "signed_in" ? this.#me : undefined),
      card: (card) => this.#cardRow(card),
      answerCard: (card, answer) => this.#answerCard(card, answer),
      askedCard: (path, title, settled) => this.#askedCard(path, title, settled),
      openCard: (card) => this.#openBoardCard(card),
      beneath: {
        waits: (said) => this.#brokenUnder(said),
        stamp: (said) => this.#brokenUnder(said) ? `unloaded:${this.#broken?.plugin?.id}:${this.#broken?.off}` : this.#under(said).map((row) => `${rowKey(row)}:${row.stands}:${this.#retrying.has(rowKey(row))}`).join(","),
        draw: (said) => this.#brokenUnder(said) ? [this.#brokenLine(this.#broken!)] : this.#under(said).map((row) => failureUnder(this.#say, this.language, row, isMember(this.#me?.kind === "signed_in" ? this.#me : undefined) ? undefined : () => {
          this.#retrying.add(rowKey(row));
          this.#updateStream();
          void this.#catalogue.retry(row, (words) => { this.#chatToast().tell(words, true); }).finally(() => { this.#retrying.delete(rowKey(row)); this.#updateStream(); });
        }, this.#retrying.has(rowKey(row)))),
      },
      short: () => {
        this.#cut = balanceRefused(this.#visit.stream.items) !== undefined ? this.#cut ?? this.#shortLine() : undefined;
        return this.#cut === undefined ? undefined : cause(this.#say(this.#cut.key, this.#cut.values));
      },
      modelName: ({ provider, id, name }) => droppedName(`${provider}/${id}`, this.#glance?.models.available ?? [], name),
      headings: () => this.#headings,
      chooseModel: () => this.#chooseModel(),
      balanceOff: (model) => this.#balanceOff(model),
      pluginRows: (names, heard) => this.#catalogue.chatRows(names, heard),
      ...(backend.boardOpen === undefined ? {} : { openFile: (path: string) => this.#openFile(path, "chat"), opens: () => this.#column.installed, names: () => this.#names }),
      now: () => Date.now(),
      // The line's seconds are the card's: it is drawn again each time the card's are, from what the card drew.
      ticked: () => { if (this.#lineNow !== undefined) this.#fillLine(Date.now()); },
      day: (time) => dayName(time, Date.now(), this.language, this.#dayWords()),
      answer: (id, answer) => this.#visit.answer(id, answer),
      answerAgain: (ask, id, answer) => this.#visit.answerAgain(ask, id, answer),
      reachable: () => !this.#visit.unreachable && this.#visit.connection !== "reconnecting",
      holds: (key) => this.#visit.holds(key),
      late: (key) => this.#visit.late(key),
      // Retry is there when Send would send the words now: cx at rest, the box open, the page in reach and no start refused, under the
      // live conversation's newest answer, never a far stretch's. It sends the message as it was sent, its quotes and files named in it,
      // by the send it went by: a board page's keeps the board it came from.
      again: {
        may: () => this.#againMay(),
        send: (message) => { this.#toBox(); if (readFromBoard(message) === undefined) this.#send(message); else this.#sendBoard(message); },
      },
      rows: this.#rows,
    });
    this.#pick = new QuotePick({
      main: this.#page, scroller: this.#scroller,
      words: () => ({ quote: this.#say("quote.quote"), selection: this.#say("quote.selection") }),
      soon: (then) => { requestAnimationFrame(then); },
      quote: ({ key, words }) => {
        const item = this.#itemAt(key);
        if (item?.kind === "assistant" && item.entryId !== undefined) this.#quoteBox.add({ entry: item.entryId, at: key, words, who: "cx", time: item.at });
      },
    });
    this.#page.append(this.#pick.element);
    this.#history = new HistoryView({
      backend, say: this.#say, language: () => this.language, now: () => Date.now(),
      live: () => this.stream,
      reading: () => this.#reading,
      jump: (place) => { void this.#jump(place); },
      latest: () => (this.#currentDrawn = this.#current),
      toChat: () => { this.#toChat(); },
    });
    const me = (): SignedIn | undefined => (this.#me?.kind === "signed_in" ? this.#me : undefined);
    this.#ownBoard = new BoardView({
      drew: (back) => { if (this.#showing === "own") this.#boardHistory.drawn(back); },
      person: () => this.#boardOwner("own"),
      backend, say: this.#say, now: () => backend.now(),
      time: (time) => rowTime(time, backend.now(), this.language, this.#dayWords()), clock: clockTime,
      day: (time) => dayName(time, backend.now(), this.language, this.#dayWords()),
      changed: () => this.#boardChanged(),
      store: {
        keys: () => Array.from({ length: localStorage.length }, (_, n) => localStorage.key(n)).flatMap((key) => (key === null ? [] : [key])),
        read: (key) => localStorage.getItem(key), write: (key, value) => localStorage.setItem(key, value), remove: (key) => localStorage.removeItem(key),
      },
      account: () => me()?.account,
      ...(backend.boardOpen === undefined ? {} : { openFile: (path: string, from: OpenedFrom) => this.#openFile(path, from), names: () => this.#names }),
      ...(this.#boardWindowed ? {} : { quote: (words: string, from: QuoteFrom) => this.quoteFromBoard(words, from) }),
      ...(backend.pagesOrigin === undefined || backend.boardPage === undefined ? {} : { frame: { origin: backend.pagesOrigin, namesWait: () => this.#namesWait, read: (tab: string) => backend.boardPage!(tab), asks: this.#pageAsks(), plugin: (npm: string) => this.#catalogue.packageName(npm), names: () => this.#names, who: () => ({ ...this.#who(), ...this.#atWorkOn(""), ...this.#heldOn(""), ...this.#autoOff(), board: "own" as const }), again: () => this.#againMay(), connected: (by) => this.#catalogue.connectedOf(by, this.#sourcesReads.latest ?? []) } }),
      chose: (tab) => this.#chose(tab),
      pressed: (tab) => this.#pressedOn(tab),
      inSight: () => this.#column.open && this.#showing === "own",
      computer: {
        off: () => offOf(this.#kindNow()),
        // The seller's 开机 or 重试 on the board is the start cx's card gives.
        wake: () => { void this.#visit.wake().then(() => this.draw()); },
        help: backend.links.help,
        floor: () => { const line = this.#boxLine(); return line === undefined ? [] : this.#linked(line); },
      },
    }, () => this.language);
    // The organization's board: the same board on the organization's directory, its pages on the same second site, its keeping apart. Its
    // files open as the person's own do; only its list, pages and page asks are the organization's.
    const organization = backend.organizationBoard;
    const orgWords: Readonly<Record<string, string>> = { "board.board": "board.orgBoard", "board.boardPending": "board.orgBoardPending", "frame.boardNew": "frame.orgBoardNew" };
    const orgSay: Say = (key, values) => this.#say((orgWords[key] ?? key) as typeof key, values);
    this.#orgBoard = organization === undefined ? undefined : new BoardView({
      backend: {
        board: (before?: string, tab?: string) => (this.#organization() === undefined ? Promise.resolve({ shown: false, entries: [] }) : organization.board(before, tab)),
        ...(backend.boardOpen === undefined ? {} : { boardOpen: (path: string, from: OpenedFrom, bytes: boolean) => backend.boardOpen!(path, from, bytes) }),
        ...(backend.boardOpened === undefined ? {} : { boardOpened: (paths: readonly string[]) => backend.boardOpened!(paths) }),
        ...(backend.boardViewer === undefined ? {} : { boardViewer: (kind: string) => backend.boardViewer!(kind) }),
        boardCount: (tab: string, n: number, words: string | undefined) => organization.boardCount(tab, n, words),
      },
      say: orgSay, now: () => backend.now(),
      time: (time) => rowTime(time, backend.now(), this.language, this.#dayWords()), clock: clockTime,
      day: (time) => dayName(time, backend.now(), this.language, this.#dayWords()),
      changed: () => this.#boardChanged(),
      store: {
        keys: () => Array.from({ length: localStorage.length }, (_, n) => localStorage.key(n)).flatMap((key) => (key === null ? [] : [key])),
        read: (key) => localStorage.getItem(key), write: (key, value) => localStorage.setItem(key, value), remove: (key) => localStorage.removeItem(key),
      },
      // Its counts, seen marks, strip and file tabs are kept apart from the member's own, whose account id an organization's session shares.
      account: () => { const id = this.#organization()?.id; return id === undefined ? undefined : `${ORGANIZATION_STORE}${id}`; },
      person: () => this.#boardOwner("organization"),
      drew: (back) => { if (this.#showing === "organization") this.#boardHistory.drawn(back); },
      ...(backend.boardOpen === undefined ? {} : { openFile: (path: string, from: OpenedFrom) => this.#openFile(path, from), names: () => this.#names }),
      ...(this.#boardWindowed ? {} : { quote: (words: string, from: QuoteFrom) => this.quoteFromBoard(words, from) }),
      ...(backend.pagesOrigin === undefined ? {} : { frame: { origin: backend.pagesOrigin, namesWait: () => this.#namesWait, read: (tab: string) => organization.boardPage(tab), asks: this.#orgAsks(organization), plugin: (npm: string) => this.#catalogue.packageName(npm), names: () => this.#names, who: () => ({ ...this.#who(), ...this.#atWorkOn(ORGANIZATION_TAB), ...this.#heldOn(ORGANIZATION_TAB), ...this.#autoOff(), board: "organization" as const }), again: () => this.#againMay(), connected: (by) => this.#catalogue.connectedOf(by, this.#sourcesReads.latest ?? []) } }),
      chose: (tab) => this.#chose(tab),
      pressed: (tab) => this.#pressedOn(tab),
      inSight: () => this.#column.open && this.#showing === "organization",
      title: () => this.#say("board.orgBoard"),
      ids: "org-",
      computer: {
        off: () => offOf(this.#kindNow()),
        wake: () => { void this.#visit.wake().then(() => this.draw()); },
        help: backend.links.help,
        floor: () => { const line = this.#boxLine(); return line === undefined ? [] : this.#linked(line); },
      },
    }, () => this.language);
    this.#column = new BoardColumn({
      say: this.#say, top: this.#chatTop, chat: this.#page, root,
      sidebarWidth: () => (this.#sidebarOpen && this.#wide.matches ? this.#sidebar.offsetWidth : 0),
      opening: () => { if (!this.#wide.matches && this.#sidebarOpen) { this.#sidebarOpen = false; this.draw(); } },
      changed: () => this.#boardChanged(),
      store: { read: (key) => localStorage.getItem(key), write: (key, value) => localStorage.setItem(key, value) },
      moved: (open) => {
        // The seller's own opening gives the board shown its door back; their closing shuts the door of a board an ask showed unpressed.
        if (!this.#doorOpening) { if (open) this.#door.opened(this.#board.visible); else this.#door.closed(); }
      },
      landing: () => this.#board.landing,
      ...(this.#boardWindowed ? { windowed: true } : { openWindow: () => this.#openBoardWindow() }),
      ...(this.#orgBoard === undefined ? {} : { pressedKey: (which: ShownBoard) => this.#pressedKey(which) }),
    }, this.#board.head, this.#board.page);
    if (this.#orgBoard !== undefined) this.#column.hold(this.#orgBoard.head, this.#orgBoard.page);
    // Words already in the message box are replaced, by the browser's own edit, so its Undo brings them back, and the status line says so.
    const ask = (words: string, select?: readonly [number, number]): void => this.#intoBox(words, select, this.#draft.value.trim() !== "" && this.#draft.value !== words);
    // A change to the account's packages can change whether History shows titles, so History is read again with it.
    this.#catalogue = new PluginsPage({ say: this.#say, language: () => this.language, backend, me, changed: (updated, installed) => { void this.#history.reread(); void this.#readBoards(); if (updated !== undefined) { this.#ownBoard.updated(updated); this.#orgBoard?.updated(updated); } if (installed !== undefined) this.#installed(installed); return this.refresh(false); }, ask, announce: (words) => { this.#announce.textContent = words; }, glanced: () => this.#drawSidebar(), drewEarly: () => this.#roadLater(),
      starting: () => this.#me?.kind === "signed_in" && this.#me.box !== "pending" && this.#visit.computer === "starting",
      wake: () => this.#visit.wake(),
      offWhy: () => {
        const why = this.#offWhy();
        if (why === undefined) return undefined;
        // Refused for the balance, the way on is the message box's own line's.
        if (why === "cx.say.balance") {
          const line = this.#boxLine();
          const word = line === undefined ? undefined : /\{([^}]+)\}/.exec(this.#say(line.key, line.values))?.[1];
          const to = line?.href, step = line?.step;
          const press = step !== undefined ? (): void => this.#takeStep(step) : to === undefined ? undefined : (): void => { location.hash = to; };
          const short = this.#shortLine(), said = short === undefined ? undefined : this.#say(short.key, short.values);
          return { key: why, ...(word === undefined || press === undefined ? { said: said && unlinked(said) } : { said: said && cause(said), act: { word, press } }) };
        }
        return { key: why === "cx.say.failed" ? "cx.computer.failed" : "pl.why.unreached" };
      },
      power: () => (this.#visit.computer === "off" || this.#visit.computer === "closing" ? "off" : this.#visit.computer === "starting" ? "starting" : "on"), listRead: () => { this.#drawLine(this.#lineStarting, Date.now()); if (this.route === "stream") { this.#updateStream(); if (this.#feature !== undefined) this.#drawFeature(); } }, written: this.#roadPressed });
    void backend.catalogue().then((catalogue) => {
      this.#makers = catalogue.words;
      this.#drawComposer();
      // A notice drawn before its package's heading was read takes it in place.
      if (catalogue.headings !== undefined && catalogue.headings.size > 0) { this.#headings = catalogue.headings; this.#streamView.retitle(); }
    }, () => undefined);
    // The identity provider's script says when it has loaded, and when what it holds of the person changes: the corner draws its photo.
    backend.watchPhoto(() => { if (this.#me?.kind === "signed_in") this.draw(); });
    const windowPorts: WindowPorts = {
      backend, say: this.#say, language: () => this.language, features: () => backend.features, me, moved: () => this.#moved(), home: root,
      power: () => (this.#restarting ? "restarting" : this.#visit.computer === "unknown" ? "on" : this.#visit.computer),
      // A size chosen while the computer is on is the window's restart, carrying it: a press while one is under way is dropped, as there.
      restart: async (size) => {
        let unfit: Size | undefined;
        const { on, read } = await this.#restart(size, (refused) => { unfit = refused; });
        return { on, ...(unfit === undefined ? {} : { unfit }), ...(read === undefined ? {} : { read }) };
      },
      reread: async () => { const me = await this.#readAccount(); return me?.kind === "signed_in" ? me : undefined; },
      membersChanged: () => { this.#peopleOf = undefined; this.#readPeople(); },
      watch: (on) => { this.#sectionWatched = on; this.#watchLoad(); },
      setLanguage: (language) => this.setLanguage(language),
      appearance: () => globalThis.CmxAppearance?.read() ?? "system", setAppearance: (appearance) => globalThis.CmxAppearance?.choose(appearance),
      ready: this.#ready, signOutEverywhere: () => this.#signOut(true), signOutHere: () => this.#signOut(),
      // A name saved is the corner's at once; the photo the identity provider holds is read again as the corner is drawn.
      changed: (name) => { if (name !== undefined && this.#me?.kind === "signed_in") this.#me = { ...this.#me, name }; this.draw(); },
      // The deleted seller's door says the account is deleted, not that they signed out.
      deleted: () => { void this.#leave(false, "deleted"); },
      plugin: (kind, id) => { const at = this.#catalogue.hrefFor(kind, id), name = this.#catalogue.nameFor(kind, id); return at === undefined || name === undefined ? undefined : { href: at, name }; },
      name: (kind, id) => (kind === "source" ? this.#bar.nameOf(id) : undefined),
      // A credit can open the message box: the account is read again as sending reads it, not only as the page draws it.
      credited: () => void this.refresh(false), settled: () => void this.#goOn(),
      returnTo: () => (this.#sidebarOpen ? this.#foot.querySelector<HTMLElement>(".account-button") ?? undefined : this.#opener),
    };
    this.#window = new SettingsWindow(windowPorts);
    // Every way to 订阅 opens the plans page, which comes back to where it was pressed; one opened in a tab of its own comes back to the chat.
    this.root.addEventListener("click", (event) => {
      const link = event.target instanceof Element ? event.target.closest(`a[href="${OFFER}"]`) : null;
      if (link === null || road?.plans === undefined || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      road.plans(location.hash);
    });
    // A deleted organization is left for the person's own account, by the switch's own road, and the chat says which one went; a switch
    // refused starts the page again, as a fresh load does, which the platform lands in the person's own account.
    this.#organizationWindow = new SettingsWindow({ ...windowPorts, kind: "organization", paying: this.#window.paying,
      organizationDeleted: (name) => { try { sessionStorage.setItem(GONE_KEY, name); } catch { /* the notice is lost, nothing else */ } void this.backend.use(null).catch(() => { this.backend.again(); }); },
      organizationRenamed: (name) => { const active = this.#me?.kind === "signed_in" ? this.#me.organization?.id : undefined; if (active !== undefined) { this.#renamed.set(active, name); this.draw(); } } });
    // The payment provider sends a seller back to `?checkout=<session>`: the window opens on the 账单 of the account in use, which reads
    // that session's answer. Which account that is is known once `/me` answers (`#drawWindow`).
    const back = new URL(location.href);
    const session = back.searchParams.get("checkout");
    if (session !== null) {
      back.searchParams.delete("checkout");
      history.replaceState(null, "", `${back.pathname}${back.search}#/settings/billing`);
      this.#paidBack = true;
      if (session !== "") { this.#window.paying.cameBack(session); this.#cameBack = session; }
    }
    // Paid on the plans page: the welcome was drawn before this page's first read, and leaves the caret in the box, after the words begun.
    if (road?.welcomed !== undefined) {
      this.#welcoming = true;
      void road.welcomed.then(() => { this.#welcoming = false; if (matchMedia("(hover: hover)").matches) { this.#draft.focus(); this.#draft.setSelectionRange(this.#draft.value.length, this.#draft.value.length); } this.draw(); });
    }
    const changed = (what: "stream" | "all"): void => {
      const running = this.#visit.running;
      this.#findBroken();
      if (!running && this.#wasRunning) this.#catalogue.settled();
      this.#wasRunning = running;
      this.#catalogue.powered();
      this.#answered(); if (what === "stream") this.#drawStream(); else this.draw();
      this.#lostLanded();
      this.#noticeWaits();
      this.#window.followPower();
      this.#watchLoad();
      this.#roadWent();
    };
    const pieces = rested(() => changed("stream"), () => performance.now(), (ms, then) => { const timer = setTimeout(then, ms); return () => clearTimeout(timer); });
    this.#visit = new Visit({
      backend, now: () => Date.now(),
      account: () => this.#readAccount(),
      sentHere: {
        read: () => { try { return (sessionStorage.getItem(SENT_KEY + this.#draftPlace()) ?? "").split(" "); } catch { return []; } },
        write: (ids) => { try { sessionStorage.setItem(SENT_KEY + this.#draftPlace(), ids.join(" ")); } catch { /* a reload takes them for another tab's */ } },
      },
      glance: () => { void this.#readGlance().then(() => this.draw()); void this.#readBoards(); },
      board: (said, named) => {
        // Files named are of the person's own board: its pages hear those of their tab, the board and the chat's rows read those alone, and
        // the stream's file names are listed again only where a file came or left.
        if (said === "board" && named !== undefined) {
          this.#ownBoard.filesChanged(named.changed);
          this.#staleCards(named.changed);
          const came = named.tabs || named.changed.some((one) => one.modified === null || !this.#namesBy?.get(one.tab)?.some((row) => row.path === `${one.tab}/${one.file}`));
          if (!came) this.#namesTimed(named.changed);
          const read = this.#ownBoard.readNamed(named);
          if (came) this.#namesDue(read.then(() => this.#readNames()));
          return;
        }
        // With no names, or at a new life, every page that lives hears that its files may have changed, and the boards are read whole.
        this.#ownBoard.filesChanged(); this.#orgBoard?.filesChanged();
        if (said === "board") this.#staleCards();
        // A board update can be the first news that an answer went after its computer came back.
        if (this.#held.length > 0) void this.#readAccount().catch(() => undefined);
        const read = this.#readBoards();
        if (said === "board") this.#namesDue(read.then(() => this.#readNames()));
      },
      later: (ms, then) => { const timer = setTimeout(then, ms); return () => clearTimeout(timer); },
      place: { read: () => localStorage.getItem(PLACE_KEY), write: (word) => localStorage.setItem(PLACE_KEY, word) },
      // A turn's end comes as a change of the whole visit, not of the stream: each change is looked at for it. A piece of an answer,
      // or a record landed, waits while the chat is slow to draw; any other change draws at once, with every one heard.
      changed: (what) => { if (what === "piece") { this.#streamView.clock(this.#shown); pieces.ask(); return; } pieces.drop(); changed(what); },
      heard: () => { this.#lives++; void this.#readModels(); this.#catalogue.heard(); },
      life: () => { this.#lives++; void this.#readModels(); },
      spoke: () => { void this.#catalogue.spoke().then(() => { this.#drawSidebar(); }, () => undefined); },
      giveBack: (given, how, why, id) => {
        // A board's page's message comes back as its words, without the marker naming the board.
        const messages = given.map((message) => readFromBoard(message)?.text ?? message);
        // A board's page's message given back is a draft of that page's again: sent from the box, it names its board and card as before.
        const from = given.map((message) => readFromBoard(message)).find((read) => read !== undefined);
        this.#drafted = from === undefined ? undefined : { tab: from.board, ...(from.card === undefined ? {} : { card: from.card }) };
        const held = this.#draft.value, mixed = held !== "" || this.#quoteBox.held.length > 0;
        // A message comes back as the person wrote it: its quotes to their cards, its words to the message box. The message is the
        // record of what was not sent, so its markers are the quotes; whose words and when are the quoted entry's, read from where a
        // sent quote's time is.
        for (const message of messages) for (const quote of unquoted(message).quotes) this.#returned(quote);
        for (const message of messages) this.#uploads.returned(unquoted(message).files);
        this.#draft.value = [...messages.map((message) => unquoted(message).text).filter((words) => words !== ""), ...(held === "" ? [] : [held])].join("\n\n");
        this.#lost = id === undefined || mixed || this.#uploads.cards.length > 0 ? undefined : { id, box: this.#boxNow() };
        this.#keepDraft();
        // One the person took back themselves was not lost: nothing is said of it, and they go on writing it. One that came back
        // because the computer did not start is cx's to say, and the status line says nothing of it.
        // The last scene's question put back, taken back or refused, was not taken: the scene stands again with it.
        if (this.#roadSent !== undefined && given.includes(this.#roadSent.message)) { this.#roadSent = undefined; this.#roadBack(); }
        // One that came back because the computer's start failed is said on the status line too, as one pi refused is; a start the
        // platform refused stays as it is.
        this.#unanswered = how === "unanswered";
        if (how !== "asked") { this.#unsent = this.#visit.blocked === undefined || this.#visit.blocked.kind === "failed"; this.#unsentWhy = !this.#unsent ? undefined : why === MODEL_GONE ? MODEL_GONE : piWords(why); return; }
        this.#toBox();
        this.#draft.setSelectionRange(this.#draft.value.length, this.#draft.value.length);
      },
    });
    backend.hold((message) => { this.#refused.add(message); this.#keepDraft(); });
    this.#computer = new ComputerWindow({
      say: this.#say, does: (act) => this.#computerDoes(act), setAwake: (on, minutes) => this.#setAwake(on, minutes), close: (back) => this.#shutCard(back), 
      readAwake: () => this.#readAwake(), hear: (words) => this.#hear(words), unsaved: (now) => { if (this.#unsaved === now) return; this.#unsaved = now; this.draw(); },
      // The keyboard goes back to the computer, so Settings takes it as its opener and gives it back there as it closes, where the window
      // opened again keeps it.
      toSettings: () => { this.#shutCard(true); this.#backToComputer = true; },
      links: { usage: "#/settings/usage/month", plugins: href.home("yours"), help: backend.links.help, size: "#/settings/computer/size", storage: "#/settings/computer/storage" },
    });
    this.#cxPlace.append(this.#ccCard, this.#computer.element);
    // The window keeps its foot over the computer: a line that comes or goes inside it while it is open moves its top, never its foot.
    new ResizeObserver(() => { if (this.#computer.opened && this.#opened === "computer") this.#overWindow(); }).observe(this.#computer.element);
    // A press in cx's card may open or shut the model's or the level's card: it is fitted to the window once drawn.
    this.#ccCard.addEventListener("click", () => requestAnimationFrame(() => this.#placeOver()));
    this.#wireCx();
    this.#draft.addEventListener("input", (event) => { if (!(event as InputEvent).isComposing) this.#lastTyped(); });
    // A box emptied lets go of the page its words came from.
    this.#draft.addEventListener("input", () => { if (this.#draft.value.trim() === "") this.#drafted = undefined; });
    this.#draft.addEventListener("compositionend", () => this.#lastTyped());
    this.#draft.addEventListener("input", () => { if (this.#replaced !== undefined) { this.#replaced = undefined; this.#drawComposer(); } this.#slash.read(); this.#typed(); this.#drawControl(); this.#noticeWaits(); if (this.#hushNewer()) this.#drawCx(); });
    this.#scroller.addEventListener("scroll", () => {
      // A scroll the page made — a reveal, a first draw, a fill — reads nothing on; only the reader's own does.
      const byReader = this.#scroller.scrollTop !== this.#pageTop;
      this.#pageTop = undefined;
      this.#streamView.scrolled(); this.#placeSoon(); this.#atTop(byReader); this.#atBottom(byReader); this.#drawLatest();
    }, { passive: true });
    // At the top no scroll event comes, so a reach upward — the wheel, a finger drawn down the screen, or the keys that move up — is the
    // reader's scroll up. A swipe asks once, however far it goes; keys count where they move the stream, not in a field that takes them.
    this.#scroller.addEventListener("wheel", (event) => { if (event.deltaY < 0 && this.#scroller.scrollTop < 40) this.#atTop(); }, { passive: true });
    let swipeFrom: number | undefined;
    this.#scroller.addEventListener("touchstart", (event) => { swipeFrom = event.touches.length === 1 ? event.touches[0]!.clientY : undefined; }, { passive: true });
    this.#scroller.addEventListener("touchmove", (event) => {
      const at = event.touches.length === 1 ? event.touches[0]!.clientY : undefined;
      if (swipeFrom === undefined || at === undefined || at - swipeFrom < SWIPE_PX || this.#scroller.scrollTop >= 40) return;
      swipeFrom = undefined;
      this.#atTop();
    }, { passive: true });
    this.#scroller.addEventListener("keydown", (event) => {
      if (["PageUp", "ArrowUp", "Home"].includes(event.key) && !typesIn(event.target) && this.#scroller.scrollTop < 40) this.#atTop();
    });
    // The second press of a double-click on a message taken back falls on whatever moved under the pointer: it selects no word there
    // and takes no focus from the message box.
    this.#scroller.addEventListener("mousedown", (event) => { if (this.#rows.takenBack) event.preventDefault(); });
    window.addEventListener("resize", () => { this.#placeBack(); this.#placeSoon(); this.#placeStep(); }, { passive: true });
    document.addEventListener("scroll", () => this.#besideSoon(), { passive: true, capture: true });
    new ResizeObserver(() => this.#besideSoon()).observe(this.#catalogue.element);
    this.#scroller.append(this.#streamView.element);
    // One watch for every change of the stream's box — its own content, or the room the frame leaves it — so the latest stays in view.
    // Quote on a selection follows the view as it follows the selection: a view made smaller or larger places it again.
    const resized = new ResizeObserver(() => { this.#streamView.resized(); this.#pageMoved(); this.#pick.place(); });
    resized.observe(this.#scroller);
    resized.observe(this.#streamView.element);
    // A reason of more than one line stands higher over the conversation's foot, so the foot leaves it that much more room.
    new ResizeObserver(() => this.#roomForReason()).observe(this.#closed);
    this.#composer.addEventListener("submit", (event) => { event.preventDefault(); this.#send(); });
    this.#wireFiles();
    // The control changes from Send to Stop under the key that pressed it: held, that key sends once and stops nothing.
    ignoreHeld(this.#control);
    this.#sidebar.addEventListener("click", (event) => { if (!this.#wide.matches && event.target instanceof Element && event.target.closest("a") !== null) this.#setSidebar(false); });
    // A window that turns narrow, as a phone does when the page is laid out after it opened, starts the sidebar closed, as a narrow load does.
    // The browser tells a width's change to the sidebar after the window's resize: the step standing is placed again once the sidebar follows.
    this.#wide.addEventListener("change", () => { this.#sidebarOpen = this.#wide.matches && localStorage.getItem(SIDEBAR_KEY) !== "closed"; this.draw(); this.#placeStep(); });
    // The page's announcements stand outside the chat, which the narrow sidebar and the board's sheet make inert: they are heard over both.
    root.append(this.#announce, this.#sidebar, this.#backdrop, this.#page, this.#column.divider, this.#column.backdrop, this.#column.element, this.#bar.flight);
    // Any click is the person acting, and what cx said before it goes as the click begins: what the click itself brings about — a
    // start that fails at once — is said after it and stays.
    document.addEventListener("click", () => this.#hush(), true);
    // cx's card closes on a click anywhere else and on Escape; the account menu closes itself (`forms.ts`).
    document.addEventListener("click", () => { if (this.#opened !== undefined && !this.#pressedIn) this.#shutCard(false); });
    // A press is judged by where it landed before anything under it acts: a card that redraws under it — the model's button, a vendor's
    // step to its models, a level chosen — has taken the node it landed on out of the page by the time the press bubbles here.
    document.addEventListener("click", (event) => { this.#pressedIn = this.#inCx(event.target); }, true);
    document.addEventListener("keydown", (event) => {
      // A page whose element has left the document stops nothing: the key is the page's that is there.
      if (event.key !== "Escape" || !root.isConnected) return;
      // The Escape that ends an input method's composition is the composition's (229 is how a browser that has already ended it reports
      // that key); left to the browser, a search field would empty itself at it.
      if (event.isComposing || event.keyCode === 229) { event.preventDefault(); return; }
      // Escape is first the key of whatever is open: a menu, a card, a search box, a dialog, the sidebar over a narrow page or Quote on a
      // selection that takes it leaves cx at work. What took it on its own element says so by preventing the default; the rest is read
      // here before it is closed. cx's card and its computer's are read with them: they open while cx works too.
      const over = !this.#wide.matches && this.#sidebarOpen;
      const quoted = this.#pick.took(event) || this.#board.pickTook(event);
      const modelOpen = this.#cc.menuOpen;
      // History's search box holding words is open wherever the focus is: this Escape clears it as its own does, and the focus stays.
      const searched = !event.defaultPrevented && !quoted && !this.#menuOpen && !modelOpen && this.#sidebarOpen && this.#history.clearWords();
      const carded = this.#opened !== undefined;
      // An Escape inside the feature card closes it, and cx works on; elsewhere on the page the card stands in the chat and the key is cx's.
      const featured = !event.defaultPrevented && !quoted && !searched && !this.#menuOpen && !modelOpen && !carded && this.#feature?.open === true && event.target instanceof Node && this.#feature.element.contains(event.target);
      // A dialog open over the page takes the Escape that closes it, and nothing under it closes with it.
      const dialogged = document.querySelector("dialog[open]") !== null;
      // The board's sheet over the chat closes; beside the chat, an Escape inside the board stops nothing.
      const boarded = !event.defaultPrevented && !quoted && !searched && !this.#menuOpen && !modelOpen && !carded && !featured && !over && !dialogged && this.#column.took(event);
      const taken = event.defaultPrevented || quoted || searched || this.#menuOpen || modelOpen || carded || featured || over || boarded || dialogged;
      if (featured) this.#feature?.close();
      // The sidebar lying over a narrow page closes as its backdrop closes it, and the button that opens it again takes the focus.
      if (over && !searched && !event.defaultPrevented && !this.#menuOpen) { this.#setSidebar(false); giveBack(this.#opener); }
      // An Escape with the model card or the level's open over cx's card closes that one alone, and cx's card stays: one with the focus
      // inside it has closed it already, and says so by preventing the key's default.
      if (carded && !modelOpen && !(event.defaultPrevented && this.#ccCard.contains(event.target as Node))) this.#shutCard(true);
      this.#tip(undefined);
      // The model card and the thinking level's hear the key only from inside themselves: open with the focus on their line, they close here.
      this.#cc.closeMenus();
      // A key held down is one Stop.
      if (taken || event.repeat || this.route !== "stream" || !this.#visit.stoppable) return;
      event.preventDefault();
      this.#stop();
    });
    // A page taken down draws nothing more: the address is the page that stands now.
    window.addEventListener("hashchange", () => { if (root.isConnected) this.#moved(); });
    // The browser's own back and forward, by its keys, a mouse's or a swipe, walk what the board showed.
    window.addEventListener("popstate", () => { if (root.isConnected) this.#boardHistory.walked(); });
    // A link to settings anywhere on the page opens the window over the page it is on, as the menu's 设置 does.
    root.addEventListener("click", (event) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href^='#/settings'], a[href^='#/organization']");
      if (link === null || link === undefined || event.defaultPrevented || this.#window.element.contains(link) || this.#organizationWindow.element.contains(link)) return;
      event.preventDefault();
      const href = link.getAttribute("href")!;
      (organizationAddress(href) ? this.#organizationWindow : this.#window).open(href);
    });
    // Shown again, a page whose box was last heard asleep catches up on what happened meanwhile; one away a minute or more, or back on the
    // network, asks its stream again, which may have gone silent with no error.
    let hiddenAt: number | undefined;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { hiddenAt ??= Date.now(); return; }
      const away = hiddenAt === undefined ? 0 : Date.now() - hiddenAt;
      hiddenAt = undefined;
      this.#visit.show(away >= AWAY_MS);
    });
    window.addEventListener("online", () => this.#visit.show(true));
    // Beside another window a page is never hidden: one that holds no stream looks again as the person comes to it, from another window or
    // from the board's frame.
    window.addEventListener("focus", () => this.#visit.show());
  }

  /** The board read and opened: the preview draws its states so. */
  async showBoard(): Promise<void> {
    await this.#readBoards();
    this.#column.set(true);
  }

  /** What the stream holds: the preview draws a recording into it. */
  get stream(): StreamState { return this.#visit.stream; }
  get connection(): Connection { return this.#visit.connection; }
  set connection(connection: Connection) { this.#visit.connection = connection; }

  #moved(): void {
    // A second 在新窗口中打开 brings the window it opened to the tab shown at that press.
    // An entry gone back to holds what it showed, and its address is not asked.
    const asked = this.#boardWindowed && !holdsBoard(history.state) ? boardWindowKey(location.hash) : undefined;
    if (asked !== undefined && asked !== "") { this.#windowShows = asked; this.#windowAsked = tabAddress(asked); this.#boardChanged(); }
    this.#pick.hide(); if (this.route !== "plugins") this.#catalogue.leave(); this.draw(); this.#showPage();
    // Settings opened from a part of the computer's window gives the window back as it closes over the conversation; the press that
    // closed Settings, reaching the page, shuts nothing.
    if (this.#backToComputer && !this.#windowed) { this.#backToComputer = false; if (this.route === "stream") { this.#pressedIn = true; this.#openCard("computer"); } }
  }
  #backToComputer = false;
  /** Settings is a window over the page: its address holds the window, and its entry the page under it. */
  get #windowed(): boolean { return windowAddress(location.hash) || organizationAddress(location.hash); }
  /** The address of the page drawn in the main area: under the settings window, the page the window was opened over. */
  get #pageHash(): string { return this.#windowed ? underOf(history.state) : location.hash; }
  get route(): "stream" | "plugins" { return this.#pageHash.startsWith("#/plugins") ? "plugins" : "stream"; }

  setLanguage(language: Language): void {
    this.language = language;
    localStorage.setItem(LANGUAGE_KEY, language);
    this.#streamView.redraw();
    this.draw();
  }

  #setSidebar(open: boolean): void {
    this.#sidebarOpen = open;
    if (open && !this.#wide.matches && this.#column.open) this.#column.set(false);
    // Only a choice made with room for it is a preference; on a narrow screen the sidebar is opened for one look and closes again.
    if (this.#wide.matches) localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed");
    this.draw();
    // Opened on a narrow screen, the sidebar takes the focus from the button that opened it: the row being read, or History's heading.
    if (open && !this.#wide.matches) this.#history.focusIn();
    // On a narrow screen the step's bubble stands again once the sidebar is drawn, against what it covers then.
    // The key is another one then: ☰ with the drawer shut, the entry in it with the drawer open.
    if (!this.#wide.matches && this.#teaching !== undefined) requestAnimationFrame(() => requestAnimationFrame(() => { this.#followRoad(); this.#placeStep(true); }));
  }

  /**
   * Reads the account and connects the stream from the page's place: the earlier exchange is on screen at once, and a box that runs speaks
   * on the same connection. Nothing here opens the box: the person's first message does, or cx clicked.
   */
  async start(): Promise<void> {
    this.#showPage();
    // Back from renewing the session only to sign out: that is all this visit does. A sign-out that failed is said, and the person, still
    // signed in, goes on with the visit.
    const leaving = this.backend.leaving();
    if (leaving !== false) {
      // A visit back only to sign out stays here: the road would take the page away before the sign-out ends.
      this.#leavingVisit = true;
      await this.refresh();
      // One for every device that is refused is said where it was asked, under 在所有设备上退出登录, never by the menu, which signs out this device.
      if (leaving === "everywhere") { try { await this.#signOut(true); return; } catch { this.#window.refusedAll(); } }
      else { await this.#leave(); if (!this.#leaveFailed) return; }
    }
    this.draw();
    this.#tellGone();
    await this.#visit.look();
  }

  /** The chat's own toast, for what a press in it was refused: the Plugins page's stands on that page alone. */
  #chatToast(): ReturnType<typeof toast> {
    if (this.#chatNotice === undefined) { this.#chatNotice = toast(); this.root.append(this.#chatNotice.element); }
    return this.#chatNotice;
  }
  #chatNotice: ReturnType<typeof toast> | undefined;

  /**
   * An organization deleted before the switch's load is said once, on the person's own page. So, by the same one line at the
   * window's foot, is an organization the person was removed from (`/me` gives it once).
   */
  #tellGone(): void {
    const take = (key: string): string | null => { try { const name = sessionStorage.getItem(key); sessionStorage.removeItem(key); return name; } catch { return null; } };
    const gone = take(GONE_KEY), ended = take(ENDED_KEY);
    if (gone !== null) this.#tell(this.#say("orgs.deleted", { org: gone }));
    if (ended !== null) this.#tell(this.#say("orgs.deletedMember", { org: ended }));
  }
  /** Whether this page has said the removal its account read gave. */
  #toldRemoved = false;
  /**
   * The lines a load lands with, in one bar at the window's foot, each said once. A line told while another shows waits until
   * that one leaves, so the page says them one after the other in the order it learns them, and none covers another.
   */
  readonly #landing = toast();
  readonly #landingNext: string[] = [];
  #landingWatch: MutationObserver | undefined;
  #tell(words: string): void {
    if (!this.#landing.element.isConnected) this.root.append(this.#landing.element);
    if (this.#landing.element.hidden) { this.#landing.tell(words); return; }
    this.#landingNext.push(words);
    this.#landingWatch ??= new MutationObserver(() => {
      if (!this.#landing.element.hidden) return;
      const next = this.#landingNext.shift();
      if (next !== undefined) this.#landing.tell(next);
      if (this.#landingNext.length === 0) { this.#landingWatch?.disconnect(); this.#landingWatch = undefined; }
    });
    this.#landingWatch.observe(this.#landing.element, { attributes: true, attributeFilter: ["hidden"] });
  }

  #showPage(): void {
    if (this.route === "plugins") this.#showPlugins();
  }

  /**
   * What the sidebar and the composer show at a glance; one that could not be read leaves what was read before. The models are read on
   * their own, so no field waits on them: the row draws the models already drawn, else the answer the current wake or life took, else none
   * until that life's read answers, which then writes it as any models answer does.
   */
  async #readGlance(): Promise<void> {
    void this.#readModels();
    // The sources bar and the sidebar's Plugins dot draw their own reads as they answer: the card and the composer row wait for neither.
    void this.#sourcesReads.refresh();
    void this.#readAwake();
    void this.#catalogue.glance().then(() => { this.#drawSidebar(); this.#toldPages = ""; this.#tellPages(); }, () => undefined);
    try {
      const [providers, accounts, menu] = await Promise.all([
        this.backend.providers().catch(() => this.#glance?.providers), this.backend.accounts().catch(() => this.#glance?.accounts ?? []),
        this.backend.menu().catch(() => this.#glance?.menu),
      ]);
      // The newest answer applied, which a later read may have given while the rest of the glance was still coming.
      const sources = this.#sourcesReads.latest ?? this.#glance?.sources ?? [];
      const taken = this.#modelsTaken?.lives === this.#lives ? this.#modelsTaken.models : undefined;
      this.#glance = { sources, models: this.#glance?.models ?? taken ?? NO_MODELS, providers, accounts, menu };
    } catch { /* the last glance stands */ }
  }

  /**
   * The account alone, for a reconnect: a lapsed session is renewed from `/me`'s 401, and nothing else needs reading again. The visit
   * holds the same answer, so the composer's Send, its message box and the floor's refusal read one account whichever read brought it.
   */
  #leavingVisit = false;
  /** The payment session the provider sent the person back from: an account still on the road reads its answer there. */
  #cameBack: string | undefined;
  /** The welcome a payment brings stands over the page. */
  #welcoming = false;
  #followsPayment = false;
  /**
   * A plan paid for before this page opened is asked after by the chat itself, until the ledger has it or it is known not to have been
   * paid; while a window stands, the window asks.
   */
  async #followPayment(): Promise<void> {
    const paying = this.#window.paying;
    if (this.#followsPayment || this.#cameBack !== undefined || !paying.holding || !paying.unanswered) return;
    this.#followsPayment = true;
    while (paying.unanswered || paying.starting) {
      if (!this.#window.showing && !this.#organizationWindow.showing) { await paying.settle(this.backend); this.draw(); }
      if (paying.unanswered || paying.starting) await new Promise((done) => { setTimeout(done, PAYING_READ_MS); });
    }
  }
  /** The provider's return is waiting for `/me` to say whose 账单 it lands on. */
  #paidBack = false;
  async #readAccount(): Promise<Me | undefined> {
    const order = ++this.#accountAsked;
    const asked = this.#visit.asking();
    try {
      // The account waits on the tab's token, the SDK's to give; the accounts the sign-in holds are read beside it, and the corner draws
      // them when they come, unless a newer account read was taken first.
      const spaces = this.backend.spaces().catch(() => undefined);
      // A person signed out is answered as `/me` says so, the balance's read not waited on.
      const balance = this.backend.accountMoney().catch(() => undefined);
      const began = Date.now(), unsure = [...this.#holding].filter(([, id]) => id !== undefined);
      const read = await this.backend.me();
      // An answer that waits for its time alone is its card's to show: the chat draws what waits for the computer.
      const me = read.kind === "signed_in" && read.held !== undefined ? { ...read, held: read.held.filter((one) => one.left === undefined) } : read;
      const money = me.kind === "signed_out" ? undefined : await balance;
      // An answer older than one already taken would draw a balance that has since moved.
      if (order < this.#accountTaken) return this.#me;
      this.#accountTaken = order;
      // Another person signed in on this browser, as in another tab: all the page holds is the last one's, so it starts again as them. Each
      // token is asked for the account the tab drew, so another tab's switch does not reach here; an organization left lands here once.
      const first = this.#person === undefined;
      if (me.kind === "signed_in" && ((this.#person ??= me.account) !== me.account || (this.#address ??= me.email) !== (me.email ?? this.#address))) { this.backend.again(); return await new Promise<never>(() => {}); }
      // The account the page draws from here on is the one every later request names; a later read changes it only by the start above.
      if (first && me.kind === "signed_in") this.backend.draw?.(me.organization?.id ?? null);
      if (this.#me?.kind === "signed_in" && this.#me.balance?.can_open === false && me.kind === "signed_in" && me.balance?.can_open !== false) this.#reopened = true;
      this.#me = me;
      if (read.kind === "signed_in" && read.held !== undefined) {
        const refused = read.held.filter((one) => one.refused !== undefined && this.#held.some(({ id }) => id === one.id));
        for (const one of refused) this.#visit.returnRefused(one);
        const refusedIds = refused.map((one) => one.id);
        const newer = this.#held.filter((one) => one.since >= began && !refusedIds.includes(one.id));
        this.#heldAre([...newer, ...read.held.flatMap(({ id, message, left }) => {
          const from = left === undefined || this.#takenBack.has(id) || newer.some((one) => one.id === id) ? undefined : readFromBoard(message);
          return from?.card === undefined ? [] : [{ id, tab: from.board, card: from.card, words: from.text, until: this.#held.find((one) => one.id === id)?.until ?? Date.now() + left!, since: began }];
        })], refusedIds);
      }
      if (read.kind === "signed_in") for (const [key, id] of unsure) if (this.#holding.get(key) === id) this.#holding.delete(key);
      // A removal the read gives is said once, by the same line as a deletion.
      if (me.kind === "signed_in" && me.removedFrom !== undefined && !this.#toldRemoved) { this.#toldRemoved = true; this.#tell(this.#say("orgs.removed", { org: me.removedFrom })); }
      this.#draftBack();
      this.#readPeople();
      // The board last shown is shown again once the account says whether it has an organization's board.
      if (this.#orgBoard !== undefined && localStorage.getItem(SHOWN_BOARD) === "organization") this.#show("organization");
      // Where the tutorial leads, cx stands from its first frame on the page, never first seen asleep.
      this.#cx.scene!.update({ awake: this.#leads });
      // Settings draws the computer's size from each read taken, on or off.
      if (me.kind === "signed_in") this.#window.heard();
      // The answer is what the computer is before the window takes its parts from it: one that came on keeps its processor's figure.
      this.#visit.me = me;
      this.#visit.heardAccount(me, asked);
      // The open window's parts are the account's at each read of it, as storage grows under installs.
      if (this.#opened === "computer" && me.kind === "signed_in") this.#partsFrom(Promise.resolve(me));
      // An account without a computer is on the road to it, unless the person skipped it for this page load (`road.ts`).
      if (me.kind === "signed_in" && me.box === "pending" && this.road?.skipped === false && !this.#leavingVisit) this.road.go(this.#cameBack, me.invitationLink);
      // An invitation's link followed by a person with a computer of their own is answered on the road's card, which brings them back.
      else if (me.kind === "signed_in" && me.box === "provisioned" && (me.invited?.[0] !== undefined || me.invitationLink !== undefined) && this.road !== undefined && !this.#leavingVisit) this.road.go(this.#cameBack, me.invitationLink);
      this.#money = money;
      void this.#followPayment();
      void spaces.then((held) => {
        if (order !== this.#accountTaken || JSON.stringify(held) === JSON.stringify(this.#spaces)) return;
        this.#spaces = held;
        this.draw();
      });
      this.#inviting = inviting(money);
      const lapsed = money?.state === "free" && money.free?.why === "membership_ended";
      if (!lapsed) {
        this.#subscription = undefined;
        return me;
      }
      // A lapsed account's membership draws only the composer's line: the account answers without it, the stream connecting meanwhile,
      // and it draws when it answers, unless a newer account read was taken first.
      void this.backend.subscription().catch(() => undefined).then((subscription) => {
        if (order !== this.#accountTaken) return;
        this.#subscription = subscription;
        this.draw();
      });
      return me;
    } catch {
      return undefined;
    }
  }

  /** A box just heard answers for its own models, which a read while it slept could not ask. */
  async #readModels(): Promise<void> {
    const lives = this.#lives;
    const read = await Promise.all([this.backend.models(), this.backend.menu().catch(() => this.#glance?.menu)]).catch(() => undefined);
    // A read refused leaves the row as it was; one asked of a pi the box has since left or woken from answers for none: the read the wake
    // began answers for the pi there is.
    if (read === undefined || lives !== this.#lives) return;
    const [models, menu] = read;
    this.#modelsTaken = { lives, models };
    if (this.#glance !== undefined) this.#glance = { ...this.#glance, models, menu };
    this.#thinkingAnswer(models);
    this.#drawComposer();
  }

  /** The level and its levels come with the models answer; one that names no level leaves the last. Off, the answer names the level the computer last had, with no levels. */
  #thinkingAnswer(models: Models): void {
    if (models.thinkingLevel === undefined) return;
    this.#thinkingWord = { level: models.thinkingLevel, levels: models.thinkingLevels ?? [], seen: lastThinkingRecord(this.#visit.stream.items)?.key };
  }

  /** The level as drawn: pi's word of it, the models answer's, or pi's later record of a level. */
  #thinkingDrawn(): Thinking | undefined {
    const word = this.#thinkingWord;
    if (word === undefined) return undefined;
    const record = lastThinkingRecord(this.#visit.stream.items);
    return { level: record !== undefined && record.key !== word.seen ? record.level : word.level, levels: word.levels };
  }

  /**
   * One press is one call. pi's refusal is said under the level, which pi kept; any other failure leaves the outcome unknown, so the account
   * and then pi are read again and nothing is said of it. A computer gone off since the read says nothing: the row turns to its off line.
   */
  #chooseThinking(level: string): void {
    this.#thinkingKept = false;
    this.#levelsOut++;
    this.#drawComposer();
    void this.backend.chooseThinking(level).finally(() => { this.#levelsOut--; this.#drawComposer(); }).then(() => this.#readModels(), (error: unknown) => {
      const code = error instanceof Error ? error.message : "";
      if (code === "thinking_refused") { this.#thinkingKept = true; this.#drawComposer(); }
      else if (code !== "computer_off") void this.#visit.look();
    });
  }

  /** Reads the account again: the balance, the box, whether anyone is signed in, and what the sidebar and the composer show at a glance. */
  async refresh(pages = true): Promise<void> {
    const me = await this.#readAccount();
    this.#visit.unreachable = me === undefined;
    // Out of reach is read again until the platform answers, as the visit's own look reads it.
    if (me === undefined) void this.#visit.look();
    // The account answered, the glance and the Plugins page read side by side, each drawn as it answers.
    const glance = me?.kind === "signed_in" ? this.#readGlance().then(() => this.draw()) : undefined;
    const page = me !== undefined && pages && this.route === "plugins" ? this.#catalogue.load().then(() => this.draw()) : undefined;
    this.draw();
    await Promise.all([glance, page]);
  }

  #showPlugins(): void {
    const named = catalogueRoute(this.#pageHash) ?? HOME;
    this.#catalogue.show(named);
  }

  /** A new connection from the page's place. */
  connect(): void { this.#visit.connect(); }

  /** A frame of the stream, as the preview draws a recording. */
  receive(event: StreamEvent): void { this.#visit.receive(event); }

  #cxTarget(name: CxTarget): SVGElement & HTMLOrSVGElement { return this.#cx.scene!.targets[name] as SVGElement & HTMLOrSVGElement; }

  #inCard(node: Node): boolean { return this.#ccCard.contains(node) || this.#computer.element.contains(node); }

  #inCx(node: EventTarget | null): boolean { return node instanceof Node && (this.#inCard(node) || this.#cxBubble.contains(node) || CX_TARGETS.some((name) => this.#cxTarget(name) === node)); }

  /**
   * The computer and cx are each a target, and a click, Enter or Space on either only ever opens its card: nothing is switched by the
   * press itself. The keys act as they come up and a held key does nothing, so the key that opens a card is released before the focus
   * lands on an action and chooses nothing there. A hover, or a focus the keyboard brought, shows the card's title where the card opens.
   */
  #wireCx(): void {
    let armed: CxTarget | undefined;
    const pressed = (event: Event): boolean => { const key = (event as KeyboardEvent).key; return key === "Enter" || key === " "; };
    for (const name of CX_TARGETS) {
      const target = this.#cxTarget(name);
      target.addEventListener("mouseenter", () => this.#tip(name));
      target.addEventListener("mouseleave", () => this.#tip(undefined));
      target.addEventListener("focus", () => { if (byKeyboard(target)) this.#tip(name); });
      target.addEventListener("blur", () => { armed = undefined; this.#tip(undefined); });
      target.addEventListener("click", () => this.#toggleCard(name));
      target.addEventListener("keydown", (event) => { if (!pressed(event)) return; event.preventDefault(); if (!(event as KeyboardEvent).repeat) armed = name; });
      target.addEventListener("keyup", (event) => { if (!pressed(event) || armed !== name) return; armed = undefined; this.#toggleCard(name); });
    }
    // The focus taken somewhere else closes the card, the other target included, and stays where it was put, a Tab out of the card as much
    // as a click; one that only went nowhere, as a redraw or a pointer's press makes it, does not, nor one on the target the card opened
    // from, whose own press closes it.
    document.addEventListener("focusout", (event) => {
      const to = event.relatedTarget;
      if (this.#opened === undefined || !this.#inCx(event.target) || !(to instanceof Node) || this.#inCard(to) || to === this.#cxTarget(this.#opened)) return;
      // The tutorial's bubble stands beside the window, and its key is pressed with the window open.
      if (this.#teaching !== undefined && this.#cxBubble.contains(to)) return;
      this.#shutCard(false);
    });
  }

  #tip(name: CxTarget | undefined): void {
    if (this.#tipped === name) return;
    this.#tipped = name;
    this.#drawTip();
    this.#placeOver();
  }

  #toggleCard(name: CxTarget): void { if (this.#opened === name) this.#shutCard(true); else this.#openCard(name); }

  /**
   * A card opens with the focus on its first action; one with nothing to do leaves the focus on its target, and its line is read out.
   * cx's card takes the focus itself, as a dialog does, and Tab walks its controls from there.
   */
  #openCard(name: CxTarget): void {
    this.#said = this.#said?.stays === "act" ? undefined : this.#said;
    this.#hushNewer();
    this.#opened = name;
    this.#cardStood = undefined;
    this.#ccHeld = [];
    this.#tipped = undefined;
    // The draw reads the figure: nothing has been read for this opening.
    this.#contextAfter = undefined;
    // The window's reads start before its first drawing, so that drawing holds nothing an earlier opening was answered.
    const computer = this.#surface(name) === this.#computer.element;
    if (computer) this.#readComputer();
    this.#drawCx();
    if (this.#surface(name) === this.#ccCard) { this.#ccCard.focus({ preventScroll: true }); return; }
    if (computer) { this.#computer.open(); this.#placeOver(); this.#watchLoad(); }
  }

  /**
   * How full the context is, asked of pi while cx's card is open and the computer is on: as the card opens, and again once a compaction
   * or a turn has ended. The figure last read stays drawn until the next read answers, and an answer with no figure leaves none; only the
   * newest read is drawn.
   */
  #readContext(): void {
    const drawn = this.#scene;
    if (this.#opened !== "cx" || (drawn?.kind !== "on" && drawn?.kind !== "working")) return;
    this.#contextAfter = `${this.#visit.compactions} ${this.#visit.atWork}`;
    const ask = ++this.#contextAsk;
    void this.backend.command({ type: "get_session_stats" }).then(contextFill, () => undefined).then((context) => {
      if (ask !== this.#contextAsk || this.#opened !== "cx") return;
      this.#context = context;
      this.#drawCard();
    });
  }

  /**
   * What the computer's window reads as it opens, beside what the page holds: 永不 and the idle minutes as the account holds them, the
   * month's figure as 用量 reads it under 本月, and how many plugins are installed. A read that fails leaves its part unsaid.
   */
  #readComputer(): void {
    // One count orders the window's asks: each opening and each change of the idle setting takes the next. The idle setting is drawn
    // from the newest ask's answer alone, so an older read or change cannot replace a newer one; the month and the plugins only from
    // the opening still shown.
    // What the last opening read stays drawn while this one's reads are on their way, and an answer that reads the same draws nothing.
    // The parts held are drawn too, the window's last else the page's own account read's, until this opening's read of them answers.
    const ask = ++this.#computerAsk;
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    const held = this.#computerRead.parts ?? me?.parts;
    this.#computerRead = { ...this.#computerRead, ...(held === undefined ? {} : { parts: this.#asRuns(held) }), opened: ask, reading: true };
    const took = (part: ComputerRead): void => this.#tookComputer(ask, part);
    void this.backend.keptAwake().then((awake) => took(awake === undefined ? {} : { awake }), () => undefined);
    // An organization's member is charged for no hours of the computer: their month draws nothing, never a $0.
    if (me?.organization?.role !== "member") void this.backend.spending("month").then((spent) => took({ month: spent.kinds.box_time + spent.kinds.box_storage + spent.kinds.box_egress }), () => undefined);
    // A computer up before its tree is the model user's answers that it is not yet, and is asked again as the Plugins page asks it, for
    // as long as this opening is shown.
    const plugins = (): void => {
      void this.backend.packages().then((list) => took({ plugins: list.packages.length }), (error: unknown) => {
        if (!(error instanceof ComputerPending)) return;
        setTimeout(() => { if (this.#computerRead.opened === ask && this.#opened === "computer") plugins(); }, PENDING_AGAIN_MS);
      });
    };
    plugins();
    // The parts as Fly says them now: the page's own account read may be from before the computer was switched on.
    const asked = this.#visit.asking();
    const parts = this.backend.me();
    void parts.then((me) => { this.#visit.heardAccount(me, asked); }, () => undefined);
    this.#partsFrom(parts);
  }

  #tookComputer(ask: number, part: ComputerRead): void {
    if (this.#computerRead.opened !== ask || (part.awake !== undefined && ask !== this.#computerAsk)) return;
    const read = { ...this.#computerRead, ...part };
    if (JSON.stringify(read) === JSON.stringify(this.#computerRead)) return;
    this.#computerRead = read;
    this.#drawCard();
    this.#tellPages();
    this.#placeOver();
  }

  /** The open window's count of plugins from the list the Plugins queue took as an entry left it: the window reads it once, at its opening. */
  #installed(count: number): void {
    const ask = this.#computerRead.opened;
    if (this.#opened !== "computer" || ask === undefined) return;
    this.#tookComputer(ask, { plugins: count });
  }

  /** Counts the reads the window takes its parts from: an answer is taken only if no later read was asked. */
  #partsAsk = 0;

  /** The processor's and the memory's figures are a running computer's alone: one asleep or starting keeps only its storage's. */
  #asRuns(parts: Parts): Parts {
    if (this.#visit.computer !== "off" && this.#visit.computer !== "starting") return parts;
    const { cpu: _cpu, memory: _memory, ...kept } = parts;
    return kept;
  }

  /**
   * The parts from an account read, taken while the same opening shows and no later read of them was asked; a read with none leaves
   * what the window holds. The hourly price is that same answer's alone, and an answer with none clears the one shown.
   */
  #partsFrom(read: Promise<Me | undefined>): void {
    const opened = this.#computerRead.opened, order = ++this.#partsAsk;
    const done = (): void => { if (this.#computerRead.opened === opened && order === this.#partsAsk) this.#computerRead = { ...this.#computerRead, reading: false }; };
    void read.then((me) => {
      if (me?.kind !== "signed_in" || this.#computerRead.opened !== opened) { done(); this.#drawCard(); return; }
      if (order === this.#partsAsk) this.#computerRead = { ...this.#computerRead, ...(me.parts === undefined ? {} : { parts: this.#asRuns(me.parts) }), rate: me.hourUnits === undefined ? {} : { units: me.hourUnits } };
      done();
      // Drawn even with no parts: the same answer brings 开机时间.
      this.#drawCard();
      this.#placeOver();
    }, () => { done(); this.#drawCard(); });
  }

  /**
   * The open window follows its computer: one off or starting keeps its storage's figure and drops the processor's and the memory's. One
   * that comes on is drawn so at an account answer, which is the window's read too, and brings 开机时间.
   */
  #followComputer(): void {
    const box = this.#visit.computer;
    const parts = this.#computerRead.parts;
    if ((box === "off" || box === "starting") && (parts?.cpu !== undefined || parts?.memory !== undefined)) this.#computerRead = { ...this.#computerRead, parts: this.#asRuns(parts) };
  }


  /**
   * While cx's computer is shown, in its window or in Settings, and it is on, the account is read again on the supplier's beat for the
   * processor's and the memory's figures. This one place decides the beat for both: it is asked again whenever the visit changes, the
   * window opens or Settings shows or leaves the section, so the beat starts when the computer comes on with either shown and stops
   * when neither is shown or the computer is not on.
   */
  #watchLoad(): void {
    const shown = (): { readonly window: boolean; readonly any: boolean } => {
      const window = this.#computer.opened && this.#opened === "computer";
      return { window, any: (window || this.#sectionWatched) && this.#visit.computer === "on" };
    };
    if (!shown().any) { clearTimeout(this.#loadTimer); this.#loadTimer = undefined; return; }
    if (this.#loadTimer !== undefined) return;
    const tick = (): void => {
      const now = shown();
      if (!now.any) { this.#loadTimer = undefined; return; }
      const read = this.#readAccount();
      if (now.window) this.#partsFrom(read);
      void read.then((me) => { if (me?.kind === "signed_in" && this.#sectionWatched) this.#window.watched(me); }, () => undefined);
      this.#loadTimer = setTimeout(tick, LOAD_EVERY_MS);
    };
    this.#loadTimer = setTimeout(tick, LOAD_EVERY_MS);
  }

  #windowView(drawn: Scene): WindowView {
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    // Money as 用量 prints it, so the month's figure reads here as it does there.
    const now = this.backend.now();
    const w = me === undefined ? undefined : writer({ language: this.language, say: this.#say, money: me.money, year: new Date(now).getFullYear() });
    const money = (units: number | undefined): string | undefined => (w === undefined || units === undefined ? undefined : w.money(units));
    const due = this.#visit.sleepDueAt;
    return {
      kind: this.#restarting ? "restarting" : drawn.kind, left: due === undefined ? undefined : due - Date.now(), asking: this.#visit.asked !== undefined, failed: this.#visit.failed === "close" ? "off" : this.#visit.failed === "restart" ? "restart" : undefined, shutting: this.#turning,
      awake: this.#computerRead.awake, newer: me?.newer === true, hour: me === undefined || this.#computerRead.rate?.units === undefined ? undefined : hourPrice(this.#computerRead.rate.units, me.money),
      // A member's month is never drawn, though the card still holds one read while the account was its admin.
      month: me?.organization?.role === "member" ? undefined : money(this.#computerRead.month), member: isMember(me), boxWorks: this.#visit.boxWorks,
      // The day and the time with a space between them in both languages, as the window's signed line reads: "Today 14:02".
      since: me?.onSince === undefined ? undefined : `${dayName(me.onSince, now, this.language, this.#dayWords())} ${clockTime(me.onSince)}`,
      plugins: this.#computerRead.plugins, parts: this.#computerRead.parts, size: me?.size, larger: me?.size === undefined || me.sizes === undefined || isMember(me) ? undefined : { cpu: nextUp(me.size, "cpu") !== undefined, memory: nextUp(me.size, "memory") !== undefined }, reading: this.#computerRead.reading === true, state: drawn.state, dot: drawn.signals.dot, reason: drawn.signals.reason, lang: this.language,
    };
  }

  /** A press in the window: a restart is the window's to watch until it ends; the rest are the card's actions. */
  #computerDoes(act: Exclude<WindowAct, "help">): void {
    if (act === "restart" || act === "stopRestart") { void this.#restart(); return; }
    const visit = this.#visit;
    if (act === "off" || act === "stopOff") { void this.#shut(act).then(() => this.draw()); this.draw(); return; }
    const leading = (this.#road === "1.3" || this.#road === "1.4") && (act === "on" || act === "retry");
    void visit.wake().then(() => this.draw());
    // In the tutorial the window leaves with the press, as its own × shuts it, and the road goes on: the status row says the computer is
    // starting, and the desk's computer shows it. 重试 is that press again.
    if (leading) this.#shutCard(true);
  }

  /** The account is read again once the computer is back: it says then whether it runs the platform's image, and since when. */
  /** The restart, and the account as read after it, where that read answered. */
  async #restart(size?: Size, unfit?: (size: Size) => void): Promise<{ readonly on: boolean; readonly read?: SignedIn }> {
    if (this.#restarting) return { on: false };
    this.#restarting = true;
    this.#hushNewer();
    this.#drawCx();
    this.#window.followPower();
    const on = await this.#visit.restart(size, unfit).catch(() => false);
    const read = this.#readAccount();
    this.#partsFrom(read);
    // 「cx 的电脑」 shown takes its readings from this read, as the beat hands it them.
    const me = await read.catch(() => undefined);
    if (me?.kind === "signed_in" && this.#sectionWatched) this.#window.watched(me);
    this.#restarting = false;
    this.draw();
    this.#window.followPower();
    return me?.kind === "signed_in" ? { on, read: me } : { on };
  }

  /** 永不 and the idle minutes, for the board's pages and a waiting version's line; one the window read or the seller set meanwhile is newer than this answer. */
  async #readAwake(): Promise<Awake | undefined> {
    const was = this.#computerRead.awake;
    const awake = await this.backend.keptAwake().catch(() => undefined);
    if (awake === undefined || this.#computerRead.awake !== was) return undefined;
    this.#computerRead = { ...this.#computerRead, awake };
    this.#drawCx();
    this.#tellPages();
    return awake;
  }

  /** 永不 or a time, written for the account; the page then holds what the platform answered to the newest choice, its window shut or not. */
  async #setAwake(on: boolean, minutes: number): Promise<void> {
    const set = ++this.#awakeSet;
    const row = await this.backend.setAwake(on, minutes);
    if (set !== this.#awakeSet) return;
    this.#computerAsk++; // what the window has asked until now may answer with what the account held before
    const awake: Awake = { ...this.#computerRead.awake, ...(row?.on === undefined ? { on } : { on: row.on }), minutes: row?.minutes ?? minutes };
    this.#computerRead = { ...this.#computerRead, awake };
    // 永不 answered: the time left to a switch-off that no longer comes is drawn no more, before the computer's own word of it.
    if (awake.on === true) this.#visit.sleepDueAt = undefined;
    this.#drawCard();
    this.#tellPages();
  }

  /** The chat's sides as they are seen: a board beside it at its widest stands over the page's right edge. */
  #chatSides(): { readonly left: number; readonly right: number } {
    const { left, right } = this.#page.getBoundingClientRect();
    return { left, right: this.#column.open && this.#column.beside ? Math.min(right, this.#column.element.getBoundingClientRect().left) : right };
  }

  /** A card's left, kept inside the chat as it is seen. */
  #withinChat(node: HTMLElement, left: number): number {
    const chat = this.#chatSides();
    return Math.max(chat.left + CARD_EDGE, Math.min(left, chat.right - node.offsetWidth - CARD_EDGE));
  }

  /**
   * The computer's window stands over the chat, its left edge with the desk's, its foot just over the computer, never wider than the
   * chat and never over the message box: where the room above is short, its body scrolls within it.
   */
  #overWindow(): void {
    const node = this.#computer.element;
    const at = this.#cxTarget("computer").getBoundingClientRect();
    const band = this.#windowBand;
    node.style.maxHeight = `${Math.max(WINDOW_LEAST, at.top - CARD_GAP - CARD_EDGE - band)}px`;
    const chat = this.#chatSides();
    node.style.maxWidth = `${chat.right - chat.left - 2 * CARD_EDGE}px`;
    node.style.left = `${this.#withinChat(node, this.#status.getBoundingClientRect().left)}px`;
    node.style.top = `${Math.max(CARD_EDGE, at.top - CARD_GAP - band - node.offsetHeight)}px`;
    this.#computer.fit();
  }

  /**
   * The way on from a turn the balance refused, told by what the seller holds at the model's card: nothing of their own, the card's
   * Settings with its balance's switch rung; a key or a sign-in, the menu, to choose a model their own way pays, where it has a row to pick.
   */
  #balanceOff(model: { readonly provider: string; readonly id: string }): { readonly words: "stream.turnOn" | "stream.chooseAgain"; readonly go: () => void } | undefined {
    const card = makerOf(model.provider, model.id);
    if (card === undefined) return undefined;
    const glance = this.#glance;
    const own = [...(glance?.providers ?? []).filter((one) => one.ownKey), ...(glance?.accounts ?? []).filter((one) => one.signedIn)].some((one) => PROVIDERS[one.id]?.card === card);
    // A way held but switched off, with no way on at any card, leaves the menu nothing to pick: the way on is the card's own Settings.
    if (own && glance?.menu?.length !== 0) return { words: "stream.chooseAgain", go: () => this.#chooseModel() };
    return { words: "stream.turnOn", go: () => { this.#catalogue.askWay(card, "platform"); location.hash = `#/plugins/p/${encodeURIComponent(card)}/settings`; } };
  }

  /** Opens the model card from cx's card, which opens first: the control lives on its row. */
  #chooseModel(): void {
    // The press that opens the card from the conversation is the card's own: its click, reaching the page, shuts nothing.
    this.#pressedIn = true;
    if (this.#opened !== "cx") this.#openCard("cx");
    this.#cc.models.open();
    this.#cc.fit();
  }

  /** Closed by the person's own key or choice, the focus goes back to the target the card opened from; closed by a click or a focus elsewhere, it stays where they put it. */
  #shutCard(back: boolean): void {
    const name = this.#opened;
    if (name === undefined) return;
    this.#opened = undefined;
    this.#cardStood = undefined;
    this.#ccHeld = [];
    // The model card and the level's close with cx's card; the context's figure stays drawn and is asked again at the next opening.
    this.#cc.closeMenus();
    this.#computer.close();
    this.#computerAsk++;
    this.#contextAsk++;
    this.#drawCx();
    if (back) this.#cxTarget(name).focus({ preventScroll: true });
  }

  /** What cx said of a start that did not happen goes when the person does something: types, clicks or sends. */
  #hush(): void {
    if (this.#said?.stays !== "act") return;
    this.#said = undefined;
    this.#drawCx();
  }

  /** cx says again that the page is reconnecting: a Send met a platform out of reach. */
  #sayReconnecting(): void {
    this.#said = { key: "status.reconnecting", stays: "moment", until: Date.now() + READY_WORD_MS };
    this.#drawCx();
  }

  /** A keystroke in the composer: cx's next hand strikes, and it types on until the person has stopped a moment. */
  #typed(): void {
    this.#hush();
    clearTimeout(this.#typing);
    this.#typing = setTimeout(() => { this.#typing = undefined; this.#drawCx(); }, TYPING_MS);
    this.#drawCx();
    if (this.#scene?.signals.typing === true) this.#cx.scene!.tap();
  }

  /** An action chosen from a card: the card closes, the focus goes back to its target, and the page draws again when the box has answered. Help is a link, and goes where the account menu's goes. */
  #does(act: Exclude<Act, "help">): void {
    const visit = this.#visit;
    // A tidy is watched on cx's card: it stays open, its first row changed in place as the tidy runs and ends.
    if (act !== "compact") this.#shutCard(true);
    const done: Promise<unknown> = act === "on" || act === "retry" ? visit.wake() : act === "off" ? visit.sleep() : act === "stopOff" ? visit.stopAndSleep() : act === "stop" ? visit.stop() : visit.compact();
    void done.then(() => this.draw());
  }

  /** The close a key asked for: the key turns from the press until the platform's 正在关机, and stands again where the close was not taken. */
  #shut(act: "off" | "stopOff"): Promise<unknown> {
    this.#shutting = true;
    return (act === "off" ? this.#visit.sleep() : this.#visit.stopAndSleep()).then((taken) => { if (!taken) this.#shutting = false; });
  }

  /** A close is out while the computer is still on: the window's switch-off key turns, whichever of the two stands. */
  get #turning(): boolean {
    if (this.#visit.computer !== "on") this.#shutting = false;
    return this.#shutting;
  }

  #words(said: Word): string { return this.#say(said.key, said.values); }
  /** A target's title, with what was asked of it and did not happen after it. */
  #title(card: Scene["cards"]["computer"]): string { return card.undone === undefined ? this.#words(card.title) : `${this.#words(card.title)}${this.language === "zh" ? "。" : ". "}${card.undone}`; }

  /** Why cx's computer is off as the corner reads it, in the words the page prints for each cause; nothing where it has none. */
  #offWhy(): UploadWhy | undefined {
    const visit = this.#visit;
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    const kind = kindOf({ pending: me?.box === "pending", computer: visit.computer, atWork: visit.atWork, refusal: visit.blocked, floor: me?.balance?.can_open === false, unreachable: visit.unreachable });
    return kind === "balance" ? "cx.say.balance" : kind === "unreachable" || kind === "unreachableAsleep" ? "status.unreachable" : kind === "failed" ? "cx.say.failed" : undefined;
  }

  /**
   * cx at its computer, from what the page already knows (`scene`): the drawing, each target's card, and what cx says as a kind begins.
   * A word that goes by itself lasts a few seconds, and the page draws again at its end and as each minute of the computer's time left
   * passes. An open card stays when the new drawing changes its actions, its presses changed in place.
   */
  #drawCx(): void {
    this.#roadLater();
    const visit = this.#visit;
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    const balance = me?.balance;
    const now = Date.now();
    const low = balance?.available !== undefined && me !== undefined && balance.available < 100 * me.money.unitsPerMinor;
    const was = this.#scene;
    const read = scene({
      pending: me?.box === "pending", computer: visit.computer, stream: visit.stream, atWork: visit.atWork, unstarted: visit.unloaded !== undefined, refusal: visit.blocked,
      floor: balance?.can_open === false, unreachable: visit.unreachable, asking: visit.asked !== undefined,
      low, typing: this.#typing !== undefined, draft: this.#draft.value.length, sleepDueAt: visit.sleepDueAt, now, restarting: this.#restarting,
      newer: this.#newerWaits(me), member: isMember(me), boxWorks: visit.boxWorks,
    });
    // While the tutorial's answer plays, cx writes beside it as beside an answer being written; the computer is free, so nothing is
    // offered to stop.
    const played = this.#played && read.kind === "on" ? { ...read, state: "writing" as const, out: true, signals: { ...read.signals, dot: "working" as const } } : read;
    const asleepOr = this.#writing !== undefined ? { ...played, out: true } : played;
    // A switch-off or a restart that did not happen: the computer carries the mark until the account says otherwise, or the next press.
    const undone = (asleepOr.kind === "on" || asleepOr.kind === "working") && (visit.failed === "close" || visit.failed === "restart") ? visit.failed : this.#unsaved && (asleepOr.kind === "on" || asleepOr.kind === "working") ? "awake" as const : undefined;
    const mark = undone ?? (asleepOr.kind === "failed" ? "failed" as const : undefined);
    const drawn = undone === undefined ? asleepOr : { ...asleepOr, cards: { ...asleepOr.cards, computer: { ...asleepOr.cards.computer, undone: undone === "awake" ? this.#say("sw.moveFailed") : this.#say("cx.failed", { action: this.#say(ASKED_WORDS[undone]) }) } } };
    if (mark !== this.#undone) {
      this.#undone = mark;
      fill(this.#cxMark, mark === undefined ? noSignal() : failedMark());
      if (mark === "failed") this.#hear(this.#words(drawn.cards.computer.title));
      if (undone !== undefined) this.#hear(drawn.cards.computer.undone ?? "");
    }
    this.#scene = drawn;
    this.#boardFollows();
    if (was?.speaks !== drawn.speaks) {
      const word = begins(was?.speaks, drawn.speaks);
      this.#said = word === undefined ? undefined : { ...word, until: word.stays === "moment" ? now + READY_WORD_MS : Infinity };
    }
    // Nothing is said in the computer's last minute before its own sleep: a word already up ends as the minute begins. Nor while the
    // line beside cx says why the box takes no message: it is said there once.
    const last = drawn.kind === "on" && visit.sleepDueAt !== undefined && visit.sleepDueAt - now <= MINUTE_MS;
    if (this.#said !== undefined && (now >= this.#said.until || last || this.#boxLine() !== undefined || this.#stoppedLine() !== undefined)) this.#said = undefined;
    // cx's card and the computer's window stay when what they offer changes, their rows changed in place. On cx's card, an action
    // that went from under the focus leaves the focus on the card; the computer's window keeps its own focus.
    const opened = this.#opened;
    if (opened !== undefined && was !== undefined && was.cards[opened].acts.join() !== drawn.cards[opened].acts.join() && this.#surface(opened) === this.#ccCard) {
      this.#refocus = document.activeElement !== null && this.#inCard(document.activeElement);
    }
    // A purchase holds cx at work, watching the rows, the hand up as the receipt nears, reading it once landed, however the turn goes on.
    const hold = this.#bar.hold();
    const state = hold.busy && drawn.kind !== "unreachable" && (drawn.state === "ready" || drawn.state === "writing") ? "analysing" : drawn.state;
    if (this.#cx.state !== state) this.#cx.set(state);
    this.#cx.scene!.update({ ...drawn.signals, receipt: hold.receipt, catching: hold.catching, awake: this.#leads, lang: this.language });
    const said = this.#said;
    // What cx says as a kind begins comes first; at rest at its desk with nothing else to say, cx says a new version waits, as a way to
    // the computer's window. Not while the box takes no message, whose reason stands beside cx: the saying is not spent then.
    const newer = said === undefined && !drawn.out && drawn.kind === "on" && this.#boxLine() === undefined && this.#stoppedLine() === undefined && this.#saysNewer(me, now);
    const words = newer ? `newer:${this.#say("cx.say.newer")}` : said === undefined ? "" : this.#say(said.key);
    const taught = this.#teaching !== undefined && this.#teaching.step.own !== true;
    if (this.#teaching !== undefined && taught) {
      // A guided step's bubble holds its own words while the step stands; what cx would say at its desk waits for it to end.
      this.#bubbleSaid = undefined;
      this.#cxBubble.classList.remove("go");
      this.#cxBubble.classList.toggle("quiet", this.#teaching.step.words === null);
    } else if (words !== this.#bubbleSaid) {
      this.#bubbleSaid = words;
      if (newer) fill(this.#cxBubble, h("button", { type: "button", "data-key": "newer", onclick: () => this.#openCard("computer") },
        h("span", {}, this.#say("cx.say.newer")), h("span", { class: "step-go", "aria-hidden": "true" }, "›")));
      else fill(this.#cxBubble, words);
    }
    if (!taught) {
      this.#cxBubble.classList.toggle("go", newer);
      this.#cxBubble.classList.toggle("quiet", !newer && (said === undefined || drawn.out));
    }
    keep(this.#cxMark, "hidden", !drawn.mark && mark === undefined);
    for (const name of CX_TARGETS) {
      const target = this.#cxTarget(name);
      keepAttribute(target, "aria-controls", this.#surface(name).id);
      keepAttribute(target, "aria-label", this.#title(drawn.cards[name]));
      keepAttribute(target, "aria-expanded", this.#opened === name ? "true" : "false");
    }
    this.#drawCard();
    // A compaction or a turn that ended while cx's card is open changes the figure: it is read again.
    if (this.#opened === "cx" && this.#contextAfter !== `${visit.compactions} ${visit.atWork}`) this.#readContext();
    this.#drawTip();
    this.#drawLine(drawn.kind === "starting", now);
    this.#placeSoon();
    this.#placeOver();
    this.#arm(now);
  }

  /**
   * A new version waits on a computer kept on, which takes it only at a restart (decision D227: nothing restarts it for the seller). 永不
   * is read with the glance.
   */
  #newerWaits(me: SignedIn | undefined): boolean {
    if (me?.newer !== true) return false;
    const awake = this.#computerRead.awake;
    return (awake?.on ?? awake?.waiting ?? false) === true;
  }

  /**
   * cx says it once while it is at rest and not again for seven days: the first saying is written down for the account, and in this page
   * it stays said, through cx's work, until the seller answers it.
   */
  #saysNewer(me: SignedIn | undefined, now: number): boolean {
    if (this.#newerHushed || me === undefined || !this.#newerWaits(me)) return false;
    if (this.#newerSaying) return true;
    const key = `${NEWER_KEY}:${me.account}`;
    if (now - Number(localStorage.getItem(key)) < NEWER_AGAIN_MS) return false;
    localStorage.setItem(key, String(now));
    this.#newerSaying = true;
    return true;
  }

  /** The seller answered what cx said of the new version: it goes, and is not said again in this page. Whether it was being said. */
  #hushNewer(): boolean {
    const was = this.#newerSaying && !this.#newerHushed;
    if (this.#newerSaying) this.#newerHushed = true;
    return was;
  }

  /** What a target's press opens: cx's own card, or the computer's window. */
  #surface(name: CxTarget): HTMLElement {
    return name === "cx" ? this.#ccCard : this.#computer.element;
  }

  /** The acts drawn for a card, each a button but help, a link; they are made again only when they change. */
  #act(act: Act): HTMLElement {
    return act === "help"
      ? h("a", { href: this.backend.links.help, "data-act": act, onclick: () => this.#shutCard(true) })
      : act === "compact" ? tip(h("button", { type: "button", "data-act": act, onclick: () => this.#does(act) }), () => [this.#say("cx.compactHint")])
      : h("button", { type: "button", "data-act": act, onclick: () => this.#does(act) });
  }

  /** The open card, filled for its target. Its actions are drawn again only when they change, so a change of words leaves the focus on the action it was on. */
  #drawCard(): void {
    const name = this.#opened;
    const drawn = this.#scene;
    const surface = name === undefined ? undefined : this.#surface(name);
    this.#cxPlace.classList.toggle("open", surface !== undefined);
    this.#cxPlace.classList.toggle("cc", surface === this.#ccCard);
    keep(this.#ccCard, "hidden", surface !== this.#ccCard);
    if (surface !== this.#computer.element) this.#computer.close();
    else if (drawn !== undefined) { this.#followComputer(); this.#computer.update(this.#windowView(drawn)); }
    if (surface !== this.#ccCard) this.#cc.figure(undefined);
    // A shut card says nothing: its status would go on reading the state it was opened on.
    if (name === undefined || drawn === undefined) { this.#offered = undefined; this.#ccTitle.textContent = ""; return; }
    const card = drawn.cards[name];
    if (surface === this.#ccCard) this.#drawCxCard(drawn, card.acts);
  }

  /**
   * cx's card, as its rows stand now. Stop stands beside the title while cx works; the context's row stands while the computer is on, its
   * figure as pi last answered it, and Summarise at its end while cx is at rest. The model, the level and the note stand in every state.
   */
  #drawCxCard(drawn: Scene, acts: readonly Act[]): void {
    keep(this.#ccTitle, "textContent", this.#words(drawn.cards.cx.title));
    // The card's face keeps its eyes open with cx's while the tutorial leads.
    const face = this.#leads && (drawn.state === "sleeping" || drawn.state === "waking") ? "ready" : drawn.state;
    this.#cc.figure(face);
    // Right after a tidy the row says so alone, as the signed frame does: pi would refuse a second until the context has a figure again.
    const tidied = this.#context === null;
    const live: readonly Act[] = acts.filter((act) => act !== "compact"), tail = acts.filter((act) => act === "compact" && !tidied);
    const head = this.#opened === "cx" ? [...this.#ccHeld, ...live.filter((act) => !this.#ccHeld.includes(act))] : live;
    this.#ccHeld = this.#opened === "cx" ? head : [];
    const gone = head.filter((act) => !live.includes(act));
    const offered = `cc ${head.join()} ${gone.join()} ${tail.join()}`;
    if (offered !== this.#offered) {
      this.#offered = offered;
      fill(this.#ccHeadActs, ...head.map((act) => { const one = this.#act(act); if (gone.includes(act) && one instanceof HTMLButtonElement) one.disabled = true; return one; }));
      this.#arrangeCard();
      // 整理上下文 carries a tip: it is closed before the button is made again.
      hideTipWithin(this.#ccContextActs);
      fill(this.#ccContextActs, ...tail.map((act) => this.#act(act)));
    }
    if (this.#refocus && !this.#ccCard.contains(document.activeElement)) this.#ccCard.focus({ preventScroll: true });
    this.#refocus = false;
    this.#actWords(this.#ccCard);
    const runs = drawn.kind === "on" || drawn.kind === "working";
    this.#cc.context(runs, this.#context, this.language);
  }

  /** cx's card laid out from the icon that opened it (`FaceCard.arrange`): over cx, with 停止 to press in the head, the head is the foot. */
  #arrangeCard(): void {
    const under = this.#ccCard.classList.contains("under");
    this.#cc.arrange(under, !under && this.#ccHeadActs.childElementCount > 0);
  }

  /** Each act's words, in the page's language. */
  #actWords(within: HTMLElement): void {
    for (const one of within.querySelectorAll<HTMLElement>("[data-act]")) {
      const act = one.dataset["act"] as Act;
      const words = this.#say(ACT_WORDS[act]);
      // The address as words to copy, as the account menu prints it: not every seller has a mail program that opens.
      const address = this.backend.links.help.replace(/^mailto:/, "");
      if (act !== "help" || address === this.backend.links.help) keep(one, "textContent", words);
      else if (one.textContent !== `${words}${address}`) fill(one, words, h("span", { class: "quiet" }, address));
    }
  }

  /**
   * The label a hover or the keyboard's focus shows: the card's title, where the card would open. It has no tail, since cx is not the
   * one speaking, and cx says nothing while it shows — but a word that stays until the person acts is shown in the label's place for as
   * long as it stays: a card chosen with the keyboard leaves the focus on its target, and what the choice came to is said where the eye is.
   */
  #drawTip(): void {
    const name = this.#tipped;
    // While cx's word is a press it keeps its place: no label over either target (the signed prototype's `showTip`).
    const shown = name !== undefined && this.#opened === undefined && this.#scene !== undefined && !this.#cxBubble.classList.contains("go") && this.#teaching === undefined;
    this.#cxTip.hidden = !shown;
    this.#cxPlace.classList.toggle("tipped", shown);
    const said = shown && this.#said?.stays === "act" ? this.#said : undefined;
    // The bubble is the status a screen reader hears: under a label that carries its word it leaves the eye and stays for the ear.
    this.#cxPlace.classList.toggle("said", said !== undefined);
    if (shown) this.#cxTip.textContent = said !== undefined ? this.#say(said.key) : this.#scene!.cards[name].undone ?? this.#words(this.#scene!.cards[name].title);
  }

  /**
   * A guided step at the key `key` finds (read each time, as a draw may draw the key anew): cx stands beside it where the placement
   * finds room (guide-place.ts), hops there, and once landed points at it, the key ripples and cx's bubble says `words` with 跳过
   * pressing `skipped`, 跳过 next after the key in the order, the bubble inside the modal dialog that holds the key, if one does.
   * `null` ends it: cx goes home and its bubble is what it says at its desk again. The window's size changing places it again.
   */
  guide(step: GuideStep | null): void {
    this.#teaching?.end();
    this.#teaching = undefined;
    this.#keyless = false;
    this.#keyWatch.disconnect();
    this.#entryWatch.disconnect();
    this.#ripple.show(null);
    // The close mark's tip goes with it.
    hideTipWithin(this.#cxBubble);
    const scene = this.#cx.scene!;
    scene.point(null);
    if (step === null) {
      this.#streamView.giveWay(null);
      this.#catalogue.giveWay(null);
      this.#cxBubble.classList.remove("teach", "left", "under", "side", "ends");
      this.#cxBubble.replaceChildren();
      standAt(this.#cxBubble, this.#cxPlace, null, null);
      this.#bubbleSaid = undefined;
      this.#windowBand = 0;
      scene.layer(null);
      scene.goTo(null);
      this.draw();
      return;
    }
    if (step.words === null) {
      this.#cxBubble.classList.remove("teach", "left", "under", "side", "ends", "go");
      this.#cxBubble.replaceChildren();
      standAt(this.#cxBubble, this.#cxPlace, null, null);
      this.#bubbleSaid = undefined;
      this.#cxBubble.classList.add("quiet");
      this.#teaching = { step, end: () => undefined };
    } else {
      // The keyboard on the bubble's key stays on it as the bubble gains its press line.
      const held = this.#cxBubble.contains(document.activeElement);
      teach(this.#cxBubble, step.words, step.skipped);
      // On the Plugins page the draw does not reach cx's own, which is what shows a step's bubble: it is shown here.
      this.#cxBubble.classList.remove("go", "quiet");
      this.#teaching = { step, end: tabBeside(document, this.#cxBubble, step.within ?? step.key) };
      if (held) this.#cxBubble.querySelector<HTMLElement>('[data-act="skip"]')?.focus({ preventScroll: true });
    }
    if (step.card === undefined) this.#windowBand = 0;
    this.draw();
    this.#placeStep(true);
  }

  /**
   * cx and the bubble of the step standing, placed beside its key again: at the step's start and at each resize. The bubble is not built
   * again, so the keyboard stays where it was in it; a new step's (`fresh`) is held unseen until cx lands.
   */
  #placeStep(fresh = false): void {
    const teaching = this.#teaching;
    if (teaching === undefined) return;
    const step = teaching.step;
    const scene = this.#cx.scene!;
    // Read after the draw, which may draw the key anew.
    const key = step.key();
    this.#standsBy = nameOfKey(key);
    // A key that is not on the page (the Plugins page's list still being read, a card just closed, another page opened in the middle of
    // a step) holds the bubble unseen and gives the page's band back; the page's next change reads the road again, which places the
    // step once the key is there.
    // Coming back from another page, the key can be read before its page is put back (the Plugins list, the chat), where it
    // has no box yet; it is held like a key not there, and placed once its page is in.
    const unplaced = key !== null && key.getClientRects().length === 0;
    this.#keyless = key === null || unplaced;
    this.#keyWatch.disconnect();
    this.#entryWatch.disconnect();
    if (key === null || unplaced) {
      this.#giveBack();
      this.#cxBubble.classList.add("hold");
      // Where the page drew away what cx stood by, cx goes home; where that is not there yet, cx waits where the seller
      // last saw it, over the Plugins page, whose scroller would cut it.
      const quiet = step.words === null || step.rest === true;
      if (quiet) { scene.point(null); this.#ripple.show(null); }
      if (quiet && this.#stands?.step === step) { scene.layer(null); scene.goTo(null); }
      else if (this.route === "plugins" && this.#cxSlot.querySelector("svg")?.getAttribute("data-away") === "true") scene.layer(this.root);
      this.#keyWatch.observe(this.#catalogue.element, { childList: true, subtree: true });
      if (unplaced) this.#keyWatch.observe(this.#main, { childList: true, subtree: true });
      return;
    }
    // A wait or a way ends by what the Plugins page draws, which the page's own draw does not always follow.
    if ((step.words === null || step.rest === true || this.#stood === "back")) this.#keyWatch.observe(this.#catalogue.element, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-busy", "aria-selected"] });
    if (this.#stood === "back") this.#entryWatch.observe(this.#history.element, { childList: true, subtree: true });
    // At its desk (the key is its own computer, or cx itself) cx stays in its seat, points at its computer's screen or at itself, and
    // only its bubble is placed; else it goes out beside the key and points at it from outside its edge.
    // A key on the computer's window is beside a card, not at the desk.
    const card = step.card?.() ?? null;
    const desk = this.#cxPlace.contains(key) && card === null;
    // cx and its bubble are on the layer of what they point at: in the modal dialog that holds it, over
    // the computer's window, or over the sidebar where it lies over a page that takes no press.
    const drawer = this.#page.inert && this.#sidebar.contains(key);
    // On the Plugins page cx's desk is inside the page's own scroller, which cuts what is drawn past its edge: a key in the sidebar, or the
    // button that opens it, has cx on the root's layer too.
    const beyond = this.route === "plugins" && (this.#sidebar.contains(key) || key === this.#opener);
    const modal = key.closest("dialog:modal");
    const home = modal ?? (drawer || beyond ? this.root : this.#cxPlace);
    const layer = modal ?? (drawer || beyond ? this.root : card !== null ? this.#cxPlace : null);
    // On its way over the Plugins page cx is over its scroller, past whose edge it may set out; once landed, in it, and scrolls with it.
    scene.layer(layer ?? (this.route === "plugins" ? this.root : null));
    const words = step.words !== null;
    if (words) {
      if (this.#cxBubble.parentElement !== home) home.append(this.#cxBubble);
      this.#cxBubble.classList.add("fixed");
      if (fresh) this.#cxBubble.classList.add("hold");
    }
    // The desk's computer is a press like any other; the bubble keeps off it unless it is the key.
    const deskComputer = (el: Element): boolean => el.closest("[data-target='computer']") !== null && !el.contains(key) && !key.contains(el);
    // Under the drawer the page takes no press and is dimmed: nothing of it counts.
    const mine = (el: Element): boolean => (drawer && this.#page.contains(el)) || (this.#cxPlace.contains(el) && !deskComputer(el) && card?.contains(el) !== true) || this.#cxBubble.contains(el) || el === this.#ripple.element || el.closest(".cx-over") !== null;
    const measure = (width: number | null): { readonly w: number; readonly h: number } => {
      if (!words) return { w: 0, h: 0 };
      if (width === null) fit(this.#cxBubble);
      else this.#cxBubble.style.width = `${width}px`;
      return { w: this.#cxBubble.offsetWidth, h: this.#cxBubble.offsetHeight };
    };
    let avoid: Avoid = { hard: [], surfaces: [] };
    // In the drawer, cx and its bubble stand in it.
    const within = drawer ? this.#sidebar.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const view = placeBox(within.left + EDGE, within.top + EDGE, within.width - 2 * EDGE, within.height - 2 * EDGE);
    const place = (): Placed | null => {
      avoid = obstacles(document, key, mine);
      const svg = this.#cxSlot.querySelector("svg")!.getBoundingClientRect();
      const k = svg.width / CxCharacter.SCENE_BOX.w;
      const paper = this.#cxSlot.querySelector("svg .cx-paper")?.getBoundingClientRect();
      const beside = (at: Parameters<typeof placeBeside>[0]["key"]): Placed | null => placeBeside({
        key: at,
        fig: { w: CxCharacter.BODY_BOX.w * k, h: CxCharacter.BODY_BOX.h * k },
        measure,
        avoid,
        view,
        tip: key instanceof HTMLElement ? tipWouldStand(key) : null,
        drawer,
        // At its desk the bubble stands round cx and the key together, so it keeps off both.
        ...(desk && paper !== undefined ? { at: deskOf(paper, key.getBoundingClientRect()) } : {}),
      });
      let placed = beside(key.getBoundingClientRect());
      // A key inside a field's words (the mark over the words in the message box) has them on every side, and they are no text the
      // page counts. Where no place beside it is clear and cx would stand on the field, it stands over the field's top edge and points
      // down at the key; where one is clear, it stands there.
      const field = step.within?.()?.getBoundingClientRect();
      const onField = (one: Placed): boolean => field !== undefined && [one.figure, ...(one.bubble === null ? [] : [one.bubble])].some((part) => inter(part, field) > 0);
      if (field !== undefined && placed !== null && placed.cover > 0 && onField(placed)) {
        const over = beside(field);
        if (over !== null && !onField(over)) placed = over;
      }
      if (placed !== null) {
        measure(placed.width);
        // Where no place was clear, cx stands where it covers least, and says so on its bubble.
        this.#cxBubble.dataset["squeezed"] = String(placed.cover > 0);
      }
      return placed;
    };
    let keyAt = key.getBoundingClientRect();
    const page = this.route;
    const beside = this.#beside(teaching, key);
    const landed = (placed: Placed | null): void => {
      if (this.#teaching !== teaching) return;
      // Where the page gave way to it, cx stands past its scroller's edge, and stays over it.
      const room = this.#main.getBoundingClientRect();
      const past = placed !== null && this.route === "plugins" && (placed.figure.top < room.top || placed.figure.bottom > room.bottom || placed.figure.left < room.left || placed.figure.right > room.right);
      scene.layer(layer ?? (past ? this.root : null));
      const how = !desk ? "key" : step.key()?.getAttribute("data-target") === "cx" ? "self" : "screen";
      // The arm keeps off what cx keeps off, and off the key's tooltip where cx stands clear of it, as they stand when cx lands.
      const at = step.key();
      const tip = at instanceof HTMLElement ? tipWouldStand(at) : null;
      const clear = at === null || how !== "key" ? [] : [...obstacles(document, at, mine).hard, ...(tip !== null && (placed === null || placed.figure.right <= tip.left || tip.right <= placed.figure.left || placed.figure.bottom <= tip.top || tip.bottom <= placed.figure.top) ? [tip] : [])];
      // Once the seller's press has opened another page, the arm stays on where the key was last seen, and the ring goes,
      // until the road has read that page: the step's key is another thing there.
      const here = (): boolean => this.#teaching === teaching && this.route === page;
      const now = (): DOMRectReadOnly | null => step.key()?.getBoundingClientRect() ?? null;
      if (step.rest === true) scene.point(null);
      else scene.point(desk ? now : () => (here() ? now() : beside()), how, () => clear);
      this.#ripple.show(step.within === undefined && step.rest !== true ? () => (here() ? step.key() : null) : null);
      if (words) standAt(this.#cxBubble, home, placed, placed?.bubble ?? null);
      this.#cxBubble.classList.remove("hold");
      this.#stands = placed === null || desk ? null : { step, placed, home, key: keyAt };
      this.#keepBeside();
    };
    // Beside the computer's window at the key's height. Where there is no room at its side for cx and its bubble,
    // the window rises by one band over the computer, and they stand at its lower corner or under it, in the band.
    const outside = (): Placed | null => {
      const figure = () => { const k = this.#cxSlot.querySelector("svg")!.getBoundingClientRect().width / CxCharacter.SCENE_BOX.w; return { w: CxCharacter.BODY_BOX.w * k, h: CxCharacter.BODY_BOX.h * k }; };
      const fig = figure();
      const tall = (): number => Math.ceil(measure(null).h);
      const bands = [0, tall() + 8, tall() + 8 + Math.ceil(fig.h) + GAP];
      let last: Placed | null = null;
      for (const band of bands) {
        this.#windowBand = band;
        this.#overWindow();
        avoid = obstacles(document, key, mine);
        const placed = placeOutside({ key: key.getBoundingClientRect(), card: card!.getBoundingClientRect(), fig, measure, avoid, view: placeBox(EDGE, EDGE, innerWidth - 2 * EDGE, innerHeight - 2 * EDGE), foot: band > 0 });
        if (placed === null) continue;
        last = placed;
        measure(placed.width);
        this.#cxBubble.dataset["squeezed"] = String(placed.cover > 0);
        if (placed.hard === 0) return placed;
      }
      return last;
    };
    // Where cx still covers the page's words, the page it stands over gives way by one band, worked out from none each time.
    const room = (): Placed | null => {
      const plugins = this.#catalogue.element.parentElement === this.#main;
      const give = (band: Band | null): void => { if (plugins) this.#catalogue.giveWay(band); else this.#streamView.giveWay(band?.px ?? null); };
      give(null);
      // At the step's start a key not wholly in view is brought in by the least, once: a seller's own scroll after it is not undone.
      // The key is brought to the middle, not to the window's edge, so cx has room beside it.
      if (fresh) key.scrollIntoView({ block: "center" });
      const host = (plugins ? this.#main : this.#scroller).getBoundingClientRect();
      give(giveWay(host, plugins ? ["top", "foot"] : ["foot"], (trial) => {
        give(trial);
        const at = place();
        if (at === null) return null;
        const parts = at.bubble === null ? [at.figure] : [at.figure, at.bubble];
        return { key: key.getBoundingClientRect(), cx: union(parts)!, cover: at.cover, pose: parts, under: wordsUnder(avoid.hard.filter((one) => one.word), host, parts) };
      }));
      return place();
    };
    if (desk) {
      scene.goTo(null, () => { if (this.#teaching === teaching) landed(room()); });
      return;
    }
    const placed = card !== null ? outside() : room();
    if (placed === null) return;
    // A bubble whose old place covers a press now (a sidebar drawn over it) is out of sight while cx walks to its new one.
    { const was = this.#cxBubble.getBoundingClientRect(); if (avoid.hard.some((o) => o.press === true && inter(was, o) > 0)) this.#cxBubble.classList.add("hold"); }
    keyAt = key.getBoundingClientRect();
    scene.goTo(placed.figure, () => landed(placed), beside);
  }

  /**
   * Where the key cx stands beside is, for as long as its step stands on its page; from then on, where it was last. A page
   * that changes, one the next step scrolls, or a card that shuts does not carry cx along: it sets off from where the seller last saw it.
   */
  #beside(teaching: { readonly step: GuideStep }, key: Element): () => DOMRectReadOnly {
    const page = this.route;
    const name = nameOfKey(key);
    let last = key.getBoundingClientRect();
    return () => {
      const one = this.#teaching !== teaching || this.route !== page ? null : key.isConnected ? key : teaching.step.key();
      const at = one === null || (one !== key && nameOfKey(one) !== name) ? null : one.getBoundingClientRect();
      if (at !== null && (at.width > 0 || at.height > 0)) last = at;
      return last;
    };
  }

  /** cx and its bubble stay beside what they point at as the page under them scrolls or grows. */
  #keepBeside(): void {
    const teaching = this.#teaching;
    const stands = this.#stands;
    if (teaching === undefined || stands === null || stands.step !== teaching.step) return;
    const key = teaching.step.key()?.getBoundingClientRect();
    if (key === undefined || key.width === 0) return;
    this.#cx.scene!.follow();
    const { placed } = stands;
    if (placed.bubble !== null && !this.#cxBubble.classList.contains("hold")) standAt(this.#cxBubble, stands.home, placed, { left: placed.bubble.left + key.left - stands.key.left, top: placed.bubble.top + key.top - stands.key.top });
  }

  /**
   * The tutorial, for an account it is due to: a load takes the step the page shows (guide-road.ts `loadStep`), and each draw moves it
   * to the step what the page shows is at. It ends at a load once the seller has spoken, read when the stream has served what the
   * store holds of the conversation, which it does before it asks the computer anything. Its end written, a road begun on this page still goes on to
   * its last step. The last scene waits for the chat. The lines cx said before the load were the
   * visit's, and the step a load lands on does not say its own again.
   */
  #followRoad(): void {
    // The tutorial speaks once the welcome has gone, whose end draws the page again.
    if (this.#welcoming) return;
    const me = this.#me;
    const at = this.#road;
    if (me?.kind !== "signed_in" || (me.guideClosed === true && at === undefined) || at === "closed" || this.#scene?.kind === "unknown") return;
    if (!this.#roadAsked) {
      this.#roadAsked = true;
      // With cx's computer off there is no list: a due account's is read as holding nothing, as a new one does.
      void this.backend.packages().then(({ packages, waiting }) => { this.#roadSome = DEFAULT_PACKAGES.every((name) => packages.some((one) => one.name === name) || installsIn(waiting ?? []).includes(defaultSource(name))); this.draw(); }, (error: unknown) => { this.#roadSome = !(error instanceof ComputerOff); this.draw(); });
      if (this.#member) { const read = (): void => { this.#memberRead = true; this.draw(); }; void this.#catalogue.load().then(read, read); }
      return;
    }
    if (this.#roadSome === undefined || (this.#member && !this.#memberRead)) return;
    // A press on a link is read before the page shows what it names; the address's own change reads the road again.
    if (at !== undefined && this.route === "plugins" && this.#catalogue.behind(this.#pageHash)) return;
    // cx Core Bundle once installed stays done for this page: a seller who then removes it is not asked for it again.
    const basics = this.#basics();
    if (basics !== undefined && holds(this.#catalogue.held, basics)) this.#roadSome = true;
    const seen = this.#seen();
    if (at === undefined) {
      const chat = seen.page === "chat";
      const stream = this.#visit.stream;
      if (stream.items.some((item) => item.kind === "user")) { this.#closeRoad(); return; }
      // Not known yet: the conversation is still on its way, or an earlier part of it is not on the page. An account with no computer yet has none.
      if (me.box !== "pending" && (!this.#visit.served || stream.earlier)) return;
      if (chat && seen.some && seen.power !== "off" && !heldOfPartTwo(seen) && stream.epoch === undefined) return;
      // The Plugins page opens and closes its cards with no draw of the page's: the road is read again after each press.
      document.addEventListener("click", this.#roadPressed);
      document.addEventListener("input", this.#roadTyped);
      // A member's road opens with the greeting at the computer or at cx's card.
      if (this.#member) {
        const first = memberLoad(seen);
        this.#lead(first === "1.1" ? stepFor(first, seen) : first);
        return;
      }
      const step = loadStep(seen);
      // 1.1 begins the road and cx leads at once: T1n as the page has what it reads.
      if (step === "1.1") { this.#lead(stepFor(step, seen)); return; }
      this.#roadSaid.add(step);
      this.#lead(step);
      return;
    }
    // A member's list was read as their road began, often with the computer off: on, the last scene's T10 waits for its own list.
    if (this.#member && this.#t10AtEnd && !this.#relisted && seen.power === "on" && !this.#catalogue.computerListed) { this.#relisted = true; void this.#catalogue.load().then(() => this.draw(), () => undefined); }
    // The installs ended with the question unsent: T10 now, as signed, and the scene after it (#lead).
    if (this.#t10AtEnd && this.#installsDone()) {
      this.#t10AtEnd = false;
      if (at === "2.8") { this.#lead("2.8"); return; }
    }
    // The first question sent while the computer started: its answer plays once the computer is on, as the
    // platform hands a message kept during a start once the box is up. A start that fails under it takes the road back to
    // 1.4's 重试 and the question stays, its answer waiting for the next start, as the platform keeps a message a failed start did not
    // decide: the seller is not asked for it again (1.10 goes on to 1.12, below).
    if (this.#answerHeld && at === "1.12") {
      if (seen.power === "on") { this.#playHeld(); return; }
      if (seen.failed !== true) return;
    }
    // 1.11 stood while the computer started, without T6; the computer on with the question still unsent, cx says it now.
    if (at === "1.11" && seen.power === "on" && seen.page === "chat" && !this.#roadSaid.has("1.11") && this.#stood !== "saying" && this.#stood !== "unseen") { this.#lead("1.11"); return; }
    // A changed first question went as the seller's own turn: part two's line waits for its answer.
    if (this.#roadHeld) {
      const last = lastSaid(this.#visit.stream.items);
      if (this.#visit.atWork || last === undefined || last.kind === "user") return;
      this.#roadHeld = false;
      this.#lead(at);
      return;
    }
    // 跳过 on the Plugins page goes on in the chat, where cx leads; the page's own steps wait until then.
    if (this.#skippedAway && seen.page === "chat") this.#skippedAway = false;
    // A list read that failed says nothing of what was pressed: part two's step stands as it stood until a read answers.
    if (at.startsWith("2.") && this.#catalogue.listFailed) return;
    const along = this.#skippedAway ? at : stepFor(at, seen);
    const mapped = this.#member ? forMember(along, seen) : along;
    if (mapped === "closed") { this.#closeRoad(); return; }
    const road = mapped;
    // A question already sent, its answer waiting on a start (one 重试 began after a start that failed), is not asked
    // for again: the road goes on to the wait for its answer.
    const next = road === "1.11" && this.#answerHeld ? "1.12" : road;
    if (next !== at) this.#lead(next);
    // A step stands by what the page shows now; where that changed, it is drawn again as it stands.
    else if (this.#stood !== undefined && this.#stood !== "saying" && this.#standOf(at) !== this.#stood) this.#restand(at);
    else if (at === "2.8" && this.#stood === "step") this.#lastRead();
    else if (this.#teaching !== undefined && (this.#keyless || this.#teaching.step.key() === null || this.#elsewhere())) this.#placeStep(true);
  }

  /** cx leads, or waits, as it did, and the key it does so by is another one than the one it stands by: 我的, then a plugin's own page. */
  #elsewhere(): boolean {
    return (this.#stood === "way" || this.#stood === "back" || this.#stood === "wait") && nameOfKey(this.#teaching?.step.key() ?? null) !== this.#standsBy;
  }

  /** The host the main area shows gives back its band, so the next placement starts from none. */
  #giveBack(): void {
    if (this.#catalogue.element.parentElement === this.#main) this.#catalogue.giveWay(null);
    else this.#streamView.giveWay(null);
  }

  /**
   * Part two begins: the road stands at the step the Plugins page shows now (guide-road.ts `partTwo`), 2.1 for a seller who holds
   * none of its three plugins. 插件 pressed at part one's end is what tells it so.
   */
  leadPartTwo(): void {
    document.addEventListener("click", this.#roadPressed);
    document.addEventListener("input", this.#roadTyped);
    this.#roadAsked = true;
    this.#roadSome = true;
    this.#roadSaid.add("1.13");
    this.#lead(stepFor("1.13", this.#seen()));
  }

  /**
   * cx's place on the Plugins page while a step leads there: the status row it sits in, under the page, its words unshown, so cx can
   * walk out to a key there; back in the chat's own footer otherwise.
   */
  #afield(on: boolean): void {
    if (on) {
      if (this.#status.parentElement !== this.#afieldFoot) this.#afieldFoot.append(this.#status);
      if (this.#afieldFoot.parentElement !== this.#main) this.#main.append(this.#afieldFoot);
      return;
    }
    this.#afieldFoot.remove();
    if (this.#status.parentElement !== this.#bottom) this.#bottom.prepend(this.#status);
  }

  #basics(): Bundle | undefined { return this.#catalogue.held.catalogue.bundles.find((one) => one.id === ESSENTIALS_ID); }

  #seen(): Seen {
    // The computer's state read from the visit at each read, not from cx's last drawn scene, which the Plugins
    // page does not draw again (a start that failed there still read 正在开机).
    const kind = this.#kindNow();
    const held = this.#catalogue.held;
    const named = catalogueRoute(this.#pageHash);
    const [act, ...card] = (cardOf(this.#pageHash) ?? "").split(":");
    const plugin = (id: string) => held.catalogue.plugins.find((one) => one.id === id);
    // An install in the queue, or that ended well, is the seller's press still, until the list read after it names the package.
    const coming = (id: string): boolean => { const one = plugin(id); return one !== undefined && this.#catalogue.installStands(one) !== undefined; };
    const has = (id: string): boolean => { const one = plugin(id); return (one !== undefined && installed(held, one)) || coming(id); };
    // 安装's press moves the road on as it is made: its key turns the ring then, before any list says so.
    const pressing = (item: string): boolean => this.#pressing(item);
    const seller = held.catalogue.bundles.find((one) => one.id === SELLER_ID);
    const basics = this.#basics();
    const listed = basics === undefined ? [] : pressable(held, basics);
    const store = plugin(STORE_ID);
    return {
      card: act === "install" ? card.join(":") : undefined,
      item: named?.kind === "plugin" ? named.id : undefined,
      settings: named?.kind === "plugin" && named.tab === "settings",
      keepa: has(KEEPA_ID) || pressing(PART_TWO_HREF.keepa),
      seller: seller !== undefined && (holds(held, seller) || pressOf(held, seller) !== undefined) || pressing(PART_TWO_HREF.seller),
      store: store !== undefined && connected(held, store),
      storeIn: store !== undefined && installed(held, store),
      storeComing: coming(STORE_ID) || (pressing(PART_TWO_HREF.seller) && (seller === undefined || pressOf(held, seller) === undefined)) || pressing(PART_TWO_HREF.store),
      failed: this.#startFailed(), storeLater: this.#storeLater, restLater: this.#restLater,
      page: this.route === "plugins" ? "plugins" : "chat",
      installCard: new URLSearchParams(this.#pageHash.split("?")[1] ?? "").get("card") === `install:b:${ESSENTIALS_ID}`,
      opened: this.#opened,
      power: kind === "starting" ? "starting" : kind === "on" || kind === "working" ? "on" : "off",
      // Each on cx Core Bundle's list installed, or its install waiting or running, by the bundle's press or alone.
      some: this.#roadSome === true || pressing(ESSENTIALS_HREF) || (listed.length > 0 && listed.every((one) => has(one.id))),
    };
  }

  /** Whether the install of a record, by its address, is pressed: its key on the Plugins page turns or holds a ring. */
  #pressing(item: string): boolean {
    const key = this.#catalogue.element.isConnected ? [...this.#catalogue.element.querySelectorAll<HTMLElement>(".pl-act-doing, .pl-queued")].find((one) => one.dataset["focus"] === `act ${item}`) : undefined;
    return key !== undefined;
  }

  /**
   * A step drawn: what cx says in the conversation as it begins, said once, then its bubble at its key; or no bubble (1.1, cx asleep;
   * 1.10, cx's card or the wait for the computer; 1.12, the answer playing).
   */
  #lead(step: Step): void {
    // A member stands at their own next station where the admin's road has one of the admin's (guide-road.ts `forMember`).
    if (this.#member) {
      const to = forMember(step, this.#seen());
      if (to === "closed") { this.#closeRoad(); return; }
      step = to;
    }
    // A seller who has sent a question of their own needs no last scene to send one: the tutorial ends in its place.
    if (step === "2.8" && this.#visit.stream.items.some((one) => one.kind === "user")) { this.#closeRoad(); return; }
    // Back in the chat with nothing of part two held, part one's end stands as it was left: its line is not said again.
    if (step === "1.13" && this.#roadSaid.has("1.11′")) step = "1.11′";
    // A step that stands elsewhere is led to first, with no jump and no words: its own lines, its question
    // and its bubble come once the seller is there. Part one's end is the chat's: with the sidebar folded it is said as the seller
    // arrives, and only its ring waits on ☰.
    const chatEnd = (step === "1.13" || step === "1.11′") && this.route === "stream";
    const leads = this.#standOf(step);
    if ((leads === "way" || leads === "back") && !chatEnd) {
      this.#road = step;
      this.#lastAt = undefined;
      this.#fill.mark.hidden = true;
      this.#bubble(step);
      return;
    }
    // While cx's computer still installs, or whether it does is not known (off, or its queue not read), the last scene stands at once: the question in the box, its place to fill in selected, W17,
    // cx beside the box, the line 「正在安装…」 counting. Only 「一切就绪」 (T10) waits for the installs' end (#followRoad); a question sent
    // before then waits behind them, as the platform keeps it.
    if (step === "2.8" && !this.#installsDone() && !this.#roadSaid.has("2.8")) {
      this.#road = step;
      this.#t10AtEnd = true;
      this.#lastAt = undefined;
      this.#fill.mark.hidden = true;
      this.#stood = "step";
      if (this.route === "plugins") location.hash = "#/";
      this.#offer();
      // Led from 对话's press, before the chat is drawn: the box takes the focus, its place selected, as the chat is drawn.
      const placed = this.#placed, from = placed === undefined ? -1 : this.#draft.value.indexOf(placed.fill);
      if (document.activeElement !== this.#draft && from >= 0) { this.#focusDraft = true; this.#draftSelect = [from, from + placed!.fill.length]; }
      this.#lastRead();
      return;
    }
    this.#road = step;
    this.#lastAt = undefined;
    this.#fill.mark.hidden = true;
    // The last scene is the chat's: a store connected, or 跳过 pressed, on the Plugins page goes there.
    if (step === "2.8" && this.route === "plugins") location.hash = "#/";
    // T6 says the computer is on: while it starts, 1.11 stands without it, and it is said when the computer comes on.
    const said = step === "1.11" && this.#seen().power !== "on" ? undefined : ROAD_SAYS[step];
    const says = this.#member ? this.#memberSays(step, said) : said;
    if (says === undefined || this.#roadSaid.has(step)) {
      if (step === "2.8") { this.#stood = "step"; this.#offer(); this.#lastRead(); return; }
      if (step === "1.11") this.#offerFirst();
      this.#bubble(step);
      return;
    }
    this.#roadSaid.add(step);
    if (this.#member) this.#greeted = true;
    if (step === "2.8") this.#lastAt = "saying";
    this.#stood = "saying";
    if (this.#teaching !== undefined) this.guide(null);
    void this.#speak(says).then(() => {
      if (this.#road !== step) return;
      if (step === "1.11") this.#offerFirst();
      if (step === "2.8") { this.#lastAt = undefined; this.#stood = "step"; this.#offer(); this.#lastRead(); return; }
      this.#bubble(step);
    });
  }

  /**
   * What cx says as a member's step begins: T1n first, wherever their first step stands (the computer's where it is off, cx's card where
   * it is on). T2 is not said to a member: its last sentence readies the computer and the plugins, which are the admin's, and its first
   * two a member would not miss (copy rule 1).
   */
  #memberSays(step: Step, said: readonly GuideLine[] | undefined): readonly GuideLine[] | undefined {
    const own = step === "1.2" ? undefined : said;
    return this.#greeted ? own : ["T1n", ...(own ?? [])];
  }

  /** The person is a member of the organisation in use, not its admin. */
  get #member(): boolean { return isMember(this.#me?.kind === "signed_in" ? this.#me : undefined); }

  get #road(): At { return this.#roadAt; }

  /** The first question leaves the box with its step, whichever way the road goes on. */
  set #road(to: At) {
    const left = this.#roadAt === "1.11" && to !== "1.11";
    this.#roadAt = to;
    if (left) { this.#firstOffered = false; this.#drawControl(); }
  }

  /** The first question is offered at the chat; an empty box takes the keyboard, and one that holds anything of the seller's is left as it is. */
  #offerFirst(): void {
    if (this.route !== "stream") return;
    this.#firstOffered = true;
    if (!this.#boxHolds()) this.#intoBox("");
  }

  /**
   * The tutorial's first question while the box offers it: drawn as its placeholder, never its words, so what the seller types is theirs
   * alone and no draft keeps it. A quote or a file is a message of the seller's own, and nothing is offered beside one.
   */
  get #firstQuestion(): string | undefined {
    return this.#road === "1.11" && this.#firstOffered && this.#quoteBox.quotes.length === 0 && this.#uploads.cards.length === 0 ? this.#say("guide.s1") : undefined;
  }

  /**
   * The last scene's question goes into the message box, the one for what the account holds now, its place to fill in selected: into
   * an empty box, or over the question the page itself placed there in this visit, as it placed it. Words of the seller's own stay.
   */
  #offer(): void {
    const held = this.#draft.value;
    if (held !== this.#placed?.words && this.#boxHolds()) return;
    const asked = questionFor(this.#seen());
    // No question is true of the account now: one the tutorial wrote earlier, untouched, leaves the box with its place to fill in.
    if (asked === undefined) {
      if (this.#placed !== undefined && held === this.#placed.words) { this.#drafted = undefined; this.#draft.value = ""; this.#drawControl(); }
      this.#placed = undefined;
      return;
    }
    const fill = this.#say("guide.f1");
    const words = this.#say(`guide.${asked.toLowerCase() as "q1" | "q1n" | "q1k"}`, { fill });
    this.#placed = { words, fill };
    const at = words.indexOf(fill);
    this.#intoBox(words, [at, at + fill.length]);
  }

  /**
   * Where cx stands at the last scene, read at each draw and at each change of the box: above the place to fill in while the placed one
   * is still in the box, saying W17; at 发送 with W9 once it is typed over, or over words of the seller's own; nowhere off the chat.
   */
  #lastRead(): void {
    if (this.#road !== "2.8" || this.#lastAt === "saying") return;
    const placed = this.#placed;
    const from = placed === undefined ? -1 : this.#draft.value.indexOf(placed.fill);
    const box = this.route === "stream" && from >= 0 ? fillPlace(this.#draft, this.#fillMirror(), from, placed!.fill.length) : null;
    const at = this.route !== "stream" ? "none" : from >= 0 ? "fill" : "send";
    const mark = this.#fill.mark;
    const drawn = JSON.stringify(box);
    const moved = drawn !== this.#fillBox;
    this.#fillBox = drawn;
    mark.hidden = box === null;
    if (box !== null) Object.assign(mark.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    if (at === this.#lastAt) { if (moved && at === "fill") this.#placeStep(); return; }
    this.#lastAt = at;
    if (at === "none") this.guide(null);
    else this.#bubble("2.8");
  }

  #fillMirror(): HTMLElement {
    if (!this.#fill.mirror.isConnected) document.body.append(this.#fill.mirror, this.#fill.mark);
    return this.#fill.mirror;
  }

  /** The box changed at the last scene: emptied, the tutorial is over for the account, or a load would offer it again; else cx stands by what the box holds now. */
  #lastTyped(): void {
    if (this.#road !== "2.8" || this.#lastAt === "saying") return;
    if (this.#draft.value.trim() === "") { this.#closeRoad(); return; }
    this.#lastRead();
  }

  /** The tutorial closed for the account, as 跳过 at its opening closes it: nothing leads again, on this page or after a reload. */
  #closeRoad(account = true): void {
    this.#road = "closed";
    this.#lastAt = undefined;
    this.#fill.mark.hidden = true;
    document.removeEventListener("click", this.#roadPressed);
    document.removeEventListener("input", this.#roadTyped);
    this.guide(null);
    if (account) this.#endRoad();
    if (this.route === "stream") this.#drawFeature();
  }

  /** The tutorial's end written on the account, once: no later load begins it again. A road that still leads on this page goes on. */
  #endRoad(): void {
    if (this.#roadEnded) return;
    this.#roadEnded = true;
    void this.backend.closeGuide().catch(() => { this.#roadEnded = false; });
  }

  /**
   * The installs are done: cx's computer is on, the newest list is its own, and nothing in its queue runs. Off, or a list not read or
   * the platform's kept one (read while it was off), says nothing of them: off or starting, `installing()` reads no running row, since the
   * queue draws none.
   */
  #installsDone(): boolean {
    return this.#seen().power === "on" && this.#catalogue.computerListed && !this.#catalogue.lost() && this.#catalogue.installing() === undefined;
  }

  /**
   * The question sent at the last scene, once its row is drawn, has been taken by cx's computer only when pi's record of that row lands
   * (its echo, or the row itself no longer waiting): this page's tutorial is over then, and its end, written at the send, is written
   * again only where that write failed. A row put back comes back through `giveBack` (#roadBack), and one that leaves otherwise is no take.
   */
  #roadWent(): void {
    const sent = this.#roadSent;
    if (sent === undefined) return;
    const items = this.#visit.stream.items;
    if (sent.key === undefined) {
      const row = items.findLast((one) => one.kind === "user" && one.pending && one.text === sent.message);
      if (row !== undefined) this.#roadSent = { ...sent, key: row.key };
      return;
    }
    if (!items.some((one) => one.kind === "user" && (one.echo === sent.key || (one.key === sent.key && !one.pending)))) return;
    this.#roadSent = undefined;
    this.#endRoad();
  }

  /** The question sent at the last scene, taken back (✕) before cx's computer had it: the last scene stands as before the send. */
  #roadBack(): void {
    this.#road = "2.8";
    this.#stood = "step";
    this.#lastAt = undefined;
    document.addEventListener("click", this.#roadPressed);
    document.addEventListener("input", this.#roadTyped);
    this.#lastRead();
  }

  #bubble(step: Step): void {
    // The road waits out of sight while the computer is not on or a card the seller opened stands over the page;
    // the computer's own card and desk say why. The first question leaves the box with its bubble and comes back with it.
    const stand = this.#standOf(step);
    this.#stood = stand;
    if (stand === "unseen") {
      if (this.#teaching !== undefined) this.guide(null);
      if (step === "1.11") { this.#firstOffered = false; this.#drawControl(); }
      return;
    }
    // cx waits at its computer, as the page draws it in every state, never out by
    // the thing it waits for.
    if (stand === "wait") { if (this.#teaching !== undefined) this.guide(null); return; }
    // cx stands with no words: it leads to where the step's key is.
    if (stand === "way" || stand === "again") {
      this.guide({ words: null, key: () => this.#standKey(step, stand), skipped: () => undefined, ...(stand === "again" ? { own: true } : {}) });
      return;
    }
    // The way back to 对话 says where it goes and what comes next there, a step's bubble at the sidebar's entry; its 跳过 or close
    // mark is the step's own, and the keyboard goes back to the entry after it.
    if (stand === "back") {
      const n = WAY_WORDS[step]!;
      const say = this.#say;
      const ends = this.#skipEnds(step);
      this.guide({
        words: {
          title: say(`guide.w${n}.title` as StringKey), lines: [say(`guide.w${n}.line1` as StringKey)], skip: say("dialog.skip"), press: say(`guide.w${n}.press` as StringKey),
          ...(ends ? { ends: { name: say("sw.closeSheet"), mark: () => icon(CROSS) } } : {}),
        },
        key: () => this.#standKey(step, stand),
        skipped: () => {
          const entry = this.#standKey(step, stand);
          this.#skipRoad(step);
          if (entry instanceof HTMLElement && entry.isConnected) entry.focus({ preventScroll: true });
        },
      });
      return;
    }
    const fill = step === "2.8" && this.#lastAt === "fill";
    const n = step === "2.8" ? (fill ? 17 : 9) : ROAD_WORDS[step];
    if (n === undefined) { if (this.#teaching !== undefined) this.guide(null); return; }
    const say = this.#say;
    // With the computer on already (a 重试 that worked, a load), W3's line on its first start is not said.
    const started = n === 3 && this.#seen().power === "on";
    // At 1.11 W9 keeps its title and press line, not its line: that send is the page's own
    // question, its answer written beforehand. At 2.8 the send is the seller's, and the line stays.
    const asked = step === "1.11";
    // While the computer starts, cx's card has no context row: W8 does not say it.
    const unread = n === 8 && this.#seen().power !== "on";
    // Amazon SP-API's own install card (2.1′) is not a bundle's: W5's line on a bundle's plugins is not said there.
    const single = step === "2.1′";
    // A member installs nothing, and their computer's window shows no month's cost: W1's second line and W2's first are not said to them.
    const untrue = this.#member && ((n === 1 && "line2") || (n === 2 && "line1"));
    const lines = (["line1", "line2"] as const).filter((line) => !((started || asked || single) && line === "line1") && !(unread && line === "line2") && line !== untrue).map((line) => `guide.w${n}.${line}`).filter((key): key is StringKey => key in STRINGS_BY_KEY);
    // One key, one meaning: 跳过 goes on to the next step; where the key ends the tutorial it is a close mark,
    // the page's own ×, named as a window's is.
    const ends = this.#skipEnds(step);
    this.guide({
      words: {
        title: say(`guide.w${n}.title` as StringKey), lines: lines.map((key) => say(key)), skip: say("dialog.skip"),
        ...(stand === "lean" ? {} : { press: say(`guide.w${ROAD_PRESS[step] ?? n}.press` as StringKey) }),
        ...(ends ? { ends: { name: say("sw.closeSheet"), mark: () => icon(CROSS) } } : {}),
      },
      key: () => this.#roadKey(step),
      skipped: () => this.#skipRoad(step as Step),
      ...(fill ? { within: () => this.#draft } : {}),
      ...(stand === "lean" ? { rest: true } : {}),
      ...(step === "1.3" ? { card: () => this.#computer.element } : {}),
    });
  }

  /**
   * How a step stands on what the page shows now (`Stand`), by two rules. A step stands only where the thing it points at
   * can be pressed; where its key is not on this page, cx leads, with no words, to the press that goes there. As before, nothing stands
   * while a card or window the seller opened is over the page, nor while the computer is not on, but for the computer's own steps.
   */
  #standOf(step: Step): Stand {
    const stand = this.#standHere(step);
    // With the drawer open the page under it takes no press: nothing on it is pointed at until the drawer is shut.
    const key = stand === "unseen" || !this.#page.inert ? null : step === "2.8" && stand === "step" ? this.#draft : stand === "lean" ? this.#roadKey(step) : this.#standKey(step, stand);
    return key !== null && this.#page.contains(key) ? "unseen" : stand;
  }

  /** What a stand points at. */
  #standKey(step: Step, stand: Stand): Element | null {
    return stand === "way" || stand === "back" ? this.#wayKey(step) : stand === "wait" ? this.#waitKey(step) : stand === "again" ? this.#roadKey("1.2") : this.#roadKey(step);
  }

  #standHere(step: Step): Stand {
    // cx.s card, opened at 1.9, is shut by the press that opened it: cx stands by it with no words.
    if (step === "1.10" && this.#opened === "cx" && this.route === "stream") return "way";
    if (this.#opened !== undefined && !(step === "1.3" && this.#opened === "computer")) return "unseen";
    const seen = this.#seen();
    const plugins = this.route === "plugins";
    // The chat's steps, led to from the Plugins page; so is a start that failed there: the computer's card, in the chat, says why and holds 重试.
    // Part one's way to cx's card and part two's to the last scene say their words at 对话 where the sidebar shows it; folded, ☰
    // leads there first, as W3's 插件 does.
    if (plugins && (CHAT_STEPS.has(step) || this.#startFailed())) return WAY_WORDS[step] !== undefined && !this.#startFailed() && this.#sidebarOpen ? "back" : "way";
    // A look at the chat from part two's steps moves nothing, and nothing stands there.
    if (!plugins && /^2\.[1-7]′?$/.test(step)) return "unseen";
    // 重试 is on the computer's window, which left with the press.
    if (!plugins && step === "1.4" && this.#startFailed()) return "again";
    // A key that turns takes no press: cx waits by it.
    if (this.#roadKey(step)?.getAttribute("aria-busy") === "true") return "wait";
    if (plugins && HOME_STEPS.has(step)) {
      const named = catalogueRoute(this.#pageHash);
      const home = named?.kind === "home" && named.view === "discover" && named.shelf === undefined && named.third === undefined;
      if (!home) return "way";
    }
    // Amazon SP-API's 设置 is on its own page: from anywhere else, cx leads there with no words.
    if (plugins && (step === "2.2" || step === "2.3") && seen.item !== STORE_ID) return "way";
    // Until the Plugins page has read the account's own record of what it pressed, nothing is said of
    // cx Core Bundle: an account that holds it is led on from there.
    if (step === "1.5" && this.#catalogue.held.pressed === undefined && !this.#pressable(this.#roadKey(step))) return "unseen";
    // While the computer starts the Plugins page draws its + from the list the platform keeps, and a press starts the computer and waits
    // on its key: 1.5 and 1.6 stand then, as do cx's card (1.9, 1.10), the first question (1.11), and a road that went past it (1.11′ and
    // part two). The answer and the last scene wait for the computer.
    const about = step === "1.2" || step === "1.3" || (seen.power === "starting" && (step === "1.4" || step === "1.5" || step === "1.6" || step === "1.9" || step === "1.10" || step === "1.11" || step === "1.13" || step === "1.11′" || /^2\.[1-7]′?$/.test(step)));
    if (!about && seen.power !== "on") return "unseen";
    // 连接 asks the store's three fields filled: until then the bubble stands by it without its press
    // line, and cx's arm rests.
    // And 连接 takes a press (it is disabled while Amazon SP-API reads as not installed).
    if (step === "2.3" && plugins && (!this.#storeFilled() || !this.#pressable(this.#roadKey(step)))) return "lean";
    // The last scene with nothing in the box: 发送 takes no press, so W9 says no press line and nothing ripples on it.
    if (step === "2.8" && !plugins && this.#lastAt === "send" && !this.#pressable(this.#control)) return "lean";
    // The sidebar folded, ☰ is the press that goes to the entry.
    if ((step === "1.4" || step === "1.13" || step === "1.11′") && !this.#sidebarOpen) return "way";
    return "step";
  }

  #pressable(key: Element | null): boolean { return key instanceof HTMLButtonElement && !key.disabled && key.getAttribute("aria-disabled") !== "true"; }

  /** Every field the store's form asks holds something, as 连接 asks before it connects. */
  #storeFilled(): boolean { return [...this.#catalogue.element.querySelectorAll<HTMLInputElement>(".pl-tabbody input.pl-store-field")].every((one) => one.value.trim() !== ""); }

  /** The press that goes to where a step's key is. */
  #wayKey(step: Step): Element | null {
    // The way on from cx's card is cx, whose press shuts it.
    if (step === "1.10" && this.#opened === "cx") return this.#cxSlot.querySelector("[data-target='cx']");
    const entry = (key: string): Element | null => { const one = this.#sidebar.querySelector(key); return this.#sidebarOpen && one !== null && one.getClientRects().length > 0 ? one : this.#opener; };
    if (this.route !== "plugins") return entry("a.entry[href='#/plugins']");
    if (CHAT_STEPS.has(step) || this.#startFailed()) return entry("a.entry[data-key='chat']");
    // Amazon SP-API's 设置 and 连接 are on its own page: its name on Discover goes there.
    const named = catalogueRoute(this.#pageHash);
    if ((step === "2.2" || step === "2.3") && named?.kind === "home" && named.view === "discover" && named.shelf === undefined && named.third === undefined) return this.#catalogue.element.querySelector(`a.pl-card-name[href='${PART_TWO_HREF.store}']`);
    return this.#catalogue.element.querySelector(".pl-views [data-key='view:discover']:not([aria-selected='true'])") ?? this.#catalogue.element.querySelector("p.back a") ?? entry("a.entry[href='#/plugins']");
  }

  /** The ring of what is being installed: Amazon Seller Bundle's on the list, Amazon SP-API's on its own page. */
  #waitKey(step: Step): Element | null {
    // The computer coming on, as the line beside cx's desk counts it.
    if (step === "1.9" || step === "1.10") return [this.#lineText, this.#lineButton].find((line) => !line.hidden) ?? null;
    const turning = this.#roadKey(step);
    if (turning?.getAttribute("aria-busy") === "true") return turning;
    const item = catalogueRoute(this.#pageHash)?.kind === "plugin" ? PART_TWO_HREF.store : PART_TWO_HREF.seller;
    return this.#catalogue.element.querySelector(`[data-focus='act ${item}']`);
  }

  /** The step drawn again as it stands now. One that leads to the chat says its lines there first, once. */
  #restand(step: Step): void {
    if (this.#standOf(step) === "step") {
      if ((this.#stood === "way" || this.#stood === "back") && (ROAD_SAYS[step] !== undefined || step === "2.8")) { this.#lead(step); return; }
      if (step === "2.8") { this.#stood = "step"; this.#lastAt = undefined; this.#refill(); this.#lastRead(); return; }
      if (step === "1.11") this.#offerFirst();
    }
    this.#bubble(step);
  }

  /** 2.8 back after a card or window shut: the box takes the focus again, with the place to fill in selected. */
  #refill(): void {
    if (this.route !== "stream") return;
    const placed = this.#placed, at = placed === undefined ? -1 : this.#draft.value.indexOf(placed.fill);
    this.#draft.focus({ preventScroll: true });
    if (at >= 0) this.#draft.setSelectionRange(at, at + placed!.fill.length);
  }

  /**
   * The board's place follows the computer as the visit draws it, on every page: drawn again as it goes off or changes how it is off,
   * and read again as it comes on. Only a change of that state draws it; the visit can speak before the board is made.
   */
  #boardFollows(): void {
    const off = offOf(this.#kindNow());
    if (off === this.#boardOff) return;
    this.#boardOff = off;
    const board = this.#board as BoardView | undefined;
    if (board === undefined) return;
    if (off === undefined) void board.read(); else board.draw();
  }

  #startFailed(): boolean { return this.#kindNow() === "failed"; }

  #kindNow(): Kind {
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    return kindOf({ pending: me?.box === "pending", computer: this.#visit.computer, atWork: this.#visit.atWork, refusal: this.#visit.blocked, floor: me?.balance?.can_open === false, unreachable: this.#visit.unreachable });
  }

  /** cx says lines in the conversation one after another, each written as it grows (`cx_says`), the person called by their name. */
  async #speak(lines: readonly GuideLine[]): Promise<void> {
    const me = this.#me;
    const values = { name: me?.kind === "signed_in" ? me.name ?? "" : "" };
    for (const said of lines) {
      const line = said === "T1n" && me?.kind === "signed_in" && this.road?.amazon === me.account ? "T1" : said;
      const length = guideLength(guidePieces(this.#say(GUIDE_LINES[line]), values));
      const by = Math.max(1, Math.ceil(length / (GROW_MS / GROW_TICK_MS)));
      this.#writing = BESIDE.has(line) ? `road:${line}` : undefined;
      for (let shown = by; shown < length && !this.fastRoad; shown += by) {
        this.receive({ event: CX_SAYS, data: { key: `road:${line}`, line, values, shown } });
        await new Promise((done) => setTimeout(done, GROW_TICK_MS));
      }
      this.receive({ event: CX_SAYS, data: { key: `road:${line}`, line, values } });
    }
    if (this.#writing !== undefined) { this.#writing = undefined; this.draw(); }
  }

  /**
   * 发送 at 1.11 with the box empty: the first question drawn as the seller's message and the written answer played, all on this
   * page — nothing goes to pi, no model writes and nothing is charged. The status line and cx say what they say for an answer being
   * written; once it has played, 1.13.
   */
  #playAnswer(): void {
    this.#drafted = undefined;
    this.#draft.value = "";
    this.#road = "1.12";
    this.guide(null);
    this.receive({ event: CX_SAYS, data: { key: "road:S1", line: "S1" } });
    // Sent while the computer starts, the question waits for it, as a message the platform keeps then does;
    //  the line says what it says for a start, and cx stays at its computer.
    if (this.#seen().power !== "on") { this.#answerHeld = true; this.draw(); return; }
    this.#playHeld();
  }

  /** The first answer played, at 发送 or once the computer is on. */
  #playHeld(): void {
    this.#answerHeld = false;
    this.#played = true;
    this.draw();
    // A2 asks for Keepa API and the store, part two's: a member whose organisation holds them goes on to the last scene without it.
    const lines: readonly GuideLine[] = this.#member && memberEnd(this.#seen()) === "2.8" ? ["A1"] : ["A1", "A2"];
    // T10 waits for the installs' end as cx's computer lists them: a member's list was read as their road began, often with it off.
    if (this.#member && !this.#catalogue.computerListed) { this.#relisted = true; void this.#catalogue.load().then(() => this.draw(), () => undefined); }
    void this.#speak(lines).then(() => {
      this.#played = false;
      this.draw();
      if (this.#road === "1.12" && this.roadStops !== "1.12") this.#lead("1.13");
    });
  }

  /** Where 跳过 goes from a step (guide-road.ts `skipFrom`); a member's step is their own next station, as `#lead` stands it. */
  #skipTo(step: Step): ReturnType<typeof skipFrom> {
    const seen = this.#seen();
    return skipFrom(step, heldOfPartTwo(seen), !seen.store && seen.storeLater !== true && (seen.storeIn === true || seen.storeComing === true));
  }

  /** 跳过 at the step ends the tutorial, so its key is the close mark: for a member, also where their road has nothing after it. */
  #skipEnds(step: Step): boolean {
    const to = this.#skipTo(step);
    return to === "closed" || (this.#member && forMember(to, this.#seen()) === "closed");
  }

  #skipRoad(step: Step): void {
    const to = this.#skipTo(step);
    if (to !== "closed") this.#endRoad();
    // 跳过 at cx Core Bundle's steps passes them for this page: the Plugins page does not ask for it again.
    if (to === "1.9") this.#roadSome = true;
    // 跳过 at the store's install: the store is left for later, and the road goes on to what part two holds next.
    // So does 跳过 at Keepa API's or the bundle's steps, to the store's 设置; either shuts a card open over the page first,
    // whose key the next step's is not.
    if (to === "2.4" || to === "2.2") {
      if (to === "2.4") this.#storeLater = true; else this.#restLater = true;
      if (cardOf(this.#pageHash) !== undefined) location.hash = this.#pageHash.split("?")[0]!;
      if (!this.#wide.matches && this.#sidebarOpen) this.#setSidebar(false);
      this.#lead(partTwo(this.#seen()));
      return;
    }
    // At the last scene the question stays in the box, the keyboard in it.
    if (to === "closed") { this.#closeRoad(); if (step === "2.8") this.#draft.focus({ preventScroll: true }); return; }
    if (to === "1.10") { this.#road = to; this.guide(null); return; }
    // No jump: an install card open over the page is shut, and cx leads to 对话.
    if (this.route === "plugins") {
      this.#skippedAway = true;
      if (cardOf(this.#pageHash) !== undefined) location.hash = this.#pageHash.split("?")[0]!;
    }
    // The computer's window the road opened at 1.3 is shut with it, so cx's lines from here stand clear.
    if (this.#opened === "computer") this.#shutCard(false);
    // On a narrow screen 跳过 pressed in the drawer shuts it, as the entry's own press there would: the
    // next step stands on the page.
    if (!this.#wide.matches && this.#sidebarOpen) this.#setSidebar(false);
    this.#lead(to);
  }

  /** The key of a step, read each time; where the sidebar is shut, its entries' key is the button that opens it. */
  #roadKey(step: Step): Element | null {
    // Part two's keys are the Plugins page's; in the chat its step holds unseen and waits there.
    if (/^2\.[1-7]′?$/.test(step) && this.route !== "plugins") return null;
    const shown = (el: Element | null): Element | null => (el instanceof HTMLElement && el.getClientRects().length > 0 && this.#sidebarOpen ? el : el === null ? null : this.#opener);
    switch (step) {
      case "1.2": return this.#cxSlot.querySelector("[data-target='computer']");
      case "1.3": return this.#computer.element.querySelector("[data-act='on']");
      case "1.4": return shown(this.#sidebar.querySelector("a.entry[href='#/plugins']"));
      case "1.5": return this.#catalogue.element.querySelector(`[data-focus='act ${ESSENTIALS_HREF}']`);
      case "1.6": return document.querySelector("dialog[open] .pl-card-acts button.primary");
      case "1.9": return this.route !== "stream" ? null : this.#cxSlot.querySelector("[data-target='cx']");
      case "1.11": return this.route !== "stream" ? null : this.#control;
      case "1.13":
      case "1.11′": return shown(this.#sidebar.querySelector("a.entry[href='#/plugins']"));
      // Amazon SP-API's +, its 设置 and 连接; Keepa API's + and card; Amazon Seller Bundle's + and card.
      case "2.1": return this.#catalogue.element.querySelector(`[data-focus='act ${PART_TWO_HREF.store}']`);
      case "2.2": return this.#catalogue.element.querySelector("a.pl-tab[data-focus='tab settings']");
      case "2.3": return this.#catalogue.element.querySelector("[data-focus='sp-connect']");
      case "2.4": return this.#catalogue.element.querySelector(`[data-focus='act ${PART_TWO_HREF.keepa}']`);
      case "2.6": return this.#catalogue.element.querySelector(`[data-focus='act ${PART_TWO_HREF.seller}']`);
      case "2.1′":
      case "2.5":
      case "2.7": return document.querySelector("dialog[open] .pl-card-acts button.primary");
      case "2.8": return this.route !== "stream" ? null : this.#lastAt === "fill" ? (this.#fill.mark.hidden ? null : this.#fill.mark) : this.#control;
      default: return null;
    }
  }

  /**
   * Whether the tutorial leads on this page: due for the account and not ended. cx's eyes are open for all of it. A member of an
   * organisation is not led, its stations being the admin's presses, and nothing is written for them: the organisation's tutorial stays due.
   */
  get #leads(): boolean {
    const me = this.#me;
    return me?.kind === "signed_in" && (me.guideClosed !== true || this.#road !== undefined) && this.#road !== "closed";
  }

  /** cx's scene on the page: what a guided step moves cx and its hand by. */
  get cxScene(): CxScene { return this.#cx.scene!; }

  get #cxOut(): boolean { return this.#cx.element.getAttribute("data-away") === "true"; }

  /** Whether the margin between the conversation's view and its column holds cx's card whole. */
  #marginHolds(): boolean {
    const stream = this.#streamView.element;
    const column = stream.getBoundingClientRect().left + (parseFloat(getComputedStyle(stream).paddingLeft) || 0);
    return column - this.#scroller.getBoundingClientRect().left >= this.#surface("cx").offsetWidth + 2 * CARD_EDGE;
  }

  /**
   * Over its target, left edges together, under it where there is no room above, never past the window's edge. For cx beside the
   * answer, under cx, where no words are: wholly in the margin where the margin holds it, else over the conversation, as the computer's
   * window lies.
   */
  #over(node: HTMLElement, name: CxTarget): void {
    const within = (left: number): number => this.#withinChat(node, left);
    // cx's card stands where it opened until it is closed, whatever cx does, kept whole in the window by its edge on cx's side as it grows.
    if (node === this.#ccCard && this.#cardStood !== undefined) {
      const top = node.classList.contains("under") ? this.#cardStood.edge : this.#cardStood.edge - node.offsetHeight;
      node.style.left = `${within(this.#cardStood.left)}px`;
      node.style.top = `${Math.max(CARD_EDGE, Math.min(top, innerHeight - node.offsetHeight - CARD_EDGE))}px`;
      return;
    }
    const box = this.#cxTarget(name).getBoundingClientRect();
    // cx's card stands a little left of cx, so its tail, inset from the card's edge, points at cx.
    const at = node === this.#ccCard ? { top: box.top, bottom: box.bottom, left: box.left - CC_TAIL } : box;
    if (name === "cx" && this.#cxOut) {
      const view = this.#scroller.getBoundingClientRect();
      const stream = this.#streamView.element;
      const column = stream.getBoundingClientRect().left + (parseFloat(getComputedStyle(stream).paddingLeft) || 0);
      const left = node !== this.#cxTip && this.#marginHolds() ? Math.min(at.left, column - CARD_EDGE - node.offsetWidth) : at.left;
      const under = at.bottom + CARD_GAP;
      const below = under + node.offsetHeight <= view.bottom;
      node.style.left = `${Math.max(view.left + CARD_EDGE, within(left))}px`;
      node.style.top = `${below ? under : at.top - CARD_GAP - node.offsetHeight}px`;
      // cx's card grows out of cx: its tail points up at cx from under it, down at it from above.
      if (node === this.#ccCard) this.#stand(below);
      return;
    }
    // At the desk, the label and the card above cx and above its computer stand at one height: over the higher of the two.
    const ceiling = Math.min(...CX_TARGETS.map((one) => this.#cxTarget(one).getBoundingClientRect().top));
    const top = ceiling - CARD_GAP - node.offsetHeight;
    node.style.left = `${within(at.left)}px`;
    node.style.top = `${top < CARD_GAP ? at.bottom + CARD_GAP : top}px`;
    if (node === this.#ccCard) this.#stand(top < CARD_GAP);
  }

  /** Where cx's card was put as it opened: its left, and its edge on cx's side, its top under cx and its foot above. */
  #cardStood: { readonly left: number; readonly edge: number } | undefined;

  #stand(under: boolean): void {
    this.#underIcon(under);
    const top = parseFloat(this.#ccCard.style.top);
    this.#cardStood = { left: parseFloat(this.#ccCard.style.left), edge: under ? top : top + this.#ccCard.offsetHeight };
  }

  /** cx's card under its icon or over it: its tail turns, and its rows are laid out again from the icon (`#arrangeCard`). */
  #underIcon(under: boolean): void {
    if (this.#ccCard.classList.contains("under") === under) return;
    this.#ccCard.classList.toggle("under", under);
    this.#arrangeCard();
  }

  #placeOver(): void {
    if (this.#opened !== undefined && this.#surface(this.#opened) === this.#computer.element) this.#overWindow();
    else if (this.#opened !== undefined) this.#over(this.#surface(this.#opened), this.#opened);
    this.#cc.fit();
    if (this.#tipped !== undefined && !this.#cxTip.hidden) this.#over(this.#cxTip, this.#tipped);
    if (this.#cxMark.hidden) return;
    const at = this.#cxTarget("computer").getBoundingClientRect();
    const place = this.#cxPlace.getBoundingClientRect();
    this.#cxMark.style.left = `${at.right - place.left - 12}px`;
    this.#cxMark.style.top = `${at.top - place.top - 4}px`;
  }

  /** cx hops and glides for a moment after it is sent somewhere: its label follows it frame by frame until it has arrived. */
  #follow(): void {
    cancelAnimationFrame(this.#following);
    const until = performance.now() + FOLLOW_MS;
    const frame = (): void => {
      this.#placeOver();
      if (performance.now() < until && this.#tipped !== undefined) this.#following = requestAnimationFrame(frame);
    };
    frame();
  }

  /**
   * The line cx was last placed beside, where it stood on screen and in the stream: when it stands at the same place in the stream, only a
   * scroll moved it, and cx moves with it as one piece; when the stream itself changed, cx glides to the new place.
   */
  #placedBy: { readonly y: number; readonly inStream: number } | undefined;

  /** How far a scroll alone moved the line since cx was last placed beside it: nothing when the line moved in the stream. */
  #scrolledBy(y: number): number {
    const before = this.#placedBy;
    return before !== undefined && Math.abs(y + this.#scroller.scrollTop - before.inStream) < 0.5 ? y - before.y : 0;
  }

  /**
   * While the answer is produced cx stands beside its last line, left of the answer, and scrolls with it. Run in the frame the
   * stream's draw, a scroll or a resize asks for — never on a timer.
   */
  #placeCx(): void {
    const drawn = this.#scene;
    if (drawn === undefined) return;
    // cx is out beside its line only while that line stands in the conversation's view with room under cx's figure; while the reader is
    // away from the latest message, or the line nears the view's foot, is out of it below or has gone out above it, cx works at its computer. So it goes out and comes
    // back by a hop drawn whole in the view, never through the view's foot or behind the message box. Once home, it goes back out only when
    // the line has come in by twice that room, so a scroll that stops at the edge does not send it back and forth.
    const view = this.#scroller.getBoundingClientRect();
    const line = !drawn.out || this.route !== "stream" || !this.#toLatest.hidden ? undefined : this.#writing !== undefined ? this.#streamView.guideLine(this.#writing) : this.#streamView.lastLine();
    const scene = this.#cx.scene!;
    const beside = line !== undefined && line.top >= view.top && line.y <= view.bottom - scene.reach(line.start, view.left) * (this.#placedBy === undefined ? 2 : 1);
    const out = beside ? scene.away({ y: line.y, start: line.start, left: view.left, top: view.top, bottom: view.bottom, shift: this.#scrolledBy(line.y) }) : scene.away(null);
    this.#placedBy = beside ? { y: line.y, inStream: line.y + this.#scroller.scrollTop } : undefined;
    const moved = out !== this.#wasOut;
    this.#wasOut = out;
    // cx's target goes where cx goes, so no leave is heard for a pointer that rested on it: the label ends here.
    if (moved) this.#tip(undefined);
    // cx carried out of the conversation's view by the reader's scroll takes its card with it: a card is never left over the message box.
    if (this.#opened === "cx" && out) {
      const at = this.#cxTarget("cx").getBoundingClientRect();
      if (at.top >= view.bottom || at.bottom <= view.top) this.#shutCard(false);
    }
    this.#placeOver();
    if (out || moved) this.#follow();
  }

  /** The next moment the scene changes by the clock alone: the end of a word that goes by itself, or the next minute of the computer's time left. */
  #arm(now: number): void {
    const due = this.#visit.sleepDueAt;
    const minute = due === undefined || due <= now ? Infinity : now + ((due - now) % MINUTE_MS || MINUTE_MS);
    const next = Math.min(this.#said?.until ?? Infinity, minute);
    if (next === this.#cxDue) return;
    clearTimeout(this.#cxTimer);
    this.#cxDue = next;
    if (Number.isFinite(next)) this.#cxTimer = setTimeout(() => { this.#cxDue = undefined; this.#drawCx(); }, next - now + 20);
  }

  /**
   * A message pi has not taken waits behind what the queue holds as it is drawn, whether the platform keeps it for a computer that is
   * off or the computer holds it until its clicks end: what of that fails is said under the message.
   */
  #noteWaited(): void {
    const waiting = this.#visit.stream.items.flatMap((item) => (item.kind === "user" && item.pending ? [item.key] : []));
    noteWaited(this.#waitedBehind, this.#seenFailed, this.#catalogue.queue(), waiting);
  }
  #broken: Broken | undefined;
  #findBroken(): void {
    const at = this.#visit.unloaded;
    if (at === this.#broken?.at) return;
    const broken: Broken | undefined = this.#broken = at === undefined ? undefined : { at, read: false, off: false };
    if (broken !== undefined) void this.#catalogue.load().then(() => { broken.plugin = this.#catalogue.owns(broken.at.path); broken.read = true; this.#updateStream(); });
  }
  #brokenUnder(said: string): boolean { return this.#broken?.read === true && this.#visit.stream.items.findLast((item) => item.kind === "user" && item.pending)?.key === said; }
  #brokenLine(broken: Broken, plugin = broken.plugin): HTMLElement {
    const press = isMember(this.#me?.kind === "signed_in" ? this.#me : undefined) ? undefined : (): void => {
      if (plugin === undefined) { location.hash = "#/plugins/yours/all"; return; }
      const drawn = (off: boolean): void => { broken.off = off; this.#updateStream(); };
      drawn(true);
      // Off, cx is started again: another plugin pi will not start for is said in its place.
      void this.#catalogue.off(plugin, (words) => { this.#chatToast().tell(words, true); }).then((done) => { if (done) void this.#visit.wake(); else drawn(false); });
    };
    return unloadedUnder(this.#say, this.language, broken.at.words, plugin, broken.off, press);
  }
  /** What the chat says under a message that waited behind the queue, by its echo's key. */
  #under(said: string): readonly QueueRow[] {
    const waited = this.#waitedBehind.get(said);
    return waited === undefined ? [] : failedUnder(this.#catalogue.queue(), waited, this.#seenFailed);
  }

  /**
   * The line: what cx is doing now and for how long, from the stream the cards are drawn from (`step-line.ts`). It ticks each second
   * while it shows a time, and goes when the turn ends.
   */
  #drawLine(starting: boolean, now: number): void {
    const visit = this.#visit;
    this.#lineStarting = starting;
    // A start names no plugin: once it is over, the list is read, so what waited is drawn running as on a computer that was already on.
    if (starting) this.#startSeen = true;
    else if (this.#startSeen) { this.#startSeen = false; this.#catalogue.settled(); }
    this.#noteWaited();
    // A message still waiting on a computer that did not come up is no work: cx's bubble says why, and no line counts beside it.
    const working = visit.atWork && (visit.blocked === undefined || visit.running);
    // The tutorial's played answer says what an answer being written says, its time from its start; no step of a turn is under way.
    const said = this.#played ? PLAYED_LINE : lineOf({ stream: visit.stream, atWork: working, starting, untimed: visit.startUntimed, closing: visit.computer === "closing", installing: this.#catalogue.installing(), on: visit.computer === "on", helpers: visit.helpers,
      skillPlugin: (pkg) => packageNamed(this.#catalogue.held.catalogue.plugins, pkg, this.language) });
    this.#lineNow = drawnLine(this.#lineClock, said, now, { startedAt: starting ? visit.startedAt : undefined, cardFrom: (key) => this.#streamView.cardFrom(key), sent: sentOf(visit.stream), running: stepsUnderWay(visit.stream) });
    this.#fillLine(now);
    // A line reading a card's clock turns on the card's tick; any other time, on its own.
    const card = this.#lineNow?.line.card;
    const ticks = this.#lineNow !== undefined && this.#lineNow.line.timed && (card === undefined || this.#streamView.cardRan(card) === undefined);
    if (ticks && this.#lineTicker === undefined) this.#lineTicker = setInterval(() => this.#fillLine(Date.now()), 1000);
    if (!ticks && this.#lineTicker !== undefined) { clearInterval(this.#lineTicker); this.#lineTicker = undefined; }
  }

  /**
   * The Plugins pages' line for a start: drawn only while the visit draws the computer starting, its time the visit's one clock where the
   * start is this tab's own and none where the account said it first, ticking each second as the chat's line does. It goes as the
   * computer comes on, or with a failed start's toast, in the same draw.
   */
  #drawPower(now: number): void {
    const me = this.#me;
    const visit = this.#visit;
    const show = this.route === "plugins" && me?.kind === "signed_in" && me.box !== "pending" && visit.computer === "starting";
    const since = show ? visit.startedAt : undefined;
    const time = since === undefined ? undefined : stepTime(now - since, false).time;
    keep(this.#powerTime, "textContent", time === undefined || !("key" in time) ? "" : this.#say(time.key, time.values));
    keep(this.#powerWords, "textContent", show ? this.#say("cx.computer.starting") : "");
    keep(this.#powerSaid, "textContent", show ? this.#say("cx.computer.starting") : "");
    if (since !== undefined && this.#powerTicker === undefined) this.#powerTicker = setInterval(() => this.#drawPower(Date.now()), 1000);
    if (since === undefined && this.#powerTicker !== undefined) { clearInterval(this.#powerTicker); this.#powerTicker = undefined; }
    if (this.#powerLine.hidden === show) {
      this.#powerLine.hidden = !show;
      this.#chatTop.hidden = (this.root.classList.contains("bare") || this.#sidebarOpen) && !this.#column.installed && !show;
    }
    this.#placePower();
  }

  /**
   * Where the start's line stands: with the sidebar shown, beside the page or as the drawer over a narrow one, it is the sidebar's first
   * row over 插件, the chat list above it giving up the height and no other row moving; with the sidebar folded, at the end of the top
   * row, before the board's key. One element, so never in both, and neither place scrolls with the page.
   */
  #placePower(): void {
    const line = this.#powerLine;
    if (line.hidden) return;
    const entries = this.root.classList.contains("sidebar-shown") ? this.#sidebar.querySelector<HTMLElement>(":scope > nav.entries") : null;
    line.classList.remove("pl-two-rows");
    if (entries === null) { if (line.parentElement !== this.#chatTop) this.#chatTop.insertBefore(line, this.#powerSaid); return; }
    if (entries.firstElementChild !== line) entries.prepend(line);
    // Where the sentence and the longest time cannot share the sidebar's row (English), the time keeps its own row under the sentence
    // from the first draw, so the line does not grow when its first second comes. A start with no time keeps one row.
    if (this.#visit.startedAt === undefined) return;
    const time = this.#powerTime;
    const said = time.textContent;
    time.textContent = this.#say("time.minutesSeconds", { minutes: 59, seconds: 59 });
    const apart = time.offsetTop > this.#powerWords.offsetTop;
    time.textContent = said;
    line.classList.toggle("pl-two-rows", apart);
  }

  #fillLine(now: number): void {
    const shown = this.#lineNow;
    const going = shown?.line.target !== undefined;
    const on = going ? this.#lineButton : this.#lineText;
    const other = going ? this.#lineText : this.#lineButton;
    // A line that goes from under the focus leaves it in the message box, where the next key is typed.
    if (shown === undefined || other.hidden === false) { if (this.#lineButton === document.activeElement) this.#toBox(); }
    if (shown === undefined) { this.#lineButton.hidden = true; this.#lineText.hidden = true; return; }
    other.hidden = true;
    if (on.firstChild !== this.#lineDot || on.childNodes.length !== 4) fill(on, this.#lineDot, this.#lineWords, this.#lineTime, this.#lineGo);
    const { line, since } = shown;
    const ran = line.card === undefined ? undefined : this.#streamView.cardRan(line.card);
    const time = line.timed ? stepTime(ran ?? now - since, false).time : undefined;
    keep(this.#lineTime, "textContent", time === undefined || !("key" in time) ? "" : this.#say(time.key, time.values));
    keep(this.#lineGo, "textContent", going ? "›" : "");
    on.hidden = false;
    const whole = this.#say(line.key, Object.fromEntries(Object.entries(line.values).map(([at, value]) => [at, value.text])));
    keep(this.#lineWords, "textContent", whole);
    this.#lineWords.classList.toggle("f-working", atWork(line));
    // Where the whole sentence does not fit, a path gives way to its file's own name first; then the words end in an ellipsis.
    if (this.#lineWords.scrollWidth > this.#lineWords.clientWidth) {
      const short = Object.fromEntries(Object.entries(line.values).map(([at, value]) => {
        const parts = value.text.split("/").filter((part) => part !== "");
        return [at, value.file === true && parts.length > 1 ? `…/${parts.at(-1)}` : value.text];
      }));
      keep(this.#lineWords, "textContent", this.#say(line.key, short));
    }
  }

  /** The line pressed: the page goes to the step's card as it lands on a message, and the focus goes with it. */
  #toStep(): void {
    const target = this.#lineNow?.line.target;
    if (target === undefined) return;
    if (target === HELPERS) { void this.#toHelpers(); return; }
    // The line says the live turn: from a far stretch the press goes back to the live view, as 「回到最新」 does, and lands there.
    let landed = this.#streamView.revealStep(target);
    if (!landed && this.#faraway) { this.#toLive(); landed = this.#streamView.revealStep(target); }
    if (landed) this.#pageMoved();
  }

  /**
   * The helpers at work, pressed: their tab on the board, the one cx-subagents declares, where the seller has it, else the board as its icon opens it.
   * Before the board's first read has answered its tabs are not known: the read is awaited first, as `showBoard` does.
   */
  async #toHelpers(): Promise<void> {
    this.#show("own");
    if (this.#board.shown === undefined) await this.#board.read();
    const helpers = this.#board.tabOf(HELPERS_PACKAGE);
    if (helpers !== undefined && this.#board.tabs.includes(helpers)) this.#openAsked(helpers);
    else this.#columnTo(() => undefined, () => this.#boardShown());
  }

  /** Signs out here, or on every device; a refusal is left to the caller, as this device's row in 账户 says its own. */
  async #signOut(everywhere = false, landing?: DoorReason): Promise<void> {
    this.#leaveFailed = false;
    this.draw();
    // The next person on this browser finds nothing of the last one's place, though no other account could have resumed it; one still signed in, whose sign-out went to renew the session first, keeps it.
    // The words the box kept for a reload, with the address they were kept under, go too.
    if (await this.backend.leave(everywhere, landing) === "ended") { try { localStorage.removeItem(PLACE_KEY); sessionStorage.removeItem(DRAFT_KEY + this.#draftPlace()); } catch { /* nothing kept to clear */ } }
  }

  /**
   * Signs out from the account menu; one that did not finish is said under the menu, the sidebar open so it is seen, and the menu's item
   * is the retry. The window's 在所有设备上退出登录 says its own refusal under its button.
   */
  async #leave(everywhere = false, landing?: DoorReason): Promise<void> {
    try {
      await this.#signOut(everywhere, landing);
    } catch {
      this.#leaveFailed = true;
      this.#sidebarOpen = true;
      this.draw();
    }
    this.#accountMenu.close(this.#accountList.contains(document.activeElement));
  }

  /**
   * A turn that ends while the person is on another tab is told by the browser, where they asked for it and the browser allows it. Its
   * tag is the record's place at the end, the same on every page that heard the turn, so the browser shows one notice for it.
   */
  #answered(): void {
    if (!this.#turnEnds.seen(this.#visit.stream)) return;
    if (document.hidden && this.#ready.on() && this.#ready.permission() === "granted") new Notification(this.#say("app.name"), { body: this.#say("sw.ready"), tag: `turn ${this.#visit.stream.cursor ?? ""}` });
  }

  /**
   * Choosing a place in the contents moves the page there; from another page that means going back to the stream first.
   * The conversation at a place: at once when the view holds it; otherwise its stretch is read, said as it is waited on, and drawn in
   * place of the live view, which goes on taking the turn under way. A stretch that reaches the latest joins it. On a narrow screen the
   * sidebar closes and the button that opens it again takes the focus.
   */
  async #jump(place: string): Promise<void> {
    const token = ++this.#jumps;
    this.#handOff();
    // A move by pushState fires no hashchange, so leaving the Plugins page ends its sign-in here.
    if (this.route !== "stream") { this.#catalogue.leave(); history.pushState(null, "", "#/"); }
    this.#reading = place;
    // A read of the stretch the reader leaves is no longer waited on, whichever way they go.
    this.#awayReading = this.#awayFailed = undefined;
    this.#jumpFailed = undefined;
    const holds = (state: StreamState): boolean => state.items.some((item) => item.key === place);
    if (this.#away !== undefined && holds(this.#away.state)) { this.draw(); this.#landed(place); return; }
    if (holds(this.stream)) { this.#leaveStretch(); this.draw(); this.#landed(place); return; }
    this.#away = undefined;
    this.#jumping = place;
    this.draw();
    const answer = await readAgain(() => this.backend.historyAt(place), () => token === this.#jumps);
    if (token !== this.#jumps) return;
    this.#jumping = undefined;
    // A stretch that could not be read is said where it would stand, with the same Try again History's own failed read offers.
    if (answer === undefined) { this.#jumpFailed = place; this.draw(); return; }
    const away = stretch(answer);
    const met = joined(this.stream, away);
    this.#streamView.loaded();
    if (met !== this.stream) this.#visit.stream = met;
    else this.#away = { state: away, later: answer.later };
    this.draw();
    const filled = await this.#fillBelow(place, token);
    if (token !== this.#jumps) return;
    this.#landed(place);
    // A part below that failed is asked again once the place is shown, so the reader does not wait on it.
    if (!filled) void this.#readOn(true);
  }

  /** A stored message or answer the page holds, by its place: in the stretch it shows, or in the live view behind it. */
  #itemAt(place: string): Extract<Item, { kind: "user" | "assistant" }> | undefined {
    const held = (state: StreamState | undefined): Item | undefined => state?.items.find((item) => item.key === place);
    const item = held(this.#away?.state) ?? held(this.stream);
    return item?.kind === "user" || item?.kind === "assistant" ? item : undefined;
  }

  /** A quote of a message that came back takes its card again: whose words and when from the entry the page holds, otherwise from one read of where it is stored. */
  #returned(quote: Quote): void {
    if (quote.from !== undefined) { this.#quoteBox.add({ ...quote, who: undefined, time: undefined }); return; }
    const held = this.#itemAt(quote.at);
    this.#quoteBox.add({ ...quote, who: held === undefined ? undefined : held.kind === "user" ? "you" : "cx", time: held?.at });
    if (held === undefined) void this.#quotedFar(quote.at).then((far) => { if (far !== undefined) this.#quoteBox.know(quote, far.kind === "user" ? "you" : "cx", far.at); });
  }

  #saidBy(item: Extract<Item, { kind: "user" | "assistant" }> | undefined): Said | undefined {
    return item === undefined ? undefined : { when: item.at === undefined ? undefined : dayAndTime(item.at, Date.now(), this.language, this.#dayWords()) };
  }

  /**
   * A quoted message of this life the page does not hold, read from where it is stored, once: a sent quote says when its words were
   * said, and a card that came back whose they are, however far back they are. A read that failed is asked again by the next draw.
   */
  #quotedFar(place: string): Promise<Extract<Item, { kind: "user" | "assistant" }> | undefined> {
    const epoch = this.stream.epoch ?? this.#away?.state.epoch;
    if (epoch === undefined || !place.startsWith(`${epoch}:`) || !/^\d+$/.test(place.slice(epoch.length + 1))) return Promise.resolve(undefined);
    const asked = this.#farQuoted.get(place);
    if (asked !== undefined) return asked;
    const read = this.backend.historyAt(place).then((answer) => {
      const item = stretch(answer).items.find((one) => one.key === place);
      return item?.kind === "user" || item?.kind === "assistant" ? item : undefined;
    }, () => { this.#farQuoted.delete(place); return undefined; });
    this.#farQuoted.set(place, read);
    return read;
  }

  /**
   * A sent quote pressed: the page goes to what was quoted — a message of the seller's, or the words of an answer, which are marked
   * there for a moment.
   */
  async #jumpToQuote(quote: Quote): Promise<void> {
    await this.#jump(quote.at);
    if (this.#reading !== quote.at) return;
    const landed = this.#streamView.elementOf(quote.at);
    if (landed === undefined) return;
    // The focus goes where the page went, to the landed message's one Tab stop: the next key acts where the eye is.
    // An answer that became its card's row has the row for its stop.
    (landed.querySelector<HTMLElement>('[data-rove][tabindex="0"]') ?? landed.querySelector<HTMLElement>(".answer-card .told-card"))?.focus({ preventScroll: true });
    const words = this.#itemAt(quote.at)?.kind === "assistant" ? wordsIn(landed, quote.words) : undefined;
    if (words === undefined) return;
    this.#streamView.toWords(quote.at, words);
    this.#pageMoved();
    this.#drawLatest();
    this.#placeSoon();
    // The words marked are the mark: the answer around them carries none. A browser that marks no words leaves the answer's own.
    if (markWords(landed, quote.words, (ms, then) => { setTimeout(then, ms); })) this.#streamView.unmark(quote.at);
  }

  /** A far stretch reaches at least a screen below the place gone to, so the place can open the view: the parts after it come with it. False where one could not be read. */
  async #fillBelow(place: string, token: number): Promise<boolean> {
    for (let away = this.#away; away !== undefined && away.later && away.state.epoch !== undefined && this.#streamView.below(place) < this.#scroller.clientHeight + FILL_MARGIN; away = this.#away) {
      const answer = await this.backend.historyAt(`${away.state.epoch}:${lastSeq(away.state) + 1}`).catch(() => undefined);
      if (token !== this.#jumps || this.#away !== away) return true;
      if (answer === undefined) return false;
      const on = later(away.state, answer);
      const met = joined(this.stream, on);
      this.#streamView.loaded();
      if (met !== this.stream) { this.#visit.stream = met; this.#away = undefined; }
      else this.#away = { state: on, later: answer.later };
      this.draw();
    }
    return true;
  }

  /** The conversation shown at the place a jump went to, and what stands beside it drawn for where the reader now is. */
  #landed(place: string): void {
    this.#streamView.reveal(place);
    this.#pageMoved();
    this.#drawLatest();
    this.#history.draw();
    this.#placeSoon();
  }

  /** A press in the sidebar on a narrow screen: the sidebar closes and the button that opens it again takes the focus. */
  #handOff(): boolean {
    if (this.#wide.matches || !this.#sidebarOpen) return false;
    this.#sidebarOpen = false;
    queueMicrotask(() => giveBack(this.#opener));
    return true;
  }

  /** The entry to the chat pressed: its link goes to the chat page, and the chat shows its latest message. */
  #toChat(): void {
    this.#handOff();
    if (this.#current) this.draw();
    else this.#toLive();
  }

  /** The reader back at the latest message: the far stretch goes, and the message box takes the focus. */
  #backToLatest(): void {
    this.#toLive();
    this.#draft.focus({ preventScroll: true });
  }

  /** Whether the page draws a far stretch, or is on its way to one, rather than the live view. */
  get #faraway(): boolean { return this.#away !== undefined || this.#jumping !== undefined || this.#jumpFailed !== undefined; }

  /**
   * Whether Back to latest shows: a far stretch, its wait, or the live view scrolled back so that the latest lies more than a screen
   * below what the reader sees. History's entry to the chat does not follow it, but the latest message's own box (`#current`).
   */
  get #behind(): boolean {
    const below = this.#scroller.scrollHeight - this.#scroller.scrollTop - this.#scroller.clientHeight;
    return this.#faraway || (this.#scroller.clientHeight > 0 && below > this.#scroller.clientHeight);
  }

  /**
   * Whether History's entry to the chat is current: the chat shows, nothing is being read from History, and the latest message is where
   * the reader sees it, its box meeting the view's. Back to latest keeps its own wider threshold.
   */
  get #current(): boolean { return this.route === "stream" && this.#reading === undefined && !this.#faraway && this.#streamView.latestSeen(); }

  /** The live view drawn again in place of a far stretch. */
  #toLive(): void {
    this.#leaveStretch();
    this.#reading = undefined;
    this.#streamView.toLatest();
    this.draw();
  }

  /** The far stretch, its wait and its reads let go: the live view is what the page draws, its items loaded rather than news. */
  #leaveStretch(): void {
    if (this.#away !== undefined || this.#jumping !== undefined || this.#jumpFailed !== undefined) this.#streamView.loaded();
    this.#jumps++;
    this.#away = undefined;
    this.#jumping = undefined;
    this.#jumpFailed = undefined;
    this.#awayReading = this.#awayFailed = undefined;
  }

  /** The page scrolled the conversation itself: the scroll event that follows is not the reader reaching an edge. */
  #pageMoved(): void { this.#pageTop = this.#scroller.scrollTop; }

  /** The reader at the end of a far stretch with more stored after it: what follows is read, and a stretch that meets the latest joins it. */
  async #readOn(failed = false): Promise<void> {
    const away = this.#away;
    if (away === undefined || !away.later || this.#awayReading !== undefined || away.state.epoch === undefined) return;
    this.#awayReading = "later";
    if (this.#awayFailed === "later") this.#awayFailed = undefined;
    // The line saying what follows is on its way comes into view under the place the reader is at; the place itself does not move.
    this.#streamView.hold();
    this.#drawStream();
    const answer = await readAgain(() => this.backend.historyAt(`${away.state.epoch}:${lastSeq(away.state) + 1}`), () => this.#away === away, undefined, failed);
    if (this.#away !== away) { this.#settleRead("later"); return; }
    this.#awayReading = undefined;
    if (answer === undefined) { this.#awayFailed = "later"; this.#streamView.hold(); }
    if (answer !== undefined) {
      const on = later(away.state, answer);
      const met = joined(this.stream, on);
      this.#streamView.hold();
      this.#streamView.loaded();
      if (met !== this.stream) { this.#visit.stream = met; this.#away = undefined; }
      else this.#away = { state: on, later: answer.later };
    }
    this.#drawStream();
  }

  /** The reader at the top of a far stretch with more stored before it: the part before is read, as for the live view. */
  async #readUp(): Promise<void> {
    const away = this.#away;
    if (away === undefined || !away.state.earlier || this.#awayReading !== undefined || away.state.epoch === undefined || away.state.from === undefined) return;
    this.#awayReading = "earlier";
    if (this.#awayFailed === "earlier") this.#awayFailed = undefined;
    this.#drawStream();
    const { epoch, from } = away.state;
    const answer = await readAgain(() => this.backend.history(epoch, from), () => this.#away === away);
    if (this.#away !== away) { this.#settleRead("earlier"); return; }
    this.#awayReading = undefined;
    if (answer === undefined) this.#awayFailed = "earlier";
    else this.#away = { ...away, state: earlier(away.state, answer) };
    this.#drawStream();
  }

  /** A read whose stretch was replaced meanwhile — by the fill below a jump, or a jump — waits on nothing: its line goes. */
  #settleRead(read: "later" | "earlier"): void {
    if (this.#awayReading !== read) return;
    this.#awayReading = undefined;
    this.#drawStream();
  }

  /** What the conversation's view draws: the wait for a jump or its failure, the far stretch the reader is in, or the live view. */
  get #shown(): StreamState { return this.#jumping !== undefined || this.#jumpFailed !== undefined ? { ...EMPTY, epoch: this.stream.epoch } : this.#away?.state ?? this.stream; }

  /** The preview's alone: 关机 pressed on another page of the account while the start goes on. */
  shutMeanwhile(): void { this.#visit.shutMeanwhile(); }

  /** The preview's alone: where the tutorial stands and how, for an address that opens one of its steps. */
  roadNow(): { readonly at: At; readonly stand: string | null; readonly shown: boolean; readonly opened: string | null; readonly route: string } {
    return { at: this.#road, stand: this.#stood ?? null, shown: this.#teaching !== undefined && !this.#cxBubble.classList.contains("hold"), opened: this.#opened ?? null, route: this.route };
  }

  /** The preview's alone: cx's lines are written whole while an address plays the tutorial to one of its steps. */
  fastRoad = false;
  /** The preview's alone: the step an address played the tutorial to, where the road stays once the first answer has played. */
  roadStops: "1.12" | undefined;

  /** The preview starts a recording over: what the stream held goes, and what the page knows of the box stays. */
  clearStream(): void {
    this.#leaveStretch();
    this.#reading = undefined;
    this.#history.forget();
    this.#quoteBox.clear();
    this.#uploads.clear();
    this.#pick.hide();
    this.#visit.stream = EMPTY;
    this.#streamView.reset();
    this.draw();
  }

  /** Whether the box holds anything of the seller's: words, a quote or a file. */
  #boxHolds(): boolean {
    return this.#draft.value.trim() !== "" || this.#quoteBox.quotes.length > 0 || this.#uploads.cards.length > 0;
  }

  /** Sends what the box holds, or a sample given whole, which leaves the box, its quotes and its files as they are. */
  #send(sample?: string): void {
    // The tutorial's first question, offered in an empty box, is played; anything the box holds is the seller's own, sent as any message, and the road goes past it.
    if (sample === undefined && this.#firstQuestion !== undefined && !this.#boxHolds()) { this.#playAnswer(); return; }
    if (sample === undefined && this.#road === "1.11" && this.#boxHolds()) {
      this.#road = "1.11′";
      this.#roadHeld = true;
      this.guide(null);
    }
    const quotes = sample === undefined ? this.#quoteBox.quotes : [];
    const files = this.#uploads;
    const cards = sample === undefined ? files.cards.length : 0;
    // Quotes and files are a message with or without words of the person's own; the suggestion is sent only for a box that holds none.
    const words = unmarked(sample ?? (this.#draft.value.trim() === "" && quotes.length === 0 && cards === 0 ? this.suggestion() ?? "" : this.#draft.value));
    if (sentWith(quotes, words) === "" && cards === 0) return;
    // A box that takes no message keeps what it holds: Enter sends nothing, and the line beside cx says why.
    if (this.#boxLine() !== undefined) return;
    this.#paid = undefined;
    this.#reopened = false;
    this.#hush();
    this.#shutCard(false);
    // A sample that cannot go now waits in an empty box, as a message of the person's own would; a box with their words keeps them.
    const keep = (): void => { if (sample !== undefined && this.#draft.value.trim() === "") { this.#drafted = undefined; this.#draft.value = sample; this.#drawControl(); } };
    // Out of reach, or before the computer is first read, a message cannot go: it stays in the box, no start is drawn and cx says again
    // that the page is reconnecting, whichever of the account and the stream is being asked for again. An account not read is asked for now.
    const kind = this.#scene?.kind;
    if (kind === "unreachable" || kind === "unreachableAsleep" || kind === "unknown") {
      keep();
      this.#sayReconnecting();
      if (this.#visit.unreachable) void this.#visit.look();
      return;
    }
    // A start that failed is asked for again, and the message stays in the box until a computer is there to take it:
    // nothing waits in the conversation for a start that is not happening. It is said on the status line, as it says of one pi refused.
    if (kind === "failed") {
      keep();
      this.#unsent = true; this.#unanswered = false; this.#unsentWhy = undefined;
      void this.#visit.wake();
      this.#drawComposer();
      return;
    }
    // A message names a file only once it is whole in the seller's files: Send is off until then. A sample names none.
    if (sample === undefined && !files.ready) return;
    // The seller's first message of their own is the tutorial's end for the account, taken or refused.
    if (sample === undefined && this.#boxHolds() && this.#leads) this.#endRoad();
    const plain = sentWith(quotes, words, sample === undefined ? files.names : []);
    // Words a page's send put in the box go from it as that send would have: naming the board and the card, however the seller changed them.
    const drafted = sample === undefined ? this.#drafted : undefined;
    const message = drafted === undefined ? plain : fromBoard(plain, drafted.tab, drafted.card);
    if (sample === undefined) {
      this.#unsent = false;
      this.#unsentWhy = undefined;
      // A Summarise refused for a gone model said cx could not answer: a message taken says otherwise. Any other failure stays.
      if (this.#visit.failedWhy === MODEL_GONE) this.#visit.failed = undefined;
      this.#replaced = undefined;
      this.#drafted = this.#lost = undefined;
      this.#draft.value = "";
      this.#keepDraft();
      this.#slash.close();
      this.#quoteBox.clear();
      this.#uploads.clear();
    }
    // A message sent from a far stretch brings the view back to the latest message, where it and its answer are.
    if (this.#away !== undefined || this.#jumping !== undefined || this.#jumpFailed !== undefined) { this.#leaveStretch(); this.#reading = undefined; this.#streamView.toLatest(); this.draw(); }
    // The last scene's 发送 is the tutorial's end: its bubble goes, the message goes as any does, and the tutorial is closed for the account
    // once cx's computer has it (#roadWent); taken back before then, the last scene stands again (#roadBack).
    if (sample === undefined && this.#road === "2.8") { this.#roadSent = { message }; this.#closeRoad(false); }
    // The chat's box is one of the two ways a question lets cx go: the message goes once each waiting question is let go unanswered.
    void this.#visit.send(message, true);
    this.#feature?.sent();
    if (drafted !== undefined) this.#tellSent(drafted);
  }

  /** The page whose send became the box's words hears that they went (`cxBoard.on("sent")`), on the board it is drawn on. */
  #tellSent(drafted: { readonly tab: string; readonly card?: string }): void {
    if (drafted.tab.startsWith(ORGANIZATION_TAB)) this.#orgBoard?.sent(drafted.tab.slice(ORGANIZATION_TAB.length), drafted.card);
    else this.#ownBoard.sent(drafted.tab, drafted.card);
  }

  /** Words pasted that the message would then not carry in one command go whole as a file instead, as one added goes. */
  #longPaste(event: ClipboardEvent): void {
    const text = event.clipboardData!.getData("text/plain"), box = this.#draft;
    if (fitsOneCommand(this.#message(box.value.slice(0, box.selectionStart) + text + box.value.slice(box.selectionEnd)))) return;
    event.preventDefault();
    this.#uploads.add([new File([text], `${this.#say("composer.pastedText", { when: pastedWhen() })}.txt`, { type: "text/plain" })]);
    this.#filesAdded();
  }

  /** Files dropped on the conversation or the box join it. */
  #wireFiles(): void {
    const carries = (event: DragEvent): boolean => [...(event.dataTransfer?.types ?? [])].includes("Files");
    const takes = (): boolean => this.route === "stream" && this.#composer.isConnected;
    const dropping = (on: boolean): void => { this.#composer.classList.toggle("dropping", on); this.#dropSaid.hidden = !on; };
    this.#main.addEventListener("dragenter", (event) => { if (!carries(event) || !takes()) return; event.preventDefault(); this.#dragging += 1; dropping(true); });
    this.#main.addEventListener("dragover", (event) => { if (!carries(event) || !takes()) return; event.preventDefault(); event.stopPropagation(); event.dataTransfer!.dropEffect = "copy"; });
    this.#main.addEventListener("dragleave", (event) => { if (!carries(event)) return; this.#dragging = Math.max(0, this.#dragging - 1); if (this.#dragging === 0) dropping(false); });
    this.#main.addEventListener("drop", (event) => {
      if (!carries(event)) return;
      event.preventDefault();
      this.#dragging = 0;
      dropping(false);
      if (!takes()) return;
      event.stopPropagation();
      this.#uploads.add([...(event.dataTransfer?.files ?? [])]);
      this.#filesAdded();
    });
    // Anywhere else, a file dropped is not opened in the page's place.
    document.addEventListener("dragover", (event) => { if (carries(event)) { event.preventDefault(); event.dataTransfer!.dropEffect = "none"; } });
    document.addEventListener("drop", (event) => { if (carries(event)) event.preventDefault(); });
  }

  /** Files joined the cards: the newest is in view and the message box keeps the focus. */
  #filesAdded(): void {
    const cards = this.#quoteBox.element.querySelector(".cards");
    if (cards !== null) cards.scrollLeft = cards.scrollWidth;
    this.#draft.focus({ preventScroll: true });
  }

  /** A pasted picture has no name of its own: it takes the moment it was pasted, as a screenshot does, so two pastes never share one. */
  #pastedName(file: File): string {
    if (file.name !== "" && file.name !== "image.png") return file.name;
    const dot = file.name.lastIndexOf(".");
    return `${this.#say("composer.pasted", { when: pastedWhen() })}${dot > 0 ? file.name.slice(dot) : ".png"}`;
  }

  /** The message words would make with the box's quotes and files, as Send makes it. */
  #message(words: string): string {
    const plain = sentWith(this.#quoteBox.quotes, unmarked(words), this.#uploads.names);
    return this.#drafted === undefined ? plain : fromBoard(plain, this.#drafted.tab, this.#drafted.card);
  }

  /** A file that cannot go, or that took another name, is said as it happens: the box keeps the focus, and its cards are not read again. */
  #tellFiles(cards: readonly FileCard[]): void {
    if (cards.length === 0) return;
    this.#hear(cards.map((card) => this.#say("composer.fileNote", { name: card.saved ?? card.name, said: fileSaid(card, this.#say) ?? "" })).join(this.language === "zh" ? "；" : "; "));
  }

  /** Whether Retry stands: Send would send the words now, cx at rest, the box open, the page in reach and no start failed. */
  #againMay(): boolean {
    const kind = this.#scene?.kind;
    return this.#away === undefined && !this.#visit.atWork && this.#boxLine() === undefined && kind !== "unreachable" && kind !== "unreachableAsleep" && kind !== "unknown" && kind !== "failed";
  }

  /** While cx is at work, the messages it is at work on that one board's pages sent. */
  #atWorkOn(board: string): Pick<Who, "work"> {
    if (!this.#visit.atWork) return {};
    return { work: workOf(this.#visit.stream.items).flatMap(({ board: tab, card }) => (tab.startsWith(ORGANIZATION_TAB) === (board !== "") ? [{ tab: tab.slice(board.length), ...(card === undefined ? {} : { card }) }] : [])) };
  }

  /** 自动关机 as a page is told it, once the account's setting is read. */
  #autoOff(): Pick<Who, "autoOff"> {
    const { on, waiting, minutes } = this.#computerRead.awake ?? {}, never = on ?? waiting;
    return never === undefined || (!never && minutes === undefined) ? {} : { autoOff: { minutes: never ? null : minutes!, mayChange: !this.#member } };
  }

  /** What the board's pages were last told that changes while they stand: whether the chat would retry, what cx is at work on, what is connected, 自动关机. */
  #toldPages = "";
  #tellPages(): void {
    const told = JSON.stringify([this.#againMay(), this.#atWorkOn(""), this.#atWorkOn(ORGANIZATION_TAB), this.#autoOff(), this.#sourcesReads.latest?.map((one) => [one.name, one.enabled, one.connections?.length])]);
    if (told === this.#toldPages) return;
    this.#toldPages = told;
    this.#ownBoard.whoChanged();
    this.#orgBoard?.whoChanged();
  }

  #drawStream(): void {
    if (this.route === "stream") { this.#updateStream(); this.#drawComposer(); this.#newPart(); }
    // A board page offers its own Retry only while the chat would, and draws what cx is at work on: told as either turns.
    this.#tellPages();
    this.#ownBoard.lentAgain();
    this.#drawContents();
    this.#drawBar();
  }

  /** The part of the conversation every try failed to read — a stretch jumped to, else the far stretch's next, else the one before the live view's — and what asks for it again. */
  #unread(): (() => void) | undefined {
    const failed = this.#jumpFailed;
    if (failed !== undefined) return () => { void this.#jump(failed); };
    if (this.#away !== undefined) return this.#awayFailed === undefined ? undefined : this.#awayFailed === "later" ? () => { void this.#readOn(); } : () => { void this.#readUp(); };
    return this.#visit.earlierFailed ? () => { void this.#visit.loadEarlier(); } : undefined;
  }

  #updateStream(): void {
    const held = document.activeElement?.closest(".wait-actions, .dialog") != null;
    this.#streamView.update(this.#shown, this.#waiting(), this.#awayReading === "later", this.#unread(), this.#awayFailed === "later");
    // A waiting message's controls go when pi records it or it is taken back, and a dialog's card when it is answered: the focus they
    // held goes to the message box, not to nothing.
    if (held && (document.activeElement === null || document.activeElement === document.body)) this.#toBox();
    // A drawing that left the selection behind leaves Quote behind with it.
    this.#pick.place();
    this.#pageMoved();
    this.#drawLatest();
  }

  /**
   * Back to latest shows whenever the latest message is not on the page — a far stretch, its wait — or lies more than a screen below
   * what the reader sees, however they got there.
   */
  #drawLatest(): void {
    const away = this.#behind;
    // Its arrow alone, its name said to a screen reader only, and nothing said over it.
    fill(this.#toLatest, h("span", { class: "unseen" }, this.#say("stream.backToLatest")), h("span", { "aria-hidden": "true" }, "↓"));
    // cx works at its computer while this control shows, so its showing or going moves cx.
    const turned = this.#toLatest.hidden === away;
    if (turned) this.#placeSoon();
    this.#toLatest.hidden = !away;
    // History draws its entry to the chat anew when the arrow turns, and when the latest message comes into view or leaves it.
    if (turned || this.#current !== this.#currentDrawn) this.#history.draw();
    this.#placeBack();
  }

  /**
   * Back to latest floats on the status row's foot, just above the message box, and the row's words end the row's own gap before it.
   * Where that would leave them less than `LINE_ROOM_EMS` of the line's ems, the control floats just over the row instead and the words
   * keep the row. Read on each draw, not at a width, since the words' room is the row's.
   */
  #placeBack(): void {
    const set = (style: CSSStyleDeclaration, name: "padding-right" | "bottom", value: string): void => { if (style.getPropertyValue(name) !== value) style.setProperty(name, value); };
    set(this.#status.style, "padding-right", "");
    set(this.#toLatest.style, "bottom", "");
    if (!this.#toLatest.hidden) {
      const row = this.#status.getBoundingClientRect(), words = this.#statusWords.getBoundingClientRect(), back = this.#toLatest.getBoundingClientRect();
      const style = getComputedStyle(this.#status);
      const end = back.left - (Number.parseFloat(style.columnGap) || 0);
      if (end - words.left >= LINE_ROOM_EMS * Number.parseFloat(style.fontSize)) set(this.#status.style, "padding-right", `${row.right - end}px`);
      else set(this.#toLatest.style, "bottom", `calc(var(--space-1) + ${this.#status.offsetHeight}px + var(--space-2))`);
    }
    if (this.#lineNow !== undefined) this.#fillLine(Date.now());
  }

  /** What the conversation's place says while it waits: the stream not yet answered, or the part before the one it holds being read. */
  #waiting(): "stream" | "earlier" | undefined {
    const me = this.#me;
    if (this.#jumpFailed !== undefined) return undefined;
    if (this.#jumping !== undefined) return "stream";
    if (me === undefined ? this.#presumed && !this.#visit.unreachable : me.kind === "signed_in" && me.box !== "pending" && !this.#visit.answered) return "stream";
    if (this.#away !== undefined) return this.#awayReading === "earlier" ? "earlier" : undefined;
    return this.#visit.loadingEarlier ? "earlier" : undefined;
  }

  /** The person at the top of the stream, with more stored before it: the part before is asked for; a far stretch's only by the reader's scroll. */
  #atTop(byReader = true): void {
    if (this.#away !== undefined) { if (byReader && this.route === "stream" && this.#scroller.scrollTop < 40 && this.#awayFailed !== "earlier") void this.#readUp(); return; }
    if (this.#jumping === undefined && !this.#visit.earlierFailed && this.#reachedTop()) void this.#visit.loadEarlier();
  }

  /** The reader at the bottom: a far stretch reads on, and a reader back at the latest message is no longer reading from History. */
  #atBottom(byReader: boolean): void {
    if (this.route !== "stream" || !this.#streamView.edges().bottom) return;
    if (this.#away !== undefined) { if (byReader && this.#awayFailed !== "later") void this.#readOn(); return; }
    if (this.#reading !== undefined && this.#jumping === undefined) { this.#reading = undefined; this.#drawLatest(); this.#history.draw(); }
  }

  #reachedTop(): boolean { return this.route === "stream" && this.#scroller.scrollTop < 40 && this.stream.earlier; }

  /** A part the stream did not hold before arrived: one that leaves the person at the top — it fills no screen — asks for the one before. */
  #newPart(): void {
    if (this.stream.from === this.#fromSeen) return;
    this.#fromSeen = this.stream.from;
    this.#atTop();
  }

  /**
   * The source rows against the stream: a turn's charge told live, or the end of a turn the page saw run, is the moment to read the
   * account and the sources once (`PurchaseNews`); the rows draw the figures `/sources` answers and sum none of their own. `force` draws
   * them again for the page's words or money.
   */
  #drawBar(force = false): void {
    if (this.#me?.kind !== "signed_in") return;
    // A turn's end is seen from the first, before the sidebar's first answer: no turn the page saw ends unread.
    this.#news.stream(this.stream);
    if (force && this.#glance !== undefined) this.#bar.draw();
  }

  /**
   * The board's frame: shown while the account's packages hold cx-board and a person is signed in, its icon at the
   * chat's top right with the count of what waits, and the column beside the chat or over it.
   */
  #drawBoard(): void {
    const column = this.#column;
    const bare = this.root.classList.contains("bare");
    // A board's window is the board from its first frame, its place breathing until the first read ends, then, where the read did not
    // answer, the computer's state, or over a computer that is on, that it did not load and 重试. Once `/me` says signed out or cannot be
    // read, or the read says no board shows, the page says what it says anywhere, its way to sign in among it.
    const waits = this.#boardWindowed && this.#me?.kind !== "signed_out" && !this.#visit.unreachable && this.#ownBoard.shown === undefined;
    // The icon and the place stand from `/me`'s word that the board shows, while the board's own read is out or was lost; that read,
    // newer, decides once it answers.
    const shown = this.#ownBoard.shown ?? (this.#me?.kind === "signed_in" ? this.#me.boardShown : undefined);
    column.install(waits || (!bare && this.#me?.kind === "signed_in" && shown === true));
    this.root.classList.toggle("board-window", this.#boardWindowed && column.installed);
    // Back from full screen the column has its width before the chat is laid out again: at any other, a chat at its bottom would be held short of it.
    if (!column.full && this.root.classList.contains("board-full")) column.drawWidth();
    // The column is shown before the board in it is drawn, so what the board hands the keyboard to can take it: the page's draw
    // clears the root's classes first.
    this.root.classList.toggle("board-shown", column.installed && column.open);
    this.root.classList.toggle("board-full", column.full);
    // The board shown in the open column is drawn first: what it shows is seen, and the icon's dot follows.
    if (column.open) this.#board.draw();
    // The board's key carries the person's own board's number and dot, the organization's key its board's; the pressed key is the board shown.
    const organization = this.#organization();
    const org = this.#orgBoard;
    column.organization(organization === undefined || org === undefined ? undefined : { letter: organization.letter, count: org.count, label: org.countName, dot: org.fresh, shown: this.#showing === "organization" });
    column.draw(this.#ownBoard.count, this.#ownBoard.countName, this.#ownBoard.fresh);
    this.root.classList.toggle("resizing", column.dragging);
    this.root.classList.toggle("gliding", column.gliding);
    // With the sidebar shown there is no opener and no row above the chat: the icons stand at the chat's top right, and the chat's top
    // fades under them as its foot fades under the message box.
    const opener = bare || this.#sidebarOpen;
    this.#chatTop.hidden = opener && !column.installed && this.#powerLine.hidden;
    this.#chatTop.classList.toggle("floats", opener);
    // In full screen, the column beside the chat, the chat's top is out of sight with the chat, so the sidebar's opener stands at the head's start.
    const openerHome = column.full && column.beside ? this.#board.head : this.#chatTop;
    if (this.#opener.parentElement !== openerHome) {
      const held = document.activeElement === this.#opener;
      openerHome.prepend(this.#opener);
      if (held) giveBack(this.#opener);
    }
    // Lying over the chat, the column is the one thing to reach until it is closed. Dragged over the chat beside the sidebar, the part of
    // the chat still in sight stays in reach (ruled 2026-11-12).
    // So is the sidebar lying over a narrow page.
    this.#page.inert = column.over || column.full || (!this.#wide.matches && this.root.classList.contains("sidebar-shown"));
    this.#sidebar.inert = column.over;
  }

  /** A tab chosen on either board. In a board's window the seller's own choice is what it shows: what its address asked for and is not yet shown is asked no more. */
  #chose(tab: string): void {
    if (!isFileKey(tab)) this.#door.chose(tab);
    if (!this.#boardWindowed) return;
    this.#windowShows = undefined;
    this.#windowAsked = undefined;
    queueMicrotask(() => this.#titleWindow());
  }

  /**
   * A board's window is named by the tab it shows, and its address says that tab (`#windowAddress`): a second 在新窗口中打开 on the tab the
   * window left then names another address, which brings the window back to it.
   */
  #titleWindow(): void {
    document.title = this.#say("board.windowTitle", { name: this.#board.shownName ?? this.#say("board.board") });
    const shown = this.#board.shownKey;
    const key = shown === undefined ? undefined : tabAddress(shown);
    if (key === this.#windowAsked) this.#windowAsked = undefined;
    // The browser's entries name whose board it is; until that is read, the address alone follows the tab, in place.
    if (shown === undefined || this.#windowShows !== undefined || this.#addressing || this.#boardOwner(this.#showing) !== undefined) return;
    const address = this.#windowAddress({ whose: "", tab: shown });
    if (address !== undefined) history.replaceState(history.state, "", address);
  }
  /** The address of a place in the board's own window; beside the chat the page keeps its own. What a window was asked for stays its address while the tab it led to is shown. */
  #windowAddress(place: BoardPlace): string | undefined {
    if (!this.#boardWindowed || place === null) return undefined;
    if (this.#windowAsked !== undefined && place.tab === this.#windowStands) return undefined;
    this.#windowAsked = undefined;
    return `${location.pathname}${location.search}${BOARD_WINDOW}/${encodeURIComponent(tabAddress(place.tab))}`;
  }

  /**
   * The board's window at what its address names: a tab, or a file of the board shown by its path there, `<tab>/<file>`, opened as a press on
   * its name does. A file that board does not list leaves the window on the tab, another board's file of that path never being shown for it.
   */
  #toAddress(): void {
    const asked = this.#windowShows;
    if (asked === undefined || this.#me?.kind !== "signed_in" || this.#board.shown !== true) return;
    // A folder may be named `file` as a mark's address begins: the mark of a file open here is that file, anything else a path.
    const tab = isFileKey(asked) || this.#board.marked(asked) !== undefined || !asked.includes("/") ? undefined : asked.slice(0, asked.indexOf("/"));
    const key = `${this.#showing === "organization" ? ORGANIZATION_TAB : ""}${tab}`;
    // A tab's files are read after the tabs.
    if (tab !== undefined && this.#board.tabs.includes(tab) && this.#namesBy?.has(key) !== true) return;
    this.#windowShows = undefined;
    const file = tab === undefined ? undefined : this.#namesBy?.get(key)?.find((one) => one.path === asked);
    this.#addressing = true;
    try { if (file === undefined) this.#board.show(tab !== undefined && this.#board.tabs.includes(tab) ? tab : asked); else this.#board.openFile(file.tree, "page"); } finally { this.#addressing = false; }
    this.#windowStands = this.#board.shownKey;
    this.#titleWindow();
    this.#boardHistory.drawn();
  }

  /** Whose board: the key its files closed last and the browser's entries are kept under, the person's own in an organization's session too. */
  #boardOwner(which: ShownBoard): string | undefined {
    // An organization's session has one account id for all its members, who may share a browser: the person's own is known once they are read.
    const organization = this.#organization()?.id, person = this.#who().person;
    return person === undefined || (which === "organization" && organization === undefined) ? undefined
      : organization === undefined ? person : `${which === "organization" ? ORGANIZATION_STORE : ""}${organization}:${person}`;
  }

  readonly #boardHistory = new BoardHistory({
    place: () => {
      const whose = this.#boardOwner(this.#showing), step = (history.state as { step?: true } | null)?.step === true;
      if (this.#windowShows !== undefined || this.#addressing || this.#windowed || step || this.#column?.installed !== true || this.#board.shown !== true || whose === undefined) return undefined;
      const tab = this.#column.open ? this.#board.shownKey : undefined;
      return tab !== undefined ? { whose, tab } : this.#boardWindowed ? undefined : null;
    },
    address: (place) => this.#windowAddress(place),
    ready: (place) => this.#ownerOf(place) === undefined || this.#boardOf(place)?.shown !== undefined,
    stands: (place) => place !== null && this.#boardOf(place)?.has(place.tab) === true,
    show: (place) => {
      if (place === null) { this.#column.set(false); return; }
      const which = this.#ownerOf(place), board = this.#boardOf(place);
      if (which === undefined || board === undefined || (!isFileKey(place.tab) && !board.has(place.tab))) return;
      this.#show(which);
      if (isFileKey(place.tab) && !board.has(place.tab)) board.reopen(place.tab.slice(1)); else board.show(place.tab);
      if (!this.#column.open) this.#column.set(true);
    },
  });
  #ownerOf(place: BoardPlace): ShownBoard | undefined { return place === null ? this.#showing : (["own", "organization"] as const).find((which) => this.#boardOwner(which) === place.whose); }
  #boardOf(place: BoardPlace): BoardView | undefined { const which = this.#ownerOf(place); return which === undefined ? undefined : which === "own" ? this.#ownBoard : this.#orgBoard; }

  /** The board or its column changed: the frame is drawn again. */
  #boardChanged(): void {
    if (this.#boardWindowed) {
      this.#toAddress();
      this.#titleWindow();
    }
    this.#noticeWaits();
    this.#drawBoard();
    this.#boardHistory.drawn();
    // A read that brought other tabs than the files were last read for reads the files again; a change to a tab's files is said apart.
    const namesTabs = this.#namedTabs().join("/");
    if (namesTabs !== this.#namesTabs) { this.#namesTabs = namesTabs; this.#namesDue(this.#readNames()); }
    // A message a page sent names its board as the board does: the stream takes the names a read brought, each row drawn again only if its name changed.
    if (this.#board.names !== this.#namesDrawn) { this.#namesDrawn = this.#board.names; if (this.route === "stream") this.#updateStream(); }
    if (this.route === "stream" && this.#me?.kind === "signed_in") this.#drawComposer();
  }

  /**
   * 在新窗口中打开: the whole board in a browser window of its own, on the tab shown now. One window: a second press brings it to that tab.
   */
  #openBoardWindow(): void {
    const key = this.#board.shownKey;
    window.open(`${location.pathname}${location.search}${BOARD_WINDOW}${key === undefined ? "" : `/${encodeURIComponent(tabAddress(key))}`}`, BOARD_WINDOW_NAME, "popup,width=960,height=720");
  }

  /** A page's ask that waited for an empty message box, or for room beside the chat, opens the column once it has either. */
  #noticeWaits(): void {
    const asked = this.#column.installed ? this.#door.typed({ open: this.#column.open, beside: !this.#column.covers, empty: this.#draft.value.trim() === "" }) : undefined;
    if (asked !== undefined) this.#openAsked(asked);
  }

  /** A press in the column, on the board's own page or into a page's frame: the seller took the board in sight, and no other. */
  #pressedOn(tab: string): void { if (this.#column.open && this.#board.visible === tab) this.#door.pressed(tab); }

  /**
   * What a page may ask of the board around it: a sentence after the message box's words, a message sent as the
   * seller's own and naming its board, its own tab's files, and its board shown through the door. Its number is the board's to keep.
   */
  #pageAsks(): FrameAsks {
    const backend = this.backend;
    const refused = (): Promise<never> => Promise.reject(new BoardRefused("unavailable"));
    return {
      // A board in a window of its own has no message box to put a sentence in.
      ...(this.#boardWindowed ? {} : { draft: (_tab: string, text: string) => { this.#drafted = undefined; this.#draftFromPage(text); } }),
      send: (tab, text, card, stay) => this.#sendFromPage(tab, text, card, stay),
      boxFiles: (...all) => this.#boxFiles.ask(...all),
      ...this.#holdAsks(""),
      // A board in a window of its own has no Plugins page beside it.
      ...(this.#boardWindowed ? {} : { settings: (by: string, plugin: string) => { const one = this.#catalogue.namedBy(by).find((named) => named.box?.package === plugin); if (one !== undefined) this.#openSettings(`${href.item(one)}/settings`); return one !== undefined; } }),
      // The computer's window stands over the chat, which a board in a window of its own has not.
      ...(this.#boardWindowed ? {} : { computer: () => this.#showComputer() }),
      lend: (tab, file, rows) => {
        const one = this.#askingOn(tab, file);
        // With no asking on it, a card that offers plugins has their rows from its own file: an Install there tells cx nothing.
        const left = one === undefined ? this.#cardRow({ tab, file }) : undefined;
        if (left?.asked?.form === PLUGINS_FORM) { const { packages } = left.asked; return { key: `${file} ${this.language}`, label: left.title, draw: () => this.#streamView.left(left.title, packages, rows)!, closes: () => false }; }
        return one?.form.form !== PLUGINS_FORM ? undefined : { key: `${one.id} ${this.language}`, label: one.title, draw: () => this.#streamView.lent(one, rows)!, closes: () => this.#streamView.closes(one) };
      },
      answer: async (tab, file, value) => {
        const one = this.#askingOn(tab, file);
        const why = one === undefined ? "no_question" : await this.#streamView.answerOn(one, value);
        if (why !== undefined) throw new BoardRefused(why);
      },
      files: (tab) => backend.boardFiles?.(tab) ?? refused(),
      rows: (tab, after, n, files) => (!this.#ownBoard.pathNamed(tab) ? refused() : files === undefined ? this.#ownBoard.rows(tab, after, n) : backend.boardRows?.(tab, files) ?? refused()),
      read: (tab, file) => backend.boardFile?.(tab, file) ?? refused(),
      write: (tab, file, text, at) => ((at === undefined ? backend.boardWrite?.(tab, file, text) : backend.boardWrite?.(tab, file, text, at)) ?? refused()).then((done) => { this.#wroteCard(tab, file, text, done.modified); return done; }),
      count: () => {},
      show: (tab, name) => this.#showAsked(tab, name),
      open: (tab, path, file) => this.#openFile(path, tab === this.#ownBoard.tasksTab ? "card" : "page", file === undefined ? undefined : { tab, file }),
      card: (tab, file) => this.#openBoardCard({ tab, file }, true),
      save: (tab, name, from) => this.#saveFromPage(tab, name, from),
      pressed: (tab) => this.#pressedOn(tab),
      command: (tab, by, name, text, person) => backend.boardCommand?.(tab, by, name, text, person) ?? refused(),
      modelCard: (frame, text) => this.#openPageCard(frame, text),
      // A board in a window of its own has no chat beside it to quote into.
      ...(this.#boardWindowed ? {} : { quote: (tab: string, given: Quoted) => this.#quoteFromPage(tab, given) }),
    };
  }

  /** The card a page asked for at the seller's press: one at a time, and a press on the face it stands at puts it away, as cx's does. */
  async #openPageCard(frame: HTMLElement, text: string): Promise<Chosen | undefined> {
    const facts = readCardFacts(text);
    if (facts === undefined) throw new BoardRefused("malformed");
    if (this.#glance === undefined) throw new BoardRefused("unavailable");
    const last = this.#pageCard;
    const closing = last?.closedBy(frame, facts) === true;
    last?.shut(false);
    if (closing) return undefined;
    if (this.#opened !== undefined) this.#shutCard(false);
    const card = this.#pageCard = new PageCard(frame, facts, {
      say: this.#say, language: () => this.language,
      drawn: (chosen) => cardFor(chosen, { menu: this.#glance?.menu ?? [], models: this.#glance!.models, makers: this.#makers, levels: this.#thinkingDrawn()?.levels, off: this.#visit.off, same: this.#say("card.sameAsCx") }),
      // In the board's own window it would take the board away for the Plugins page.
      ...(this.#boardWindowed ? {} : { add: () => { card.shut(false); this.#column.setFull(false); if (this.#column.over) this.#column.set(false); location.hash = "#/plugins/discover/shelf/models"; } }),
    });
    return card.open();
  }

  /** The window of cx's computer over the chat, the board out of the way as for a plugin's Settings. */
  #showComputer(): void {
    this.#column.setFull(false);
    if (this.#column.over) this.#column.set(false);
    if (this.route === "stream") { this.#openCard("computer"); return; }
    this.#backToComputer = true;
    location.hash = "#/";
  }

  /** A plugin's Settings beside the board, which leaves full screen, and closes where it lies over everything: not installed, Install stands at their head. */
  #openSettings(to: string): void {
    this.#column.setFull(false);
    if (this.#column.over) this.#column.set(false);
    location.hash = to;
  }

  /**
   * Words a page shows, quoted at the seller's press over the message box with where they were, the keyboard there and nothing sent: full
   * screen is left, and a sheet over the chat closes, as for a page's draft.
   */
  #quoteFromPage(tab: string, given: Quoted): void {
    this.quoteFromBoard(given.text, quotedFrom(tab, given, (one) => this.#board.label(one)));
  }

  /** Words of the board, quoted over the message box: a page's, or a card's the board draws itself. */
  quoteFromBoard(words: string, from: QuoteFrom): void {
    this.#column.setFull(false);
    if (this.#column.over) this.#column.set(false);
    if (this.route !== "stream") { this.#focusDraft = true; location.hash = "#/"; }
    this.#quoteBox.add({ entry: "", at: "", words, from, who: undefined, time: undefined });
  }

  /** A sent quote from the board pressed: the board opens where its words were, at the card, the file's tab, or the board. */
  #toQuoted(from: QuoteFrom): void {
    if (!this.#column.installed) return;
    if (from.file !== undefined) this.#openFile(from.file, "page");
    else if (from.card !== undefined) this.#openBoardCard({ tab: from.board, file: from.card });
    else this.#openAsked(from.board);
  }

  /**
   * A file a page hands the seller, at their press: the words it gave, or one of its own tab's files as the board reads it, saved by the
   * app under the page's name for it.
   */
  async #saveFromPage(tab: string, name: string, from: { readonly text: string } | { readonly file: string }, read = (one: string, file: string): Promise<string> => this.backend.boardFile?.(one, file) ?? Promise.reject(new BoardRefused("unavailable"))): Promise<"saved"> {
    const text = "text" in from ? from.text : await read(tab, from.file);
    saveFile(name, text);
    return "saved";
  }

  /**
   * A page's sentence, at the seller's press, lands after any words in the message box, the keyboard with it, and nothing is sent: full
   * screen is left, and a sheet over the chat closes, so the sentence is seen.
   */
  #draftFromPage(text: string): void {
    const held = this.#draft.value.replace(/\s+$/, "");
    this.#column.setFull(false);
    if (this.#column.over) this.#column.set(false);
    this.#intoBox(held === "" ? text : `${held}\n${text}`);
  }

  /**
   * The one way words are put in the message box with the keyboard there, the Plugins page's ask and a page's draft alike: the selection
   * given, else the cursor after the words, on the chat now or once the chat is drawn again.
   */
  #intoBox(words: string, select?: readonly [number, number], over = false): void {
    // Words the page puts in the box are no page's draft: a page's send that drafted them names its card after they are in.
    this.#drafted = undefined;
    if (!over) { this.#draft.value = words; this.#drawControl(); }
    // The address can name the chat before its draw puts the box back on the page (a press on 对话, the road going on before the
    // browser's hashchange); a box off the page takes no focus, so the draw gives it.
    if (this.route !== "stream" || !this.#draft.isConnected) { this.#draftWords = over ? words : undefined; this.#draftSelect = select; this.#focusDraft = true; if (this.route !== "stream") location.hash = "#/"; return; }
    if (over) this.#overDraft(words);
    const [from, to] = select ?? [words.length, words.length];
    this.#draft.focus({ preventScroll: true });
    this.#draft.setSelectionRange(from, to);
  }

  /** Replaces what the box holds. A browser without the edit has the words set, and its Undo brings nothing back. */
  #overDraft(words: string): void {
    this.#drafted = undefined;
    this.#draft.focus({ preventScroll: true });
    this.#draft.select();
    document.execCommand?.("insertText", false, words);
    if (this.#draft.value !== words) this.#draft.value = words;
    this.#replaced = words;
    this.#unsent = false;
    this.#unsentWhy = undefined;
    this.#drawComposer();
  }

  /** The files a card's message takes with it, out of the card's boxes; refused while one is not up yet. */
  #filesOf(tab: string, card: string | undefined): readonly string[] {
    if (card === undefined) return [];
    if (!this.#boxFiles.ready(tab, card)) throw new BoardRefused("files");
    return this.#boxFiles.take(tab, card);
  }

  /**
   * A page's message, sent as the seller's own through the ordinary send, naming the board it came from; the proxy lets it through only at
   * a real press. One that cannot go now is a draft.
   */
  #sendFromPage(tab: string, text: string, card?: string, stay = false): "sent" | "drafted" {
    const files = this.#filesOf(tab, card);
    if (!this.#sendBoard(fromBoard(sentWith([], text, files), tab, card))) { this.#draftFromPage(text); this.#uploads.returned(files); this.#drafted = { tab, ...(card === undefined ? {} : { card }) }; return "drafted"; }
    // An answer sent from a card leaves the board open where it lies over the chat (18 A), and so does one the page says to stay for; any other message closes it, so it is seen.
    if (card === undefined && !stay && this.#column.over && !this.#column.full) this.#column.set(false);
    return "sent";
  }

  /** An answer held for a page, and taken back, where the platform can hold one: `board` is what leads the tab's name in a message. */
  #holdAsks(board: string): Pick<FrameAsks, "hold" | "unsend"> {
    const { backend } = this;
    if (backend.holdAnswer === undefined) return {};
    /** What the platform holds now, or undefined where it does not say. */
    const listed = async () => { const read = await backend.me().catch(() => undefined); return read?.kind === "signed_in" ? read.held ?? [] : undefined; };
    const kept = (tab: string, card: string) => this.#held.find((one) => one.tab === `${board}${tab}` && one.card === card);
    return {
      hold: async (tab, text, card, ms) => {
        if (this.#boxFiles.has(`${board}${tab}`, card)) throw new BoardRefused("files");
        // Two pages of one card may ask at once: the card is taken before the platform is asked, and free again where it refuses.
        const key = `${board}${tab}/${card}`, id = holdId();
        if (this.#holding.has(key) || kept(tab, card) !== undefined) throw new BoardRefused("unavailable");
        this.#holding.set(key, undefined);
        let unsure = false;
        try {
          const left = await backend.holdAnswer!(prompt(fromBoard(text, `${board}${tab}`, card), id), id, ms).catch(async (error: unknown) => {
            if (!(error instanceof Unanswered)) throw error;
            // No answer is no refusal: the platform may hold it, and what it holds says so under this id.
            const waits = await listed();
            unsure = waits === undefined;
            const one = waits?.find((each) => each.id === id);
            // Not listed, it never came or has already gone: the page cannot tell which.
            if (one?.left === undefined) throw new BoardRefused("unanswered");
            return one.left;
          });
          if (left === undefined) return "sent";
          this.#heldAre([...this.#held, { id, tab: `${board}${tab}`, card, words: text, until: Date.now() + left, since: Date.now() }]);
          return "held";
        } finally { if (unsure) this.#holding.set(key, id); else this.#holding.delete(key); }
      },
      unsend: async (tab, card) => {
        const one = kept(tab, card);
        if (one === undefined) return false;
        // The platform's plain word alone says it is back: where none comes nobody knows, and the page follows what the next account read lists.
        // Until that word is here, no account read says anything of this answer: one that lists it no more may only be faster than the word.
        const heard = (since: number): void => { this.#held = this.#held.map((held) => (held.id === one.id ? { ...held, since } : held)); };
        heard(Infinity);
        const back = await backend.takeBack(one.id).catch(() => { heard(one.since); void this.refresh().catch(() => {}); throw new BoardRefused("unanswered"); }) === "back";
        if (back) this.#takenBack.add(one.id);
        this.#heldAre(this.#held.filter((held) => held.id !== one.id));
        return back;
      },
    };
  }

  /** A refusal must reach every page that saw the wait before disappearance can be read as delivery. */
  #heldAre(held: readonly HeldAnswer[], refused: readonly string[] = []): void {
    const ended = this.#held.filter((one) => !this.#takenBack.has(one.id) && !held.some((each) => each.id === one.id));
    const same = ended.length === 0 && held.length === this.#held.length && held.every((one) => this.#held.some((each) => each.id === one.id));
    this.#held = held;
    clearTimeout(this.#heldTimer);
    // Its time up, the platform is asked: an answer whose computer or window is away waits on, with nothing left to take back.
    const next = Math.min(...held.map((one) => one.until).filter((until) => until > Date.now()));
    if (next !== Infinity) this.#heldTimer = setTimeout(() => void this.refresh().catch(() => {}), next - Date.now() + HELD_READ_MS);
    if (same) return;
    for (const { id, tab, card } of ended) {
      if (!refused.includes(id)) continue;
      if (tab.startsWith(ORGANIZATION_TAB)) this.#orgBoard?.refused(tab.slice(ORGANIZATION_TAB.length), card);
      else this.#ownBoard.refused(tab, card);
    }
    this.#ownBoard.whoChanged(); this.#orgBoard?.whoChanged();
    for (const one of ended) if (!refused.includes(one.id)) this.#tellSent(one);
  }

  /** What waits of one board's, as its pages are told it. */
  #heldOn(board: string): Pick<Who, "held"> {
    if (this.backend.holdAnswer === undefined) return {};
    return { held: this.#held.flatMap(({ tab, card, words, until }) => (tab.startsWith(ORGANIZATION_TAB) === (board !== "") ? [{ tab: tab.slice(board.length), card, words, until }] : [])) };
  }

  /**
   * A board card's row as last read, for the signed-in person's own board only: a path on anyone else's stays the step that wrote it. A
   * card not yet read has its tab read; one whose read was refused or failed waits for the board's next change.
   */
  #cardRow(card: BoardCard): CardRow | undefined {
    // A card of the organization's board, by a path in its directory or a page's answer naming it, is read from that board and drawn with its mark.
    const organization = this.#organization();
    if (organization !== undefined && (card.person === organization.id || card.tab.startsWith(ORGANIZATION_TAB))) return this.#orgCardRow(this.#tabNow(card.tab.startsWith(ORGANIZATION_TAB) ? card.tab.slice(ORGANIZATION_TAB.length) : card.tab, card.file, this.#orgBoard!, ORGANIZATION_TAB), card.file);
    if (card.person !== undefined && card.person !== this.#who().person) return undefined;
    card = { ...card, tab: this.#tabNow(card.tab, card.file, this.#ownBoard) };
    const tab = this.#cardRows.get(card.tab) ?? new Map<string, HeldCard>();
    this.#cardRows.set(card.tab, tab);
    const held = tab.get(card.file) ?? { row: undefined, state: "new", told: 0 };
    tab.set(card.file, held);
    if (held.state === "new") this.#readCards(card.tab);
    return held.row;
  }

  /** A card of the signed-in person's own board by its path in the tree, on the tab it stands on now; none for any other path. */
  #ownCard(path: string): BoardCard | undefined {
    const card = boardCard(path);
    return card === undefined || card.person !== this.#who().person ? undefined : { tab: this.#tabNow(card.tab, card.file, this.#ownBoard), file: card.file };
  }

  /** The question that stands on a card of the own board, where the chat shows it as that card's line: one the chat draws itself is no page's. */
  #askingOn(tab: string, file: string): Asking | undefined {
    return this.#visit.stream.dialogs.filter(isOptionCard).find((one) => { const card = one.form.card === undefined ? undefined : this.#askedCard(one.form.card, one.title)?.card; return card?.tab === tab && card.file === file; });
  }

  /**
   * The card a question stands on and its row, where the board can draw it: the computer on, a package's page on the card's tab, and the
   * card there and not done. Till the board and the card are read the row takes the question's own title. One settled keeps its card's row
   * as last read, whatever the board can draw now.
   */
  #askedCard(path: string, title: string, settled?: Settled): { readonly card: BoardCard; readonly row: CardRow } | undefined {
    const card = this.#ownCard(path);
    if (card === undefined || !this.#column.installed) return undefined;
    const row = this.#cardRow(card), state = this.#cardRows.get(card.tab)?.get(card.file)?.state, done = row !== undefined && row.state !== "toAnswer" && row.state !== "toRead";
    if (settled !== undefined) return row === undefined ? undefined : { card, row: done ? row : { ...row, state: settled } };
    const computer = this.#visit.computer, lends = this.#ownBoard.lends(card.tab);
    if (computer === "unknown" || (computer === "on" && (lends === undefined || (lends && state === "new")))) return { card, row: { title, state: "toAnswer" } };
    return computer !== "on" || lends !== true || state === "failed" || row === undefined || done ? undefined : { card, row: { ...row, state: "toAnswer" } };
  }

  /** Whether the computer was on as each answer that became a card was first drawn: kept till the next load, so its going off moves nothing in view. */
  readonly #answerOn = new Map<string, boolean>();

  /**
   * An answer's card's row, asked again at each drawing: where the computer is on, the Inbox draws the card's tab, and the card the board
   * read last holds the answer's words whole; `null` till the board and the card are read. With the computer gone off since, the last read stands.
   */
  #answerCard(card: BoardCard, answer: { readonly entryId: string; readonly words: string }): CardRow | null | undefined {
    const computer = this.#visit.computer;
    let on = this.#answerOn.get(answer.entryId);
    if (on === undefined) {
      if (computer === "unknown") return null;
      on = computer === "on";
      this.#answerOn.set(answer.entryId, on);
    }
    if (!on || !this.#column.installed) return undefined;
    const tab = this.#tabNow(card.tab, card.file, this.#ownBoard);
    // With the computer gone off since, the board says no pages and reads nothing: the last read stands.
    if (computer === "on") {
      const paged = this.#ownBoard.drawsPage(tab);
      if (paged !== true) return paged === undefined ? null : undefined;
      this.#cardRow({ tab, file: card.file });
    }
    const held = this.#cardRows.get(tab)?.get(card.file);
    if (held === undefined || held.state === "new") return computer === "on" ? null : undefined;
    if (held.state === "failed" && computer === "on") return undefined;
    const title = held.text === undefined ? undefined : answerTitle(card.file, held.text, answer.words);
    return held.row === undefined || title === undefined ? undefined : { ...held.row, title };
  }

  /**
   * One rule for reading the chat's cards: a tab's list says each file's time, and only a card not read, whose read failed, or whose file's
   * time is not the one it was read at is read again. A change told while a tab is read reads it again once that read is done, and a card met meanwhile is read then.
   * So a file rewritten at an unchanged time keeps the words first read, and a card the list leaves out, past its bound, draws no row.
   */
  #readCards(tab: string, told = false): void {
    const reading = this.#cardTabs.get(tab);
    if (reading !== undefined) { reading.again ||= told; return; }
    const { boardFiles, boardFile } = this.backend;
    const held = this.#cardRows.get(tab);
    if (boardFiles === undefined || boardFile === undefined || held === undefined) return;
    const now = { again: false };
    this.#cardTabs.set(tab, now);
    void (async () => {
      const listed = await boardFiles.call(this.backend, tab).then((rows) => new Map(rows.map((one) => [one.file, one.modified] as const)), () => undefined);
      let changed = false;
      await Promise.all([...held].map(async ([file, card]) => {
        const told = card.told;
        const modified = listed?.get(file);
        if (listed === undefined) { changed ||= card.state !== "failed"; card.state = "failed"; return; }
        if (card.state === "read" && card.modified === modified) return;
        const text = modified === undefined ? null : await boardFile.call(this.backend, tab, file).catch(() => undefined);
        if (card.told !== told) return;
        if (text === undefined) { changed ||= card.state !== "failed"; card.state = "failed"; return; }
        const row = text === null ? undefined : readCard(file, text);
        changed ||= card.state !== "read" || text !== card.text || row?.title !== card.row?.title || row?.state !== card.row?.state;
        Object.assign(card, { row, text: text ?? undefined, modified, state: "read" });
      }));
      this.#cardTabs.delete(tab);
      if (changed) this.#drawStream();
      if (now.again || [...held.values()].some((card) => card.state === "new")) this.#readCards(tab);
    })();
  }

  #namesDue(read: Promise<void>): void {
    this.#namesLeft ??= new Promise((done) => { setTimeout(done, 2_000); });
    const wait = this.#namesWait = Promise.race([read, this.#namesLeft]);
    void read.finally(() => { if (this.#namesWait === wait) this.#namesLeft = undefined; });
  }

  /**
   * The files the board lists, each tab's as its list last answered: a tab whose list is refused, the computer asleep among the reasons, keeps
   * the files it last listed, or none where it has not yet listed any, which is not an empty list; and a tab the board no longer has goes. A change met while they are read reads them again once that read is done.
   */
  async #readNames(): Promise<void> {
    const { boardFiles } = this.backend;
    if (boardFiles === undefined) return;
    if (this.#namesReading !== undefined) { this.#namesReading.again = true; return this.#namesReading.done; }
    const now: { again: boolean; done?: Promise<void> } = { again: false };
    this.#namesReading = now;
    const organization = this.#organization();
    const tabs = this.#namedTabs();
    const listed = (tab: string): Promise<readonly BoardFileRow[]> => (tab.startsWith(ORGANIZATION_TAB) ? organization?.board.boardFiles(tab.slice(ORGANIZATION_TAB.length)) ?? Promise.resolve([]) : boardFiles.call(this.backend, tab));
    return now.done = Promise.all(tabs.map((tab) => listed(tab).then((rows) => rows.flatMap((row) => (row.tree === undefined ? [] : [{ path: `${tab.startsWith(ORGANIZATION_TAB) ? tab.slice(ORGANIZATION_TAB.length) : tab}/${row.file}`, tree: row.tree, modified: row.modified }])), () => this.#namesBy?.get(tab)))).then((lists) => {
      this.#namesReading = undefined;
      this.#namesBy = new Map(tabs.map((tab, at) => [tab, lists[at]] as const));
      this.#names = new FileNames([...this.#namesBy.values()].flatMap((one) => one ?? []));
      this.#drawStream();
      this.#board.draw();
      this.#ownBoard.whoChanged(); this.#orgBoard?.whoChanged();
      this.#toAddress();
      return now.again ? this.#readNames() : undefined;
    });
  }

  /** The board's files changed: every tab the chat holds a card of is read again by the one rule; where the files are named, a tab of the own board holding one of them. */
  #staleCards(named?: readonly BoardChange[]): void {
    if (named !== undefined) {
      for (const tab of new Set(named.filter((one) => this.#cardRows.get(one.tab)?.has(one.file) === true).map((one) => one.tab))) this.#readCards(tab, true);
      return;
    }
    for (const key of this.#orgRows.keys()) this.#readOrgRow(key);
    for (const tab of this.#cardRows.keys()) this.#readCards(tab, true);
  }

  /** Files of the own board rewritten in place: each name the stream holds takes the file's new time, and no tab is listed again. */
  #namesTimed(named: readonly BoardChange[]): void {
    const by = this.#namesBy;
    if (by === undefined) return;
    const timed = new Map<string, number>(named.flatMap((one) => (one.modified === null ? [] : [[`${one.tab}/${one.file}`, one.modified] as const])));
    this.#namesBy = new Map([...by].map(([tab, rows]) => [tab, rows?.map((row) => (tab.startsWith(ORGANIZATION_TAB) || !timed.has(row.path) ? row : { ...row, modified: timed.get(row.path)! }))] as const));
    this.#names = new FileNames([...this.#namesBy.values()].flatMap((one) => one ?? []));
  }

  /** A page wrote a card: its row and its text are the words written, at the time the write gave, and a read out for it then is not kept. */
  #wroteCard(tab: string, file: string, text: string, modified: number): void {
    const card = this.#cardRows.get(tab)?.get(file);
    if (card === undefined) return;
    Object.assign(card, { row: readCard(file, text), text, modified, state: "read", told: card.told + 1 });
    this.#drawStream();
  }

  /**
   * A tab a message in history names, on a board: the old name of a tab our package renamed stays itself while the board has that tab and
   * its names hold the file there, names not yet read or refused counting as holding it; else it is the tab the package declares now.
   */
  #tabNow(tab: string, file: string, board: BoardView, keyed = ""): string {
    const named = this.#namesBy?.get(`${keyed}${tab}`);
    return tabNow(tab, (name) => board.tabOf(name), board.tabs.includes(tab) && (named === undefined || named.some((one) => one.path === `${tab}/${file}`)));
  }

  /** The board opened at a card a row of the chat names, or a page shows: a page's, on the board it stands on, leaves a way back to its tab. */
  #openBoardCard(card: BoardCard, fromPage = false): void {
    if (!this.#column.installed) return;
    const before = this.#board;
    // A card of the organization's board opens that board, at the card.
    const organization = this.#organization();
    const onOrg = organization !== undefined && (card.person === organization.id || card.tab.startsWith(ORGANIZATION_TAB));
    this.#show(onOrg ? "organization" : "own");
    if (onOrg) card = { tab: card.tab.startsWith(ORGANIZATION_TAB) ? card.tab.slice(ORGANIZATION_TAB.length) : card.tab, file: card.file };
    card = { ...card, tab: this.#tabNow(card.tab, card.file, this.#board, onOrg ? ORGANIZATION_TAB : "") };
    // The keyboard goes back to the chat's row that opened the board, found again by its place where the row is drawn anew meanwhile.
    const step = fromPage || !(document.activeElement instanceof HTMLElement) ? undefined : document.activeElement.closest<HTMLElement>(".stream .told")?.dataset["step"];
    this.#column.set(true, step === undefined ? undefined : () => [...this.#streamView.element.querySelectorAll<HTMLElement>(".told")].find((one) => one.dataset["step"] === step)?.querySelector<HTMLElement>(".told-card") ?? undefined);
    this.#board.focusCard(card.tab, card.file, fromPage && before === this.#board);
    // A card whose board is gone: the strip falls back to another tab, and says which, as a board's own reference does.
    if (this.#board.tab !== card.tab) this.#announce.textContent = this.#boardShown();
  }

  /** The organization's board, where the session's organization has one and the platform serves it: its directory, its mark's letter, its asks. */
  #organization(): { readonly id: string; readonly letter: string; readonly board: OrganizationBoard } | undefined {
    const one = this.#me?.kind === "signed_in" ? this.#me.organization : undefined;
    const board = this.backend.organizationBoard;
    return one?.board === undefined || board === undefined || this.#orgBoard === undefined ? undefined : { id: one.board, letter: firstLetter(one.name ?? ""), board };
  }

  #readBoards(): Promise<void> { return Promise.all([this.#ownBoard.read(), this.#orgBoard?.read()]).then(() => undefined); }

  /** Every tab whose files the names index holds: the person's own board's, and the organization's keyed apart. */
  #namedTabs(): readonly string[] {
    return [...this.#ownBoard.tabs, ...(this.#organization() === undefined ? [] : (this.#orgBoard?.tabs ?? []).map((tab) => `${ORGANIZATION_TAB}${tab}`))];
  }

  /**
   * Who looks at a page, and who shares its board: on a person's own account the person alone; on an organization's, each member the
   * platform named an id for, and the person among them once the members are read.
   */
  #who(): Who {
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    if (me === undefined) return { people: [] };
    // A person with no display name is their letter alone: their address stays out of every page.
    const named = (person: string, name: string | undefined, email: string | undefined): Person => ({ person, ...(name === undefined ? {} : { name }), letter: firstLetter(name ?? email ?? "") });
    if (me.organization === undefined) return { person: me.account, people: [named(me.account, me.name, me.email)] };
    const people = this.#people ?? [];
    const person = people.find((one) => one.you === true)?.person;
    return { ...(person === undefined ? {} : { person }), people: people.flatMap((one) => (one.person === undefined ? [] : [named(one.person, one.name, one.email)])), organization: { letter: firstLetter(me.organization.name ?? "") } };
  }

  /** An organization's members, read once for each organization the session has active and after a removal; the pages and the chat are told who is who. */
  #readPeople(): void {
    const me = this.#me?.kind === "signed_in" && this.#me.organization !== undefined ? this.#me : undefined;
    // Another member signed in from another window of the browser: who `you` is was read for the one before.
    const asker = me === undefined ? undefined : `${me.organization!.id} ${me.email ?? ""}`;
    if (asker === undefined || asker === this.#peopleOf) return;
    if (this.#peopleOf !== undefined) this.#people = undefined;
    this.#peopleOf = asker;
    void this.backend.members().then((read) => {
      if (this.#peopleOf !== asker) return;
      this.#people = read.members;
      this.#ownBoard.whoChanged();
      this.#orgBoard?.whoChanged();
      this.#boardChanged();
      this.#drawStream();
    }, () => { if (this.#peopleOf === asker) this.#peopleOf = undefined; });
  }

  /** The column shows a board, the person's own or the organization's; the browser keeps which, as it keeps the column's width. */
  #show(which: ShownBoard): void {
    const to = which === "organization" && this.#organization() === undefined ? "own" : which;
    if (this.#showing === to) return;
    this.#showing = to;
    try { localStorage.setItem(SHOWN_BOARD, to); } catch { /* kept for this visit alone */ }
    this.#column.swap(this.#board.head, this.#board.page);
    this.#boardChanged();
  }

  /** A board's key: the pressed one shuts the column, as the board's key does; the other shows its board, the column opened if it was shut. */
  #pressedKey(which: ShownBoard): void {
    const key = which === "organization" ? this.#column.organizationKey : this.#column.icon;
    if (this.#column.open && this.#showing === which) { this.#column.opener = key; this.#column.set(false); return; }
    const wasOpen = this.#column.open;
    this.#show(which);
    if (!wasOpen) { this.#column.set(true, key); return; }
    this.#announce.textContent = this.#boardShown();
  }

  /** A card of the organization's board as last read: read once, again when the board's files change; the chat drawn again with it. */
  #orgCardRow(tab: string, file: string): ChatCardRow | undefined {
    const key = `${tab}/${file}`;
    const held = this.#orgRows.get(key);
    if (held === undefined) { this.#orgRows.set(key, { row: undefined }); this.#readOrgRow(key); return undefined; }
    const letter = this.#organization()?.letter;
    return held.row === undefined ? undefined : { ...held.row, ...(letter === undefined ? {} : { organization: letter }) };
  }

  #readOrgRow(key: string): void {
    const at = key.indexOf("/");
    const [tab, file] = [key.slice(0, at), key.slice(at + 1)];
    void this.#organization()?.board.boardFile(tab, file).then((text) => { this.#orgRows.set(key, { row: readCard(file, text) }); this.#drawStream(); }, () => {});
  }

  /** What a page on the organization's board may ask: as a page on the person's own, its files the organization's, its answers naming that board. */
  #orgAsks(organization: OrganizationBoard): FrameAsks {
    const own = this.#pageAsks();
    return {
      ...own,
      send: (tab, text, card, stay) => this.#sendFromPage(`${ORGANIZATION_TAB}${tab}`, text, card, stay),
      boxFiles: (tab, ...more) => own.boxFiles!(`${ORGANIZATION_TAB}${tab}`, ...more),
      ...this.#holdAsks(ORGANIZATION_TAB),
      files: (tab) => organization.boardFiles(tab),
      rows: (tab, after, n, files) => { const board = this.#orgBoard; return board === undefined ? Promise.reject(new BoardRefused("no_board")) : !board.pathNamed(tab) ? Promise.reject(new BoardRefused("unavailable")) : files === undefined ? board.rows(tab, after, n) : organization.boardRows(tab, files); },
      read: (tab, file) => organization.boardFile(tab, file),
      write: (tab, file, text, at) => (at === undefined ? organization.boardWrite(tab, file, text) : organization.boardWrite(tab, file, text, at)).then((done) => { this.#readOrgRow(`${tab}/${file}`); return done; }),
      command: (tab, by, name, text, person) => organization.boardCommand(tab, by, name, text, person),
      card: (tab, file) => this.#openBoardCard({ tab: `${ORGANIZATION_TAB}${tab}`, file }, true),
      save: (tab, name, from) => this.#saveFromPage(tab, name, from, (one, file) => organization.boardFile(one, file)),
      // Shown through the door while that board is in the column; else its key carries the mark, and the board shown stays where it is.
      show: (tab, name) => { if (this.#showing === "organization" && this.#column.open) this.#showAsked(tab, name); else this.#orgBoard?.doorMarked(tab); },
    };
  }

  /** The board the strip shows, said: the one asked for, or the tab it fell back to where that board is gone. */
  #boardShown(): string { return this.#say(this.#showing === "organization" ? "frame.orgBoardShown" : "frame.boardShown", { name: this.#board.label(this.#board.tab) }); }

  /** A page's ask for its board to be shown, through the door. */
  #showAsked(tab: string, name: string): void {
    if (!this.#column.installed) return;
    const open = this.#column.open;
    const answer = this.#door.ask(tab, name, { open, shown: open ? this.#board.visible : undefined, beside: !this.#column.covers, empty: this.#draft.value.trim() === "", keyboard: this.#column.element.contains(document.activeElement) });
    if (answer === "open" || answer === "go") this.#openAsked(tab);
    // Kept waiting or refused, the asking board is marked until the seller opens it: its tab's dot, the icon's number or dot.
    else if (answer === "wait" || answer === "refused") this.#board.doorMarked(tab);
  }

  /**
   * The column opened, or gone to, on the board a page asked for: never by the seller's hand, so it changes no door. Beside the chat the
   * keyboard stays where it was; under a sheet it goes to the tab in view, where the icon's own press would leave it. A screen reader is
   * told the board opened.
   */
  #openAsked(tab: string): void { this.#columnTo(() => this.#board.showTab(tab), () => this.#boardShown()); }

  /**
   * A file cx named, pressed in the chat, on a card or on a page: shown on its own tab of the board, the column opened as for a page's
   * ask, and said. Where the account's packages show no board there is no tab to make, and the press does nothing.
   */
  #openFile(path: string, from: OpenedFrom, owner?: FileOwner): void {
    if (!this.#column.installed) return;
    this.#columnTo(() => this.#board.openFile(path, from, owner), () => this.#say("frame.fileShown", { name: fileName(path) }));
  }

  /** `said` is read once `show` has run, so it names what the strip shows, which for a board gone is not the one asked for. */
  #columnTo(show: () => void, said: () => string): void {
    const held = document.activeElement;
    show();
    if (!this.#column.open) { this.#doorOpening = true; try { this.#column.set(true); } finally { this.#doorOpening = false; } }
    if (this.#column.over) this.#board.landing.focus({ preventScroll: true });
    else if (held instanceof HTMLElement && held !== document.body && document.activeElement !== held) held.focus({ preventScroll: true });
    this.#announce.textContent = said();
  }

  /**
   * The message a board's page sends, as the message box sends one: false, and it is drafted instead, where the box cannot take a message now —
   * out of reach, before the computer is first read, or a start that was refused or failed, which is asked for again.
   */
  #sendBoard(message: string): boolean {
    const kind = this.#scene?.kind;
    if (kind === "unreachable" || kind === "unreachableAsleep" || kind === "unknown") {
      this.#sayReconnecting();
      if (this.#visit.unreachable) void this.#visit.look();
      return false;
    }
    if (kind === "failed") { void this.#visit.wake(); return false; }
    this.#hush();
    this.#shutCard(false);
    if (this.#away !== undefined || this.#jumping !== undefined || this.#jumpFailed !== undefined) { this.#leaveStretch(); this.#reading = undefined; this.#streamView.toLatest(); this.draw(); }
    void this.#visit.send(message);
    this.#feature?.sent();
    return true;
  }

  /** The road read again once the present draw is done: each draw, and each of cx's, may have moved what a step stands on. */
  #roadLater(): void {
    if (!this.#roadSoon) { this.#roadSoon = true; queueMicrotask(() => { this.#roadSoon = false; this.#followRoad(); }); }
  }

  draw(): void {
    this.#roadLater();
    document.documentElement.lang = this.language === "zh" ? "zh-Hans" : "en";
    const say = this.#say;
    const me = this.#me;
    // Before the account answers, the platform's word that the page was asked with a session draws the frame; nothing else does.
    const framed = me?.kind === "signed_in" || (me === undefined && this.#presumed && !this.#visit.unreachable);
    this.root.className = !framed ? "app bare" : this.#sidebarOpen ? "app sidebar-shown" : "app";
    this.#drawBoard();
    this.#opener.setAttribute("aria-label", say("nav.openSidebar"));
    this.#drawSidebar();
    this.#drawContents();
    this.#drawBar(true);
    this.#drawWindow();
    this.#drawPower(Date.now());
    this.#boardFollows();
    // The page leaving the main area gives up its band while its setter still reaches the host: once drawn over, it no longer does.
    if (this.route === "plugins" && this.#catalogue.element.parentElement !== this.#main) this.#streamView.giveWay(null);
    if (this.route !== "plugins" && this.#catalogue.element.parentElement === this.#main) this.#catalogue.giveWay(null);
    // A first answer that never came — the platform unreachable, or its ledger out, which `/me` answers 503 — is said, not left blank.
    if (me === undefined && !framed) { this.#main.replaceChildren(...(this.#visit.unreachable ? [h("p", { class: "signed-out", role: "status" }, say("status.unreachable"))] : [])); return; }
    if (me === undefined) {
      // The Plugins page's frame needs no read: it stands, over its one loading line, from the first draw.
      if (this.route === "plugins") { if (this.#catalogue.element.parentElement !== this.#main) this.#main.replaceChildren(this.#catalogue.element); this.#catalogue.draw(); return; }
      if (this.route !== "stream") { this.#main.replaceChildren(); return; }
      this.#streamView.show(this.#main, this.#latestSlot, this.#bottom);
      this.#updateStream();
      this.#drawComposer();
      return;
    }
    if (me.kind === "signed_out") { this.#main.replaceChildren(h("p", { class: "signed-out" }, say("signedOut.notice"), " ", h("a", { href: this.backend.links.signIn }, say("signedOut.link")))); return; }
    if (this.route === "plugins") {
      const page = this.#catalogue;
      // The box leaves the page here, and the browser drops its Undo with it.
      this.#replaced = undefined;
      if (page.element.parentElement !== this.#main || page.unasked) {
        // Come to from another page, the page reads ours at their newest: the catalogue a page keeps is let go here and only here.
        if (page.element.parentElement !== this.#main && this.#main.firstElementChild !== null) void this.backend.catalogue(true).catch(() => undefined);
        this.#main.replaceChildren(page.element);
        void page.load().then(() => { this.#showPlugins(); this.#roadLater(); });
      }
      page.draw();
      this.#afield(this.#teaching !== undefined);
      return;
    }
    this.#afield(false);
    this.#streamView.show(this.#main, this.#latestSlot, this.#bottom);
    this.#updateStream();
    this.#drawComposer();
    this.#drawFeature();
    this.#newPart();
    // Words a page put in the composer land with the cursor after them, once the composer is on the page again.
    if (this.#focusDraft) { const words = this.#draftWords; this.#draftWords = undefined; if (words !== undefined) this.#overDraft(words); const [from, to] = this.#draftSelect ?? [this.#draft.value.length, this.#draft.value.length]; this.#focusDraft = false; this.#draftSelect = undefined; this.#draft.focus(); this.#draft.setSelectionRange(from, to); }
  }

  /**
   * The settings window stands where the address names it and a person is signed in, and nowhere else; 组织设置 likewise, for the admin of
   * the organization in use alone. Anyone else who types its address is shown the chat.
   */
  #drawWindow(): void {
    const me = this.#me?.kind === "signed_in" ? this.#me : undefined;
    if (me !== undefined && this.#paidBack) {
      this.#paidBack = false;
      if (me.organization?.role === "admin" && location.hash === "#/settings/billing") history.replaceState(null, "", "#/organization/billing");
    }
    if (me !== undefined && organizationAddress(location.hash) && me.organization?.role !== "admin") { history.replaceState(null, "", "#/"); this.#moved(); return; }
    const section = me !== undefined && windowAddress(location.hash) ? sectionOf(location.hash) : undefined;
    if (section !== undefined || this.#window.showing) void this.#window.show(section);
    const organization = me !== undefined && organizationAddress(location.hash) ? sectionOf(location.hash, "organization") : undefined;
    if (organization !== undefined || this.#organizationWindow.showing) void this.#organizationWindow.show(organization);
  }

  #drawSidebar(): void {
    const say = this.#say;
    const me = this.#me;
    // Before the account and the glance answer, the frame's fixed parts: the figures are filled as their reads return.
    const presumed = me === undefined && this.#presumed && !this.#visit.unreachable;
    if (me?.kind !== "signed_in" && !presumed) { this.#sidebar.replaceChildren(); return; }
    // A redraw moves the foot, and the account's button and its menu with it: the keyboard on either stays where it was, and an open
    // menu stays open over the page.
    const onButton = this.#accountButton === document.activeElement;
    const inMenu = this.#accountList.contains(document.activeElement) ? document.activeElement as HTMLElement : undefined;
    this.#closer.setAttribute("aria-label", say("nav.closeSidebar"));
    const place = this.#history.holdPlace();
    fill(this.#sidebar,
      h("div", { class: "sidebar-head" }, h("a", { class: "brand", href: "#/", onclick: () => { if (this.#handOff()) this.draw(); } }, say("app.name")), this.#closer),
      this.#history.element,
      h("nav", { class: "entries", "aria-label": say("nav.plugins") },
        h("a", { class: "entry", href: "#/plugins", "aria-current": current("#/plugins", this.#pageHash) },
          h("span", { class: "entry-name" }, say("nav.plugins"), ...this.#catalogue.newDot())),
        // The rows are the entry's sibling, not inside its link: one element, one target, so a row lights and opens its source alone.
        this.#bar.element),
      me?.kind === "signed_in" ? this.#drawFoot(me) : this.#foot);
    // The redraw drops the start's line with the old entries: it stands over 插件 again before the chat list's place is held.
    this.#placePower();
    place();
    if (onButton) this.#accountButton.focus();
    if (this.#switched && me?.kind === "signed_in") { this.#switched = false; giveBack(this.#accountButton); }
    // A row the keyboard was on that the redraw replaced has left the page: the open menu closes by its own close and hands the keyboard
    // to its button; a row still drawn keeps it.
    if (inMenu?.isConnected === true) inMenu.focus();
    else if (inMenu !== undefined) this.#accountMenu.close(true);
  }

  /**
   * The corner is the account: who is signed in, and a menu from it — settings, the invitation sheet where the account is offered it,
   * help, the site's pages and signing out. The balance is not here: it is in Settings, and the line over the message box says when it runs low.
   * Language is a setting, not an item. A person in an organisation reads under their name the account in use, and finds in the menu
   * each organisation and then their own account, the one in use ticked: a press on another switches to it, and the pages start again
   * in it. Every person's corner ends in the chevron, the whole corner the press.
   */
  #drawFoot(me: SignedIn): HTMLElement {
    const say = this.#say;
    const who = me.name ?? me.email ?? say("account.signedIn");
    const help = this.backend.links.help;
    const listed = this.#spaces;
    const spaces = switchable(listed === undefined ? undefined : { ...listed, organizations: listed.organizations.map((one) => ({ ...one, name: this.#renamed.get(one.id) ?? one.name })) }, me);
    const inUse = spaces === undefined ? undefined : inUseName(spaces, say("space.own"));
    const admin = me.organization?.role === "admin";
    const rows = JSON.stringify([this.language, me.email, this.#inviting, help, who, spaces, admin]);
    if (rows !== this.#accountRows) {
      this.#accountRows = rows;
      const row = (href: string, words: Child, act: (event: Event) => void): HTMLElement => h("a", { class: "f-menu-row", role: "menuitem", tabindex: "-1", href, onclick: act }, words);
      fill(this.#accountList,
        me.email !== undefined && h("p", { class: "quiet menu-email" }, me.email),
        spaces !== undefined && accountGroup({ spaces, own: say("space.own"), who, label: say("space.switch"), use: (id) => { void this.backend.use(id).catch(() => undefined); } }),
        spaces !== undefined && h("div", { class: "f-menu-rule", role: "separator" }),
        row("#/settings", h("span", { class: "f-words" }, say("menu.settings")), (event) => { event.preventDefault(); this.#window.open(); }),
        admin && row("#/organization", h("span", { class: "f-words" }, say("osw.title")), (event) => { event.preventDefault(); this.#organizationWindow.open(); }),
        this.#inviting && row("#/invite", h("span", { class: "f-words" }, say("menu.invite")), (event) => { event.preventDefault(); this.#window.open("#/invite"); }),
        // Help keeps the address it writes to on its one line, quiet after its word.
        row(help, h("span", { class: "f-words" }, say("menu.help"), " ", h("span", { class: "quiet" }, help.replace(/^mailto:/, ""))), () => undefined),
        ...menuPages(say("menu.more"), say("menu.back"), SITE_ROWS.map(([page, words]) =>
          h("a", { class: "f-menu-row", role: "menuitem", tabindex: "-1", href: SITE_PAGES[this.language][page], target: "_blank", rel: "noopener" },
            h("span", { class: "f-words" }, say(words), "\u00a0", h("span", { class: "f-more", "aria-hidden": "true" }, "↗")), h("span", { class: "unseen" }, say("sw.newTab"))))),
        this.#leaving.ring("leave", h("button", { type: "button", class: "f-menu-row", role: "menuitem", tabindex: "-1", onclick: this.#leaving.press("leave", () => this.#leave()) }, h("span", { class: "f-words" }, say("menu.logOut")))));
      this.#accountList.setAttribute("aria-label", say("menu.label"));
    }
    fill(this.#accountButton,
      avatar(who, this.backend.photo()),
      h("span", { class: "who" }, h("span", { class: "name" }, who), inUse !== undefined && h("span", { class: "space" }, inUse)),
      chevron());
    this.#accountWho = me.email ?? who;
    this.#accountButton.setAttribute("aria-label", [who, inUse, me.email === who ? undefined : me.email].filter((one) => one !== undefined).join(" "));
    fill(this.#foot, this.#leaveFailed && h("p", { class: "marker failed", role: "status" }, say("status.signOutFailed")), this.#accountButton, this.#accountList);
    return this.#foot;
  }

  /** History, for the life the live view is in, with what the live view adds since its last read. */
  #drawContents(): void {
    this.#history.follow();
    this.#history.draw();
  }

  #drawComposer(): void {
    const say = this.#say;
    const me = this.#me;
    if (me === undefined && this.#presumed) { this.#drawComposerUnknown(); return; }
    if (me?.kind !== "signed_in") return;
    const visit = this.#visit;
    const failed = visit.failed;
    const { reads, w } = this.#boxReads(me);
    const line = closedLine(reads, w) ?? this.#stoppedLine();
    const closed = line?.key;
    // The line says only what neither card nor cx says: a conversation that stopped updating, a message not sent, and an action from a
    // card that did not finish, or that the box refused because the chosen model is gone, said as a refused message's reason is.
    // Why a start did not happen is cx's bubble and the cards'.
    const replaced = this.#replaced !== undefined && this.#draft.value === this.#replaced;
    const said: StringKey | undefined = visit.connection === "held" ? "status.conflict" : replaced ? "try.replaced" : this.#unsent ? this.#unanswered ? "status.unreachable" : "status.unsent"
      : failed === undefined ? undefined : visit.failedWhy === MODEL_GONE ? "pl.c.chatNone" : failed === "compact" ? "cx.failed" : undefined;
    // cx's line is drawn first: the balance's words give way to it while cx works, and come back when its turn ends.
    this.#drawCx();
    if (said === "status.conflict") {
      // Drawn once, so a redraw keeps the key and the focus on it.
      const words = [say(said), say("status.reconnect"), ...(replaced ? [` ${say("try.replaced")}`] : [])];
      if (this.#statusText.querySelector(".cw-failed") === null || this.#statusText.dataset["held"] !== words.join()) fill(this.#statusText, markedRetry(words[0]!, words[1]!, () => this.#visit.retry()), words[2]);
      this.#statusText.dataset["held"] = words.join();
    }
    else if (said === "cx.failed" && failed !== undefined) fill(this.#statusText, say(said, { action: say(ASKED_WORDS[failed]) }));
    else if (said === "status.unsent" && this.#unsentWhy === MODEL_GONE) fill(this.#statusText, say(said), this.language === "zh" ? "" : " ", say("pl.c.chatNone"));
    else if (said === "status.unsent" && this.#unsentWhy !== undefined) {
      const [before, words, after] = sayAround(say, "status.piSaid", { words: this.#unsentWhy }, "words");
      // A Chinese sentence ends on its own full stop and takes no space after it.
      fill(this.#statusText, say(said), this.language === "zh" ? "" : " ", h("span", { class: "pi-words" }, before, h("span", { lang: "en" }, words), after));
    }
    else if (said !== undefined) fill(this.#statusText, say(said));
    else if (this.#paid !== undefined) fill(this.#statusText, say(this.#paid.goesOn ? "xu.paid" : "xu.paidOnly", { amount: w.money(this.#paid.units) }));
    else { const over = this.#lineNow === undefined ? balanceLine(reads, w) : undefined; fill(this.#statusText, ...(over === undefined ? [] : this.#linked(over))); }
    this.#status.className = lineTone(said === "try.replaced" ? undefined : said);
    // Why the box takes no message stands first on the line, save behind a conversation that stopped updating: its 重试 is what mends the page.
    const after = said === "status.conflict";
    if (after !== (this.#statusText.nextElementSibling === this.#closed)) { if (after) this.#statusText.after(this.#closed); else this.#statusText.before(this.#closed); }
    // The floor and a box not set up keep the person from sending, never from writing: the box takes words and files, and Send stays off.
    this.#draft.setAttribute("aria-label", say("composer.placeholder"));
    this.#closed.hidden = closed === undefined;
    // The computer off with it, the line first says since when: whoever left cx a night's work reads what was not done.
    const since = line === undefined || line.key === "status.unreachable" || visit.computer !== "off" ? undefined : me.balance?.stopped_at;
    fill(this.#closed, ...(since === undefined ? [] : [say("box.stopped", { time: stoppedSince(since, this.backend.now(), w) }), this.language === "zh" ? "" : " "]), ...(line === undefined ? [] : this.#linked(line)));
    // A box that closes under a person on the page, or closes for another reason, says its line once; a page that opens closed is
    // read where the line stands.
    if (this.#closedSaid !== undefined && closed !== undefined && closed !== this.#closedSaid) this.#hear(this.#closed.textContent ?? "");
    // On a page that opens closed the line may find its way on once the money is read: that is no other reason.
    if (closed === undefined || this.#closedSaid !== undefined || this.#money !== undefined) this.#closedSaid = closed ?? "";
    if (visit.awake !== this.#slashAwake) { this.#slashAwake = visit.awake; this.#slash.again(); }
    this.#drawModel();
    this.#quoteBox.draw();
    this.#drawControl();
  }

  #roomForReason(): void {
    const style = getComputedStyle(this.#closed);
    const more = this.#closed.hidden ? 0 : Math.max(0, Math.floor(this.#closed.offsetHeight - parseFloat(style.lineHeight) - parseFloat(style.paddingBottom)));
    this.#streamView.element.style.paddingBottom = more > 0 ? `calc(var(--space-9) + ${more}px)` : "";
    // Padding is outside the box a resize observation reads: the view keeps its place, at the bottom staying there, as for any resize.
    this.#streamView.resized();
  }

  /** What the lines by the message box are read from, for the account signed in. */
  #boxReads(me: Extract<Me, { kind: "signed_in" }>): { readonly reads: Parameters<typeof closedLine>[0]; readonly w: Writer } {
    const w = writer({ language: this.language, say: this.#say, money: me.money, year: new Date(this.backend.now()).getFullYear() });
    const reads = { box: me.box, balance: me.balance, checkout: this.backend.features.checkout, money: this.#money, subscription: this.#subscription,
      starting: this.#window.paying.starting, asked: this.#window.paying.unanswered, bank: this.#window.paying.bank, own: this.#glance !== undefined && ownModel({ models: this.#glance.models }) !== undefined,
      unreachable: this.#visit.unreachable, atWork: this.#visit.atWork, saidAt: this.#visit.stream.items.findLast((item) => item.kind === "user")?.at, ...(me.organization === undefined ? {} : { organization: me.organization }) };
    return { reads, w };
  }

  /** The line that stands where the message box was, if the box takes no message: the board's place says the same under the floor. */
  #boxLine(): BoxLine | undefined {
    const me = this.#me;
    if (me?.kind !== "signed_in") return undefined;
    const { reads, w } = this.#boxReads(me);
    return closedLine(reads, w);
  }

  /**
   * After a call of the default model the balance could not cover, with the box still open: the sentence the closed box draws for this reader,
   * until the person sends again or what shut the box is settled. A dearer model's says nothing of the balance: the default may go on, though
   * the reason inside the answer cut off (`inside`) is that call's own, whichever model made it. Extra usage carries what the balance cannot,
   * and says why where it is stopped itself.
   */
  #stoppedLine(inside = false): BoxLine | undefined {
    const me = this.#me, extra = this.#money?.extra?.on === true ? this.#money.extra : undefined;
    if (me?.kind !== "signed_in" || me.balance?.can_open === false || this.#reopened || (extra !== undefined && extra.stop === undefined) || (!inside && !isDefault(balanceRefused(this.#visit.stream.items)?.model, this.#glance?.models.default))) return undefined;
    const { reads, w } = this.#boxReads(me);
    return closedLine({ ...reads, balance: { available: 0, open_floor: 0, ...me.balance, can_open: false, ...(extra?.stop === undefined ? {} : { stop: extra.stop }) } }, w);
  }

  /** Why the last answer was cut off, as first said: what is paid or raised later is no other reason. */
  #cut: BoxLine | undefined;

  /** The line by the message box, where more than the balance stands in the way of new work: a limit, or a charge not paid. */
  #shortLine(): BoxLine | undefined {
    const stop = this.#me?.kind === "signed_in" ? this.#me.balance?.stop ?? this.#money?.extra?.stop : undefined;
    return stop === undefined ? undefined : this.#boxLine() ?? this.#stoppedLine(true);
  }

  /** Says words once to a screen reader and takes them away again, so a reader that walks the page meets the line where it stands and not a second time. */
  #hear(words: string): void {
    this.#announce.textContent = words;
    setTimeout(() => { if (this.#announce.textContent === words) this.#announce.textContent = ""; }, HEARD_MS);
  }

  /** A line by the message box as drawn: its braced words, where it has a way on, are the link there, inside the one sentence. */
  #linked(line: BoxLine): readonly (string | HTMLElement)[] {
    const step = line.step;
    return linked(this.#say(line.key, line.values), line.href, step === undefined ? undefined : () => this.#takeStep(step));
  }

  /** The step a line by the message box opens over the conversation: 额外用量's, or the bank's own. */
  #takeStep(step: NonNullable<BoxLine["step"]>): void { if (step === "confirm") void this.#confirm(); else void this.#askExtra(); }

  /**
   * The bank's own step for the charge cx waits on: paid, cx goes on and the line says what was paid; else the account is read again, since
   * a card refused after the bank's yes leaves a failed charge, the line says what stands, and the keyboard is back on its way on.
   */
  async #confirm(): Promise<void> {
    const { paying } = this.#window;
    if (paying.bank === "open") return;
    const asked = paying.confirm(this.backend).catch(() => false as const);
    this.draw();
    const paid = await asked;
    if (paid !== false) {
      await this.#goOn();
      this.#paid = { units: paid, goesOn: this.#boxLine() === undefined };
    } else await this.refresh(false);
    this.draw();
    if (document.activeElement !== document.body) return;
    if (paid !== false) this.#toBox(); else this.#closed.querySelector<HTMLElement>("a")?.focus();
  }

  /**
   * 额外用量's step over the conversation, so that the work it stopped goes on where the seller stands: turned on, or its limit raised, the
   * account is read again, which opens the message box. The money is read at the press: where it cannot be, 用量
   * says what stands; a charge unpaid by now is settled on 账单.
   */
  async #askExtra(): Promise<void> {
    const [money, held] = await Promise.all([this.backend.accountMoney().catch(() => undefined), this.backend.subscription().catch(() => undefined)]), me = this.#me, extra = money?.extra;
    if (me?.kind !== "signed_in" || this.root.querySelector(".xu-step") !== null) return;
    if (money === undefined || extra === undefined || money.unpaid !== undefined) { location.hash = `${me.organization === undefined ? "#/settings" : "#/organization"}/${money?.unpaid === undefined ? "usage" : "billing"}`; return; }
    // The line that opened the step goes once it is settled, and the keyboard with it: what comes next is written to cx.
    const done = (): void => { if (document.activeElement === document.body) this.#toBox(); };
    extraStep(this.root, this.#say, this.#boxReads(me).w, { why: extra.on ? "limit" : "on", money: { ...money, extra }, backend: this.backend, seats: me.organization !== undefined, ends: held?.status === "cancelling", taken: () => this.#goOn(), done, back: done });
  }

  /**
   * A press that settles what stopped cx, its limit raised, say, or its card replaced: the account is read again, and where it may go on
   * cx's computer is turned on with the same press, since a check asked for on a schedule runs only while it is on: one the platform
   * closed for the money and none other, so a computer the seller switched off stays off.
   */
  async #goOn(): Promise<void> {
    const balance = () => (this.#me?.kind === "signed_in" ? this.#me.balance : undefined);
    const stopped = balance()?.stopped_at !== undefined;
    await this.refresh(false);
    if (stopped && balance()?.can_open === true && this.#visit.computer === "off") void this.#visit.wake();
  }

  /**
   * The one control: with something to send it is Send, whether cx works or rests; with nothing to send it is Stop while cx works and
   * Send, off, at rest. A message box that takes no message has nothing to send, so a turn still running there can be stopped.
   */
  /**
   * Where the box's words are kept: who wrote them, and the account and organisation they are written in. Two members of one organisation
   * act as one account, so the person is part of it; where the platform does not say who is signed in, nothing is kept.
   */
  #draftPlace(): string | undefined {
    const me = this.#me;
    return me?.kind === "signed_in" && me.email !== undefined ? JSON.stringify([me.email, me.account, me.organization?.id ?? null]) : undefined;
  }

  #boxNow(): string { return JSON.stringify([this.#draft.value, this.#quoteBox.quotes, this.#uploads.cards.length]); }

  /** The chat holds the record of the message whose answer was lost: cx has it, so it leaves the box, unless the box has changed since. */
  #lostLanded(): void {
    const lost = this.#lost;
    if (lost === undefined || lost.box !== this.#boxNow() || !this.#visit.stream.items.some((item) => item.kind === "user" && !item.pending && item.id === lost.id)) return;
    this.#unsent = false;
    this.#drafted = this.#lost = undefined;
    this.#draft.value = "";
    this.#quoteBox.clear();
    this.#drawComposer();
  }

  /** The box's words, quotes and the names of the files already up kept for a reload of this tab, or the entry let go once the box is empty. A store that refuses keeps nothing. */
  #keepDraft(): void {
    if (this.#lost?.box !== this.#boxNow()) this.#lost = undefined;
    const at = this.#draftPlace();
    if (at === undefined) return;
    const words = this.#draft.value, quotes = this.#quoteBox.held, files = this.#uploads.names;
    try { if (words.trim() === "" && quotes.length === 0 && files.length === 0 && this.#refused.size === 0) sessionStorage.removeItem(DRAFT_KEY + at); else sessionStorage.setItem(DRAFT_KEY + at, JSON.stringify({ words, quotes, files, refused: [...this.#refused], lost: this.#lost?.id })); } catch { /* not kept */ }
  }

  /**
   * Words this tab kept come back to the box, ahead of any typed since the page opened, where they were written in the same account and
   * organisation; a message refused as the sign-in ended comes back as one not sent does.
   */
  #draftBack(): void {
    const at = this.#draftPlace();
    if (at === undefined || this.#draftSought) return;
    this.#draftSought = true;
    let kept: { readonly at?: string; readonly words: string; readonly quotes?: readonly Held[]; readonly files?: readonly string[]; readonly refused?: readonly string[]; readonly lost?: string };
    try { kept = JSON.parse(sessionStorage.getItem(DRAFT_KEY + at) ?? sessionStorage.getItem(DRAFT_KEY) ?? '{"words":""}'); } catch { return; }
    // An entry of the version before stood alone, its owner in it: it is theirs once.
    if (kept.at !== undefined && kept.at !== at) return;
    if (kept.at === at) sessionStorage.removeItem(DRAFT_KEY);
    if (kept.words !== "") this.#drafted = undefined;
    this.#draft.value = [kept.words, this.#draft.value].filter((words) => words !== "").join("\n\n");
    this.#quoteBox.restore(kept.quotes ?? []);
    this.#uploads.returned(kept.files ?? []);
    if (kept.lost !== undefined && this.#draft.value === kept.words && this.#quoteBox.held.length === (kept.quotes ?? []).length) this.#lost = { id: kept.lost, box: this.#boxNow() };
    this.#lostLanded();
    if (kept.refused !== undefined && kept.refused.length > 0) this.#visit.ports.giveBack(kept.refused);
  }

  #drawControl(): void {
    this.#keepDraft();
    const me = this.#me;
    const open = this.#visit.canOpen;
    const files = this.#uploads;
    const offered = this.#firstQuestion ?? this.suggestion();
    this.#draft.placeholder = offered ?? this.#say("composer.placeholder");
    const holds = this.#draft.value.trim() !== "" || this.#quoteBox.quotes.length > 0 || files.cards.length > 0 || offered !== undefined;
    // Send waits for every file to be whole in the seller's files.
    const sends = open && holds && files.ready;
    // A box holding something it cannot send yet keeps Send, off: Stop is the control only where there is nothing to send.
    const does = !(open && holds) && me?.kind === "signed_in" && this.#visit.stoppable ? "stop" : "send";
    const control = this.#control;
    if (control.dataset["does"] !== does) {
      control.dataset["does"] = does;
      control.classList.toggle("primary", does === "send");
      fill(control, does === "stop" ? stopIcon() : sendIcon());
    }
    const name = this.#say(does === "stop" ? "composer.stop" : "composer.send");
    const add = this.#say("composer.addFiles");
    this.#add.setAttribute("aria-label", add);
    this.#dropSaid.textContent = this.#say("composer.drop");
    control.setAttribute("aria-label", name);
    const off = does === "send" && !sends;
    // A control that goes off under the focus would leave the focus on nothing: it goes to the message box, where the next key is typed.
    if (off && document.activeElement === control) this.#draft.focus({ preventScroll: true });
    control.disabled = off;
  }

  /**
   * The control changes from Send to Stop under the pointer that pressed it, and a first Stop leaves it Stop: the second press of a
   * double-click would do the other thing to what the first just did, so it does nothing.
   */
  #press(event: Event): void {
    if (twice(event)) return;
    if (this.#control.dataset["does"] === "stop") this.#stop();
    else this.#send();
  }

  /** The message box's Stop. Out of reach it goes once all the same, and cx says again that the page is reconnecting, as on a Send. */
  #stop(): void {
    const kind = this.#scene?.kind;
    if (kind === "unreachable" || kind === "unreachableAsleep" || kind === "unknown") this.#sayReconnecting();
    void this.#visit.stop();
  }

  /** The focus of a control that is gone goes to the message box, which takes words whether or not it takes a message. */
  #toBox(): void { this.#draft.focus({ preventScroll: true }); }

  /**
   * The feature card is asked once a load, at the first opening of the conversation not under an answer running: that reads the Plugins
   * page's world once, and the card stands at the end with the pages it has, the day's plugin's only on a day not used; after a press
   * each redraw shows how the queue moved.
   */
  #drawFeature(): void {
    const card = this.#feature;
    if (card !== undefined) {
      const world = this.#catalogue.feature();
      if (card.open && this.#catalogue.lost()) card.still();
      else if (world !== undefined && card.open) card.update(world);
      // Not drawn while the computer is not on: its 更新 and 安装 are a thing of a computer that is on. It is back when the computer is.
      this.#streamView.feature(this.#visit.computer === "on" ? card.element : undefined);
      return;
    }
    // The opening is read once cx's computer is on and the stream has said whether a turn runs, in its first turn frame: nothing installs while it is off.
    const visit = this.#visit;
    if (this.#featureAsked || visit.link !== "awake" || visit.stream.turn === undefined || this.#me === undefined) return;
    // While the tutorial leads where the card stands the card draws no page, so one 跳过 stands at a time: it is asked once the tutorial
    // ends or is skipped, in the same load. The last scene's send ends it only once cx's computer takes it (#roadWent); one refused or
    // taken back puts the scene back (#roadBack), and the card waits on. Taken, it opens after that answer. Part two's steps before the
    // last scene (2.1–2.7) stand on the Plugins page alone, and nothing of them in the chat: the card opens beside them there.
    const elsewhere = this.route === "stream" && this.#road !== undefined && /^2\.[1-7]/.test(this.#road);
    if ((this.#leads && !elsewhere) || this.#roadSent !== undefined) { this.#featureHeld = true; return; }
    if (this.#featureHeld && visit.running) return;
    this.#featureAsked = true;
    // A member is shown no feature card, the whole card: its install and update are the organization admin's, and its last page's sentences and the link to the plugin page go with them.
    if (visit.running || isMember(this.#me?.kind === "signed_in" ? this.#me : undefined)) return;
    void this.#catalogue.load().then(() => {
      const world = this.#catalogue.feature();
      if (world === undefined || this.#visit.running || this.#feature !== undefined) return;
      const origin = this.backend.filmOrigin, read = this.backend.film?.bind(this.backend);
      const pages = pagesOf(world, lastShown(localStorage), featureDue(localStorage), origin !== undefined && read !== undefined);
      if (pages.length === 0) return;
      const film = origin === undefined || read === undefined ? undefined : (plugin: Plugin): FilmFrame => new FilmFrame({
        origin, read: () => read(plugin.box!.package, plugin.version!), kit: frameKit, words: () => this.#filmWords(world), title: world.name(plugin),
      });
      this.#feature = new FeatureCard({ say: this.#say, language: () => this.language, left: (focused) => { if (pages.at(-1)?.kind === "try") putAway(localStorage); keepShown(localStorage, pages); if (focused) this.#toBox(); }, ...(film === undefined ? {} : { film }) }, world, pages);
      if (this.route === "stream") this.#streamView.feature(this.#feature.element);
    });
  }

  /**
   * The platform's own words a film shows, in the page's language: the chat's yes and no, the install question with `{name}` left for the
   * film, and each package of ours by its name as the Plugins page names it.
   */
  #filmWords(world: FeatureWorld): Readonly<Record<string, string>> {
    const ours = world.held.catalogue.plugins.flatMap((plugin) => (plugin.box !== undefined && isOurs(plugin.box.package) ? [[plugin.box.package, world.name(plugin)] as const] : []));
    return Object.fromEntries([["yes", this.#say("dialog.yes")], ["no", this.#say("dialog.no")], ["install", this.#say("pl.c.installTitle", { name: "{name}" })], ...ours]);
  }

  /** The composer before the account answers: the person may write, and nothing is sent until the page knows whom for. */
  #drawComposerUnknown(): void {
    const say = this.#say;
    fill(this.#statusText);
    this.#status.className = "status";
    this.#drawCx();
    this.#draft.setAttribute("aria-label", say("composer.placeholder"));
    this.#drawModel();
    this.#drawControl();
  }

  /** A choice goes to the running computer as one call; the row is pi's answer, read again once pi took it. */
  #choose(provider: string, modelId: string, follow?: true): void {
    // pi's answer is drawn as it comes: a refusal's sentence and pi's words stand under the line at once, not at the page's next draw.
    void this.#picks.choose(provider, modelId, follow).finally(() => this.#drawComposer());
    this.#drawComposer();
  }

  #drawModel(): void {
    const glance = this.#glance;
    // Off, starting or closing, nothing can be changed: the rows name what the computer last had, and a press or a pointer says why
    // nothing opens. On and not answering, the rows are drawn as ever, and a press that does not get through is read again.
    const off = this.#visit.off;
    const view = glance === undefined ? NO_VIEW : { ...cardView(glance.menu ?? [], glance.models, this.#makers), ...(off ? { off: true as const } : {}), ...(this.#picks.waiting && !off ? { waits: true as const } : {}) };
    this.#aiNote.textContent = this.#say("composer.aiNote");
    const said = pickLine(this.#picks.failed, view, this.#say);
    // pi's own words beside the sentence, as given: a third party's message reaches the seller as written.
    const detail = said === undefined ? undefined : piWords(this.#picks.detail);
    const shown = `${said ?? ""}\u0000${detail ?? ""}`;
    if (this.#pickSaid.dataset["shown"] !== shown) {
      this.#pickSaid.dataset["shown"] = shown;
      fill(this.#pickSaid, ...(said === undefined ? [] : [said]), ...(detail === undefined ? [] : [" ", h("span", { class: "pl-failed-words", lang: "en" }, this.#say("signIn.quoted", { words: detail }))]));
    }
    this.#pickSaid.hidden = said === undefined;
    const thinking = this.#thinkingDrawn();
    this.#cc.draw(view, { thinking, way: view.current?.way === "account" ? "signedIn" : "paid", ...(off ? { off: true as const } : {}), ...(this.#levelsOut > 0 && !off ? { waits: true as const } : {}) }, this.language);
    this.#pageCard?.draw();
    const kept = this.#thinkingKept && !off && thinking !== undefined ? this.#say("thinking.kept", { level: thinking.level }) : undefined;
    this.#thinkingSaid.textContent = kept ?? "";
    this.#thinkingSaid.hidden = kept === undefined;
  }

  /** Opens the card on a level: the preview names one in its address so each state is one screenshot. */
  showCard(level: Level): void {
    if (this.#opened !== "cx") this.#openCard("cx");
    this.#cc.models.show(level);
  }
}

/** A sidebar entry names the page that is open, as the board draws it. */
export function current(entry: string, hash: string): "page" | undefined {
  const page = hash.split("?")[0]!;
  return page === entry || page.startsWith(`${entry}/`) ? "page" : undefined;
}

/** The conversation's last word, where it is an answer that ended on a call the balance could not cover, as the page words it. */
function balanceRefused(items: readonly Item[]): Extract<Item, { kind: "assistant" }> | undefined {
  const last = items.findLast((item) => item.kind === "assistant" || item.kind === "user");
  return last?.kind === "assistant" && last.stopReason === "error" && failureWords(last.errorMessage, last.model?.provider) === "cx.say.balance" ? last : undefined;
}

/** Where a page's quote was, as its card draws it: a file's tab by the file's name, a board's by `boardSource`'s rule. */
export function quotedFrom(tab: string, given: Quoted, label: (tab: string) => string): QuoteFrom {
  if (isFileKey(tab)) { const file = tab.slice(1); return { board: "", file, label: fileName(file) }; }
  return { board: tab, ...(given.card === undefined ? {} : { card: given.card }), label: boardSource(label(tab), given) };
}

/** The moment a paste is named for, as a screenshot is named: `2026-10-20 14.03.07`, so two pastes rarely share a name. */
function pastedWhen(at: Date = new Date()): string {
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}.${two(at.getMinutes())}.${two(at.getSeconds())}`;
}
