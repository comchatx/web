// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { tip } from "./forms.js";
import { LentCards } from "./lent-cards.js";

it("keeps the keyboard on the key it had where a card is drawn anew in its place, and hands it to the page where the card goes", () => {
  const frame = document.createElement("iframe"), posted: unknown[] = [];
  let key: string | undefined = "waiting";
  const draw = (): HTMLElement => { const card = document.createElement("form"), button = document.createElement("button"); button.dataset["focus"] = "act lens"; card.append(button); return card; };
  const cards = new LentCards(frame, () => (key === undefined ? undefined : { key, label: "Install one?", draw, closes: () => true }), (data) => posted.push(data));
  document.body.replaceChildren(frame, cards.element);
  cards.place([{ file: "a.md", top: 0, left: 0, width: 300, height: 80, cuts: [], rows: true }]);
  const held = cards.element.querySelector("button")!;
  held.focus();
  key = "answered";
  cards.again();
  expect([held.isConnected, document.activeElement === cards.element.querySelector("button")]).toEqual([false, true]);
  key = undefined;
  cards.again();
  expect(posted.at(-1)).toEqual({ cx: "lent-leave", file: "a.md", back: false });
});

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
