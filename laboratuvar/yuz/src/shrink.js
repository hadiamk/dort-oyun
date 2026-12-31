// Makes a part of a picture smaller: each small pixel averages all that it covers. It comes out as in the CRVSE project's
// Python app, to the same colours.

/**
 * Gives a function from a picture's pixels, red, green, blue and a fourth value each, to those of the small one, red, green
 * and blue. Which pixels go where, `across` and `down` say, both from `shares`. The picture is `width` pixels wide.
 */
export function shrinker(across, down, width) {
  const line = new Float32Array(across.size * 3), sums = new Float32Array(line.length * down.size); // 32 bits, as in the app
  return pixels => {
    sums.fill(0);
    for (let j = 0; j < down.share.length; j++) {
      const start = down.from[j] * width, end = down.to[j] * line.length;
      line.fill(0);
      for (let i = 0; i < across.share.length; i++) {
        const from = (start + across.from[i]) * 4, to = across.to[i] * 3, share = across.share[i];
        line[to] += Math.fround(pixels[from] * share);
        line[to + 1] += Math.fround(pixels[from + 1] * share);
        line[to + 2] += Math.fround(pixels[from + 2] * share);
      }
      for (let i = 0; i < line.length; i++) sums[end + i] += Math.fround(line[i] * down.share[j]);
    }
    return new Uint8Array(new Uint8ClampedArray(sums).buffer); // clamping also rounds, a half to the even side
  };
}

/**
 * How `count` pixels in a row, from the `first` one on, become `small` ones, of which the first `skipped` are left out:
 * which one goes into which, and what share of that one it is. `size` is how many small ones there are.
 */
export function shares(first, count, small, skipped = 0) {
  const wide = count / small, from = [], to = [], share = [];
  for (let one = skipped; one < small; one++) {
    const start = one * wide, end = Math.min(start + wide, count);
    for (let pixel = Math.floor(start); pixel < end; pixel++) {
      from.push(first + pixel);
      to.push(one - skipped);
      share.push((Math.min(end, pixel + 1) - Math.max(start, pixel)) / wide);
    }
  }
  return { size: small - skipped, from: Uint16Array.from(from), to: Uint16Array.from(to), share: Float32Array.from(share) };
}
