// Whether a reading can be trusted. These are the checks of the CRVSE project's Python app, with its limits, which were
// set on recordings of people at rest. Some leave no number at all, others make it a rough one.
import { median } from "./median.js";

export const LOOKS = 12; // the page looks for the face so many times in 30 seconds
export const isUpright = shape => shape < 1.2; // `shape` is how many times wider than high a picture is

/** Whether the area around a face can be read: of its width and of its height, 2% at most may lie outside the picture. */
export function fits([left, top, right, bottom]) {
  const out = (from, to) => (Math.max(0, -from) + Math.max(0, to - 1)) / (to - from);
  return Math.max(out(left, right), out(top, bottom)) <= 0.02;
}

/** Whether the face was in the area at every look, all but a twentieth of it. */
export const held = (looks, area) => looks.every(([face]) => face && inside(face, area) >= 0.95);

/**
 * Judges the heart rate by what is known of the reading so far. `looks` holds the faces that each look found, the largest
 * first; `area` is where the first one should be, `shape` how many times wider than high the picture is, `times` when each
 * picture was taken, in seconds, and `motion` how the head moved, from motionOf. Gives `why`, the reason not to trust the
 * number or null, and whether it is `refused`: then there must be no number.
 */
export function judge({ looks, area, shape, times, motion }) {
  const { pace, few } = paceOf(times);
  return verdict({
    away: gone(looks, area, LOOKS), moving: restless(motion), [few]: pace < 20,
  }, {
    away: !held(looks, area), second: crowded(looks), upright: isUpright(shape) || shape > 1.9,
    [few]: pace < 27, fast: pace > 33,
  });
}

/** Judges the breathing in the same way, which takes the whole minute. There has to be a `chest`, from chestOf, to see it. */
export function judgeBreathing({ looks, area, chest, times, motion }) {
  const { pace, few } = paceOf(times);
  return verdict({
    chest: !chest, away: gone(looks, area, 2 * LOOKS), moving: restless(motion), [few]: pace < 16,
  }, {
    away: !held(looks, area), second: crowded(looks),
  });
}

/** Of the reasons that apply, the first of those that leave no number, or else of those that make it rough. */
function verdict(refusing, warning) {
  const first = reasons => Object.keys(reasons).find(why => reasons[why]) ?? null, refused = first(refusing);
  return { refused: refused !== null, why: refused ?? first(warning) };
}

/** Whether the face was missed at more than a fifth of all the looks there will be, or was once mostly out of its area. */
function gone(looks, area, all) {
  return looks.filter(([face]) => !face).length / all > 0.2 || looks.some(([face]) => face && inside(face, area) < 0.5);
}

/** Whether there was another face at least half as wide. Smaller ones are far behind. */
function crowded(looks) {
  const width = ([left, , right]) => right - left;
  return looks.some(([face, other]) => other && width(other) >= 0.5 * width(face));
}

const restless = ({ far, regular }) => far >= 1.7 || far >= 0.9 && regular >= 0.5;

/** How many pictures a second there are, and whose fault it is if they are too few. */
function paceOf(times) {
  const usual = median(times.slice(1).map((time, i) => time - times[i])); // seconds from one to the next
  // If that is short, the camera is fast, and it is the device that loses some of its pictures.
  return { pace: (times.length - 1) / (times.at(-1) - times[0]), few: 1 / usual < 27 ? "slow" : "device" };
}

/** The share of a face that lies in the area. */
function inside([left, top, right, bottom], area) {
  const across = Math.min(right, area[2]) - Math.max(left, area[0]), down = Math.min(bottom, area[3]) - Math.max(top, area[1]);
  return Math.max(0, across) * Math.max(0, down) / ((right - left) * (bottom - top));
}
