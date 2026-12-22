import { expect, it } from "vitest";
import type { App } from "./app.js";
import { holds, named, passesFirst, playTo } from "./guide-preview.js";

type Road = Parameters<typeof holds>[1];
const road = (at: string, stand: string, more: Partial<Road> = {}): Road => ({ at, stand, shown: true, opened: null, route: "stream", ...more } as unknown as Road);

it("holds each address at the scene it names: a bare 1.10 at cx's card open, 1.12 from the first answer's send, a step at its own bubble", () => {
  expect([named("1.10"), named("1.10-way"), named("1.12"), named("2.3-lean"), named("1.11′")]).toEqual([
    { step: "1.10", way: "way" }, { step: "1.10", way: "way" }, { step: "1.12", way: "step" }, { step: "2.3", way: "lean" }, { step: "1.11′", way: "step" },
  ]);
  expect([
    holds(named("1.10"), road("1.10", "way", { opened: "cx" } as Partial<Road>)),
    holds(named("1.12"), road("1.12", "unseen")),
    holds(named("1.12"), road("1.12", "saying")),
    holds(named("1.11′"), road("1.11′", "step")),
    holds(named("1.11′"), road("1.12", "unseen")),
    holds(named("2.2"), road("2.2", "way")),
  ]).toEqual([true, true, true, true, false, false]);
});

it("passes the first question by 跳过 on the way to 1.11′, and presses 发送 only on the way past it", () => {
  expect([passesFirst(named("1.11′"), road("1.11", "step")), passesFirst(named("1.13"), road("1.11", "step")), passesFirst(named("1.11′"), road("1.11", "step", { shown: false } as Partial<Road>))]).toEqual([true, false, false]);
});

it("holds 1.9's and 2.8's ways and drawers at their bubble at 对话, and a drawer nowhere else but its step's own bubble", () => {
  expect([
    holds(named("1.9-way"), road("1.9", "back", { route: "plugins" } as Partial<Road>)),
    holds(named("2.8-way"), road("2.8", "way", { route: "plugins" } as Partial<Road>)),
    holds(named("2.8-drawer"), road("2.8", "back", { route: "plugins" } as Partial<Road>)),
    holds(named("1.4-drawer"), road("1.4", "step")),
    holds(named("1.9-drawer"), road("1.9", "way", { route: "plugins" } as Partial<Road>)),
    holds(named("1.9-yours"), road("1.9", "back", { route: "plugins" } as Partial<Road>)),
  ]).toEqual([true, true, true, true, false, false]);
});

it("stops the road at 1.12 where an address asks for it, and holds no other step there", async () => {
  const played = (asked: string, at: string, stand: string): Promise<App> => {
    const app = { fastRoad: false, roadStops: undefined, roadNow: () => road(at, stand) } as unknown as App;
    return playTo(app, asked).then(() => app);
  };
  expect([(await played("1.12", "1.12", "unseen")).roadStops, (await played("1.11′", "1.11′", "step")).roadStops]).toEqual(["1.12", undefined]);
});
