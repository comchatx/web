// The tutorial's road (part one, 1.1–1.13 and 1.11′; part two on the Plugins page, 2.1–2.7; the last scene, 2.8): which step stands, read from what the page
// shows at each draw. Each step is the state the seller's last press left, so the road follows real presses and real answers, never a
// timer of its own.

/** Part two's three plugins, by the ids main's catalogue gives them: Keepa API, Amazon Seller Bundle, and Amazon SP-API, where the store connects. */
export const KEEPA_ID = "keepa";
export const SELLER_ID = "amazon-seller";
export const STORE_ID = "amazon-sp-api";

/** What the page shows that the road reads: the page, the open card, cx's computer, and the account's plugins. */
export type Seen = {
  readonly page: "chat" | "plugins" | "other";
  /** On the Plugins page: whether cx Core Bundle's install card is open over it. */
  readonly installCard: boolean;
  /** cx's computer's window, or cx's own card, open at its desk. */
  readonly opened: "computer" | "cx" | undefined;
  readonly power: "off" | "starting" | "on";
  /** Whether the account holds or waits on any package: none at the start; one once cx Core Bundle's press is written. */
  readonly some: boolean;
  /** The install card open over the Plugins page, by what it installs as its address names it (`p:keepa`, `b:amazon-seller`). */
  readonly card: string | undefined;
  /** The plugin whose own page is open, by its id, and whether that page is at its 设置. */
  readonly item: string | undefined;
  readonly settings: boolean;
  /** Part two's facts, each its own plugin's: Keepa API held or waiting, Amazon Seller Bundle held or waiting, a store connected. */
  readonly keepa: boolean;
  readonly seller: boolean;
  readonly store: boolean;
  /** Amazon SP-API installed; or on its way: its install waits or runs, ended well before the list names it, or its press turns its key. */
  readonly storeIn?: boolean;
  readonly storeComing?: boolean;
  /** The computer's last start failed or was refused. */
  readonly failed?: boolean;
  /** 跳过 pressed at the store's install (2.1, 2.1′): the store connects later, and part two goes on to Keepa API. */
  readonly storeLater?: boolean;
  /** 跳过 pressed at Keepa API's or Amazon Seller Bundle's steps (2.4–2.7): part two goes on to the store's 设置. */
  readonly restLater?: boolean;
};

export type Step = "1.1" | "1.2" | "1.3" | "1.4" | "1.5" | "1.6" | "1.9" | "1.10" | "1.11" | "1.12" | "1.13" | "1.11′" | PartTwo;
/** Part two's steps on the Plugins page, and the last scene (2.8), which stands in the chat. */
export type PartTwo = "2.1" | "2.1′" | "2.2" | "2.3" | "2.4" | "2.5" | "2.6" | "2.7" | "2.8";
/** Where the road is: not begun, at a step, or closed for good (`closed`). */
export type At = Step | "closed" | undefined;

/** Where the road begins at 1.1: the chat with nothing installed and the computer off. */
export function begins(seen: Seen): boolean {
  return seen.page === "chat" && seen.opened === undefined && seen.power === "off" && !seen.some;
}

/**
 * The step a load takes for an account whose tutorial is due, read from what the page shows, as every draw reads it; no step is kept.
 * Where 1.1 stands it begins there; with nothing held, the step the computer or the Plugins page is at; on the Plugins page with cx Core
 * Bundle held or waiting and nothing of part two's, 1.9 in the chat; in the chat, part two's step short of its last press, which holds
 * unseen until the Plugins page; with something of part two's, part two's step or the last scene; else the first question (`spoke`: the
 * conversation already holds a message of the seller's, so it is past the first question and W10 stands), cx's card, or 1.9.
 */
export function loadStep(seen: Seen, spoke: boolean): Step {
  const chat = seen.page === "chat";
  if (seen.some && !heldOfPartTwo(seen) && !chat) return "1.9";
  // A conversation that holds a message of the seller's has begun: cx does not greet again under it.
  if ((spoke || !begins(seen)) && !seen.some) return settled("1.4", seen);
  if (begins(seen)) return "1.1";
  // The store's 设置 comes after the bundle, so the bundle pressed is part two's end only once a store is connected.
  if (heldOfPartTwo(seen)) return chat && seen.seller && seen.store ? "2.8" : partTwo(seen);
  if (spoke) return "1.11′";
  if (seen.opened === "cx") return "1.10";
  return seen.power === "on" ? "1.11" : "1.9";
}

