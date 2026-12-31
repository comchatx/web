import { dots } from "./account-pages.js";
import type { Backend, Member, Members, Organization, WaitingInvitation } from "./backend.js";
import { h, svg, type Child } from "./dom.js";
import { csvButton } from "./page-save.js";
import { againKey, choice, dialog, giveBack, menu, menuRow, searchBox, select, tip, toast } from "./forms.js";
import { inviteStep } from "./invite-step.js";
import { confirmStep } from "./pay-step.js";
import { localDay, type Writer } from "./settings-words.js";
import type { Say } from "./stream-view.js";
import { ringed, Waits } from "./waiting.js";

/** What 成员 asks of the platform. */
export type MembersBackend = Pick<Backend, "members" | "membersFile" | "csv" | "invite" | "resendInvitation" | "revokeInvitation" | "removeMember" | "seatsPrice" | "transferOwner">;
export type MembersPorts = {
  readonly backend: MembersBackend; readonly say: Say;
  /** The organization as this opening's read of `/me` holds it: the asker's role and the seats. */
  readonly organization: () => Organization | undefined;
  /** A seat's monthly price and the period's last day, for the seats bought in 添加成员; unread, the lines that print them are left out. */
  readonly price: () => number | undefined; readonly lastDay: () => string | undefined;
  /** Draws the pane again, the keyboard back on the control `key` names. */
  readonly redraw: (key?: string) => void;
  /** Reads `/me` again, so the seats bought are the ones held. */
  readonly reread: () => Promise<void>;
  /** A removal the platform answered: the boards and the chat read who is who again; other people's open pages are left as they are. */
  readonly membersChanged: () => void;
  /** 更新银行卡, beside a declined card: 账单, where the card is. */
  readonly toCard: () => void;
  /** Where a step or a line over the window is put. */
  readonly home: () => HTMLElement;
  readonly history: () => History;
};

/** Rows a page of the list holds; the foot pages past them. */
const PAGE = 20;
const ROLES = ["all", "admin", "member"] as const;
type Tab = "members" | "pending";

/**
 * 组织设置's 成员, as the members sheet draws it after Claude's members page: 导出 CSV and 添加成员 at its head; the tabs 已加入
 * and 待接受, the role's filter and the search, which narrow the tab in view; the members' table, each name over its address and each
 * but the admin's own with its ⋮, and the invitations waiting, each with its address, role, sender and lapsing day, and its ⋮ always in
 * sight; a foot that pages by twenty.
 */
export class MembersPage {
  #read: Members | undefined;
  #tab: Tab = "members";
  #filter: (typeof ROLES)[number] = "all";
  #search = "";
  #page = 1;
  /** What 添加成员 did, said at the page's head once: how many were sent, until a revoke, a remove or a resend says its own line. */
  #lead: { readonly sent?: number } | undefined;
  #leadLine: HTMLElement | undefined;
  /** The addresses that waited before 添加成员 sent more: a waiting row not among them is new. */
  #known: ReadonlySet<string> | undefined;
  /** The rows and the foot, drawn again alone as the search, the filter or the page changes, so the search keeps the words being typed. */
  readonly #panel = h("div", { class: "iv-panel", id: "iv-panel", role: "tabpanel" });
  readonly #input = h("input", { type: "search", class: "iv-search-words", "data-key": "search", autocomplete: "off", spellcheck: "false" });
  readonly #told = toast();
  readonly #waits = new Waits(() => this.ports.home());
  #w: Writer | undefined;
  constructor(readonly ports: MembersPorts) {
    this.#input.addEventListener("input", () => { this.#search = this.#input.value; this.#page = 1; this.#drawPanel(); });
  }

  /** An opening meets 成员 on 已加入, nothing narrowed and nothing said. */
  begin(): void {
    this.#read = undefined;
    this.#tab = "members";
    this.#filter = "all";
    this.#search = "";
    this.#page = 1;
    this.#lead = undefined;
    this.#known = undefined;
  }
  /** The members and invitations, read for this opening; unread, the page says so. */
  async read(): Promise<void> {
    this.#read = await this.ports.backend.members().catch(() => undefined);
  }
  /** The members this opening read, for 用量 to name; unread, none. */
  get list(): readonly Member[] | undefined { return this.#read?.members; }

  /** Seats not held by a member or an invitation waiting, as the provider's bound counts them. */
  get #left(): number {
    const held = this.ports.organization()?.seats?.thisPeriod ?? 0, read = this.#read;
    return Math.max(0, held - (read === undefined ? this.ports.organization()?.seats?.inUse ?? held : read.members.length + read.invitations.length));
  }

