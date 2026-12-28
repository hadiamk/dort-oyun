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

test('Soliter: hamleler kurala uyar, kart kaybolmaz, bazı oyunlar biter', () => {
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
  assert.ok(galip > 5, `yalnızca ${galip} oyun bitti`);
  console.log(`soliter: ipucunu izleyen ${galip}/150 oyunu bitirdi`);
});

test('Soliter: yanlış hamle reddedilir', () => {
  const K = yukle(['js/ortak.js', 'js/soliter-kural.js'], 'SoliterKural');
  /* maça as 12, kupa as 25, maça papaz 11, kupa kız 23, sinek kız 36 */
  const S = { cek: 1, d: [], a: [25], h: [[], [], [], []], s: [[11], [23], [36], [], [], [], []].map(k => ({ k, kapali: 0 })), hamle: 0 };
  assert.ok(!K.tasi(S, 's2', 0, 's0'), 'aynı renk'); assert.ok(!K.tasi(S, 's1', 0, 's3'), 'boş sütuna kız'); assert.ok(!K.tasi(S, 'a', 0, 'h0'), 'yanlış hane');
  assert.equal(S.hamle, 0);
  assert.ok(K.tasi(S, 's1', 0, 's0')); assert.ok(K.tasi(S, 's0', 0, 's4')); assert.equal(S.s[4].k.join(), '11,23'); assert.ok(K.tasi(S, 'a', 0, 'h1'));
});
