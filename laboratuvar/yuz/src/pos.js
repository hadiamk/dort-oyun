// POS, a second way to the pulse, to compare with the network's: a formula by Wang and others (2017) that has learned
// nothing. A heartbeat changes the green light from the skin more than the red, while a lamp, a shadow or a movement
// changes all colours alike, so the right mixture keeps the pulse and little else. The CRVSE project's Python app does
// it in the same way.
import { mean, spread } from "./average.js";
import { heartBand } from "./bandpass.js";
import { SMALL } from "./face.js";
import { rateOf } from "./heart-rate.js";
import { CLOCK, evenly, stretchesOf } from "./stretches.js";

const MIXED = 48; // values: the mixture is found anew for every 1.6 seconds
const EDGE = 23; // the outer pixels show hair and wall, so only the middle of the small picture counts

/** The average colour in the middle of a small picture: red, green and blue. */
export function colourOf(picture) {
  const sums = [0, 0, 0], wide = SMALL - 2 * EDGE;
  for (let row = EDGE; row < SMALL - EDGE; row++) {
    for (let i = (row * SMALL + EDGE) * 3, end = i + wide * 3; i < end; i++) sums[i % 3] += picture[i];
  }
  return sums.map(sum => sum / wide ** 2);
}

/**
 * The rate and the clarity in each stretch, from the colour in each picture and the time it was taken, in seconds. The
 * `wave` of the stretch is turned over, so that it rises with a beat, as that of the network does.
 */
export function posOf(colours, times) {
  const [red, green, blue] = evenly([0, 1, 2].map(which => colours.map(colour => colour[which])), times)
    .map(colour => Float64Array.from(colour));
  const wave = Array(red.length).fill(0), one = new Float64Array(MIXED), two = new Float64Array(MIXED);
  for (let start = 0; start + MIXED <= wave.length; start++) {
    const [r, g, b] = [red, green, blue].map(colour => mean(colour.subarray(start, start + MIXED)));
    for (let i = 0; i < MIXED; i++) {
      one[i] = green[start + i] / g - blue[start + i] / b;
      two[i] = green[start + i] / g + blue[start + i] / b - 2 * red[start + i] / r;
    }
    const share = spread(two) > 1e-12 ? spread(one) / spread(two) : 0;
    for (let i = 0; i < MIXED; i++) one[i] += share * two[i];
    const wide = spread(one);
    if (wide > 1e-12) for (let i = 0; i < MIXED; i++) wave[start + i] += one[i] / wide; // else nothing changes
  }
  return stretchesOf(heartBand(wave)).map(stretch => ({ ...rateOf(stretch, CLOCK), wave: stretch.map(value => -value) }));
}
