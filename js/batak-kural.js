/* Batak kuralları ve bilgisayar oyuncular. Ekranla ilgisi yoktur.
   Kart: 0-51, seri = c/13, güç = c%13 (0 ikili, 12 as). Oyuncu 0 sensin, sıra 0-1-2-3 döner. */
const BatakKural = (() => {
  const suit = c => Math.floor(c / 13), rank = c => c % 13;
  const shuffle = a => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  const match = mode => deal({ mode, no: 0, dealer: Math.floor(Math.random() * 4), total: [0, 0, 0, 0] });

  /* Dağıtım bilerek oyuncudan yanadır: üç dağıtımın en güçlü eli oyuncuya (ilk n kart) gelir */
  function hileliDeste(n) {
    let top = -1, res;
    for (let k = 0; k < 3; k++) {
      const d = shuffle([...Array(52).keys()]);
      for (let p = 0; p < 4; p++) {
        const el = d.slice(p * n, p * n + n), v = bestTrump(el)[0];
        if (v > top) { top = v; res = [...el, ...d.slice(0, p * n), ...d.slice(p * n + n)]; }
      }
    }
    return res;
  }

  function deal(old) {
    const n = old.mode === 'gom' ? 12 : 13, d = hileliDeste(n);
    const dealer = old.no ? (old.dealer + 1) % 4 : old.dealer;
    return {
      mode: old.mode, no: old.no + 1, dealer, total: old.total, size: n,
      hands: [0, 1, 2, 3].map(p => d.slice(p * n, p * n + n)), talon: d.slice(4 * n), buried: [],
      bid: 0, by: -1, said: [null, null, null, null], turn: (dealer + 1) % 4, phase: 'bid',
      trump: -1, broken: false, trick: [], won: [0, 0, 0, 0], played: [], voids: [0, 1, 2, 3].map(() => [false, false, false, false]), gain: null
    };
  }

  /* n = 0 pas demektir */
  function bid(S, n) {
    S.said[S.turn] = n;
    if (n) { S.bid = n; S.by = S.turn; }
    const alive = [0, 1, 2, 3].filter(p => S.said[p] !== 0);
    if (!alive.length) { S.bid = 4; S.by = S.dealer; }
    if (!alive.length || S.bid === S.size || (alive.length === 1 && S.by === alive[0])) {
      S.turn = S.by; S.phase = 'trump';
      if (S.talon.length) { S.hands[S.by].push(...S.talon); S.talon = []; }
      return;
    }
    do S.turn = (S.turn + 1) % 4; while (S.said[S.turn] === 0);
  }

  function trump(S, s, bury = []) {
    S.trump = s; S.buried = bury;
    S.hands[S.by] = S.hands[S.by].filter(c => !bury.includes(c));
    S.phase = 'play';
  }

  const beats = (a, b, t) => suit(a) === suit(b) ? a > b : suit(a) === t;
  const best = (trick, t) => trick.reduce((x, y) => beats(y.c, x.c, t) ? y : x);

  /* Renge uy, yükselt; renk yoksa koz at, kozu da yükselt; koz çıkmadan koz oynanmaz */
  function legal(hand, trick, t, broken) {
    if (!trick.length) {
      const side = hand.filter(c => suit(c) !== t);
      return broken || !side.length ? hand : side;
    }
    const top = best(trick, t).c, led = suit(trick[0].c);
    const same = hand.filter(c => suit(c) === led);
    const list = same.length ? same : hand.filter(c => suit(c) === t);
    if (!list.length) return hand;
    const up = list.filter(c => beats(c, top, t));
    return up.length ? up : list;
  }

  function put(S, c) {
    const p = S.turn;
    if (S.trick.length && suit(c) !== suit(S.trick[0].c)) {
      S.voids[p][suit(S.trick[0].c)] = true;
      if (suit(c) !== S.trump) S.voids[p][S.trump] = true;
    }
    S.hands[p] = S.hands[p].filter(x => x !== c);
    S.trick.push({ p, c }); S.played.push(c);
    if (suit(c) === S.trump) S.broken = true;
    if (S.trick.length === 4) { S.turn = best(S.trick, S.trump).p; S.phase = 'show'; }
    else S.turn = (p + 1) % 4;
  }

  const points = (won, by, n) => won.map((w, p) => p === by ? (w >= n ? w : -n) : w || -n);

  /* Masadaki dört kartı kazanan toplar */
  function collect(S) {
    S.won[S.turn]++; S.trick = [];
    if (S.hands[S.turn].length) { S.phase = 'play'; return; }
    S.phase = 'end';
    S.gain = points(S.won, S.by, S.bid);
    S.total = S.total.map((x, p) => x + S.gain[p]);
  }

  /* Elin bu kozla alacağı tahmini el sayısı */
  function strength(hand, t) {
    const by = [[], [], [], []];
    for (const c of hand) by[suit(c)].push(rank(c));
    const T = by[t], n = T.length;
    let v = 0;
    if (T.includes(12)) v += 1;
    if (T.includes(11)) v += n > 1 ? .9 : .4;
    if (T.includes(10)) v += n > 2 ? .7 : .2;
    v += Math.max(0, n - 3) * .85;
    let ruff = 0;
    for (let s = 0; s < 4; s++) {
      if (s === t) continue;
      const a = by[s];
      if (a.includes(12)) v += .9;
      if (a.includes(11)) v += a.includes(12) ? .75 : a.length > 1 ? .55 : .2;
      if (a.includes(10)) v += a.length > 2 ? .3 : 0;
      ruff += a.length === 0 ? 1 : a.length === 1 ? .5 : 0;
    }
    return v + Math.min(ruff, Math.max(0, n - 2) * .6);
  }
  const bestTrump = hand => [0, 1, 2, 3].map(s => [strength(hand, s), s]).sort((a, b) => b[0] - a[0])[0];

  function aiBid(S) {
    const limit = Math.floor(bestTrump(S.hands[S.turn])[0] + (S.mode === 'gom' ? 3.200 : 1.200));
    const next = Math.max(5, S.bid + 1);
    return next <= Math.min(limit, S.size) ? next : 0;
  }
  function aiTrump(S) {
    const h = S.hands[S.by], out = h.length - S.size;
    if (!out) return [bestTrump(h)[1], []];
    let top = -1, res = null;
    for (let t = 0; t < 4; t++) {
      const side = h.filter(c => suit(c) !== t);
      const pool = (side.length >= out ? side : h).filter(c => rank(c) < 12 || side.length < out + 2);
      const from = pool.length >= out ? pool : h;
      const go = (i, pick) => {
        if (pick.length === out) {
          const v = strength(h.filter(c => !pick.includes(c)), t);
          if (v > top) { top = v; res = [t, pick]; }
          return;
        }
        for (let k = i; k <= from.length - out + pick.length; k++) go(k + 1, [...pick, from[k]]);
      };
      go(0, []);
    }
    return res;
  }

  /* Denemelerde kullanılan hızlı oyun */
  function quick(list, trick, t) {
    const cost = c => rank(c) + (suit(c) === t ? 20 : 0), low = a => a.reduce((x, y) => cost(y) < cost(x) ? y : x);
    if (!trick.length) {
      const ace = list.filter(c => rank(c) === 12);
      if (ace.length) return ace[0];
      return Math.random() < .5 ? list[Math.floor(Math.random() * list.length)] : low(list);
    }
    const top = best(trick, t).c, win = list.filter(c => beats(c, top, t));
    if (!win.length) return low(list);
    if (trick.length === 3 || suit(win[0]) === t) return low(win);
    return win.reduce((x, y) => rank(y) > rank(x) ? y : x);
  }

  /* Görünmeyen kartları, bilinenlere aykırı olmayacak biçimde rastgele dağıtır.
     Rakiplerin gerçek kartlarına bakmaz, yalnızca kaç kartları kaldığını kullanır. */
  function guess(S, p) {
    const known = new Set([...S.hands[p], ...S.played, ...(S.by === p ? S.buried : [])]);
    const cards = [...Array(52).keys()].filter(c => !known.has(c));
    const hidden = S.by === p ? 0 : S.buried.length;
    for (let tries = 0; tries < 25; tries++) {
      const strict = tries < 24;
      const hands = [[], [], [], [], []], room = S.hands.map((h, q) => q === p ? 0 : h.length);
      room.push(hidden);
      const fits = c => [0, 1, 2, 3, 4].filter(q => room[q] > hands[q].length && (!strict || q === 4 || !S.voids[q][suit(c)]));
      const order = shuffle(cards.slice()).map(c => [c, fits(c).length]).sort((a, b) => a[1] - b[1]);
      let ok = true;
      for (const [c] of order) {
        const f = fits(c);
        if (!f.length) { ok = false; break; }
        const sum = f.reduce((s, q) => s + room[q] - hands[q].length, 0);
        let r = Math.random() * sum;
        hands[f.find(q => (r -= room[q] - hands[q].length) < 0) ?? f[0]].push(c);
      }
      if (ok) { hands[p] = S.hands[p].slice(); return hands.slice(0, 4); }
    }
  }

  function aiCard(S, samples = 40) {
    const p = S.turn, list = legal(S.hands[p], S.trick, S.trump, S.broken);
    if (list.length === 1) return list[0];
    const sum = list.map(() => 0);
    for (let k = 0; k < samples; k++) {
      const deck = guess(S, p);
      list.forEach((first, i) => {
        const hands = deck.map(h => h.slice()), won = S.won.slice();
        let trick = S.trick.slice(), turn = p, broken = S.broken, card = first;
        for (;;) {
          const h = hands[turn];
          h.splice(h.indexOf(card), 1);
          trick.push({ p: turn, c: card });
          if (suit(card) === S.trump) broken = true;
          turn = (turn + 1) % 4;
          if (trick.length === 4) { turn = best(trick, S.trump).p; won[turn]++; trick = []; }
          if (!hands[turn].length) break;
          card = quick(legal(hands[turn], trick, S.trump, broken), trick, S.trump);
        }
        const g = points(won, S.by, S.bid);
        sum[i] += g[p] - (g.reduce((a, b) => a + b, 0) - g[p]) / 6;
      });
    }
    return list[sum.indexOf(Math.max(...sum))];
  }
  return { suit, rank, match, deal, bid, trump, legal, put, collect, best, aiBid, aiTrump, aiCard };
})();
