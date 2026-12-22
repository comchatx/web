// The film frame's window, clock and manners, taken out of the login page's picture (site/www/assets/js/sign-in.js) so every film runs
// by one clock in one window and none copies them. The platform puts frame.css and this file ahead of a film in the film's frame; the
// film then calls Film.run with its stage, its length, the moment it holds when nothing may move, and what it draws at a second of itself.
//   The window: this file puts it first in the body (frame.css 4), so a film draws nothing of it and puts its stage after it.
//   It loops. It stops while the card says it is out of sight and goes on from where it stopped. Under reduced motion it holds its
//   still. It has no key of its own, and a pointer or the keyboard on the page does not pause it (ruled 2026-10-26 and 2026-11-02).
//   A film may name a moment of its own to hold (`hold`). A frame that stands (the still, or a held moment) is drawn a second time
//   once the fonts are in, told to measure again, so it stands as a playing film's frame at that second.
// The language and the theme are the ones the frame marks the root with (data-locale, data-theme), and the card draws the ground.
window.Film = (() => {
  "use strict";
  const IN = 0.4, OUT = 0.4;
  const query = new URLSearchParams(location.search);
  const pick = (name, list) => (list.includes(query.get(name)) ? query.get(name) : list[0]);
  const root = document.documentElement;
  const lang = root.dataset.locale === "en" ? "en" : "zh";
  const theme = root.dataset.theme === "dark" ? "dark" : "light";
  root.classList.add("film");
  root.lang = lang === "en" ? "en" : "zh-CN";
  const clamp = (n) => Math.min(1, Math.max(0, n));

  // The window and its bar with three dots and no words (sign-in.css .art-window, .art-bar); a picture, hidden from a screen reader.
  const frame = document.createElement("div");
  frame.className = "film-window";
  frame.setAttribute("aria-hidden", "true");
  const bar = document.createElement("div");
  bar.className = "film-window-bar";
  bar.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
  frame.append(bar);
  const place = () => document.body.prepend(frame);
  if (document.body) place();
  else document.addEventListener("DOMContentLoaded", place, { once: true });

  /** Runs a film on `stage` (.film-stage): `length` seconds a turn, `still` the second it holds at rest, `render(u, again)` its
      drawing (`again`: measure afresh); `hold`, if the film gives one, a second it stands at. */
  function run(stage, { length, still, render, hold }) {
    let at = 0, clock = 0, last = 0, frameId = 0, away = false;
    const draw = (t, again = false) => {
      at = t;
      const u = ((t % length) + length) % length;
      stage.style.setProperty("--u", u.toFixed(3));
      stage.style.setProperty("--fade", Math.min(clamp(u / IN), clamp((length - u) / OUT)).toFixed(3));
      render(u, again);
    };
    const tick = (ms) => {
      if (last) clock += Math.min(0.1, (ms - last) / 1000);
      last = ms;
      draw(clock);
      frameId = requestAnimationFrame(tick);
    };
    const play = () => { if (!frameId && !away) { last = 0; frameId = requestAnimationFrame(tick); } };
    const stop = () => { cancelAnimationFrame(frameId); frameId = 0; };
    new ResizeObserver(() => draw(at)).observe(stage);
    const held = Number.parseFloat(query.get("at") ?? query.get("art-at") ?? hold ?? "");
    // A playing film measures again at a later frame; a standing one has no later frame, so it is drawn once more when the fonts are
    // in, after its first drawing has written its words, and told to measure.
    const stand = (t) => { draw(t); document.fonts?.ready.then(() => draw(at, true)); };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { root.classList.add("is-still"); stand(still); return; }
    if (Number.isFinite(held)) { root.classList.add("is-held"); stand(held); return; }
    draw(0);
    // The card says whether the film is in sight (the frame's context, `shown`), as the board tells a page its theme.
    const sight = (context) => { away = context?.shown === false; if (away) stop(); else play(); };
    window.cxBoard?.on("context", sight);
    sight(window.cxBoard?.context);
  }
  return { query, pick, lang, theme, run };
})();
