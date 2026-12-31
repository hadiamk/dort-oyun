// What changes together in many signals at once, as a chest does when it rises: mathematicians call it their principal
// components. They are worked out from a table of how alike each two moments are.

const STEPS = 80; // more change nothing in the breathing rate, to the third digit after the point

/**
 * The strongest patterns in a symmetric table of numbers, `count` of them, the strongest first: the eigenvectors with the
 * largest eigenvalues.
 */
export function strongest(table, count) {
  // Lanczos' method: apply the table to any signal, then to what came out, and so on. After few steps these signals hold the
  // strongest patterns. In terms of them the table is a small one, with nothing but its diagonal and the numbers beside it.
  const signals = [], small = Array.from({ length: STEPS }, () => new Float64Array(STEPS));
  let next = Float64Array.from(table, (_, i) => Math.cos(i * i));
  for (let k = 0; k < STEPS; k++) {
    // Take out what the signals so far hold already, and once more what rounding left of it.
    for (let twice = 0; twice < 2; twice++) for (const one of signals) add(next, one, -dot(next, one));
    const long = Math.sqrt(dot(next, next));
    if (!long) break; // an empty table, as from a covered camera, holds no pattern
    if (k) small[k][k - 1] = small[k - 1][k] = long;
    signals.push(next.map(value => value / long));
    next = Float64Array.from(table, row => dot(row, signals[k]));
    small[k][k] = dot(next, signals[k]);
  }

  // Jacobi's method: turn the small table, two directions at a time, until there is nothing left beside its diagonal.
  const mixes = signals.map((_, i) => Float64Array.from(signals, (_, j) => +(i === j)));
  const nothing = 1e-14 * Math.max(...small.map((row, i) => Math.abs(row[i])));
  for (let turning = true; turning;) {
    turning = false;
    for (let p = 0; p < signals.length; p++) for (let q = p + 1; q < signals.length; q++) {
      if (Math.abs(small[p][q]) <= nothing) continue;
      turning = true;
      const lean = (small[q][q] - small[p][p]) / (2 * small[p][q]);
      const slope = (lean < 0 ? -1 : 1) / (Math.abs(lean) + Math.hypot(lean, 1));
      const cos = 1 / Math.hypot(slope, 1), sin = slope * cos;
      for (const row of small) [row[p], row[q]] = [cos * row[p] - sin * row[q], sin * row[p] + cos * row[q]];
      for (const rows of [small, mixes]) {
        const one = rows[p], other = rows[q];
        for (let i = 0; i < one.length; i++) [one[i], other[i]] = [cos * one[i] - sin * other[i], sin * one[i] + cos * other[i]];
      }
    }
  }
  const order = mixes.map((_, i) => i).sort((a, b) => small[b][b] - small[a][a]).slice(0, count);
  return order.map(i => signals.reduce((pattern, one, k) => add(pattern, one, mixes[i][k]), new Float64Array(table.length)));
}

function dot(one, other) {
  let sum = 0;
  for (let i = 0; i < one.length; i++) sum += one[i] * other[i];
  return sum;
}

/** Adds so many times the `other` signal to the `one`. */
function add(one, other, times) {
  for (let i = 0; i < one.length; i++) one[i] += times * other[i];
  return one;
}
