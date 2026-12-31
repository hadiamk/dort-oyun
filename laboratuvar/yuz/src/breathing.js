// From the chest to a rate of breathing, as in the CRVSE project's Python app. Breathing changes the picture of a chest in
// a pattern: some spots get lighter as it rises, others darker. So the few strongest patterns of change are looked for in a
// whole minute, and the one with the clearest rhythm is read. How far the chest moves up and down is a second way.
import { mean } from "./average.js";
import { breathBand } from "./bandpass.js";
import { strongest } from "./patterns.js";
import { onEvenClock, rhythmOf } from "./rhythm.js";
import { shader, shift } from "./shift.js";

const PACE = 0.1; // seconds from one value to the next, on an even clock
const PATTERNS = 5; // the strongest ones may be somebody shifting in the chair
const BREATH = { slowest: 0.1, fastest: 0.7, near: step => Math.floor(0.03 / step + 1e-9) }; // 6 to 42 a minute
const CLEAR = 0.5611949695893644; // the least clarity that counts
const AGREE = 2; // breaths a minute that the two ways may be apart
const NOW = 5, RECENT = 60; // strips: how high the chest is in half a second is told against the last 6 seconds

/**
 * Listens to the breathing. `add` takes the strips of chest that chest.js makes, and gives how high the chest is by now,
 * in pixels of the strip. After a minute `read` gives the `rate`, so many breaths a minute, or null, its `clarity`, from 0
 * to 1, what the `second` way finds, and whether all this is `clear`: only then is the rate worth showing.
 */
export function listener() {
  const strips = [], times = [], products = []; // that of each strip with every strip before it and with itself
  const heights = []; // of the chest, against all strips up to then
  let wide, sums, shade; // how wide all strips are, what they add up to, and what prepares them for `shift`
  const usual = () => shade(sums.map(sum => sum / strips.length)), lower = strip => shift(usual(), shade(strip), wide)[1];
  return {
    add({ grey, width, time }) {
      wide = width;
      sums ??= new Float64Array(grey.length);
      shade ??= shader(width, grey.length / width);
      strips.push(grey);
      times.push(time);
      products.push(Float64Array.from(strips, other => product(grey, other)));
      for (let i = 0; i < sums.length; i++) sums[i] += grey[i];
      heights.push(-lower(grey));
      return mean(heights.slice(-NOW)) - mean(heights.slice(-RECENT));
    },

    read() {
      const count = Math.floor((times.at(-1) - times[0]) / PACE + 1e-6) + 1;
      const clean = signal => centred(breathBand(level(onEvenClock(signal, times, PACE, count))));

      // The strongest patterns of a thousand pixels over time come out of the products of the strips, a far smaller table.
      // Whatever is done to each pixel's signal can be done to that table instead, once along and once down.
      const table = products.map((row, i) => products.map((other, j) => j <= i ? row[j] : other[i]));
      const patterns = strongest(turned(table.map(clean)).map(clean), PATTERNS);
      const first = patterns.map(pattern => rhythmOf(pattern, PACE, BREATH))
        .reduce((best, one) => one.clarity > best.clarity ? one : best);

      const second = rhythmOf(clean(strips.map(lower)), PACE, BREATH).rate;
      return { ...first, second, clear: first.clarity >= CLEAR && Math.abs(first.rate - second) <= AGREE };
    },
  };
}

/** The products of two strips' values, added up. Four sums side by side take half the time of one. */
function product(one, other) {
  let a = 0, b = 0, c = 0, d = 0, i = 0;
  for (; i + 3 < one.length; i += 4) {
    a += one[i] * other[i];
    b += one[i + 1] * other[i + 1];
    c += one[i + 2] * other[i + 2];
    d += one[i + 3] * other[i + 3];
  }
  for (; i < one.length; i++) a += one[i] * other[i];
  return a + b + c + d;
}

/** Takes the straight line out of a signal that fits it best. */
function level(signal) {
  const middle = (signal.length - 1) / 2, usual = mean(signal);
  let rise = 0, run = 0;
  signal.forEach((value, i) => {
    rise += (i - middle) * value;
    run += (i - middle) ** 2;
  });
  return signal.map((value, i) => value - usual - rise / run * (i - middle));
}

function centred(signal) {
  const usual = mean(signal);
  return signal.map(value => value - usual);
}

const turned = table => Array.from(table[0], (_, i) => table.map(row => row[i]));
