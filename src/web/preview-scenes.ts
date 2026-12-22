/**
 * The states of the plugins-while-off sheet, each opened by its name in the preview's address: ?s=a1, with &lang=zh or en and &theme=light or
 * dark. A scene is the preview's own parameters and the page it stands on; what the address itself names is kept over it.
 */
export type Scene = { readonly at: string; readonly params: Readonly<Record<string, string>> };

const off = { state: "plugins_updates_asleep", kept: "1", bar: "off", start: "25" } as const;
const pressed = (...names: readonly string[]): string => names.map((name) => `press:${name}`).join(",wait:700,");
const KEEPA = "update+keepa";
const refused = { ...off, start: "4" } as const;

export const SCENES: Readonly<Record<string, Scene>> = {
  // A — the press.
  a1: { at: "#/plugins", params: off },
  a2: { at: "#/plugins/yours", params: { ...off, do: "press:more+~/plugins/p/keepa" } },
  a3: { at: "#/plugins/p/keepa", params: off },
  a4: { at: "#/plugins/b/amazon-seller", params: off },
  "a4-tab": { at: "#/plugins/b/amazon-seller/plugins", params: off },
  a5: { at: "#/plugins/b/amazon-seller?card=install:b:amazon-seller", params: off },
  a6: { at: "#/plugins/p/keepa?card=remove:p:keepa", params: off },
  a7: { at: "#/plugins/yours", params: { ...off, do: pressed(KEEPA, "switch+~/plugins/p/amazon-ads") } },
  "a7-card": { at: "#/plugins/b/amazon-seller?card=install:b:amazon-seller", params: { ...off, do: "confirm" } },
  "a7-found": { at: "#/plugins", params: { ...off, do: "press:act+~/plugins/b/amazon-seller,wait:900,confirm" } },
  "a7-remove": { at: "#/plugins/p/keepa", params: { ...off, do: "press:more,wait:300,row,wait:500,confirm" } },
  "a7-all": { at: "#/plugins/yours", params: { ...off, do: pressed("update-all") } },
  a8: { at: "#/plugins/yours", params: { ...off, opens: "refused", start: "4", do: pressed(KEEPA) } },
  "a8-fails": { at: "#/plugins/yours", params: { ...refused, opens: "fails", do: pressed(KEEPA) } },
  "a8-bound": { at: "#/plugins/yours", params: { ...refused, opens: "never", bound: "6", do: pressed(KEEPA) } },
  "a8-balance": { at: "#/plugins/yours", params: { ...refused, opens: "balance", do: pressed(KEEPA) } },
  "a8-floor": { at: "#/plugins/yours", params: { ...refused, opens: "floor", do: pressed(KEEPA) } },
  "a8-lost": { at: "#/plugins/yours", params: { ...refused, opens: "lost", do: pressed(KEEPA) } },
  "a8-shut": { at: "#/plugins/yours", params: { ...off, do: `${pressed(KEEPA)},shut:5000` } },
  a9: { at: "#/plugins/yours", params: { ...off, awake: "1" } },
  a10: { at: "#/plugins", params: { state: "asleep", due: "1", bar: "off", start: "44", do: "press:act+~/plugins/b/comchatx-essentials,wait:900,confirm" } },
  "a10-rest": { at: "#/plugins", params: { state: "asleep", due: "1", bar: "off", start: "44" } },
  a11: { at: "#/plugins/yours", params: { state: "plugins_updates", kept: "0", bar: "off", start: "25", do: "asleep:2500" } },
  a12: { at: "", params: { state: "ask_plugins", kept: "1", bar: "off", start: "25", do: "asleep:800" } },
  // B — 我的 while off.
  b1: { at: "#/plugins/yours", params: off },
  "b1-today": { at: "#/plugins/yours", params: { ...off, kept: "0" } },
  "b1-week": { at: "#/plugins/yours", params: { ...off, kept: "9" } },
  b2: { at: "#/plugins/yours", params: { ...off, kept: "none" } },
  "b2-found": { at: "#/plugins", params: { ...off, kept: "none" } },
  b3: { at: "", params: { ...off } },
  b4: { at: "#/plugins/yours", params: { ...off, stale: "updated", start: "6", do: pressed(KEEPA) } },
  "b4-gone": { at: "#/plugins/yours", params: { ...off, stale: "gone", start: "6" } },
  b5: { at: "#/plugins/yours", params: { ...off, orgs: "2", in: "org_preview_1", seats: "seats", role: "member" } },
};
