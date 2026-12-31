// What a reading can say by now, from all that has been read and checked so far. A number is its `rate`, so many a minute
// or null, whether it is `rough`, and whether it is `final`. `why` is the reason why it is rough or missing, or null.
import { combine, ENOUGH } from "./heart-rate.js";

const AGREE = 5; // beats a minute that the network and POS may be apart, as in the Python app

/**
 * The heart rate from the network's `readings`, and that of `pos`, the second method, from those in `compared`. `refused`
 * and `why` are the verdict of the checks on both, and `last` says that no more readings will come.
 */
export function heartRateFrom({ readings, compared, refused, why, last }) {
  const found = refused ? null : combine(readings);
  const second = found && combine(compared); // it is there to compare
  const agree = Math.abs(found?.rate - second?.rate) <= AGREE; // not if one is missing
  const read = readings.filter(({ skipped }) => !skipped);
  const fault = read.length < ENOUGH || combine(read)?.rough === false ? "device" : "unclear"; // if it is no check's
  const doubted = second && (second.rough || why !== null || !agree);
  if (found?.rough) why ??= fault;
  else if (!found && !refused && (last || read.length >= ENOUGH)) why = fault; // before that it is too early
  else if (second?.rough === false && !agree) why ??= "apart"; // an unsure POS says little
  return { heartRate: number(found, why !== null, last), pos: number(second, doubted, last), why };
}

/**
 * The breathing: its `rate`, if the rhythm is `clear`, which only the `last` word says, because it takes the whole minute.
 * `refused` and `why` are the verdict of the checks on it.
 */
export function breathingFrom({ refused, why, rate, clear, last = false }) {
  const found = clear && !refused ? { rate } : null;
  if (last && !found) why ??= "still";
  return { breathing: number(found, why !== null, last), why };
}

const number = (found, rough, final) => ({ rate: found ? found.rate : null, rough: found !== null && rough, final });
