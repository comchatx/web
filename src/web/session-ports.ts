import { SESSION_CHANGED, SESSION_PORTS } from "../shared/session-mark.js";
import type { Spaces } from "./backend.js";

/** The account a token is asked for: an organization's id, `null` for the person's own account, none for the one the SDK holds. */
export type Asked = string | null | undefined;
type SessionPorts = {
  readonly token?: (organization?: Asked) => Promise<unknown> | undefined;
  readonly renew?: (organization?: Asked) => Promise<unknown> | undefined;
  readonly session?: () => boolean;
  readonly spaces?: () => Promise<Spaces | undefined>;
  readonly use?: (organization: string | null) => Promise<unknown>;
  readonly accept?: (invitation: string) => Promise<unknown>;
  readonly photo?: () => unknown;
  readonly setPhoto?: (file: Blob | null) => Promise<unknown>;
};
export type PagePorts = {
  readonly token: (organization?: Asked) => Promise<unknown> | undefined;
  /** A token the SDK mints anew, not its cached one, which writes the session cookie with the claims the account holds now. */
  readonly renew: (organization?: Asked) => Promise<unknown> | undefined;
  readonly session: () => boolean;
  readonly spaces: () => Promise<Spaces | undefined>;
  readonly use: (organization: string | null) => Promise<unknown>;
  /** Accepts an invitation waiting on the person, by the identity SDK's own call. */
  readonly accept: (invitation: string) => Promise<"accepted" | "full" | "gone">;
  readonly photo: () => string | undefined;
  readonly setPhoto: (file: Blob | null) => Promise<void>;
  readonly watchPhoto: (changed: () => void) => void;
};

/** Where a switch of account leaves its word for the next load, which takes it and gives the keyboard back to the corner. */
export const SWITCHED = "cmx-switched";

/**
 * The page's identity ports, from the global the platform's session script sets: read when each is called, since that script runs after
 * the pages' own. Where it is not there yet, the token, the accounts and the switch wait for it until the document has been read; past
 * that the script failed, so the token is refused, as the script refuses one it could not read, and the page sends no request that asks
 * for one; no session stands, no photo is held, a photo set is refused, and the accounts and the switch hold no account and switch nothing.
 */
export function sessionPorts(scope: object = globalThis): PagePorts {
  const ports = (): SessionPorts | undefined => (scope as Record<string, SessionPorts | undefined>)[SESSION_PORTS];
  // The session script is deferred after the pages' own, which wire these ports while the document is still being read: every deferred
  // script has run, or failed, by the document's DOMContentLoaded, so a read of the accounts asked before the script waits for that and
  // meets the SDK whatever their order, and no frame or picture still loading holds it.
  const window = scope as { readonly document?: Document; readonly addEventListener?: Window["addEventListener"] };
  const read: Promise<unknown> = window.document === undefined || window.document.readyState === "complete"
    ? Promise.resolve() : new Promise((done) => window.addEventListener?.("DOMContentLoaded", done, { once: true }));
  const published = async (): Promise<SessionPorts | undefined> => {
    if (ports() === undefined) await read;
    return ports();
  };
  return {
    // The page's first requests can be asked before the session script has run: the token waits for it, so none is taken for absent
    // while the tab's own token is still to come.
    token: (organization) => { const now = ports(); return now !== undefined ? now.token?.(organization) : published().then((later) => { if (later?.token === undefined) throw new Error("no session script"); return later.token(organization); }); },
    renew: (organization) => ports()?.renew?.(organization),
    session: () => ports()?.session?.() === true,
    spaces: async () => await (await published())?.spaces?.(),
    use: async (organization) => await (await published())?.use?.(organization),
    accept: async (invitation) => {
      const accept = (await published())?.accept;
      if (accept === undefined) throw new Error("no identity script");
      const answer = await accept(invitation);
      if (answer === "accepted" || answer === "full" || answer === "gone") return answer;
      throw new Error("unknown answer");
    },
    photo: () => { const url = ports()?.photo?.(); return typeof url === "string" && url.startsWith("https://") ? url : undefined; },
    setPhoto: async (file) => { const set = ports()?.setPhoto; if (set === undefined) throw new Error("no identity script"); await set(file); },
    watchPhoto: (changed) => { (scope as Partial<EventTarget>).addEventListener?.(SESSION_CHANGED, () => changed()); },
  };
}
