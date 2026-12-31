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
