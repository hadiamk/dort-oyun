// Where the face is in the camera's picture, and the small picture of it that the network gets. Both are made as in the
// CRVSE project's Python app, because the network learned from such pictures.
import { median } from "./median.js";
import { shares, shrinker } from "./shrink.js";

export const SMALL = 72; // the small picture's width and height
const ROOM = 1.6; // the area cut out is this many times as large as the face

/**
 * Where the faces found in a picture are, the largest first: the left, top, right and bottom of each, as shares of the
 * picture. Each face is given as a list of points.
 */
export function placesOf(faces) {
  const places = faces.map(points => {
    const across = points.map(({ x }) => x), down = points.map(({ y }) => y);
    return [Math.min(...across), Math.min(...down), Math.max(...across), Math.max(...down)];
  });
  const size = ([left, top, right, bottom]) => (right - left) * (bottom - top);
  return places.sort((a, b) => size(b) - size(a));
}

/** The area to cut out around a face, from its place in several looks at it. */
export function areaOf(looks) {
  const [left, top, right, bottom] = [0, 1, 2, 3].map(side => median(looks.map(look => look[side])));
  const x = (left + right) / 2, y = (top + bottom) / 2, half = Math.max(right - left, bottom - top) * ROOM / 2;
  return [x - half, y - half, x + half, y + half];
}

/**
 * Cuts the area out of pictures of this size and makes it small. Gives a function from a picture's pixels, red, green,
 * blue and a fourth value each, to those of the small one, red, green and blue.
 */
export function cutter([left, top, right, bottom], width, height) {
  const inside = (from, to, count) => {
    const first = Math.max(0, Math.trunc(from * count));
    return shares(first, Math.min(count, Math.trunc(to * count)) - first, SMALL);
  };
  return shrinker(inside(left, right, width), inside(top, bottom, height), width);
}
