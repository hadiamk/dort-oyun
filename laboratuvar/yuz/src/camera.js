// The camera: on, off, and why not.
import { hasInBackground } from "./background.js";
import { Problem } from "./problem.js";

const WANTED = {
  audio: false,
  video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
};

const PICTURE_WITHIN = 10_000; // ms: a camera that is on but gives no picture by then never will

/** What the browser's own errors mean for a visitor. Any other error is most often a camera another program holds. */
const MEANING = {
  NotAllowedError: "blocked",
  SecurityError: "blocked",
  NotFoundError: "missing",
  TypeError: "unsupported", // there is no navigator.mediaDevices, as inside many apps' own browsers
};

/**
 * Turns the camera on and shows it in `video`. Once the picture runs, gives `pictures`, a stream of every picture the
 * camera takes, or in Safari a second track of it; `close()` to turn it off; and `lost`, a signal that aborts if it goes
 * away by itself. Without a picture it throws a Problem.
 */
export async function openCamera(video) {
  // This hands over every picture, once each. Safari has it only in the background, and there it needs a track.
  const { MediaStreamTrackProcessor } = window;
  if (!MediaStreamTrackProcessor && !await hasInBackground("MediaStreamTrackProcessor")) throw new Problem("unsupported");
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia(WANTED);
    await Promise.race([video.play(), new Promise((_, giveUp) => setTimeout(giveUp, PICTURE_WITHIN, "no picture"))]);
    if (!video.srcObject.active) throw new Problem("lost"); // it can go away as soon as this
  } catch (error) {
    turnOff(video);
    throw error instanceof Problem ? error : new Problem(MEANING[error.name] ?? "busy", { cause: error });
  }
  const lost = new AbortController(), [track] = video.srcObject.getVideoTracks();
  track.addEventListener("ended", () => lost.abort(new Problem("lost")));
  const second = MediaStreamTrackProcessor ? null : track.clone();
  return {
    pictures: second ?? new MediaStreamTrackProcessor({ track, maxBufferSize: 8 }).readable,
    lost: lost.signal,
    close() {
      second?.stop(); // the camera stays on until all of its tracks are stopped
      turnOff(video);
    },
  };
}

function turnOff(video) {
  for (const track of video.srcObject?.getTracks() ?? []) track.stop();
  video.srcObject = null;
}
