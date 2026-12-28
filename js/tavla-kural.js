/* Tavla kuralları ve bilgisayar rakip. Ekranla ilgisi yoktur.
   Her oyuncunun taşları kendi gözünden 26'lık dizide durur:
   [0] toplanan, [1-24] haneler (1-6 kendi evi), [25] kırık.
   Benim p hanem, rakibin 25-p hanesidir. */
const TavlaKural = (() => {
  const start = () => { const a = Array(26).fill(0); a[24] = 2; a[13] = 5; a[8] = 3; a[6] = 5; return a; };
  const pips = a => a.reduce((s, n, p) => s + n * p, 0);

  function canMove(me, op, from, die) {
    if (!me[from] || (me[25] && from !== 25)) return false;
    const to = from - die;
    if (to > 0) return op[25 - to] < 2;
    for (let p = 7; p < 26; p++) if (me[p]) return false;
    if (to < 0) for (let p = from + 1; p < 7; p++) if (me[p]) return false;
    return true;
  }
  function apply(me, op, from, die) {
    const a = me.slice(), b = op.slice(), to = Math.max(0, from - die);
    a[from]--; a[to]++;
    if (to && b[25 - to] === 1) { b[25 - to] = 0; b[25]++; }
    return [a, b];
  }

  /* Bu zarlarla varılabilecek bütün son durumlar (kurala göre en çok zar oynanarak). */
  function plays(me, op, dice) {
    let level = [{ me, op, left: dice, moves: [] }], best = level;
    while (level.length) {
      const next = new Map();
      for (const s of level) for (const die of new Set(s.left)) {
        const left = s.left.slice(); left.splice(left.indexOf(die), 1);
        for (let f = 25; f > 0; f--) {
          if (!canMove(s.me, s.op, f, die)) continue;
          const [a, b] = apply(s.me, s.op, f, die), key = `${a}|${b}|${left}`;
          if (!next.has(key)) next.set(key, { me: a, op: b, left, moves: [...s.moves, [f, die]] });
        }
      }
      level = [...next.values()];
      if (level.length) best = level;
    }
    /* Tek zar oynanabiliyorsa büyüğü oynanır */
    if (best[0].moves.length === 1 && dice.length === 2 && dice[0] !== dice[1]) {
      const big = best.filter(s => s.moves[0][1] === Math.max(...dice));
      if (big.length) best = big;
    }
    return best;
  }
  const depth = (me, op, dice) => dice.length ? plays(me, op, dice)[0].moves.length : 0;

  /* Oyuncunun şu an yapabileceği tek adımlar */
  function steps(me, op, dice) {
    const max = depth(me, op, dice), out = [];
    if (!max) return out;
    for (const die of new Set(dice)) {
      const left = dice.slice(); left.splice(left.indexOf(die), 1);
      for (let f = 25; f > 0; f--) if (canMove(me, op, f, die) && 1 + depth(...apply(me, op, f, die), left) === max) out.push([f, die]);
    }
    if (max === 1 && dice.length === 2 && dice[0] !== dice[1]) {
      const big = out.filter(m => m[1] === Math.max(...dice));
      if (big.length) return big;
    }
    return out;
  }

  const ROLLS = [];
  for (let a = 1; a < 7; a++) for (let b = a; b < 7; b++) ROLLS.push([a === b ? [a, a, a, a] : [a, b], a === b ? 1 : 2]);

  /* p hanemdeki açık pulu rakibin 36 zardan kaçı kırar */
  function shots(me, op, p) {
    let n = 0;
    const spot = 25 - p, free = q => q > 0 && me[25 - q] < 2;
    for (const [d, w] of ROLLS) {
      const dists = d.length === 4 ? [[d[0]], [d[0], d[0]], [d[0], d[0], d[0]], d] : [[d[0]], [d[1]], [d[0], d[1]], [d[1], d[0]]];
      if (dists.some(path => {
        const from = spot + path.reduce((s, x) => s + x, 0);
        if (from > 25 || !op[from] || (op[25] && from !== 25 && op[25] >= d.length)) return false;
        let q = from;
        return path.every((x, i) => { q -= x; return i === path.length - 1 || free(q); });
      })) n += w;
    }
    return n;
  }

  /* Hamleden sonraki durumun bana göre değeri (sıra rakipte) */
  function value(me, op) {
    if (me[0] === 15) return op[0] ? 400 : 700;
    let myBack = 25, opBack = 25;
    while (!me[myBack]) myBack--;
    while (!op[opBack]) opBack--;
    let v = pips(op) - pips(me);
    if (myBack + opBack < 25) return v + (me[0] - op[0]) * 3 - me[1] * .5;
    let opHome = 0, myHome = 0, run = 0, prime = 0;
    for (let p = 1; p < 7; p++) { if (op[p] > 1) opHome++; if (me[p] > 1) myHome++; }
    for (let p = 1; p < 12; p++) { run = me[p] > 1 ? run + 1 : 0; prime = Math.max(prime, run); }
    v += [0, 0, 1, 4, 9, 17, 28][Math.min(6, prime)];
    const worth = [0, 1, 2, 4, 7, 8, 6, 6, 3, 2, 2, 1, 0, 0, 0, 1, 2, 1, 3, 3, 6, 7, 4, 2, 0];
    for (let p = 1; p < 25; p++) {
      if (me[p] > 1) v += worth[p];
      if (me[p] > 3) v -= (me[p] - 3) * 1.500;
      if (me[p] === 1) v -= shots(me, op, p) / 36 * ((25 - p) + 4 + opHome * opHome * 1.200);
    }
    v += op[25] * (4 + myHome * myHome * 1.300) - me[25] * (4 + opHome * opHome * 1.300);
    v -= (me[24] + me[23]) * (1 + opHome);
    return v;
  }

  const yaris = (me, op) => { let a = 25, b = 25; while (a && !me[a]) a--; while (b && !op[b]) b--; return a + b < 25; };
  /* Zar atacak oyuncunun kazanma şansı (0-1). Katsayılar bilgisayarın kendisiyle oynadığı yaklaşık
     10 bin oyundan çıkarıldı; tahmin ile gerçekleşen arasındaki fark birkaç puandır. */
  function sans(me, op) {
    const v = value(op, me);
    const x = yaris(me, op) ? -.7 + 1.08 * v / Math.sqrt(pips(me) + pips(op) + 10) : -.54 + 1.02 * v / 40;
    return 1 - 1 / (1 + Math.exp(-x));
  }
  /* Kolay rakip şansını daha kaba kestirir */
  const kestir = (me, op, level) => sans(me, op) + (Math.random() - .5) * (NOISE[level] ?? 0) / 75;
  const katTeklif = (me, op, level) => kestir(me, op, level) > .72;
  /* Çekilmek 1 kat, kabul edip kaybetmek 2 kat kaybettirir: dörtte bir şans kabul için yeter */
  const katKabul = (me, op, level) => 1 - kestir(op, me, level) > .24;
  /* Bütün pullar evde ve rakiple karşılaşma kalmadı: gerisi yalnızca toplamak */
  const toplama = (me, op) => me.every((n, p) => p < 7 || !n) && yaris(me, op);

  /* Seviyeler yalnızca hamle seçimini değiştirir; zarlar her seviyede aynı biçimde rastgeledir.
     Dağınıklık büyüdükçe rakip daha sık zayıf hamle seçer. */
  const NOISE = { kolay: 30, orta: 12, zor: 0 };

  function choose(me, op, dice, level) {
    const all = plays(me, op, dice);
    if (!all[0].moves.length) return [];
    const list = all.map(s => ({ s, v: value(s.me, s.op) + Math.random() * (NOISE[level] ?? 0) })).sort((a, b) => b.v - a.v);
    if (NOISE[level] || list.length === 1 || list[0].s.me[0] === 15) return list[0].s.moves;
    /* Zor: en iyi birkaç hamle için rakibin bütün zarlarına bakılır */
    let best = null, top = -Infinity;
    for (const { s } of list.slice(0, 4)) {
      let sum = 0;
      for (const [d, w] of ROLLS) {
        let m = -Infinity;
        for (const r of plays(s.op, s.me, d)) m = Math.max(m, value(r.me, r.op));
        sum -= m * w;
      }
      if (sum > top) { top = sum; best = s; }
    }
    return best.moves;
  }
  return { start, pips, canMove, apply, plays, steps, choose, sans, katTeklif, katKabul, toplama };
})();
