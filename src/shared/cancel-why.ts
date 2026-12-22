/** The reasons the cancel's second step offers, in its order, as the page sends them and the platform takes them. */
export const WHYS = ["price", "unused", "features", "errors", "switched", "break", "other"] as const;
export type Why = (typeof WHYS)[number];
/** The longest note a seller may add to a reason. */
export const MORE_MOST = 500;
