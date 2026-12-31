// How fast the strongest rhythm in a signal is. The heart rate and the breathing are both read in this way, as in the
// CRVSE project's Python app. New is only what happens when pictures come unevenly.

const FINER = 8; // the spectrum has this many times more points than the signal has values

/**
 * The strongest rhythm in a signal with one value every `pace` seconds: its `rate`, so many a minute, and its `clarity`,
 * from 0 to 1. Only rhythms from the `slowest` to the `fastest` count, both a second. The clarity is the share of their
 * whole strength that lies around the peak: `near` says how many points of the spectrum that is each way, when these are
 * `step` a second apart. Without such a rhythm the rate is null.
 */
export function rhythmOf(signal, pace, { slowest, fastest, near }) {
  const none = { rate: null, clarity: 0 }, count = signal.length, mean = sum(signal) / count;
  if (signal.every(value => Math.abs(value - mean) < 1e-9)) return none;

  // How strong each rhythm is, from the slowest to the fastest, with the signal faded out towards both ends.
  const faded = signal.map((value, i) => (value - mean) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (count - 1))));
  const fine = count * FINER, circle = Array.from({ length: fine }, (_, i) => Math.cos(2 * Math.PI * i / fine));
  const step = 1 / (pace * fine); // from one rhythm to the next
  const first = Math.ceil(slowest / step - 1e-9), last = Math.floor(fastest / step + 1e-9), power = [];
  for (let k = first; k <= last; k++) {
    let across = 0, up = 0;
    for (let i = 0; i < count; i++) {
      across += faded[i] * circle[k * i % fine];
      up += faded[i] * circle[(k * i + fine / 4) % fine]; // a quarter further round the circle
    }
    power.push(across ** 2 + up ** 2);
  }

  // The strongest one. At either end it is no peak: the real one lies outside, and is too slow or too fast.
  const top = power.indexOf(Math.max(...power));
  if (top === 0 || top === power.length - 1) return none;
  const around = near(step), share = sum(power.slice(Math.max(0, top - around), top + around + 1)) / sum(power);
  return { rate: 60 * step * (first + top + summit(power, top)), clarity: share };
}

/** So many values, one every `pace` seconds, each read off the straight line between its two neighbours. */
export function onEvenClock(values, times, pace, count = values.length) {
  let next = 1;
  return Float64Array.from({ length: count }, (_, i) => {
    const time = times[0] + i * pace;
    while (next < times.length - 1 && times[next] <= time) next++;
    const share = (time - times[next - 1]) / (times[next] - times[next - 1]);
    return values[next - 1] + (values[next] - values[next - 1]) * share;
  });
}

/** Where the top of a peak lies between the points around `top`: a parabola through their logarithms. */
function summit(power, top) {
  const [left, middle, right] = [-1, 0, 1].map(side => Math.log(power[top + side] + 1e-20));
  const bend = left - 2 * middle + right, offset = 0.5 * (left - right) / bend;
  return Math.abs(bend) < 1e-12 || Math.abs(offset) > 0.5 ? 0 : offset;
}

const sum = values => values.reduce((total, value) => total + value, 0);
