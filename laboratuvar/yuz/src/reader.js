// Reads the pulse and the breathing, in the background. It finds the face, cuts it out of every picture the camera takes,
// and has the network look at one stretch of these small pictures after another. It also watches the chest below the face.
// pulse.js says what it is sent and what it answers.
import { FaceLandmarker } from "../vendor/mediapipe/vision_bundle.mjs";
import { inBackground } from "./background.js";
import { listener } from "./breathing.js";
import { fits, held, isUpright, judge, judgeBreathing, LOOKS } from "./checks.js";
import { chestOf } from "./chest.js";
import { areaOf, cutter, placesOf } from "./face.js";
import { rateOf } from "./heart-rate.js";
import { motionOf, tracker } from "./motion.js";
import { colourOf, posOf } from "./pos.js";
import { camera as cameraIn, stopwatch } from "./report.js";
import { CLOCK, drawable, STEP, STRETCH, stretchesIn } from "./stretches.js";

const PICTURE_WITHIN = 2000; // ms: a camera that gives no picture for so long has stopped
const TURN_WITHIN = 8; // seconds to turn a phone in that is held upright; then the minute begins as it is
const CHEST_WITHIN = 8; // seconds to sit further back in, so that the chest shows; then the minute begins without it
const RISES = 0.1; // pixels of the small strip: a chest that rises so far is drawn at the full height of the line

const at = path => new URL(path, import.meta.url).href;
const network = inBackground("./network.js"), networkLoaded = answer();
const finder = await FaceLandmarker.createFromOptions({
  wasmLoaderPath: at("../vendor/mediapipe/vision_wasm_internal.js"),
  wasmBinaryPath: at("../vendor/mediapipe/vision_wasm_internal.wasm"),
}, {
  baseOptions: { modelAssetPath: at("../vendor/mediapipe/face_landmarker.task"), delegate: "CPU" },
  canvas: new OffscreenCanvas(1, 1), // on an iPhone, outside Safari, the library would look for one on the page
  runningMode: "IMAGE",
  numFaces: 2,
});
await networkLoaded;
// Once a minute the face finder's library would report to Google how much it is used, though never a picture. The policy
// in index.html stops that. Without fetch it does not even try.
globalThis.fetch = () => Promise.reject(new Error("nothing is sent from here"));
const loaded = performance.now() / 1000, watch = stopwatch();

onmessage = async ({ data: { pictures, seconds } }) => {
  // On a page in Safari a camera's track can't become a stream of pictures, so there the track itself is sent.
  const stream = pictures instanceof ReadableStream ? pictures : new MediaStreamTrackProcessor({ track: pictures }).readable;
  const camera = stream.getReader(), next = painter(camera);
  const { area, chest, width, height } = await settle(next), cut = cutter(area, width, height);
  const follow = tracker(), breath = chest && listener();
  tell("onFace", { face: area, chest: chest && chest.top });
  const found = performance.now() / 1000, taken = stream === pictures ? "on the page" : "in the background";

  const small = [], colours = []; // the face in the last pictures, for the network, and its colour in all so far, for POS
  const times = [], places = [], looks = []; // when each picture was taken, where the head was in it, and who was there
  let start, picture = await advance(), compared = 0; // so many stretches has POS read
  const during = seconds => picture.time <= seconds;

  // First come the pictures that both numbers need.
  for (; during(seconds.heartRate); picture = await advance()) {
    const { face, look } = take(picture), full = small.push(face) === STRETCH;
    colours.push(colourOf(face));
    if (full) {
      read({ small: [...small], times: times.slice(-STRETCH), at: times.length - STRETCH });
      small.splice(0, STEP);
    }
    if (look || full) check();
    if (stretchesIn(picture.time) > compared) compare();
  }
  const { heartRate, breathing } = check();
  if (heartRate.refused && heartRate.why === "moving") await giveUp("moving"); // it spoils breathing as well
  compare();
  Promise.resolve(reading).then(() => tell("onLast"));

  // The rest is for breathing alone. If that can't be read as things stand, there is nothing to go on for.
  for (; !breathing.refused && during(seconds.breathing); picture = await advance()) {
    if (take(picture).look) say("onBreath", judgeBreathing(seen()));
  }
  camera.cancel(); // nothing more is needed from it
  const done = watch.start("breathing at the end"), breaths = !breathing.refused && breath.read();
  done();
  report();
  tell("onBreath", { ...judgeBreathing(seen()), ...breaths, last: true });

  /** Waits for the next picture. Its time is counted from the first one of the reading. */
  async function advance() {
    const { image, time } = await next();
    if (image.width !== width) return giveUp("turned");
    start ??= time;
    return { image, time: time - start };
  }

  /** Takes from a picture what both numbers need. Gives the face, made small, and whether it also looked who is there. */
  function take({ image, time }) {
    const done = watch.start("work on each picture"), face = cut(image.data), strip = chest?.add(image.data, time);
    times.push(time);
    places.push(follow(face));
    if (strip) tell("onWave", { of: "breath", times: [strip.time], values: [breath.add(strip) / RISES], until: strip.time });
    const look = time >= looks.length * seconds.heartRate / LOOKS;
    if (look) looks.push(facesIn(image));
    done();
    if (look && times.length > 1) report();
    return { face, look };
  }

  /** Tells how the device copes so far. */
  function report() {
    tell("onReport", { loaded, found, taken, size: `${width} x ${height}`, pictures: cameraIn(times), took: watch.took });
  }

  function seen() {
    return { looks, area, chest, shape: width / height, times, motion: motionOf(places, times) };
  }

  function check() {
    const all = seen();
    return { heartRate: say("onCheck", judge(all)), breathing: say("onBreath", judgeBreathing(all)) };
  }

  /** Tells the page a verdict of the checks. A face that has left its area spoils everything. */
  function say(event, verdict) {
    tell(event, verdict);
    if (verdict.refused && verdict.why === "away") giveUp("away");
    return verdict;
  }

  function compare() {
    const readings = posOf(colours, times);
    for (const { wave, clarity } of readings.slice(compared)) {
      showWave("pos", compared * STEP, CLOCK.map(time => compared * CLOCK[STEP] + time), wave, clarity);
      compared++;
    }
    tell("onPos", readings.map(({ rate, clarity }) => ({ rate, clarity })));
  }
};

