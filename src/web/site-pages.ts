import { SITE } from "../shared/site.js";

/** The official site's pages the product links to, in each language; the door's fine print, the settings window and the account menu share them. */
export type SitePages = { readonly pricing: string; readonly terms: string; readonly privacy: string; readonly usage: string };
const pages = (site: string): SitePages => Object.freeze({ pricing: `${site}/pricing/`, terms: `${site}/terms/`, privacy: `${site}/privacy/`, usage: `${site}/usage-policy/` });
export const SITE_PAGES: Readonly<Record<"zh" | "en", SitePages>> = Object.freeze({ zh: pages(SITE), en: pages(`${SITE}/en`) });
