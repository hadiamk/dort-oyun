// The chest: all of the picture below the red frame around the face. Breathing moves it, so that is where breathing is read
// from. It is made small and averaged over every tenth of a second, as in the CRVSE project's Python app.
import { shares, shrinker } from "./shrink.js";

const SHORT = 120; // pixels: the shorter side of the picture, once it is small
const LEAST = 0.08; // the share of the picture's height that has to lie below the red frame
const EARLY = 1 / 9; // a picture that comes so much of a tenth of a second too early still counts for the next one

/**
 * Where the chest is in pictures of this size, if the face is in `area`. Gives `top`, where it begins, as a share of the
 * picture's height, and `add(pixels, time)`, which takes picture after picture, with the time each was taken, in seconds.
 * When a tenth of a second is over, `add` gives the strip of chest seen in it: its `grey` values, how many of them are side
 * by side, its `width`, and its `time`. Otherwise it gives null. With too little of the chest in the picture there is nothing
 * to read, and all this is null.
 */
export function chestOf([, , , bottom], width, height) {
  const scale = SHORT / Math.min(width, height), wide = Math.round(width * scale), high = Math.round(height * scale);
  const top = Math.ceil(bottom * high);
  if ((high - top) / high < LEAST) return null;

  const shrink = shrinker(shares(0, width, wide), shares(0, height, high, top), width);
  const sums = new Uint16Array(wide * (high - top) * 3); // of the pictures in this tenth of a second
  let start, tenth = 0, count = 0, times = 0;
  return {
    top: top / high,
    add(pixels, time) {
      start ??= time;
      const now = Math.floor((time - start) * 10 + EARLY), strip = now > tenth ? average() : null;
      tenth = now;
      const small = shrink(pixels);
      for (let i = 0; i < sums.length; i++) sums[i] += small[i];
      times += time;
      count++;
      return strip;
    },
  };

  function average() {
    const mean = Uint8ClampedArray.from(sums, sum => sum / count); // this rounds too, a half to the even side
    const grey = Uint16Array.from({ length: mean.length / 3 }, (_, i) => mean[3 * i] + mean[3 * i + 1] + mean[3 * i + 2]);
    const strip = { grey, width: wide, time: times / count };
    sums.fill(0);
    count = times = 0;
    return strip;
  }
}