const settled = (from: Step, seen: Seen): Step => {
  const next = stepFor(from, seen);
  return next === from ? from : settled(next, seen);
};

/**
 * The step after `at` for what the page shows now; 1.1 is only where the road begins, and goes on at once. Each press moves one step on; a step
 * whose press is taken back (a closed window, a cancelled card, an install that came to nothing) goes back to the step that asked for it.
 * A start that failed takes the road back to 1.4, where cx points at its computer and the window's 重试; the install pressed is as if not
 * pressed, and a first question already sent stays, its answer waiting for the next start.
 */
export function stepFor(at: Step, seen: Seen): Step {
  const chat = seen.page === "chat";
  const failed = seen.failed === true;
  switch (at) {
    case "1.1":
    case "1.2":
    case "1.3":
      if (seen.power !== "off") return chat ? "1.4" : pluginsOne(seen);
      if (seen.opened === "computer") return "1.3";
      return "1.2";
    case "1.4":
      return chat ? (seen.some && !failed ? "1.9" : "1.4") : pluginsOne(seen);
    // Back in the chat before cx Core Bundle's press is written, the road is at 1.4 still, not at cx's card.
    case "1.5":
    case "1.6":
      return chat ? (seen.some ? "1.9" : "1.4") : pluginsOne(seen);
    case "1.9":
      if (!chat && !seen.some) return pluginsOne(seen);
      if (chat && failed) return "1.4";
      return seen.opened === "cx" ? "1.10" : "1.9";
    // cx's card shut, the first question stands whether the computer is on or still starting; its answer waits for the computer (1.12).
    case "1.10":
      if (chat && failed) return "1.4";
      return seen.opened !== "cx" && chat ? "1.11" : "1.10";
    case "1.11":
      return chat && failed ? "1.4" : at;
    case "1.12":
      return failed ? "1.4" : at;
    case "1.13":
    case "1.11′":
      return chat ? at : partTwo(seen);
    // The last scene stays the chat's: on the Plugins page with a store connected nothing leads, and short of one part two's step does.
    case "2.8":
      return chat || seen.store ? "2.8" : partTwo(seen);
    // A look at the chat from part two's steps moves nothing; the road waits on the Plugins page.
    default:
      return chat ? at : partTwo(seen);
  }
}

/** Whether the account holds or waits on anything of part two's: Keepa API, Amazon Seller Bundle, a store connected, or Amazon SP-API, where part two begins. */
export const heldOfPartTwo = (seen: Pick<Seen, "keepa" | "seller" | "store" | "storeIn" | "storeComing">): boolean => seen.keepa || seen.seller || seen.store || seen.storeIn === true || seen.storeComing === true;

/**
 * The question the last scene offers, by the signed prototype's names, read from what the account holds as the seller stands in the
 * chat: its store's own data with a store connected (Q1), its listing against Keepa's data with Amazon Seller Bundle and no store
 * (Q1n), and what Keepa alone answers with Keepa API held or waiting (Q1k). With none of them, none: no question is true of the account.
 */
export function questionFor(seen: Pick<Seen, "keepa" | "seller" | "store">): "Q1" | "Q1n" | "Q1k" | undefined {
  return seen.store ? "Q1" : seen.seller ? "Q1n" : seen.keepa ? "Q1k" : undefined;
}

/**
 * Part two's step for what the Plugins page shows: Amazon SP-API's + and its card, Keepa API's + and its install card, Amazon Seller
 * Bundle's + and its card, then Amazon SP-API's own page's 设置 and 连接. Each is read from its own plugin's fact, so a fact that holds already is passed
 * and another plugin's card moves nothing; a card cancelled or a page left goes back to the step that asked for it. A store connected
 * is the last scene's turn, in the chat.
 */
