/**
 * Why a reading could not start or go on. `why` is one of: blocked, missing, busy or unsupported, for a camera that gives
 * no picture; lost, when it went away; left, when the visitor did; faceless, when no face was found; close, when there
 * was one but too near the picture's edge, or chest, when too little showed below it; away, when it left its frame later;
 * turned, when the phone was; moving, when the face moved too much; failed, when the work in the background did not load
 * or broke. Its `cause`, if known, is in the browser's own words.
 */
export class Problem extends Error {
  constructor(why, options) {
    super(`No reading: ${why}`, options);
    this.why = why;
  }
}