  draw(w: Writer): readonly Child[] {
    const say = this.ports.say;
    this.#w = w;
    const seats = this.ports.organization()?.seats;
    // 组织设置 is its admin's. 添加成员 needs a seat bought before: an organization with none buys them on 组织.
    const inviting = seats?.state !== undefined && seats.state !== "none" && this.#read !== undefined;
    const lead = this.#lead;
    if (!this.#told.element.isConnected) this.ports.home().append(this.#told.element);
    const head = h("div", { class: "sw-head" }, h("h3", { id: "sw-g-members" }, say("osw.sec.members")),
      inviting && h("div", { class: "iv-head-acts" },
        csvButton(this.ports.backend, say, this.ports.backend.membersFile(), { class: "f-btn sw-btn", "data-key": "export" }, say("inv.export")),
        h("button", { type: "button", class: "f-btn primary sw-btn", "data-key": "invite", onclick: () => this.#invite() }, say("members.invite"))));
    if (this.#read === undefined) return [h("section", { class: "sw-group", "aria-labelledby": "sw-g-members" }, head, h("p", { class: "f-empty sw-again", role: "status" }, say("sw.unread"), againKey(say, () => this.read(), this.ports.redraw)))];
    this.#leadLine = lead === undefined ? undefined : h("p", { class: "unseen", role: "status" }, lead.sent === undefined ? undefined : lead.sent === 1 ? say("inv.sent1") : say("inv.sent", { n: String(lead.sent) }));
    return [
      this.#leadLine,
      h("section", { class: "sw-group", "aria-labelledby": "sw-g-members" }, head, this.#bar(), this.#panel),
    ].filter((one): one is HTMLElement => one instanceof HTMLElement);
  }

  /** Over the list, as Claude's: the tabs at the start, the role's filter and the search at the end. */
  #bar(): HTMLElement {
    const say = this.ports.say;
    const tabs = choice({ label: say("osw.sec.members"), role: "tablist", held: this.#tab === "pending" ? 1 : 0,
      values: [{ name: say("inv.tab.members"), key: "tab:members" }, { name: say("inv.tab.pending"), key: "tab:pending" }],
      take: (index) => { this.#tab = index === 1 ? "pending" : "members"; this.#page = 1; this.#drawPanel(); } });
    for (const cell of tabs.element.querySelectorAll("[role=tab]")) cell.setAttribute("aria-controls", "iv-panel");
    const filter = select({ label: say("inv.role"), held: ROLES.indexOf(this.#filter),
      values: ROLES.map((one) => (one === "all" ? say("pl.filter.all") : say(`inv.role.${one}`))),
      take: (index) => { this.#filter = ROLES[index] ?? "all"; this.#page = 1; this.#drawPanel(); } });
    filter.button.dataset["key"] = "filter";
    this.#input.placeholder = say("pl.search");
    this.#input.setAttribute("aria-label", say("pl.search"));
    this.#input.value = this.#search;
    this.#drawPanel();
    return h("div", { class: "iv-bar" }, tabs.element, h("div", { class: "iv-tools" }, filter.button, h("div", { class: "iv-search" }, searchBox(this.#input))));
  }

  #rows(): readonly (Member | WaitingInvitation)[] {
    const read = this.#read;
    if (read === undefined) return [];
    const sought = this.#search.trim().toLowerCase();
    const all: readonly (Member | WaitingInvitation)[] = this.#tab === "pending" ? read.invitations : read.members;
    return all.filter((one) => (this.#filter === "all" || one.role === this.#filter)
      && (sought === "" || [("name" in one ? one.name : undefined), one.email].some((word) => word?.toLowerCase().includes(sought) === true)));
  }
  /** Why the tab in view shows nothing: Claude's five lines. */
  #nothing(): string {
    const say = this.ports.say, sought = this.#search.trim(), pending = this.#tab === "pending";
    if (sought !== "") return say(pending ? "inv.noPendingMatch" : "inv.noMatch", { search: sought });
    if (this.#filter !== "all") return say(pending ? "inv.noPendingFilter" : "inv.noFilter");
    return say("inv.noPending");
  }

  #drawPanel(focus?: string): void {
    const say = this.ports.say, w = this.#w;
    if (w === undefined) return;
    const rows = this.#rows(), pages = Math.max(1, Math.ceil(rows.length / PAGE));
    this.#page = Math.min(this.#page, pages);
    const first = (this.#page - 1) * PAGE, shown = rows.slice(first, first + PAGE);
    const pending = this.#tab === "pending";
    this.#panel.setAttribute("aria-label", say(pending ? "inv.tab.pending" : "inv.tab.members"));
    const heads: readonly (readonly [string, string])[] = pending
      ? [[say("inv.email"), "iv-who"], [say("inv.role"), "iv-role iv-fold"], [say("inv.col.by"), "iv-by iv-fold"], [say("inv.col.expires"), "iv-until iv-fold"]]
      : [[say("inv.col.name"), "iv-who"], [say("inv.role"), "iv-role"]];
    const body = shown.length > 0 ? shown.map((one) => ("expires" in one ? this.#waitingRow(one, w) : this.#memberRow(one)))
      : [h("tr", {}, h("td", { class: "iv-nothing", colspan: String(pending ? 5 : 3) }, h("p", { class: "f-empty", role: "status" }, this.#nothing())))];
    this.#panel.replaceChildren(
      h("table", { class: `pl-table iv-table${pending ? " iv-pending" : ""}` },
        h("thead", {}, h("tr", {}, ...heads.map(([words, cls]) => h("th", { scope: "col", class: cls }, words)), h("td", { class: "iv-act" }))),
        h("tbody", {}, ...body)),
      ...(pages > 1 ? [this.#foot(first, shown.length, rows.length, pages)] : []));
    if (focus !== undefined) {
      const usable = (key: string | undefined): HTMLElement | undefined => {
        const to = key === undefined ? undefined : this.ports.home().querySelector<HTMLButtonElement>(`[data-key='${CSS.escape(key)}']`);
        return to !== null && to !== undefined && !to.disabled ? to : undefined;
      };
      (usable(focus) ?? usable(focus === "prev" ? "next" : focus === "next" ? "prev" : undefined) ?? usable(`tab:${this.#tab}`))?.focus();
    }
  }

  /**
   * The owner's row says 所有者 in its role's place and has no ⋮, whoever looks, as Claude's Primary owner's row; the owner sees
   * each other admin's role as Claude's role menu, from which 所有者 hands the organization on. Everyone else's role is its word.
   */
  #memberRow(one: Member): HTMLElement {
    const say = this.ports.say;
    const hands = this.ports.organization()?.owner === true && one.role === "admin" && one.owner !== true && one.you !== true;
    return h("tr", {}, h("td", { class: "iv-who" }, h("p", {}, one.name ?? one.email ?? ""), one.name !== undefined && h("p", { class: "quiet" }, one.email ?? "")),
      h("td", { class: "iv-role" }, hands ? this.#roleMenu(one) : say(one.owner === true ? "inv.role.owner" : `inv.role.${one.role}`)),
      h("td", { class: "iv-act" }, one.you === true || one.owner === true ? undefined : this.#memberMore(one)));
  }
  /** An admin's role as the owner sees it: Claude's menu, 管理员 held, 所有者 under it, each with its line; 所有者 asks first. */
  #roleMenu(one: Member): HTMLElement {
    const say = this.ports.say;
    const pick = select({ label: say("inv.role"), held: 0, answered: true, values: [say("inv.role.admin"), say("inv.role.owner")], helps: [say("inv.role.adminHelp"), say("inv.role.ownerHelp")],
      take: (index) => { pick.close(false); if (index === 1) this.#askTransfer(one); } });
    pick.button.dataset["key"] = `role:${one.id}`;
    pick.button.classList.add("iv-role-pick");
    return pick.button;
  }
  /** Where the window is too narrow for the columns, a waiting row says its role and its day on a second line, as Claude's own do. */
  #waitingRow(one: WaitingInvitation, w: Writer): HTMLElement {
    const say = this.ports.say, role = say(`inv.role.${one.role}`), day = w.dayName(localDay(one.expires));
    const fresh = this.#lead?.sent !== undefined && this.#known?.has(one.email) === false;
    return h("tr", { class: fresh ? "iv-fresh" : undefined },
      h("td", { class: "iv-who" }, h("p", {}, one.email), h("p", { class: "quiet iv-sub" }, say("inv.sub", { role, day }))),
      h("td", { class: "iv-role iv-fold" }, role), h("td", { class: "iv-by iv-fold" }, one.inviter ?? ""), h("td", { class: "iv-until iv-fold" }, day),
      h("td", { class: "iv-act" }, this.#more(one)));
  }
  #foot(first: number, count: number, total: number, pages: number): HTMLElement {
    const say = this.ports.say;
    const turn = (by: number): void => { this.#page = Math.min(pages, Math.max(1, this.#page + by)); this.#drawPanel(by < 0 ? "prev" : "next"); };
    const arrow = (d: string): SVGElement => svg("svg", { class: "icon", viewBox: "0 0 16 16", "aria-hidden": "true" }, svg("path", { d }));
    const step = (key: "prev" | "next", d: string, by: number, off: boolean): HTMLElement =>
      tip(h("button", { type: "button", class: "f-icon", "data-key": key, "aria-label": say(`inv.${key}`), disabled: off, onclick: () => turn(by) }, arrow(d)), say(`inv.${key}`));
    return h("div", { class: "iv-foot" },
      h("p", { class: "f-line" }, say("inv.showing", { start: String(first + 1), end: String(first + count), total: String(total) })),
      h("div", { class: "iv-pager" }, step("prev", "M10 4l-4 4 4 4", -1, this.#page <= 1), h("span", { class: "iv-at" }, say("inv.page", { page: String(this.#page), total: String(pages) })),
        step("next", "M6 4l4 4-4 4", 1, this.#page >= pages)));
  }

  /** A waiting row's ⋮, always in sight: 重新发送邀请, 复制邀请链接 where the provider gave its link, and 撤销邀请 after Claude's question. */
  #more(one: WaitingInvitation): HTMLElement {
    const say = this.ports.say, key = `more:${one.email}`, actions = say("inv.actions", { email: one.email });
    const button = this.#waits.ring(key, tip(h("button", { type: "button", class: "f-icon sw-more", "data-key": key, "aria-label": actions }, dots()), actions, { at: "above", end: true }));
    if (this.#waits.has(key)) return button;
    const url = one.url;
    const list = h("div", { class: "f-menu", role: "menu", "aria-label": actions },
      menuRow(say("inv.resend"), () => { opened.close(false); this.#resend(one); }),
      url !== undefined && menuRow(say("inv.copy"), () => { opened.close(true); this.#copy(url); }),
      menuRow(say("inv.revoke"), () => { opened.close(false); this.#askRevoke(one); }));
    const opened = menu(button, list, { end: true });
    return button;
  }
  /** A joined member's ⋮, as a waiting row's: 移除成员 after the question. The admin's own row has none. */
  #memberMore(one: Member): HTMLElement {
    const say = this.ports.say, key = `member:${one.id}`, actions = say("inv.actions", { email: who(one) });
    const button = this.#waits.ring(key, tip(h("button", { type: "button", class: "f-icon sw-more", "data-key": key, "aria-label": actions }, dots()), actions, { at: "above", end: true }));
    if (this.#waits.has(key)) return button;
    const list = h("div", { class: "f-menu", role: "menu", "aria-label": actions }, menuRow(say("inv.remove"), () => { opened.close(false); if (!this.#waits.has(key)) this.#askRemove(one); }));
    const opened = menu(button, list, { end: true });
    return button;
  }
  #drawnMembers(): readonly HTMLElement[] { return [...this.#panel.querySelectorAll<HTMLElement>("[data-key^='member:']")]; }
  #control(key: string): HTMLElement | undefined {
    return [...this.ports.home().querySelectorAll<HTMLElement>("[data-key]")].find((one) => one.dataset["key"] === key);
  }
  #tell(words: string, asks = false): void { this.#told.tell(words, asks); }
  /** What a revoke, a remove, a resend or a transfer came to, said in its own line: what 添加成员 sent is no longer the page's news. */
  #answer(words: string, asks = false): void {
    this.#lead = undefined;
    this.#leadLine?.remove();
    this.#leadLine = undefined;
    for (const row of this.#panel.querySelectorAll(".iv-fresh")) row.classList.remove("iv-fresh");
    this.#tell(words, asks);
  }

  #resend(one: WaitingInvitation): void {
    const key = `more:${one.email}`;
    let failed = false;
    void this.#waits.run(key, async () => {
      // Not sent again, the row is left as it stands and the failure is said: the next read shows what the provider holds.
      try { if (await this.ports.backend.resendInvitation(one.id)) await this.read(); else failed = true; } catch { failed = true; }
    }, this.#control(key)).then(() => {
      // The list read after a resend that went is not "nothing waits" where it failed: the whole page says it is unavailable.
      if (this.#read === undefined) this.ports.redraw(); else this.#drawPanel();
      const back = this.#control(key);
      if (back !== undefined && (document.activeElement === document.body || document.activeElement === null)) giveBack(back);
      this.#answer(this.ports.say(failed ? "inv.resendFailed" : "inv.resent"), failed);
    });
  }
  /** The email's link, for the admin to send it another way; it opens only for the address invited. A copy that fails says nothing. */
  #copy(url: string): void {
    void navigator.clipboard?.writeText(url).then(() => { this.#tell(this.ports.say("inv.copied")); }, () => undefined);
  }
  /** 撤销邀请 turns in its step until the platform answers, by the rule 移除成员 follows. */
  #askRevoke(one: WaitingInvitation): void {
    const say = this.ports.say, key = `more:${one.email}`, at = this.#read?.invitations.indexOf(one) ?? -1;
    confirmStep(this.ports.home(), say, {
      ask: say("inv.revokeAsk"), what: [say("inv.revokeWhat", { email: one.email })], yes: say("inv.revoke"), history: this.ports.history(),
      back: () => { const to = this.#control(key); if (to !== undefined) giveBack(to); },
      wait: async () => { try { await this.ports.backend.revokeInvitation(one.id); await Promise.all([this.read(), this.ports.reread()]); return true; } catch { return false; } },
      then: () => {
        // The row is gone: the keyboard goes on to the next waiting row's ⋮, else the one before it, else the tab that holds the list.
        const left = this.#read?.invitations ?? [];
        const next = left[at] ?? left[at - 1];
        this.ports.redraw(next === undefined ? `tab:${this.#tab}` : `more:${next.email}`);
        this.#answer(this.ports.say("inv.revoked", { email: one.email }));
      },
    });
  }

  /**
   * The question names the person, where revoke's names the address; 移除成员 turns in the step, which stays until the
   * platform answers, as 管理席位's 确认 does, and a failure is said in it.
   */
  // Two removals whose reads answer in reverse order can show the second member again until the next read, where the older one still holds them.
  #askRemove(one: Member): void {
    const say = this.ports.say, key = `member:${one.id}`;
    // The removed row's place on its page, which the keyboard goes back to on the page drawn after the removal.
    const page = this.#page, at = Math.max(0, this.#drawnMembers().findIndex((each) => each.dataset["key"] === key));
    confirmStep(this.ports.home(), say, {
      ask: say("inv.removeAsk"), what: [say("inv.removeWhat", { name: one.name ?? who(one) })], yes: say("inv.remove"), history: this.ports.history(),
      back: () => { const to = this.#control(key); if (to !== undefined) giveBack(to); },
      wait: async () => { try { await this.ports.backend.removeMember(one.id); this.ports.membersChanged(); await Promise.all([this.read(), this.ports.reread()]); return true; } catch { return false; } },
      then: () => {
        this.ports.redraw();
        // From the ⋮s drawn now: the one at the row's place, else the one before it, the last where its page went; the tab only where none is drawn.
        const drawn = this.#drawnMembers();
        (drawn[this.#page < page ? drawn.length - 1 : Math.min(at, drawn.length - 1)] ?? this.#control(`tab:${this.#tab}`))?.focus();
        this.#answer(this.ports.say("inv.removed"));
      },
    });
  }

  /**
   * 转让所有权, the owner's own act, from the admin's row: Claude's step, the new owner's address typed before its key can be
   * pressed, as 删除组织 asks for the name. The key turns in the step until the platform answers; then the rows say who owns it now.
   */
  #askTransfer(one: Member): void {
    const say = this.ports.say, email = who(one);
    let waiting = false;
    const field = h("input", { type: "text", class: "sw-name-field", "data-key": "transfer-email", "aria-labelledby": "sw-transfer-type", autocomplete: "off", spellcheck: "false" });
    const failed = h("p", { class: "sw-card-bad", role: "alert", hidden: true }, say("sw.moveFailed"));
    const no = h("button", { type: "button", class: "f-btn", "data-key": "step-no", onclick: () => box.close() }, say("sw.notNow"));
    const yes = h("button", { type: "button", class: "f-btn", "data-key": "step-yes", "aria-disabled": "true", onclick: () => { void go(); } }, say("inv.transfer"));
    const ready = (): boolean => field.value.trim().toLowerCase() === email.toLowerCase();
    field.addEventListener("input", () => { yes.setAttribute("aria-disabled", String(!ready())); failed.hidden = true; });
    field.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); void go(); } });
    const go = async (): Promise<void> => {
      if (waiting || !ready()) return;
      waiting = true; failed.hidden = true; field.readOnly = true; no.disabled = true; ringed(yes, true);
      let done = false;
      try { await this.ports.backend.transferOwner(one.id); await Promise.all([this.read(), this.ports.reread()]); done = true; } catch { /* said in the step */ }
      waiting = false; field.readOnly = false; no.disabled = false; ringed(yes, false);
      if (!done) { failed.hidden = false; yes.focus(); return; }
      box.close();
      this.ports.redraw(`tab:${this.#tab}`);
      this.#answer(say("inv.transferred"));
    };
    const box = h("dialog", { class: "f-dialog", "aria-labelledby": "sw-step-ask", "aria-describedby": "sw-step-what" },
      h("h2", { id: "sw-step-ask" }, say("inv.transferAsk")),
      h("div", { id: "sw-step-what" }, h("p", {}, say("inv.transferWhat"))),
      h("label", { class: "f-field-label", id: "sw-transfer-type" }, say("orgs.deleteType", { name: email })), field, failed,
      h("div", { class: "f-acts" }, no, yes));
    box.addEventListener("close", () => box.remove());
    this.ports.home().append(box);
    dialog(box, field, () => waiting)(this.#control(`role:${one.id}`) ?? no);
  }

  /** 添加成员, the step over the window; what it sent stands under 待接受, with how many were sent said at the page's head. */
  #invite(): void {
    const read = this.#read, organization = this.ports.organization(), seats = organization?.seats, w = this.#w;
    if (read === undefined || w === undefined) return;
    // The seats held this period are what a step counts from: unread, the press says so and opens nothing.
    if (seats?.thisPeriod === undefined) { this.#answer(this.ports.say("sw.unread"), true); return; }
    const opener = this.#control("invite") ?? this.ports.home();
    inviteStep({
      backend: this.ports.backend, say: this.ports.say, w, home: this.ports.home(), opener,
      held: seats.thisPeriod, left: this.#left, most: seats.most,
      known: [...read.members.flatMap((one) => (one.email === undefined ? [] : [one.email])), ...read.invitations.map((one) => one.email)],
      price: this.ports.price(), lastDay: this.ports.lastDay(),
      toCard: this.ports.toCard,
      // Sent, the page says so at once, the step closed with the keyboard on 待接受; the list and the seats are read again behind it,
      // and the new rows and seats are drawn when they answer, the keyboard where it then is.
      sent: async (answer, closed) => {
        this.#lead = answer.sent > 0 ? { sent: answer.sent } : undefined;
        this.#known = new Set(read.invitations.map((one) => one.email));
        if (answer.sent > 0) { this.#tab = "pending"; this.#search = ""; this.#filter = "all"; this.#page = 1; }
        if (closed) this.ports.redraw(answer.sent > 0 ? "tab:pending" : "invite"); else this.ports.redraw();
        await Promise.all([this.read(), this.ports.reread()]);
        this.ports.redraw();
      },
    });
  }
}

/** A member as the page names them in a question: the address, which no two share, else the name. */
const who = (one: Member): string => one.email ?? one.name ?? "";
