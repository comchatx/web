// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { tip } from "./forms.js";
import { LentCards } from "./lent-cards.js";

it("takes a card's tip away with the card", () => {
  const mark = tip(document.createElement("span"), "Installed");
  const frame = document.createElement("iframe");
  let lent = true;
  const cards = new LentCards(frame, () => (lent ? { key: "a", label: "Install one?", draw: () => { const card = document.createElement("form"); card.append(mark); return card; }, closes: () => true } : undefined), () => {});
  document.body.append(cards.element);
  const place = { file: "a.md", top: 0, left: 0, width: 300, height: 80, cuts: [], rows: false };
  cards.place([place]);
  mark.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
  const box = document.querySelector<HTMLElement>(".f-tip")!;
  expect([box.hidden, box.textContent]).toEqual([false, "Installed"]);
  lent = false;
  cards.again();
  expect([mark.isConnected, box.hidden]).toEqual([false, true]);
});
