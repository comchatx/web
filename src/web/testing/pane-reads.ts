// What a rig reads of the open settings window's pane, as expressions for the page: the same reading taken on main gives the numbers a
// rig compares against.

/** Each named control's reach: how far from its centre a press still lands on it, across and down, as `elementFromPoint` finds it, so a
 *  layer that reaches past the drawn box counts, as a person's finger meets it. The control is first brought to the pane's middle. */
export const reach = (selectors: Readonly<Record<string, string>>): string => `(async () => {
  const out = {};
  for (const [name, selector] of Object.entries(${JSON.stringify(selectors)})) {
    const one = document.querySelector(selector);
    if (one === null) { out[name] = null; continue; }
    one.scrollIntoView({ block: "center", inline: "nearest" });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const r = one.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const on = (x, y) => { const hit = document.elementFromPoint(x, y); return hit !== null && (hit === one || one.contains(hit)); };
    const far = (dx, dy) => { let d = 0; while (d < 240 && on(cx + dx * (d + 0.5), cy + dy * (d + 0.5))) d += 0.5; return d; };
    out[name] = [far(-1, 0) + far(1, 0), far(0, -1) + far(0, 1)];
  }
  return out;
})()`;

/** The pane's content as its measures: for each element in order, its computed type, colour, room and edges, with neither its width nor its
 *  place, so a pane only narrower or wider reads the same; folded into one number. */
export const PANE_MEASURES = `(() => {
  const pane = document.querySelector("dialog.sw[open] .sw-pane");
  const names = ["font-family", "font-size", "line-height", "font-weight", "font-variant-numeric", "color", "background-color", "min-height", "padding-top", "padding-right", "padding-bottom", "padding-left",
    "margin-top", "margin-right", "margin-bottom", "margin-left", "border-top-width", "border-top-style", "border-top-color", "border-bottom-width", "border-bottom-style", "border-bottom-color",
    "border-left-width", "border-right-width", "border-top-left-radius", "gap", "display"];
  const read = [pane, ...pane.querySelectorAll("*")].filter((one) => one.getClientRects().length > 0).map((one) => { const css = getComputedStyle(one); return one.tagName + "." + one.className + ":" + names.map((name) => css.getPropertyValue(name)).join(","); }).join("\\n");
  let hash = 5381;
  for (let i = 0; i < read.length; i++) hash = (hash * 33 + read.charCodeAt(i)) >>> 0;
  return hash.toString(16);
})()`;
