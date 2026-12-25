// The changelog page's controls, as claude.com/changelog's work (read 2026-12-11 and 2026-12-23): the search and the filters
// narrow the feed at once; the filters keep their choice in the address, and the search does not; the filter's head counts the
// ticks and offers Reset, and an empty feed offers Clear all filters, each clearing the ticks and the search; a tag's link sets
// its one filter; twenty of the entries that fit are shown, and View more shows twenty more; Copy link copies the feed's
// address; an entry's tags past the third wait behind "+N"; the bar's menu copies the entries shown as Markdown; and on a
// wide screen a day's date and dot light as the day reaches the top. The words the script shows are the page's own, in its
// data attributes. Without the script the page shows every entry and every tag, and a tag's link loads the page with its
// filter in the address.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const feed = $(".cl-feed");
  if (!feed) return;
  const posts = $$(".cl-post", feed);
  const days = $$(".cl-day", feed);
  const boxes = $$(".cl-filters input[type=checkbox]");
  const search = $("[data-cl-search]");
  const empty = $("[data-cl-empty]");
  const clear = $("[data-cl-search-clear]");
  const count = $("[data-cl-count]");
  const reset = $("[data-cl-reset]");
  const plain = count.textContent;
  const next = $("[data-cl-next]");
  const PAGE = 20;
  let limit = PAGE;
  const GROUPS = [...new Set(boxes.map((box) => box.name))];

  // ── The filters: within a group any ticked value, across groups every group; the search reads the headline and the words. ──
  const read = () => {
    const query = new URLSearchParams(location.search);
    for (const box of boxes) box.checked = query.getAll(box.name).flatMap((v) => v.split(",")).includes(box.value);
    for (const details of $$(".cl-filters details")) if ($$("input:checked", details).length) details.open = true;
  };
  const write = () => {
    const query = new URLSearchParams();
    for (const group of GROUPS) {
      const on = boxes.filter((box) => box.name === group && box.checked).map((box) => box.value);
      if (on.length) query.set(group, on.join(","));
    }
    const text = query.toString();
    history.replaceState(null, "", `${location.pathname}${text ? `?${text}` : ""}${location.hash}`);
  };
  // A new choice starts again at twenty. The entry the address names is shown, however far down it stands.
  const named = () => posts.find((post) => `#${post.id}` === location.hash);
  const apply = (upTo = PAGE, asked) => {
    const words = search.value.trim().toLowerCase();
    const found = posts.filter((post) => GROUPS.every((group) => {
      const on = boxes.filter((box) => box.name === group && box.checked).map((box) => box.value);
      const has = (post.dataset[group] ?? "").split(" ");
      return !on.length || on.some((value) => has.includes(value));
    }) && (!words || `${$("h2", post).textContent} ${$(".cl-summary", post).textContent}`.toLowerCase().includes(words)));
    limit = Math.max(upTo, Math.ceil((found.indexOf(asked) + 1) / PAGE) * PAGE);
    const shown = found.slice(0, limit);
    for (const post of posts) post.hidden = !shown.includes(post);
    next.hidden = found.length <= limit;
    for (const day of days) day.hidden = $$(".cl-post", day).every((post) => post.hidden);
    empty.hidden = found.length > 0;
    clear.hidden = !search.value;
    const ticked = boxes.filter((box) => box.checked).length;
    count.textContent = ticked ? count.dataset.count.replace("{n}", String(ticked)) : plain;
    reset.hidden = !ticked;
    rail();
    return found;
  };
  read();
  apply(PAGE, named());
  addEventListener("hashchange", () => { const post = named(); if (post?.hidden) { apply(limit, post); post.scrollIntoView(); } });
  next.addEventListener("click", () => { const from = limit; $("h2 a", apply(limit + PAGE)[from]).focus({ preventScroll: true }); });
  for (const box of boxes) box.addEventListener("change", () => { write(); apply(); });
  search.addEventListener("input", () => apply());
  // Reset and the empty card's Clear all filters each clear the ticks and the search; the field's × clears the search alone.
  const all = () => { for (const box of boxes) box.checked = false; search.value = ""; write(); apply(); search.focus(); };
  reset.addEventListener("click", all);
  $("[data-cl-clear-all]").addEventListener("click", all);
  clear.addEventListener("click", () => { search.value = ""; apply(); search.focus(); });
  // A tag sets its one filter, the others cleared, as a new address would.
  feed.addEventListener("click", (event) => {
    const tag = event.target.closest("a.cl-tag");
    if (!tag || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    const [[group, value]] = new URL(tag.href).searchParams;
    for (const box of boxes) box.checked = box.name === group && box.value === value;
    search.value = "";
    for (const details of $$(".cl-filters details")) details.open = $$("input:checked", details).length > 0;
    write();
    apply();
  });

  // ── An entry's tags past the third wait behind "+N". ──
  const more = feed.dataset.clMore ?? "+{n}";
  for (const row of $$(".cl-tags", feed)) {
    const rest = $$(".cl-tag", row).slice(3);
    if (!rest.length) continue;
    for (const tag of rest) tag.hidden = true;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cl-tag";
    button.textContent = `+${rest.length}`;
    button.setAttribute("aria-label", more.replace("{n}", String(rest.length)));
    button.addEventListener("click", () => { for (const tag of rest) tag.hidden = false; rest[0].focus(); button.remove(); });
    row.append(button);
  }

  // ── Copy link, and Copy as markdown: the button says it is done, for five seconds and for two, as Claude's do. ──
  const copied = (button, label, ms) => {
    button.dataset.was ??= label.textContent;
    label.textContent = button.dataset.done;
    setTimeout(() => { label.textContent = button.dataset.was; }, ms);
  };
  const copy = $("[data-cl-copy]");
  copy.addEventListener("click", async () => { await navigator.clipboard.writeText($(".cl-rss").href); copied(copy, $("span", copy), 5000); });
  const markdown = () => {
    const lines = [`# ${document.title}`, "", `${md.dataset.source}${location.href}`, "", `# ${$(".cl-title").textContent.trim()}`, "", $(".cl-intro p").textContent.trim()];
    for (const day of days.filter((d) => !d.hidden)) {
      lines.push("", `## ${$(".cl-when time", day).textContent.trim()}`);
      for (const post of $$(".cl-post", day).filter((p) => !p.hidden)) {
        const link = $("h2 a", post);
        lines.push("", `### [${link.textContent.trim()}](${link.href})`, "", $(".cl-summary", post).textContent.trim().replace(/\s+/g, " "));
      }
    }
    return `${lines.join("\n")}\n`;
  };

  // ── The bar's menu: it opens under its button, and closes on a choice, a press elsewhere, Escape or focus leaving it. ──
  const opener = $("[data-cl-explore]");
  const menu = $("#cl-explore-menu");
  const shut = (back) => { if (menu.hidden) return; menu.hidden = true; opener.setAttribute("aria-expanded", "false"); if (back) opener.focus(); };
  opener.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!menu.hidden) { shut(false); return; }
    menu.hidden = false;
    opener.setAttribute("aria-expanded", "true");
    $("button", menu).focus();
  });
  document.addEventListener("click", (event) => { if (!event.target.closest(".cl-explore")) shut(false); });
  opener.parentElement.addEventListener("keydown", (event) => { if (event.key === "Escape") shut(true); });
  opener.parentElement.addEventListener("focusout", (event) => { if (event.relatedTarget && !opener.parentElement.contains(event.relatedTarget)) shut(false); }); // To nothing is a press on a button in Safari, which gives it no focus.
  const md = $("[data-cl-markdown]");
  md.addEventListener("click", async () => {
    await navigator.clipboard.writeText(markdown());
    copied(md, md, 2000);
    setTimeout(() => shut(true), 600);
  });

  // ── The rail: a day lights once it reaches the held line under the bar; an entry's dot goes as it passes the line, and a
  //    day's date fades as the day leaves. ──
  function rail() {
    const line = parseFloat(getComputedStyle($(".cl-shell")).getPropertyValue("--held-px")) || 96;
    for (const day of days) {
      const box = day.getBoundingClientRect();
      day.toggleAttribute("data-on", box.top <= line + 1);
      $(".cl-when", day).toggleAttribute("data-leaving", box.bottom < line + 48);
      for (const post of $$(".cl-post", day)) post.toggleAttribute("data-passed", post.getBoundingClientRect().top < line);
    }
  }
  let queued = false;
  addEventListener("scroll", () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; rail(); }); }, { passive: true });
  addEventListener("resize", rail);
})();
