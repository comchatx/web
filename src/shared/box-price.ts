import { UNITS_PER_DOLLAR } from "./unit.js";

/** A computer's size as Fly's Machine guest holds it: the one place it is kept. */
export type Guest = { readonly cpu_kind: "shared" | "performance"; readonly cpus: number; readonly memory_mb: number };

/**
 * Fly's list price of a Machine, in dollars: a vCPU-second of each kind, a GB-second of RAM past what each CPU of a kind includes, and
 * the region's markup over Fly's base price. The platform's one setting of them, `CMX_PLATFORM_BOX_RATES`; `/me` hands it to the page.
 */
export type BoxRates = {
  readonly shared_cpu_second: number; readonly performance_cpu_second: number; readonly gb_second: number;
  readonly shared_included_gb: number; readonly performance_included_gb: number; readonly region_markup: number;
};

const RATE_KEYS = ["gb_second", "performance_cpu_second", "performance_included_gb", "region_markup", "shared_cpu_second", "shared_included_gb"] as const;

export function readBoxRates(text: string): BoxRates {
  const parsed = JSON.parse(text) as unknown;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed) || Object.keys(parsed).sort().join() !== RATE_KEYS.join()) throw new Error("box rates unreadable");
  const rates = parsed as Readonly<Record<string, unknown>>;
  if (!RATE_KEYS.every((key) => typeof rates[key] === "number" && Number.isFinite(rates[key]) && rates[key] >= 0)) throw new Error("box rates unreadable");
  return Object.freeze(Object.fromEntries(RATE_KEYS.map((key) => [key, rates[key]]))) as BoxRates;
}

/**
 * What an hour of a guest costs the platform, in units: Fly's formula from its pricing page's source, a 30-day month rounded to the
 * cent as Fly shows it, over 720 hours.
 */
export function hourCostUnits(rates: BoxRates, { cpu_kind, cpus, memory_mb }: Guest): number {
  const [second, included] = cpu_kind === "performance" ? [rates.performance_cpu_second, rates.performance_included_gb] : [rates.shared_cpu_second, rates.shared_included_gb];
  const month = (second * cpus + Math.max(0, memory_mb / 1024 - included * cpus) * rates.gb_second) * 30 * 24 * 3600 * rates.region_markup;
  return Math.round((Math.round(month * 100) * UNITS_PER_DOLLAR) / 100 / 720);
}

/** An hour of box time is sold at twice what the box's Machine costs the platform for that hour (decision D230). */
export const BOX_HOUR_PRICE_FACTOR = 2;
export const boxHourPrice = (costUnitsPerHour: number): number => BOX_HOUR_PRICE_FACTOR * costUnitsPerHour;

/**
 * Whether a size may be set, by a person or by an organisation's admin alike: shared 1, 2, 4 or 8 cores with whole GB up to 2 GB a core, 8 cores from 2 GB; dedicated
 * (`performance`) 1, 2, 4, 8 or 16 cores, from 2 GB to 8 GB a core in steps of 2 GB.
 */
export function mayChoose({ cpu_kind, cpus, memory_mb }: Guest): boolean {
  if (memory_mb % 1024 !== 0) return false;
  const gb = memory_mb / 1024;
  if (cpu_kind === "shared") return [1, 2, 4, 8].includes(cpus) && gb >= (cpus === 8 ? 2 : 1) && gb <= 2 * cpus;
  return cpu_kind === "performance" && [1, 2, 4, 8, 16].includes(cpus) && gb % 2 === 0 && gb >= 2 * cpus && gb <= 8 * cpus;
}

/** Every size that may be set, shared first, each by cores then RAM. */
export const CHOOSABLE_SIZES: readonly Guest[] = Object.freeze((["shared", "performance"] as const).flatMap((cpu_kind) => [1, 2, 4, 8, 16].flatMap((cpus) =>
  Array.from({ length: 8 * cpus }, (_, at) => ({ cpu_kind, cpus, memory_mb: (at + 1) * 1024 })).filter(mayChoose))));
