import type { Size } from "./backend.js";

/**
 * The sizes a computer may be, as Fly sells them (docs.fly.io, "Machine sizing", read 2026-12-15), in whole GB: shared, 256 MB to 2 GB a
 * core; dedicated, 2 to 8 GB a core in steps of 2 GB. A size's price is the platform's (`shared/box-price.ts` over the
 * rates `/me` sends).
 */
type Kind = Size["kind"];
const CORES: Readonly<Record<Kind, readonly number[]>> = { shared: [1, 2, 4, 8], performance: [1, 2, 4, 8, 16] };
const run = (least: number, most: number, by: number): readonly number[] => Array.from({ length: Math.floor((most - least) / by) + 1 }, (_, at) => least + at * by);

/** The core counts of a kind. */
export const coresOf = (kind: Kind): readonly number[] => CORES[kind];
/** Every memory a core count may have, in GB: what the field takes. */
export const memoryOf = (kind: Kind, cpus: number): readonly number[] => (kind === "shared" ? run(Math.max(1, cpus / 4), cpus * 2, 1) : run(cpus * 2, cpus * 8, 2));
/** The memory − and + stop at: four or five places from the least to the most, whatever the core count. */
export const memoryStops = (kind: Kind, cpus: number): readonly number[] => {
  const by = kind === "shared" ? Math.max(1, cpus / 2) : cpus * 2;
  return memoryOf(kind, cpus).filter((gb, at) => at === 0 || gb % by === 0);
};
/** The value nearest to a figure typed, the larger of two as near. */
export const nearest = (values: readonly number[], n: number): number => values.reduce((best, one) => (Math.abs(one - n) <= Math.abs(best - n) ? one : best));
export const sizeOf = (kind: Kind, cpus: number, gb: number): Size => ({ kind, cpus, memoryMb: nearest(memoryOf(kind, cpus), gb) * 1024 });

/**
 * The size 「升级配置」 opens on. Memory full: the next memory of the same kind and cores; at its end, dedicated where it was shared, or the
 * next core count. Processor full: dedicated where it was shared, else the next core count, the memory kept.
 */
export const nextUp = (held: Size, full: "memory" | "cpu"): Size | undefined => {
  const gb = held.memoryMb / 1024, cores = coresOf("performance").find((n) => n > held.cpus);
  const above = (kind: Kind, cpus: number): Size | undefined => { const next = memoryStops(kind, cpus).find((one) => one > gb); return next === undefined ? undefined : sizeOf(kind, cpus, next); };
  if (full === "memory") return above(held.kind, held.cpus) ?? (held.kind === "shared" ? above("performance", held.cpus) : cores === undefined ? undefined : above("performance", cores));
  const cpus = held.kind === "shared" ? held.cpus : cores;
  return cpus === undefined ? undefined : sizeOf("performance", cpus, gb);
};
