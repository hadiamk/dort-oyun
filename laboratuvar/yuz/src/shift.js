// How far something has moved from one small picture to another, as the CRVSE project's Python app measures it: for the head,
// which should keep still, and for the chest, which breathing moves.

/**
 * Gives a function that prepares the grey values of a picture of this size for `shift`: around zero, and faded out towards
 * the edges, where things come and go.
 */
export function shader(width, height) {
  const fade = (i, count) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (count - 1));
  const weight = Float64Array.from({ length: width * height }, (_, i) =>
    fade(i % width, width) * fade(Math.floor(i / width), height));
  return grey => {
    const shaded = Float64Array.from(grey);
    let sum = 0;
    for (let i = 0; i < shaded.length; i++) sum += shaded[i];
    for (let i = 0; i < shaded.length; i++) shaded[i] = (shaded[i] - sum / shaded.length) * weight[i];
    return shaded;
  };
}

/** How far to the right and down the one picture has to be moved to match the other best, to a fraction of a pixel. */
export function shift(before, now, width) {
  for (let x = 0, y = 0; ;) {
    const around = [-1, 0, 1].map(down => [-1, 0, 1].map(right => match(before, now, width, x + right, y + down)));
    const best = Math.max(...around.flat()), at = around.flat().indexOf(best), here = around[1][1];
    if (best > here) {
      x += at % 3 - 1;
      y += Math.floor(at / 3) - 1;
    } else {
      return [x + summit(around[1][0], here, around[1][2]), y + summit(around[0][1], here, around[2][1])];
    }
  }
}

/** How well the pictures match where they overlap, when the one is moved so far to the right and down. */
function match(before, now, width, x, y) {
  const height = before.length / width, left = Math.max(0, -x), right = width - Math.max(0, x);
  const bottom = height - Math.max(0, y), moved = y * width + x;
  let sum = 0;
  for (let row = Math.max(0, -y); row < bottom; row++) {
    const end = row * width + right;
    for (let i = row * width + left; i < end; i++) sum += before[i] * now[i + moved];
  }
  return sum;
}

/** Where between its neighbours the top of a peak lies: a parabola through the three. */
function summit(left, middle, right) {
  const bend = left - 2 * middle + right, offset = 0.5 * (left - right) / bend;
  return Math.abs(bend) > 1e-12 && Math.abs(offset) <= 0.5 ? offset : 0;
}
