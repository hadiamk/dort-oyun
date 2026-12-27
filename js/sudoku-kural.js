/* Sudoku: bulmacayı hazır kütüphane üretir (js/kutuphane/sudoku.js); burada yalnızca
   tahmin gerektirmeyen, mantıkla çözülebilen bulmacalar seçilir. */
const SudokuKural = (() => {
  const UNITS = [], PEERS = [];
  for (let i = 0; i < 9; i++) {
    UNITS.push([...Array(9).keys()].map(j => i * 9 + j), [...Array(9).keys()].map(j => j * 9 + i),
      [...Array(9).keys()].map(j => (Math.floor(i / 3) * 3 + Math.floor(j / 3)) * 9 + i % 3 * 3 + j % 3));
  }
  for (let c = 0; c < 81; c++) PEERS.push([...new Set(UNITS.filter(u => u.includes(c)).flat())].filter(x => x !== c));
  const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };
  const digit = m => 32 - Math.clz32(m);

  function marks(g) {
    return g.map((v, c) => v ? 0 : PEERS[c].reduce((m, p) => g[p] ? m & ~(1 << g[p] - 1) : m, 511));
  }
  /* Tek adayla çözülen bir sonraki kutu: [kutu, sayı] */
  function single(g, m) {
    for (const u of UNITS) for (let d = 0; d < 9; d++) {
      const at = u.filter(c => m[c] & 1 << d);
      if (at.length === 1) return [at[0], d + 1];
    }
    const c = m.findIndex(x => x && !(x & x - 1));
    return c < 0 ? null : [c, digit(m[c])];
  }
  /* Kilitli adaylar ile açık ve gizli ikili/üçlüler; aday eleyebildiyse true */
  function reduce(m) {
    let hit = false;
    const cut = (cells, mask) => { for (const c of cells) if (m[c] & mask) { m[c] &= ~mask; hit = true; } };
    for (const u of UNITS) for (let d = 0; d < 9; d++) {
      const at = u.filter(c => m[c] & 1 << d);
      if (at.length < 2 || at.length > 3) continue;
      for (const w of UNITS) if (w !== u && at.every(c => w.includes(c))) cut(w.filter(c => !at.includes(c)), 1 << d);
    }
    if (hit) return true;
    for (const u of UNITS) {
      const open = u.filter(c => m[c]);
      const pick = (from, set) => {
        if (set.length > 1) {
          const mask = set.reduce((a, c) => a | m[c], 0);
          if (bits(mask) === set.length && open.length > set.length) cut(open.filter(c => !set.includes(c)), mask);
          const rest = open.filter(c => !set.includes(c)).reduce((a, c) => a | m[c], 0), own = mask & ~rest;
          if (bits(own) === set.length) cut(set, 511 & ~own);
        }
        if (set.length < 3 && !hit) for (let i = from; i < open.length; i++) pick(i + 1, [...set, open[i]]);
      };
      pick(0, []);
      if (hit) return true;
    }
    return false;
  }
  /* 0: yalnızca tek adaylarla çözülür, 1: ileri mantık gerekir, null: mantıkla çözülemedi */
  function grade(start) {
    const g = start.slice(), m = marks(g);
    let hard = 0;
    for (;;) {
      const s = single(g, m);
      if (s) {
        const [c, d] = s;
        if (PEERS[c].some(p => g[p] === d)) return null;
        g[c] = d; m[c] = 0;
        for (const p of PEERS[c]) m[p] &= ~(1 << d - 1);
      } else if (g.every(Boolean)) return { hard, g };
      else if (reduce(m)) hard = 1;
      else return null;
    }
  }

  const LEVELS = { kolay: { name: 'Kolay', n: 40, hard: 0 }, orta: { name: 'Orta', n: 32, hard: 0 }, zor: { name: 'Zor', n: 27, hard: 1 } };
  /* Kütüphanenin bulmacası çözülür, sonra kutular mantıkla çözülebildiği sürece boşaltılır.
     Mantıkla tek yoldan çözülen bulmacanın çözümü de tektir. */
  function make(level) {
    const L = LEVELS[level];
    for (;;) {
      const sol = [...sudoku.solve(sudoku.generate(50, true))].map(Number), g = sol.slice();
      let left = 81, r = { hard: 0 };
      for (const c of Ortak.shuffle([...Array(81).keys()])) {
        if (left === L.n) break;
        g[c] = 0;
        const t = grade(g);
        if (t && t.hard <= L.hard) { left--; r = t; } else g[c] = sol[c];
      }
      if (r.hard === L.hard && left <= L.n + 2) return { g, sol };
    }
  }
  /* Şu anki tahtada en kolay bulunacak boş kutu */
  function hint(g, sol) {
    const s = single(g, marks(g));
    return s && sol[s[0]] === s[1] ? s[0] : g.findIndex(v => !v);
  }
  const clash = (g, c) => g[c] > 0 && PEERS[c].some(p => g[p] === g[c]);
  return { LEVELS, PEERS, UNITS, make, grade, hint, clash };
})();
