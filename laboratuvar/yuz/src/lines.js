// The line from the face to the number, with two companions: POS from the face and breathing from the chest. On its way
// each becomes the wave that was found there. On a wide page they run to the right of the picture, on a narrow one down
// its left side.

/** A made-up heartbeat for the start page at `t` seconds, once a second: a strong wave, then a weaker one. */
function beat(t) {
  const wave = (times, late) => Math.sin(2 * Math.PI * times * t - late);
  return (wave(1, 0) + 0.42 * wave(2, 0.7) + 0.13 * wave(3, 1.2)) / 1.32;
}

/** The last seconds of that heartbeat. */
function madeUp(now) {
  const last = Math.floor(now * 30), times = Array.from({ length: 300 }, (_, i) => (last - 299 + i) / 30);
  return { times, values: times.map(beat), at: now };
}

let drawn; // the paths on the page now, without their shapes

/** Draws the lines for what `main` shows now: one to the button before a reading, three with their `waves` to the numbers. */
export function drawLines(main, now, waves) {
  const svg = main.querySelector(".lines"), corner = svg.getBoundingClientRect();
  const box = part => {
    const { left, right, top, bottom } = main.querySelector(part).getBoundingClientRect();
    return { left: left - corner.left, right: right - corner.left, y: (top + bottom) / 2 - corner.top, height: bottom - top };
  };
  const chest = !main.querySelector(".torso").hidden;
  const lines = main.querySelector(".intro").hidden ? toNumbers(box, chest, waves) : toButton(box, now, main.dataset.phase);
  const paths = lines.map(([kind]) => `<path class="${kind}"/>`).join("");
  if (paths !== drawn) svg.innerHTML = drawn = paths;
  lines.forEach(([, d], i) => { // sixty times a second, so only what has changed is touched
    if (svg.children[i].getAttribute("d") !== d) svg.children[i].setAttribute("d", d);
  });
}

/** Before a reading: from the face to the button, beating. After a problem, or on a narrow page, it is flat. */
function toButton(box, now, phase) {
  const picture = box(".picture"), face = box(".face"), button = box(".intro .go:not([hidden])");
  const wide = button.left > picture.right, turn = wide ? picture.right + 38 : 24;
  const start = wide ? face.right : face.left, beating = wide && phase !== "problem", rest = turn + 34;
  return [["pulse", beating
    ? elbow(start, face.y, turn, rest, button.y) + travelling(madeUp(now), rest, button.left, button.y, 26, 58)
    : elbow(start, face.y, turn, button.left, button.y)]];
}

/** During a reading: from the face to the heart rate and to POS, and from the `chest`, if it is read, to the breathing. */
function toNumbers(box, chest, waves) {
  const picture = box(".picture"), face = box(".face"), torso = box(".torso");
  const [pulse, pos, breath] = [".pulse", ".pos", ".breath"].map(row => box(`${row} .wave`));
  const wide = pulse.left > picture.right, turn = picture.right + 22, large = wide && pulse.height > 125;
  // Where a line has come to the height of its row, and its wave begins.
  const level = (from, side, row) => wide ? turn + Math.abs(row.y - from.y) : side + 22;
  const run = (from, side, row, wave, high, speed, origin) => {
    const start = level(from, side, row);
    return (wide ? slant(from.right, from.y, turn, start, row.y) : elbow(from.left, from.y, side, start, row.y))
      + travelling(wave, start, row.right, row.y, high, speed, origin);
  };
  // Both pulse waves begin at the same place, so that a beat in the one is right below the same beat in the other.
  const origin = Math.min(level(face, 30, pulse), level(face, 30, pos)), speed = Math.max(58, (pulse.right - origin) / 9);
  const red = run(face, 30, pulse, waves.pulse, Math.min(52, pulse.height * 0.24), speed, origin);
  const blue = chest && run(torso, 12, breath, waves.breath, large ? 22 : 15, speed / 3);
  return [
    chest && ["breath", blue],
    ["pos", run(face, 30, pos, waves.pos, large ? 13 : 8, speed, origin)],
    !wide && ["gap", red], // keeps the red line clear of the picture and of the blue one it crosses
    ["pulse", red],
    chest && ["breath dot", circle(breath, large ? 9 : 7)],
    ["pos dot", circle(pos, large ? 6 : 5)],
    ["pulse dot", circle(pulse, large ? 11 : 8)],
  ].filter(line => line);
}

/** A circle at the end of a line. */
const circle = ({ right, y }, r) => `M${right - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0`;

/** From x, y sideways to `turn`, up or down to `endY`, and on to `endX`, with rounded corners. */
function elbow(x, y, turn, endX, endY) {
  const side = Math.sign(turn - x), rise = Math.sign(endY - y), r = Math.min(22, Math.abs(endY - y) / 2);
  return `M${x} ${y}H${turn - side * r}Q${turn} ${y} ${turn} ${y + rise * r}`
    + `V${endY - rise * r}Q${turn} ${endY} ${turn + r} ${endY}H${endX}`;
}

/** From x, y sideways to `turn`, at a slant to `endY`, and on to `endX`. */
const slant = (x, y, turn, endX, endY) => `M${x} ${y}H${turn}L${turn + Math.abs(endY - y)} ${endY}H${endX}`;

/**
 * A wave travelling from one x to another at the height `y`, so many pixels a second and at most so `high`. The moment it
 * has come to is at the `origin`. It fades in and out at the ends. A value of 1 already reaches the full height; when there
 * are larger ones in sight, the largest does.
 */
function travelling({ times, values, at }, from, to, y, high, speed, origin = from) {
  const fade = share => { const s = Math.min(Math.max(share, 0), 1); return s * s * (3 - 2 * s); };
  const out = Math.min(60, (to - from) / 6), seen = [];
  let most = 1;
  for (let i = times.length - 1; i >= 0; i--) {
    const x = origin + (at - times[i]) * speed;
    if (!(x > from && x < to)) continue; // also where no stretch was read
    const value = values[i] * fade((x - from) / 40) * fade((to - x) / out);
    most = Math.max(most, Math.abs(value));
    seen.push([x, value]);
  }
  return `${seen.map(([x, value]) => `L${x.toFixed(1)} ${(y - high * value / most).toFixed(1)}`).join("")}L${to} ${y}`;
}
