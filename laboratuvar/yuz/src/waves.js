// The waves on the lines: the pulse as the network and POS see it, and the chest as it rises and sinks. The background
// finds them stretch by stretch, seconds after the camera has seen them. Here they are played at the pace of life.

/** The waves of one reading: `pulse`, `pos` and `breath`. Each has `times`, `values`, and `at`, the moment it has come to. */
export function newWaves() {
  const [pulse, pos, breath] = Array.from({ length: 3 }, () => ({ times: [], values: [], at: 0, until: 0 }));
  const waves = { pulse, pos, breath };
  const goOn = seconds => {
    pulse.at = pos.at = Math.min(pulse.at + seconds, pulse.until, pos.until);
    breath.at = Math.min(breath.at + seconds, breath.until);
  };
  let before;
  return {
    ...waves,

    /** Adds a stretch to a wave, as pulse.js describes it. */
    add({ of, at = waves[of].times.length, times, values, until }) {
      const wave = waves[of];
      values.forEach((value, i) => {
        wave.times[at + i] = times[i];
        wave.values[at + i] = (wave.values[at + i] ?? 0) + value;
      });
      wave.until = until;
    },

    /** Goes on to `now`, in seconds, but not beyond what is known. The network's wave and that of POS keep in step. */
    play(now) {
      goOn(now - (before ?? now));
      before = now;
    },

    /** Goes to the end of what is known. */
    end: () => goOn(Infinity),
  };
}
