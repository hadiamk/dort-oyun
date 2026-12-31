// Filters that keep only some of the rhythms in a signal, and shift none of them in time. They are the ones of the CRVSE
// project's Python app: scipy's Butterworth filters, run over the signal forwards and backwards.

/** Keeps what a heart could beat, 40 to 180 a minute, in a signal of 30 values a second. */
export const heartBand = filter(0.0020455680125194987, [1, 0, -4, 0, 6, 0, -4, 0, 1], [
  1, -6.429153244554594, 18.35573690336414, -30.426989128868993, 32.048928610075976, -21.972397872284365, 9.576380298220103,
  -2.4260933166805474, 0.2736191075914031,
]);

/** Keeps what a chest could breathe, 5 to 60 a minute, in a signal of 10 values a second. */
export const breathBand = filter(0.05859663429144089, [1, 0, -2, 0, 1], [
  1, -3.1562568677306064, 3.773899924564791, -2.059574697642987, 0.4426276215696443,
]);

function filter(gain, shares, back) {
  const into = shares.map(share => share * gain), order = into.length - 1;
  const edge = 3 * into.length; // values added at each end, so that the filter has settled where the signal begins
  // It starts as if the first value had been there forever: such a signal has no rhythm, so nothing of it would come out.
  const settled = into.map((_, i) => into.slice(i + 1).reduce((sum, share) => sum + share, 0));

  /** Runs over the values once, and leaves them in the opposite order for the way back. */
  function run(values) {
    const kept = Float64Array.from(settled, share => share * values[0]);
    for (let at = 0; at < values.length; at++) {
      const value = values[at], out = into[0] * value + kept[0];
      for (let i = 0; i < order; i++) kept[i] = into[i + 1] * value + kept[i + 1] - back[i + 1] * out;
      values[at] = out;
    }
    return values.reverse();
  }

  return values => {
    const last = values.length - 1, long = new Float64Array(values.length + 2 * edge);
    long.set(values, edge);
    for (let i = 1; i <= edge; i++) {
      long[edge - i] = 2 * values[0] - values[i];
      long[edge + last + i] = 2 * values[last] - values[last - i];
    }
    return run(run(long)).slice(edge, -edge);
  };
}
