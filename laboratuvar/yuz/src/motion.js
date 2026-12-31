// How much the head moves. A head that nods in time looks like a pulse to the network, so the CRVSE project's Python app
// measures movement in the small face pictures and refuses a reading with too much of it. This is its measurement.
import { heartBand } from "./bandpass.js";
import { SMALL } from "./face.js";
import { CLEAR, rateOf } from "./heart-rate.js";
import { median } from "./median.js";
import { shader, shift } from "./shift.js";
import { CLOCK, evenly, STRETCH, stretchesOf } from "./stretches.js";

/** Gives a function that takes one small picture after another and says how far the face has moved since the first. */
export function tracker() {
  let x = 0, y = 0, before;
  return picture => {
    const now = shade(greyOf(picture));
    if (before) {
      const [right, down] = shift(before, now, SMALL);
      x += right;
      y += down;
    }
    before = now;
    return [x, y];
  };
}

/**
 * How `far` the head usually moves in a heart's rhythms, in pixels of the small picture, and in what share of the time it
 * does so with a `regular` beat. `places` says where it was in each picture, `times` when that was, in seconds. Before
 * there is one whole stretch both are 0.
 */
export function motionOf(places, times) {
  const ways = evenly([0, 1].map(side => places.map(place => place[side])), times);
  if (ways[0].length < STRETCH) return { far: 0, regular: 0 };
  const steps = ways.map(way => way.map((place, i) => place - (way[i - 1] ?? place))); // from one picture to the next
  const [across, down] = ways.map(way => stretchesOf(heartBand(way)));
  const [right, below] = steps.map(step => stretchesOf(heartBand(step)));
  const far = across.map((stretch, i) => {
    return Math.sqrt([...stretch, ...down[i]].reduce((sum, value) => sum + value ** 2, 0) / STRETCH);
  });
  const regular = right.filter((stretch, i) => [stretch, below[i]].some(step => rateOf(step, CLOCK).clarity >= CLEAR));
  return { far: median(far), regular: regular.length / right.length };
}

const shade = shader(SMALL, SMALL);

/** The three colours of each pixel together. */
function greyOf(picture) {
  const grey = new Float64Array(SMALL ** 2);
  for (let i = 0; i < grey.length; i++) grey[i] = (picture[i * 3] + picture[i * 3 + 1] + picture[i * 3 + 2]) / 3;
  return grey;
}
