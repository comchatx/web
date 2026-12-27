import { expect, it } from "vitest";
import { perFrame, rested } from "./frame.js";

it("places cx once for many deltas in one frame, and again in the next frame asked for", () => {
  const frames: (() => void)[] = [];
  let placed = 0;
  const place = perFrame((then) => frames.push(then), () => { placed++; });
  for (let delta = 0; delta < 50; delta++) place();
  expect([frames.length, placed]).toEqual([1, 0]);
  frames.shift()!();
  expect(placed).toBe(1);
  place();
  place();
  frames.shift()!();
  expect([frames.length, placed]).toEqual([0, 2]);
});

it("draws at each piece while drawing is quick, and one drawing for all that came while a slow one's rest lasts", () => {
  let clock = 0, takes = 4, drawings = 0;
  const timers: { readonly at: number; readonly then: () => void; off: boolean }[] = [];
  const pieces = rested(() => { drawings++; clock += takes; }, () => clock, (ms, then) => { const timer = { at: clock + ms, then, off: false }; timers.push(timer); return () => { timer.off = true; }; });
  const due = (): void => { const timer = timers.shift()!; if (timer.off) return; clock = timer.at; timer.then(); };
  for (let piece = 0; piece < 10; piece++) pieces.ask();
  expect([drawings, timers.length]).toEqual([10, 0]);
  takes = 300;
  for (let piece = 0; piece < 100; piece++) pieces.ask();
  expect([drawings, timers.map((one) => one.at - clock)]).toEqual([11, [300]]);
  due();
  expect(drawings).toBe(12);
  pieces.ask();
  pieces.drop();
  due();
  expect(drawings).toBe(12);
});
