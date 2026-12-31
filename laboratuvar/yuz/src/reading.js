// One reading, from Start until the camera is off. Whatever happens on the way, the camera goes off.
import { breathingFrom, heartRateFrom } from "./numbers.js";
import { Problem } from "./problem.js";

const LONG = 3; // seconds: a page that loads for longer says so
const FACE_WITHIN = 15; // seconds to find a face in
const HEART_RATE_AT = 30, BREATHING_AT = 60; // seconds of pictures that each of them needs
const LATE = 10; // seconds more that a slow device gets to finish its work

/**
 * Takes one reading.
 * `openCamera` turns the camera on and gives its `pictures`, `close()` to turn it off, and `lost`, a signal that it went
 * away by itself. `openPulse` starts what reads the pictures in the background, as pulse.js describes.
 * `onChange` hears at every change how things stand: the `phase`, the `seconds` gone, where the `face` and the `chest` are,
 * the `heartRate`, that of `pos`, the second method, and the `breathing`, each as numbers.js describes it, and `why` they
 * are rough or missing, every reason once. `onWave` hears each stretch of a wave and `onReport` how the device copes, as
 * pulse.js describes them. Aborting `stop` ends the reading. Resolves when all numbers are final, or earlier when there is
 * a heart rate to keep; otherwise rejects with the reason why it ended early.
 */
export async function takeReading({ openCamera, openPulse, onChange, onWave, onReport, stop }) {
  const now = { phase: "getting-ready", seconds: 0, face: null, chest: null }, ended = Promise.withResolvers();
  const change = news => { if (!over) onChange(Object.assign(now, news)); };
  // What has been heard of the heart rate and of breathing so far.
  const heart = { readings: [], compared: [], refused: false, why: null, last: false };
  let breath = { refused: false, why: null };
  let over = false; // then nothing changes the numbers any more, whatever still comes from the background
  const pulse = openPulse(); // it loads while the browser asks for the camera
  let camera, clock;
  try {
    camera = await openCamera();
    const end = AbortSignal.any([stop, camera.lost, pulse.lost]);
    end.throwIfAborted(); // Stop may have come before the camera did
    conclude();
    end.addEventListener("abort", () => {
      const { reason } = end, { rate, final } = now.heartRate;
      if (reason instanceof Problem ? !final : rate === null) return ended.reject(reason);
      endBreathing(reason.why === "away" ? "away" : "early"); // the heart rate stays
      ended.resolve();
    });
    count(gone => { if (gone >= LONG) change({ why: ["loading"] }); });
    pulse.loaded.then(() => {
      change({ why: [] });
      count(gone => { if (gone >= FACE_WITHIN) ended.reject(new Problem(now.why[0] ?? "faceless")); });
      pulse.watch(camera.pictures, { heartRate: HEART_RATE_AT, breathing: BREATHING_AT }, {
        onWait: why => change({ why: why ? [why] : [] }),
        onFace(places) {
          change({ phase: "heart-rate", ...places, why: [] });
          count(gone => {
            change({ seconds: Math.min(gone, BREATHING_AT), phase: gone < HEART_RATE_AT ? "heart-rate" : "breathing" });
            if (gone < BREATHING_AT + LATE) return;
            heart.last = true;
            endBreathing("device");
          });
        },
        onWave,
        onReport,
        onCheck: verdict => hear(verdict),
        onReading: reading => hear({ readings: [...heart.readings, reading] }),
        onPos: compared => hear({ compared }),
        onLast: () => hear({ last: true }),
        onBreath(news) {
          breath = news;
          conclude();
        },
      });
    }).catch(cause => ended.reject(new Problem("failed", { cause })));
    await ended.promise;
  } finally {
    over = true;
    clearInterval(clock);
    camera?.close();
    pulse.close();
  }

  function hear(news) {
    Object.assign(heart, news);
    conclude();
  }

  /** Ends breathing without a number, for this reason unless a check had one before. */
  function endBreathing(why) {
    breath = { refused: true, why: breath.refused ? breath.why : why, last: true };
    conclude();
  }

  /** Says what the numbers are by now, and ends the reading once all are final. */
  function conclude() {
    const { why: one, ...numbers } = heartRateFrom(heart), { why: other, breathing } = breathingFrom(breath);
    change({ ...numbers, breathing, why: [...new Set([one, other])].filter(why => why) });
    if (now.heartRate.final && breathing.final) ended.resolve();
  }

  /** Counts from 0 again, and tells `each` ten times a second how many seconds have gone. */
  function count(each) {
    clearInterval(clock);
    const start = Date.now();
    clock = setInterval(() => each((Date.now() - start) / 1000), 100);
  }
}
