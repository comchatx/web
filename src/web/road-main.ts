import { DOOR_LANGUAGES, LANGUAGE_KEY, type DoorLanguage } from "./door-words.js";
import { liveBackend, ROAD_SKIPPED } from "./live-ports.js";
import { openRoad } from "./road.js";
import { INVITATION_PARAM, invitationLinkOf } from "../shared/door.js";
import { createdOf, PLANS_BACK, PLANS_FROM } from "../shared/door.js";
import { preferredLanguage } from "./strings.js";

// The language the person chose last, as the door and the pages keep it, else the browser's.
const kept = ((): string | null => { try { return localStorage.getItem(LANGUAGE_KEY); } catch { return null; } })();
const language: DoorLanguage = DOOR_LANGUAGES.find((one) => one === preferredLanguage(kept, navigator.languages)) ?? "zh";
document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
const figure = document.querySelector<HTMLTemplateElement>("#road-cx")!;
// The payment provider's way back, carried here from the chat page's address: read once, and taken off the address.
const address = new URL(location.href);
const checkout = address.searchParams.get("checkout") ?? "";
const link = invitationLinkOf(address.searchParams.get(INVITATION_PARAM));
// The chat page opens the plans page here, and a payment asked for on it comes back here from the bank: the way back is where it was opened from.
const fromChat = address.search === `?${PLANS_FROM}` || checkout !== "";
const from = ((): string => { try { return /^#\/[\w/-]*$/.exec(sessionStorage.getItem(PLANS_BACK) ?? "")?.[0] ?? ""; } catch { return ""; } })();
// The door's work sign-in names its organisation here; an organisation just made greets its admin with the step that invites.
const create = address.searchParams.get("create") === "work";
const created = createdOf(address.search);
if (address.search !== "") history.replaceState(null, "", address.pathname);
await openRoad(document.querySelector<HTMLElement>("#road")!, {
  backend: liveBackend(), language, year: new Date().getFullYear(),
  go: (path) => location.assign(path),
  skip: () => { try { sessionStorage.setItem(ROAD_SKIPPED, "1"); } catch { /* the chat page sends the person back to the road */ } },
  cx: () => figure.content.firstElementChild!.cloneNode(true),
  storage: ((): Storage | undefined => { try { return sessionStorage; } catch { return undefined; } })(),
  ...(checkout === "" ? {} : { checkout }),
  ...(link === undefined ? {} : { link }),
  ...(fromChat ? { billing: `/${from}` } : {}),
  ...(create ? { create: true as const } : {}),
  ...(created === undefined ? {} : { created }),
});
