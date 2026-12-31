// The network, the check for movement and POS all look at stretches of 160, as in the CRVSE project's Python app. For the
// network these are pictures, just as they come. The other two use an even clock: 30 values a second, however slowly or
// unevenly the pictures came.
import { mean, spread } from "./average.js";
import { CLEAR } from "./heart-rate.js";
import { onEvenClock } from "./rhythm.js";

export const STRETCH = 160, STEP = 80; // pictures or values: how long a stretch is, and from one to the next, as in the app
const PACE = 1 / 30;
const FULL = 1.4; // so many times its spread a clear pulse rises at least
export const CLOCK = Array.from({ length: STRETCH }, (_, i) => i * PACE); // when each value of a stretch was taken

const valuesIn = seconds => Math.floor(seconds / PACE + 1e-6) + 1;

/** How many stretches are complete after so many seconds. */
export const stretchesIn = seconds => Math.max(0, Math.floor((valuesIn(seconds) - STRETCH) / STEP) + 1);

/** Puts signals with one value for each picture on the even clock. `times` says when the pictures were taken, in seconds. */
export function evenly(signals, times) {
  const count = valuesIn(times.at(-1) - times[0]);
  return signals.map(signal => onEvenClock(signal, times, PACE, count));
}

/** Cuts a signal on the even clock into stretches. */
export function stretchesOf(signal) {
  const cut = [];
  for (let end = STRETCH; end <= signal.length; end += STEP) cut.push(signal.slice(end - STRETCH, end));
  return cut;
}

/**
 * Makes a stretch of a pulse wave ready for the page to draw. If it is clear enough to count it reaches a height of 1 or a
 * little more, whatever the light; the less clear, the lower. It fades in and out, so that stretches which overlap by half
 * add up to one wave.
 */
export function drawable(stretch, clarity) {
  if (!clarity) return stretch.map(() => 0);
  const middle = mean(stretch), share = Math.min(1, clarity / CLEAR) ** 2 / (FULL * spread(stretch));
  return stretch.map((value, i) => (value - middle) * share * Math.sin(Math.PI * (i + 0.5) / STRETCH) ** 2);
}
