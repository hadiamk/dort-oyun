// What reads the pulse and the breathing from the camera's pictures. It works in the background, in reader.js.
import { inBackground } from "./background.js";
import { Problem } from "./problem.js";

/**
 * Starts to load the face finder and the network. Gives `loaded`, a promise that they are ready; `lost`, a signal that
 * something failed or that nothing can come of this reading any more, with the Problem; `close()`, which ends the work
 * and forgets every picture; and `watch(pictures, seconds, hear)`.
 *
 * `watch` first looks for a face. It tells `hear.onWait` why it can't begin yet: "upright" for a phone that should be
 * turned, "close" for a face too near the picture's edge, "moving" for one that does not keep still, "chest" when that
 * does not show, null for no face. Then it
 * tells `hear.onFace` which parts of the picture it will read: the `face`, its left, top, right and bottom, and where the
 * `chest` begins, or null for none, all as shares of the picture.
 *
 * It reads as many `seconds` of pictures as the `heartRate` needs. It tells `hear.onReading` the rate and the clarity of
 * each stretch, or that it had to be `skipped` because the device is slow; `hear.onPos` those that POS finds in all
 * stretches so far; `hear.onCheck` what checks.js makes of all it has seen so far; and `hear.onLast` that there will be no
 * more of these. For the `breathing` it goes on for longer, if there is any use. It tells `hear.onBreath` what checks.js
 * makes of that so far, and with its `last` word also the `rate` and whether it is `clear`.
 *
 * Now and then it tells `hear.onReport` how the device copes, as report.js writes it down.
 *
 * All along it tells `hear.onWave` a stretch of one of the waves: `of` the network, "pulse", of POS, "pos", or of the chest,
 * "breath". It has `values`, around 0, where 1 is as high as the page draws them, and their `times`, in seconds since the
 * minute began. It begins after `at` values, or else where the last one ended. Where stretches overlap they are to be
 * added up, and the wave is complete `until` a time.
 */
export function openPulse() {
  const reader = inBackground("./reader.js"), lost = new AbortController();
  reader.onerror = ({ message }) => lost.abort(new Problem("failed", { cause: message }));
  return {
    loaded: new Promise(resolve => { reader.onmessage = resolve; }),
    lost: lost.signal,
    watch(pictures, seconds, hear) {
      const onProblem = why => lost.abort(new Problem(why));
      reader.onmessage = ({ data: [event, news] }) => ({ onProblem, ...hear })[event](news);
      reader.postMessage({ pictures, seconds }, [pictures]);
    },
    close: () => reader.terminate(),
  };
}
