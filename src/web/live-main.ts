import { App } from "./app.js";
import { OFFER } from "./box-words.js";
import { h } from "./dom.js";
import { LANGUAGE_KEY } from "./door-words.js";
import { AMAZON_SELLER } from "./guide-lines.js";
import { liveBackend, ROAD_SKIPPED } from "./live-ports.js";
import { askedOnPlans } from "./paying.js";
import { preferredLanguage, text } from "./strings.js";
import { greeting, welcome } from "./welcome.js";
import { PLANS_BACK, roadPath } from "../shared/door.js";

const store = ((): Storage | undefined => { try { return sessionStorage; } catch { return undefined; } })();
const kept = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const checkout = new URLSearchParams(location.search).get("checkout") ?? "";
// Back from the bank with a payment the plans page asked for: that page reads its answer, and the chat is not drawn before it is known.
if (askedOnPlans(checkout, store)) location.replace(roadPath(checkout));
else {
  const skipped = ((): boolean => { try { const kept = sessionStorage.getItem(ROAD_SKIPPED) !== null; sessionStorage.removeItem(ROAD_SKIPPED); return kept; } catch { return false; } })();
  const amazon = ((): string | undefined => { try { return sessionStorage.getItem(AMAZON_SELLER) ?? undefined; } catch { return undefined; } })();
  const root = h("div", { class: "app" });
  document.body.append(root);
  const plan = greeting(store);
  await new App(root, liveBackend(), { skipped, amazon, go: (back, link) => location.replace(roadPath(back, link)),
    plans: (from) => { try { store?.setItem(PLANS_BACK, from); } catch { /* the way back is the chat */ } location.assign(OFFER); },
    ...(plan === "pro" ? { welcomed: welcome("pro", text(preferredLanguage(kept(LANGUAGE_KEY), navigator.languages), "welcome.pro"), true) } : {}) }).start();
}
