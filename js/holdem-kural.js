/* Texas Hold'em kuralları ve bilgisayar oyuncular. Kazanan eli hazır kütüphane bulur
   (js/kutuphane/pokersolver.js). Oyuncu 0 sensin, sıra 0-1-2-3-4 döner. */
const HoldemKural = (() => {
  const N = 5, ALL = [0, 1, 2, 3, 4], START = 1000, EVERY = 8;
  const BLINDS = [20, 40, 60, 100, 200, 300, 400, 600, 1000, 2000];

  const match = () => deal({ no: 0, chips: Array(N).fill(START), dealer: Ortak.rnd(N) });

  /* Dağıtım bilerek oyuncudan yanadır: el sonuna kadar giderse en iyi el onundur.
     Birkaç dağıtımdan, oyuncunun ilk iki kartı en güçlü olanı seçilir. */
  function hileliDagit(out) {
    let top = -1, res;
    for (let k = 0; k < 4; k++) {
      const deck = Ortak.shuffle([...Array(52).keys()]), cards = out.map(o => o ? [] : [deck.pop(), deck.pop()]);
      const board = deck.slice(-5), son = cards.map(c => c.length ? rate([...c, ...board]) : -1), p = son.indexOf(Math.max(...son));
      if (!out[0]) [cards[0], cards[p]] = [cards[p], cards[0]];
      const [a, b] = out[0] ? [0, 0] : cards[0], x = a % 13, y = b % 13;
      const v = x + y + (x === y ? 20 : 0) + (Math.floor(a / 13) === Math.floor(b / 13) ? 3 : 0);
      if (v > top) { top = v; res = { deck, cards }; }
    }
    return res;
  }

  function deal(old) {
    const chips = old.chips.slice(), out = chips.map(c => c === 0), { deck, cards } = hileliDagit(out);
    const S = {
      no: old.no + 1, chips, out, deck, board: [], cards,
      bb: BLINDS[Math.min(BLINDS.length - 1, Math.floor(old.no / EVERY))], dealer: old.dealer,
      folded: out.slice(), bet: Array(N).fill(0), put: Array(N).fill(0), acted: Array(N).fill(false), say: Array(N).fill(''),
      cur: 0, minR: 0, raises: 0, stage: 0, phase: 'act', turn: 0, end: null
    };
    if (old.no) S.dealer = after(S, S.dealer);
    else while (S.out[S.dealer]) S.dealer = (S.dealer + 1) % N;
    /* İki kişi kalınca dağıtan küçük kördür */
    const sb = out.filter(o => !o).length === 2 ? S.dealer : after(S, S.dealer), bb = after(S, sb);
    pay(S, sb, S.bb / 2); S.say[sb] = 'Küçük kör';
    pay(S, bb, S.bb); S.say[bb] = 'Büyük kör';
    S.cur = S.bb; S.minR = S.bb; S.turn = bb;
    advance(S);
    return S;
  }
  const after = (S, p) => { do p = (p + 1) % N; while (S.out[p]); return p; };
  const pay = (S, p, n) => { n = Math.min(n, S.chips[p]); S.chips[p] -= n; S.bet[p] += n; S.put[p] += n; };
  const pot = S => S.put.reduce((a, b) => a + b, 0);
  const inHand = S => ALL.filter(p => !S.folded[p]);

  /* Artırma sınırları; daha önce oynamış oyuncuya eksik artırma yeniden artırma hakkı vermez */
  function options(S) {
    const p = S.turn, call = Math.min(S.cur - S.bet[p], S.chips[p]), all = S.bet[p] + S.chips[p];
    const others = inHand(S).some(q => q !== p && S.chips[q] > 0);
    return { call, max: all, min: Math.min(all, S.cur + S.minR), raise: !S.acted[p] && all > S.cur && others };
  }

  /* to: bu turda ortaya konacak toplam */
  function act(S, what, to = 0) {
    const p = S.turn, o = options(S);
    if (what === 'fold') { S.folded[p] = true; S.say[p] = 'Pas'; }
    else if (what === 'raise' && o.raise) {
      to = Math.max(o.min, Math.min(o.max, Math.round(to)));
      const up = to - S.cur, first = S.cur === 0;
      pay(S, p, to - S.bet[p]);
      if (up >= S.minR) { S.minR = up; S.acted.fill(false); S.raises++; }
      S.cur = to;
      S.say[p] = S.chips[p] ? `${first ? 'Bahis' : 'Artırdı'}: ${to}` : `Rest: ${to}`;
    } else { pay(S, p, o.call); S.say[p] = !o.call ? 'Geçti' : S.chips[p] ? 'Gördü' : 'Rest'; }
    S.acted[p] = true;
    advance(S);
  }

  function advance(S) {
    const left = inHand(S);
    if (left.length === 1) return finish(S);
    const can = left.filter(p => S.chips[p] > 0);
    for (let k = 1; k <= N; k++) {
      const p = (S.turn + k) % N;
      if (!can.includes(p) || (S.acted[p] && S.bet[p] >= S.cur)) continue;
      if (can.length === 1 && S.bet[p] >= S.cur) continue;
      S.turn = p; S.phase = 'act';
      return;
    }
    S.phase = 'street';
  }

  /* Sıradaki ortak kartları açar; hepsi açıksa eller karşılaştırılır */
  function street(S) {
    if (S.stage === 3) return finish(S);
    S.stage++;
    for (let i = S.stage === 1 ? 3 : 1; i; i--) S.board.push(S.deck.pop());
    S.bet.fill(0); S.acted.fill(false); S.cur = 0; S.minR = S.bb; S.raises = 0;
    for (const p of ALL) if (!S.folded[p]) S.say[p] = S.chips[p] ? '' : 'Rest';
    S.turn = S.dealer;
    advance(S);
  }

  /* Ana pot ile yan potlar */
  function pots(S) {
    const list = [];
    let low = 0;
    for (const top of [...new Set(S.put)].filter(Boolean).sort((a, b) => a - b)) {
      const sum = S.put.reduce((a, x) => a + Math.max(0, Math.min(x, top) - low), 0), who = inHand(S).filter(p => S.put[p] >= top);
      const last = list.at(-1);
      if (last && (!who.length || who.join() === last.who.join())) last.sum += sum;
      else list.push({ sum, who });
      low = top;
    }
    return list;
  }
  const NAME = { 'Royal Flush': 'Floş royal', 'Straight Flush': 'Sıralı floş', 'Four of a Kind': 'Kare', 'Full House': 'Ful', 'Flush': 'Floş', 'Straight': 'Kent', 'Three of a Kind': 'Üçlü', 'Two Pair': 'Döper', 'Pair': 'Per', 'High Card': 'Yüksek kart' };
  const code = c => '23456789TJQKA'[c % 13] + 'shcd'[Math.floor(c / 13)];
  const solve = cards => Hand.solve(cards.map(code));
  const title = cards => { const h = solve(cards); return NAME[h.descr === 'Royal Flush' ? h.descr : h.name]; };

  function finish(S) {
    const left = inHand(S), show = left.length > 1, gain = Array(N).fill(0), hands = {};
    if (show) for (const p of left) hands[p] = solve([...S.cards[p], ...S.board]);
    const best = new Set();
    pots(S).forEach((x, i) => {
      const top = show ? Hand.winners(x.who.map(p => hands[p])) : null, win = show ? x.who.filter(p => top.includes(hands[p])) : left;
      /* Bölünemeyen fiş, dağıtanın solundan başlayarak verilir */
      const order = ALL.map(k => (S.dealer + 1 + k) % N).filter(p => win.includes(p));
      order.forEach((p, k) => { gain[p] += Math.floor(x.sum / win.length) + (k < x.sum % win.length ? 1 : 0); });
      if (i === 0 || x.who.length > 1) win.forEach(p => best.add(p));
    });
    S.chips = S.chips.map((c, p) => c + gain[p]);
    S.phase = 'end';
    S.end = { show, gain, win: [...best], name: S.cards.map((c, p) => show && hands[p] ? title([...c, ...S.board]) : '') };
  }

  /* Denemeler için hızlı el puanı (7 kart); büyük olan kazanır */
  const cnt = new Uint8Array(13), sm = new Uint16Array(4), sc = new Uint8Array(4);
  const run = m => { for (let h = 12; h > 3; h--) if ((m >> h - 4 & 31) === 31) return h; return (m & 4111) === 4111 ? 3 : -1; };
  function rate(cards) {
    cnt.fill(0); sm.fill(0); sc.fill(0);
    let all = 0;
    for (const c of cards) { const r = c % 13, s = (c - r) / 13; cnt[r]++; sm[s] |= 1 << r; sc[s]++; all |= 1 << r; }
    const f = sc.findIndex(n => n > 4);
    if (f >= 0) { const h = run(sm[f]); if (h >= 0) return 8e6 + h; }
    let four = -1, t1 = -1, t2 = -1, p1 = -1, p2 = -1;
    for (let r = 12; r >= 0; r--) {
      if (cnt[r] === 4) four = r;
      else if (cnt[r] === 3) { if (t1 < 0) t1 = r; else if (t2 < 0) t2 = r; }
      else if (cnt[r] === 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; }
    }
    const top = (m, n) => { let v = 0; for (let r = 12; r >= 0 && n; r--) if (m & 1 << r) { v = v * 13 + r; n--; } return v; };
    if (four >= 0) return 7e6 + four * 13 + top(all & ~(1 << four), 1);
    const full = Math.max(t2, p1);
    if (t1 >= 0 && full >= 0) return 6e6 + t1 * 13 + full;
    if (f >= 0) return 5e6 + top(sm[f], 5);
    const st = run(all);
    if (st >= 0) return 4e6 + st;
    if (t1 >= 0) return 3e6 + t1 * 169 + top(all & ~(1 << t1), 2);
    if (p2 >= 0) return 2e6 + (p1 * 13 + p2) * 13 + top(all & ~(1 << p1) & ~(1 << p2), 1);
    if (p1 >= 0) return 1e6 + p1 * 2197 + top(all & ~(1 << p1), 3);
    return top(all, 5);
  }

  /* Kazanma payı: rakip elleri bilinmediği için rastgele dağıtılarak denenir */
  function equity(S, p, tries = 300) {
    const mine = S.cards[p], known = new Set([...mine, ...S.board]), rest = [...Array(52).keys()].filter(c => !known.has(c));
    const n = inHand(S).length - 1, need = 5 - S.board.length;
    let won = 0;
    for (let k = 0; k < tries; k++) {
      for (let i = 0; i < need + 2 * n; i++) { const j = i + Math.floor(Math.random() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const table = [...S.board, ...rest.slice(0, need)], me = rate([...mine, ...table]);
      let tie = 1, lost = false;
      for (let q = 0; q < n && !lost; q++) {
        const r = rate([rest[need + 2 * q], rest[need + 2 * q + 1], ...table]);
        if (r > me) lost = true; else if (r === me) tie++;
      }
      if (!lost) won += 1 / tie;
    }
    return won / tries;
  }

  /* sıkı: ne kadar iyi el bekler, atak: ne sıklıkta artırır, blöf: boş elle artırma olasılığı */
  const STYLE = [null, { tight: .06, push: .55, bluff: .04 }, { tight: -.03, push: .3, bluff: .05 }, { tight: .01, push: .7, bluff: .14 }, { tight: .02, push: .45, bluff: .08 }];
  function ai(S) {
    const p = S.turn, o = options(S), st = STYLE[p], n = inHand(S).length - 1, sum = pot(S);
    const e = equity(S, p) - (S.raises > 1 ? .05 : 0), fair = 1 / (n + 1), luck = Math.random();
    const size = () => {
      const to = S.stage ? S.cur + (sum + o.call) * (.45 + Math.random() * .4) : S.cur * (2 + Math.random()) + S.bet.filter(b => b >= S.bb).length * S.bb * .5;
      const r = Math.max(o.min, Math.round(to / 10) * 10);
      return r > o.max * .7 ? o.max : r;
    };
    const strong = e > fair * 1.500 + .06, great = e > Math.min(.85, fair * 2.200 + .12);
    if (!o.call) return o.raise && ((strong && luck < st.push + .2) || luck < st.bluff) ? ['raise', size()] : ['call'];
    const price = o.call / (sum + o.call);
    if (o.raise && great && (S.raises < 4 || e > .8) && luck < st.push + .25) return ['raise', size()];
    if (o.raise && strong && S.raises < 2 && luck < st.push * .5) return ['raise', size()];
    const risk = o.call / (o.call + S.chips[p]);
    if (e > price + st.tight + risk * .12) return ['call'];
    if (o.raise && S.raises < 2 && luck < st.bluff * .5 && risk < .2) return ['raise', size()];
    return ['fold'];
  }
  return { N, EVERY, match, deal, options, act, street, pots, pot, inHand, title, solve, rate, equity, ai };
})();
