/**
 * The two refusals the platform's proxy writes for a call the balance cannot cover, each its reason and our own sentence after it. The
 * reasons are OpenRouter's too, which writes them on a seller's own key in its own words: the page reads 余额不足 only on the balance's road
 * and from these sentences, which pi keeps in the error text whatever else of the reply it keeps; a vendor's words are said as they came.
 */
export const BALANCE_REFUSALS = Object.freeze({
  in_flight_budget_exhausted: "in_flight_budget_exhausted: this call would exceed your balance given your calls still in flight",
  weight_exceeds_budget: "weight_exceeds_budget: this call could cost more than your balance holds",
} as const);

/** Whether a failed call's error text on the balance's road holds the proxy's own sentence for a balance that cannot pay. */
export const isBalanceRefusal = (errorText: string): boolean => Object.values(BALANCE_REFUSALS).some((sentence) => errorText.includes(sentence));
