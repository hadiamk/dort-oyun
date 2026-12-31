// From a pulse wave to a heart rate. This is the arithmetic of the CRVSE project's Python app, whose accuracy was
// measured, so the same wave gives the same number here. New is only what happens when pictures come unevenly.
import { median, quantile } from "./median.js";
import { onEvenClock, rhythmOf } from "./rhythm.js";

const HEART = { slowest: 0.66, fastest: 3, near: step => Math.max(8, Math.round(0.15 / step)) }; // 40 to 180 a minute
export const CLEAR = 0.65; // the least clarity that counts
const FEWEST = 20; // values a second
export const ENOUGH = 3; // readings that agree: fewer give no heart rate

/**
 * The heart rate in one stretch of pulse wave, in beats a minute, and how clear it is, from 0 to 1.
 * `times` holds the moment of each value, in seconds: they may be uneven, as pictures come late or get lost on a busy
 * computer. Without a rhythm that a heart could have, or with too few values a second, the rate is null.
 */
export function rateOf(values, times) {
  const pace = (times.at(-1) - times[0]) / (values.length - 1);
  return pace > 1 / FEWEST ? { rate: null, clarity: 0 } : rhythmOf(onEvenClock(values, times, pace), pace, HEART);
}

/**
 * One heart rate from the readings of several stretches, or null when too few of them can be trusted. It is `rough` when
 * it rests on fewer than half of them, or when they lie far apart.
 */
export function combine(readings) {
  const found = readings.filter(({ rate }) => rate !== null), rates = found.map(({ rate }) => rate), middle = median(rates);
  const usual = Math.max(1, 1.4826 * median(rates.map(rate => Math.abs(rate - middle)))); // how far off most of them are
  const kept = found.filter(({ rate, clarity }) => clarity >= CLEAR && Math.abs(rate - middle) <= 3 * usual)
    .map(({ rate }) => rate);
  if (kept.length < ENOUGH || kept.length < readings.length / 4) return null;
  const apart = quantile(kept, 0.75) - quantile(kept, 0.25);
  return { rate: median(kept), rough: kept.length < readings.length / 2 || apart > 25 };
}
