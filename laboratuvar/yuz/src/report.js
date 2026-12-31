// How a device copes with a reading, for whoever tries the page on a new one: with ?report in the address it is written
// below the page. It has no picture in it, and like everything else it is not sent anywhere.
import { median } from "./median.js";

/** Measures how long work takes. `took` says for each kind how many `times` it was done, its `ms` in all and at `most`. */
export function stopwatch() {
  const took = {};
  return {
    took,
    /** Starts to measure some work. Gives a function to call when it is done. */
    start(work) {
      const from = performance.now(), so = took[work] ??= { times: 0, ms: 0, most: 0 };
      return () => {
        const ms = performance.now() - from;
        Object.assign(so, { times: so.times + 1, ms: so.ms + ms, most: Math.max(so.most, ms) });
      };
    },
  };
}

/** What the `times` of the pictures say of the camera: the usual `pace`, how many were `lost`, and the longest `gap`. */
export function camera(times) {
  const gaps = times.slice(1).map((time, i) => time - times[i]), usual = median(gaps);
  const lost = gaps.reduce((sum, gap) => sum + Math.max(Math.round(gap / usual - 0.2) - 1, 0), 0); // some are only late
  return { count: times.length, seconds: times.at(-1), pace: 1 / usual, lost, gap: Math.max(...gaps) };
}

/**
 * Writes the report below `main`: what the background has `measured`, if it got that far, the `numbers` as reading.js gives
 * them, the `problem` that ended the reading, if any, and whether the screen was kept `awake`.
 */
export function writeReport(main, { measured, numbers, problem, awake }) {
  const rate = name => numbers?.[name]?.rate?.toFixed(1) ?? "none";
  const lines = [
    navigator.userAgent,
    `window ${innerWidth} x ${innerHeight}, ${devicePixelRatio} pixels a point, `
      + `${navigator.hardwareConcurrency} processors, screen kept awake: ${awake ? "yes" : "no"}`,
  ];
  if (measured) {
    const { loaded, found, size, taken, pictures: { count, seconds, pace, lost, gap }, took } = measured;
    lines.push(
      `loaded after ${loaded.toFixed(1)} s, face found after ${found.toFixed(1)} s`,
      `pictures ${size}, taken ${taken}: ${count} in ${seconds.toFixed(1)} s, usually ${pace.toFixed(1)} a second, `
        + `${lost} lost, longest gap ${gap.toFixed(2)} s`,
      ...Object.entries(took).map(([work, { times, ms, most }]) =>
        `${work}: ${times} x ${(ms / times).toFixed(1)} ms, ${Math.round(most)} ms at most`),
    );
  }
  lines.push(`heart rate ${rate("heartRate")}, POS ${rate("pos")}, breathing ${rate("breathing")}`);
  if (numbers?.why?.length) lines.push(`reasons: ${numbers.why.join(", ")}`);
  if (problem) lines.push(`problem: ${problem.why ?? "unknown"} (${problem.cause ?? problem.message})`);
  const place = document.querySelector("#report") ?? Object.assign(document.createElement("pre"), { id: "report" });
  place.textContent = lines.join("\n");
  main.after(place);
}
