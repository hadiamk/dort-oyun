/* Oyunların kuralları: tasarım değişirken bozulmadıklarını gösterir. */
const test = require('node:test'), assert = require('node:assert/strict');
const { yukle } = require('./yukle');
const topla = a => a.reduce((x, y) => x + y, 0);

test('Tavla: iki bilgisayar oyunu bitirir, pul sayısı değişmez', () => {
  const K = yukle(['js/tavla-kural.js'], 'TavlaKural');
  let me = K.start(), op = K.start(), tur = 0;
  const zar = () => 1 + Math.floor(Math.random() * 6);
  while (me[0] < 15 && op[0] < 15) {
    assert.ok(++tur < 2000, 'oyun bitmedi');
    const a = zar(), b = zar();
    for (const [f, d] of K.choose(me, op, a === b ? [a, a, a, a] : [a, b], 'kolay')) {
      assert.ok(K.canMove(me, op, f, d));
      [me, op] = K.apply(me, op, f, d);
    }
    assert.equal(topla(me), 15); assert.equal(topla(op), 15);
    [me, op] = [op, me];
  }
});

for (const mod of ['ihale', 'gom']) test(`Batak (${mod}): 5 el kurallara uygun biter`, () => {
  const K = yukle(['js/batak-kural.js'], 'BatakKural');
  let S = K.match(mod);
  for (let el = 1; ; el++) {
    while (S.phase !== 'end') {
      if (S.phase === 'bid') K.bid(S, K.aiBid(S));
      else if (S.phase === 'trump') K.trump(S, ...K.aiTrump(S));
      else if (S.phase === 'show') K.collect(S);
      else {
        const c = K.aiCard(S, 3);
        assert.ok(K.legal(S.hands[S.turn], S.trick, S.trump, S.broken).includes(c));
        K.put(S, c);
      }
    }
    assert.equal(topla(S.won), S.size);
    if (el === 5) break;
    S = K.deal(S);
  }
});

test('Blackjack: sayım, ödeme ve bölme', () => {
  const K = yukle(['js/ortak.js', 'js/blackjack-kural.js'], 'BlackjackKural');
  assert.equal(K.total([12, 11]).n, 21);
  assert.equal(K.total([12, 11, 10]).n, 21);
  assert.equal(K.total([12, 25]).n, 12);
  const el = (oyuncu, kasa) => { const S = { ...K.fresh(), bet: 100, hands: [{ c: oyuncu, bet: 100, aces: false }], dealer: kasa }; return K.settle(S); };
  assert.equal(el([12, 11], [8, 7]), 250);
  assert.equal(el([8, 9], [8, 7]), 200);
  assert.equal(el([8, 9], [10, 11]), 100);
  assert.equal(el([8, 9, 3], [8, 7]), 0);
});

test("Texas Hold'em: turnuva boyunca toplam fiş 5.000 kalır", () => {
  const K = yukle(['js/ortak.js', 'js/kutuphane/pokersolver.js', 'js/holdem-kural.js'], 'HoldemKural');
  let S = K.match();
  for (let el = 0; el < 40 && S.chips.filter(Boolean).length > 1; el++) {
    if (el) S = K.deal(S);
    let adim = 0;
    while (S.phase !== 'end') {
      assert.ok(++adim < 500, 'el bitmedi');
      if (S.phase === 'street') K.street(S);
      else { const r = Math.random(); K.act(S, r < .15 ? 'fold' : r < .3 ? 'raise' : 'call', K.options(S).min); }
    }
    assert.equal(topla(S.chips), 5000);
  }
});

test('Kılıç: seçilen kart çıkınca el biter, ödeme bire birdir', () => {
  const K = yukle(['js/ortak.js', 'js/kilic-kural.js'], 'KilicKural');
  for (let i = 0; i < 200; i++) {
    const S = { ...K.fresh(), pick: i % 13, bet: 50 };
    K.start(S);
    let geri = 0;
    while (S.phase === 'open') geri = K.open(S);
    assert.equal(geri, S.won ? 100 : 0);
    assert.equal(S.sides[S.won ? 1 : 0].at(-1) % 13, i % 13);
  }
});

test('Barbut: kazanan, kaybeden ve boş zarlar', () => {
  const K = yukle(['js/barbut-kural.js'], 'BarbutKural');
  for (const [a, b] of [[3, 3], [5, 5], [6, 6], [5, 6]]) assert.equal(K.judge(a, b), 1);
  for (const [a, b] of [[1, 1], [2, 2], [4, 4], [1, 2]]) assert.equal(K.judge(a, b), -1);
  assert.equal(K.judge(3, 4), 0);
  const S = { ...K.fresh(), bet: 50 };
  K.start(S);
  assert.equal(K.roll(S, 6, 6), 100);
});

test('Sudoku: üretilen bulmaca mantıkla çözülür', () => {
  const K = yukle(['js/ortak.js', 'js/kutuphane/sudoku.js', 'js/sudoku-kural.js'], 'SudokuKural');
  for (const seviye of ['kolay', 'orta']) {
    const { g, sol } = K.make(seviye);
    assert.equal(K.grade(g).g.join(''), sol.join(''));
  }
});