const tell = (event, news) => postMessage([event, news]);
const facesIn = image => placesOf(finder.detect(image).faceLandmarks);

/** Shows the page a stretch of a pulse wave: which of the two, where in it the stretch begins, and how clear it is. */
function showWave(of, at, times, wave, clarity) {
  tell("onWave", { of, at, times, values: drawable(wave, clarity), until: times[STEP] });
}

/** Tells the page that nothing can come of this reading any more. It ends it then, so nothing here has to go on. */
function giveUp(why) {
  tell("onProblem", why);
  return new Promise(() => {});
}

/**
 * Waits until a face fits in the picture and keeps still for a moment, and at first also until a phone held upright has
 * been turned and the chest shows. Gives the area of the face, the chest, or null for none, and the picture's size.
 */
async function settle(next) {
  for (let i = 0, looks = [], start; ; i++) {
    const { image, time } = await next();
    start ??= time;
    if (i % 3) continue;
    if (isUpright(image.width / image.height) && time - start < TURN_WITHIN) {
      tell("onWait", "upright");
      continue;
    }
    const faces = facesIn(image);
    if (!faces.length) {
      tell("onWait", null);
      looks = [];
    } else if (looks.push(faces) === LOOKS) {
      const { width, height } = image, area = areaOf(looks.map(([face]) => face)), chest = chestOf(area, width, height);
      const why = !fits(area) ? "close" : !held(looks, area) ? "moving" : !chest && time - start < CHEST_WITHIN ? "chest" : null;
      if (!why) return { area, chest, width, height };
      tell("onWait", why);
      looks = [];
    }
  }
}

/** Gives a function that waits for the camera's next picture and returns it with its time. */
function painter(camera) {
  let canvas;
  return async () => {
    const late = setTimeout(giveUp, PICTURE_WITHIN, "lost");
    const { value: frame } = await camera.read();
    clearTimeout(late);
    if (!frame) return giveUp("lost");
    const { displayWidth: width, displayHeight: height, timestamp } = frame;
    if (canvas?.canvas.width !== width) {
      canvas = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
    }
    canvas.drawImage(frame, 0, 0);
    frame.close();
    return { image: canvas.getImageData(0, 0, width, height), time: timestamp / 1e6 };
  };
}

let waiting, reading; // the stretch the network looks at next, and its work on the ones before

/** Has the network look at a stretch as soon as it can. If it falls behind, it skips to the newest one. */
function read(stretch) {
  if (waiting) tell("onReading", { rate: null, clarity: 0, skipped: true });
  waiting = stretch;
  reading ??= (async () => {
    while (waiting) {
      const { small, times, at } = waiting, pictures = new Uint8Array(small.length * small[0].length);
      waiting = undefined;
      small.forEach((one, i) => pictures.set(one, i * one.length));
      const answered = answer(), done = watch.start("each stretch in the network");
      network.postMessage(pictures, [pictures.buffer]);
      const wave = await answered, reading = rateOf(wave, times);
      done();
      tell("onReading", reading);
      showWave("pulse", at, times, wave, reading.clarity);
    }
    reading = undefined;
  })();
}

/** What the network says next. */
function answer() {
  return new Promise(resolve => { network.onmessage = ({ data }) => resolve(data); });
}