export function partTwo(seen: Seen): PartTwo {
  // Amazon SP-API's install first, by its own row's + and, where 数据源基础功能 comes with it, its card (2.1, 2.1′); then at once, waiting
  // on nothing, Keepa API's + and card (2.4, 2.5) and Amazon Seller Bundle's (2.6, 2.7); then back to Amazon SP-API's 设置 and 连接 (2.2,
  // 2.3), which an install written down opens whether it has landed or not. Each step's name is its press's, so the order is not the
  // names'. 跳过 at the store's install leaves the store for later; 跳过 at Keepa API's or the bundle's steps goes on to the store's 设置.
  const storeNow = !seen.store && seen.storeLater !== true;
  if (storeNow && seen.storeIn !== true && seen.storeComing !== true) return seen.card === `p:${STORE_ID}` ? "2.1′" : "2.1";
  if (seen.restLater !== true) {
    if (!seen.keepa) return seen.card === `p:${KEEPA_ID}` ? "2.5" : "2.4";
    if (!seen.seller) return seen.card === `b:${SELLER_ID}` ? "2.7" : "2.6";
  }
  if (storeNow) return seen.item === STORE_ID && seen.settings ? "2.3" : "2.2";
  return "2.8";
}

/**
 * Where 跳过 goes from a step: at the opening it closes the tutorial for good; while the computer starts, to cx at its desk, and from there
 * to the wait for the computer (1.10 with its card shut); at the first question, past it (1.11′); after the answer it closes the tutorial,
 * since a load would lead again from what the page shows. In part two, the store's install (2.1, 2.1′) goes on to
 * Keepa API (2.4) and the store is not come back to; Keepa API's and the bundle's steps (2.4–2.7) go on to the store's 设置 (2.2) where
 * Amazon SP-API is in or on its way and no store is connected (`storeNext`); the store's 设置 and 连接 (2.2, 2.3), as W16's 「以后再连也行」
 * says, and every other step of part two go to the last scene in the chat, for an account that holds (`held`) or waits on something of
 * part two's; with nothing of it held, and at the last scene itself, it closes the tutorial for good.
 */
export function skipFrom(at: Step, held = false, storeNext = false): "closed" | "1.9" | "1.10" | "1.11′" | "2.2" | "2.4" | "2.8" {
  if (at === "1.1" || at === "1.2" || at === "1.3" || at === "1.12" || at === "1.13" || at === "1.11′" || at === "2.8") return "closed";
  if (at === "2.1" || at === "2.1′") return "2.4";
  if (storeNext && (at === "2.4" || at === "2.5" || at === "2.6" || at === "2.7")) return "2.2";
  if (at.startsWith("2.")) return held ? "2.8" : "closed";
  if (at === "1.9" || at === "1.10") return "1.10";
  return at === "1.11" ? "1.11′" : "1.9";
}

/** The Plugins page in part one: cx Core Bundle's + and its card; once its press is written, cx's card in the chat. */
const pluginsOne = (seen: Seen): Step => (!seen.some ? (seen.installCard ? "1.6" : "1.5") : "1.9");

/**
 * A member of an organisation walks the same road with the admin's stations left out: what installs, connects or leads to the Plugins
 * page to do so is the admin's. Where the admin's road stands at one of those, a member's stands at their next station: cx's card in
 * part one (1.4's 重试 stays, the computer's own), and after the first answer the last scene, or the road's end.
 */
export function forMember(step: Step, seen: Seen): Step | "closed" {
  if (step === "1.4") return seen.failed === true && seen.page === "chat" ? "1.4" : "1.9";
  if (step === "1.5" || step === "1.6") return "1.9";
  if (step === "1.13" || step === "1.11′" || /^2\.[1-7]′?$/.test(step)) return memberEnd(seen);
  return step;
}

/** A member's road after the first answer: the last scene where the organisation's store is connected (Q1), else its end. */
export const memberEnd = (seen: Pick<Seen, "keepa" | "seller" | "store">): "2.8" | "closed" => (questionFor(seen) === "Q1" ? "2.8" : "closed");

/** The step a load takes for a member: the opening, cx's card where the Plugins page is open, or past the first question once they have spoken. */
export function memberLoad(seen: Seen, spoke: boolean): Step | "closed" {
  if (spoke) return memberEnd(seen);
  return seen.page === "chat" ? "1.1" : "1.9";
}