test('Mayın Tarlası: tahta tahminsiz çözülür, ilk dokunuş güvenlidir', () => {
  const K = yukle(['js/mayin.js'], 'MayinTahta');
  for (const [w, h, n] of [[9, 9, 10], [10, 15, 24]]) {
    const mayin = K.make(w, h, n, 40), yan = K.around(w, h);
    assert.equal(mayin.filter(Boolean).length, n);
    assert.ok(![40, ...yan[40]].some(i => mayin[i]));
    assert.ok(K.solvable(yan, K.count(yan, mayin), n, 40));
  }
});

for (const kat of [false, true]) test(`101 Okey (${kat ? 'katlamalı' : 'katlamasız'}): 5 el kurallara uygun biter`, () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural');
  let S = K.match(kat);
  const hepsi = () => [...S.hands.flat(), ...S.stock, S.ind, ...S.disc.flat(), ...S.melds.flatMap(m => m.ids)];
  for (let el = 1; ; el++) {
    assert.equal(S.hands.map(h => h.length).sort().join(), '21,21,21,22');
    for (let tur = 0; S.phase !== 'end'; tur++) {
      assert.ok(tur < 300, 'el bitmedi');
      for (const s of K.ai(S)) {
        assert.equal(new Set(hepsi()).size, 106); assert.equal(hepsi().length, 106);
        if (s.a === 'open') assert.ok(s.o.kind === 's' ? s.o.sum >= 101 : s.o.sum >= 5);
      }
    }
    if (el === 5) break;
    S = K.deal(S);
  }
});

test('101 Okey: el dört oyuncuya eşit şansla dağıtılır', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), okey = [0, 0, 0, 0];
  for (let i = 0; i < 8000; i++) {
    const S = K.match(false);
    S.hands.forEach((h, p) => { for (const t of h) if (K.face(t, S.ok) === null) okey[p]++; });
  }
  /* 2 okey, 105 taş, elde ortalama 21,25 taş: kişi başı yaklaşık 3.238 */
  for (const n of okey) assert.ok(Math.abs(n - 8000 * 2 * 21.25 / 105) < 280, okey.join());
});

test('Soliter: hamleler kurala uyar, kart kaybolmaz, birer de üçer de her dağıtım biter', () => {
  const K = yukle(['js/ortak.js', 'js/soliter-kural.js'], 'SoliterKural');
  let galip = 0;
  for (let oyun = 0; oyun < 150; oyun++) {
    const S = K.dagit(oyun % 3 ? 1 : 3);
    assert.equal(S.d.length, 24);
    for (let n = 0; n < 600 && !K.bitti(S); n++) {
      const h = K.toplanir(S) ? null : K.ipucu(S);
      if (K.toplanir(S)) assert.ok(K.topla(S)); else if (!h) break; else assert.ok(h.ac ? K.ac(S) : K.tasi(S, h.bas, h.i, h.son));
      assert.equal(new Set([...S.d, ...S.a, ...S.h.flat(), ...S.s.flatMap(t => t.k)]).size, 52);
      for (const t of S.s) {
        assert.ok(!t.k.length || t.kapali < t.k.length);
        for (let i = t.kapali + 1; i < t.k.length; i++) assert.ok(K.say(t.k[i - 1]) === K.say(t.k[i]) + 1 && K.renk(t.k[i - 1]) !== K.renk(t.k[i]));
      }
    }
    if (K.bitti(S)) galip++;
  }
  assert.equal(galip, 150, 'dağıtılan her oyunun çözümü olmalı');
});

test('Soliter: yanlış hamle reddedilir', () => {
  const K = yukle(['js/ortak.js', 'js/soliter-kural.js'], 'SoliterKural');
  /* maça as 12, kupa as 25, maça papaz 11, kupa kız 23, sinek kız 36 */
  const S = { cek: 1, d: [], a: [25], h: [[], [], [], []], s: [[11], [23], [36], [], [], [], []].map(k => ({ k, kapali: 0 })), hamle: 0 };
  assert.ok(!K.tasi(S, 's2', 0, 's0'), 'aynı renk'); assert.ok(!K.tasi(S, 's1', 0, 's3'), 'boş sütuna kız'); assert.ok(!K.tasi(S, 'a', 0, 'h0'), 'yanlış hane');
  assert.equal(S.hamle, 0);
  assert.ok(K.tasi(S, 's1', 0, 's0')); assert.ok(K.tasi(S, 's0', 0, 's4')); assert.equal(S.s[4].k.join(), '11,23'); assert.ok(K.tasi(S, 'a', 0, 'h1'));
});

