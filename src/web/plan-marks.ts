import { svg } from "./dom.js";

/** Each plan's mark as its lines, in a 44-unit box: the app's cards and the site's draw them from here. */
export const PLAN_LINES = {
  pro: ["M6 25.5 16 21l10 4.5v10L16 40 6 35.5v-10Z", "M6 25.5 16 30l10-4.5M16 30v10", "M18 14.5 28 10l10 4.5v10L28 29l-10-4.5v-10Z", "M18 14.5 28 19l10-4.5M28 19v10", "M28 6V3", "M23.5 4.5 25 6M32.5 4.5 31 6"],
  org: ["M3 27.5 12 23.5l9 4v9l-9 4-9-4v-9Z", "M3 27.5 12 31.5l9-4M12 31.5v9", "M23 27.5 32 23.5l9 4v9l-9 4-9-4v-9Z", "M23 27.5 32 31.5l9-4M32 31.5v9", "M13 12.5 22 8.5l9 4v9l-9 4-9-4v-9Z", "M13 12.5 22 16.5l9-4M22 16.5v9"],
} as const;

/** A plan's mark, Pro's or an organisation's, drawn in the ink it stands in; a picture that says nothing a screen reader needs. */
export const planMark = (plan: keyof typeof PLAN_LINES, cls: string): SVGSVGElement =>
  svg("svg", { class: cls, viewBox: "0 0 44 44", "aria-hidden": "true", focusable: "false" },
    svg("g", { fill: "none", stroke: "currentColor", "stroke-width": "1.25", "stroke-linejoin": "round", "stroke-linecap": "round" }, ...PLAN_LINES[plan].map((d) => svg("path", { d }))));

/** The tick a plan's list puts before each thing it gives, in a 16-unit box. */
export const tickMark = (): SVGSVGElement => svg("svg", { class: "bl-tick", viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M3.5 8.5l3 3 6-7" }));