test('Spider: hamleler kurala uyar, kart kaybolmaz, tek seri çoğu kez biter', () => {
  const K = yukle(['js/ortak.js', 'js/spider-kural.js'], 'SpiderKural'), galip = {};
  for (const renk of [1, 2, 4]) for (let oyun = 0; oyun < 40; oyun++) {
    const S = K.dagit(renk);
    assert.equal(S.d.length, 50); assert.equal(new Set([...Array(104).keys()].map(c => Math.floor(K.yuz(S, c) / 13))).size, renk);
    for (let n = 0; n < 800 && !K.bitti(S); n++) {
      const h = K.ipucu(S);
      if (!h) break;
      assert.ok(h.ac ? K.ac(S) : K.tasi(S, h.bas, h.i, h.son));
      assert.equal(new Set([...S.d, ...S.b, ...S.s.flatMap(t => t.k)]).size, 104); assert.equal(S.b.length % 13, 0);
      for (const t of S.s) assert.ok(!t.k.length || t.kapali < t.k.length);
    }
    if (K.bitti(S)) galip[renk] = (galip[renk] ?? 0) + 1;
  }
  assert.ok(galip[1] > 5, JSON.stringify(galip));
  console.log('spider: ipucunu izleyen, 40 oyunda', JSON.stringify(galip));
});

test('Spider: karışık dizi taşınmaz, boş sütun varken deste açılmaz, tamam dizi kalkar', () => {
  const K = yukle(['js/ortak.js', 'js/spider-kural.js'], 'SpiderKural');
  const bos = () => ({ k: [], kapali: 0 }), S = { renk: 2, d: [...Array(10).keys()].map(i => 40 + i), b: [], hamle: 0, s: Array.from({ length: 10 }, bos) };
  /* maça papazdan ikiliye 11..0, as 12; kupa 5 = 16, maça 4 = 2 */
  S.s[0].k = [30, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]; S.s[0].kapali = 1; S.s[1].k = [12]; S.s[2].k = [16, 2 + 26];
  assert.ok(!K.ac(S)); assert.ok(!K.tasi(S, 's2', 0, 's5'), 'karışık dizi'); assert.ok(K.tasi(S, 's2', 1, 's5'));
  assert.ok(K.tasi(S, 's1', 0, 's0')); assert.equal(S.b.length, 13); assert.equal(S.s[0].k.join(), '30'); assert.equal(S.s[0].kapali, 0);
});

test('Tavla: iki kat kararı ve toplama anı', () => {
  const K = yukle(['js/tavla-kural.js'], 'TavlaKural'), dizi = o => { const a = Array(26).fill(0); for (const [p, n] of Object.entries(o)) a[p] = n; return a; };
  const bas = K.start(); assert.ok(K.sans(bas, bas) > .45 && K.sans(bas, bas) < .65); assert.ok(!K.katTeklif(bas, bas, 'zor')); assert.ok(K.katKabul(bas, bas, 'zor'));
  const iyi = dizi({ 0: 11, 1: 4 }), kotu = dizi({ 6: 9, 5: 6 });
  assert.ok(K.katTeklif(iyi, kotu, 'zor')); assert.ok(!K.katKabul(kotu, iyi, 'zor')); assert.ok(!K.katTeklif(kotu, iyi, 'zor'));
  assert.ok(K.toplama(iyi, kotu)); assert.ok(!K.toplama(bas, bas));
  assert.ok(!K.toplama(dizi({ 6: 15 }), dizi({ 25: 1, 1: 14 })), 'kırık pul varken karşılaşma sürer');
});

test('101 Okey: elle dizilen perde okey sayılır ve o dizi açılır', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), ok = { c: 0, n: 5 }, t = (c, n, k = 0) => (c * 13 + n - 1) * 2 + k, o = t(0, 5), _ = null;
  const toplam = r => K.dizili(r, ok).sum;
  assert.equal(toplam([t(1, 12), t(1, 13), o]), 36); assert.equal(toplam([o, t(1, 12), t(1, 13)]), 36); assert.equal(toplam([t(1, 10), o, t(1, 12)]), 33);
  assert.equal(toplam([t(1, 13), t(2, 13), o]), 39); assert.equal(toplam([t(1, 13), o, o + 1]), 39); assert.equal(toplam([t(1, 12), t(1, 11), o]), 33);
  assert.equal(toplam([t(1, 12), t(1, 13), _, o]), 0); assert.equal(toplam([t(1, 4), t(2, 4), t(1, 4, 1)]), 0); assert.equal(toplam([t(0, 4), 104, t(0, 6)]), 15);
  assert.equal(toplam([t(1, 1), t(2, 1), t(3, 1), t(2, 7), t(2, 8), t(2, 9)]), 27);
  for (let i = 0; i < 200; i++) { const S = K.match(false), r = K.solve(S.hands[0], S.ok); assert.equal(K.dizili(r.melds.flatMap(m => [...m.ids, _]), S.ok).sum, r.sum); }
  /* 36 + 39 + 30: kendi dizdiğiyle açar */
  const S = K.match(false), elle = [[t(1, 12), t(1, 13), o], [t(1, 13, 1), t(2, 13), t(3, 13)], [t(2, 9), t(2, 10), t(2, 11)]], fazla = [t(3, 1), t(0, 2), t(1, 7)];
  Object.assign(S, { ok, turn: 0, phase: 'play', must: null }); S.hands[0] = [...elle.flat(), ...fazla];
  const e = K.offer(S, 0, 's', K.dizili(elle.flatMap(m => [...m, _]), ok).melds);
  assert.equal(e.sum, 105); assert.ok(e.melds.some(m => m.ids.includes(o)));
});
