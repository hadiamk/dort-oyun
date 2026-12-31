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

test('Blackjack: sayım, ödeme, sigorta, çekilme ve bölme', () => {
  const K = yukle(['js/ortak.js', 'js/blackjack-kural.js'], 'BlackjackKural');
  assert.equal(K.total([12, 11]).n, 21); assert.equal(K.total([12, 11, 10]).n, 21); assert.equal(K.total([12, 25]).n, 12);
  const kur = (c, dealer, ek = {}) => { const S = K.fresh(); S.seats = [{ here: true, hands: [{ c, bet: 100, aces: false }] }, ...[1, 2, 3].map(() => ({ here: false, hands: [] }))]; return Object.assign(S, { dealer, last: 100, phase: 'play' }, ek); };
  const el = (c, d, ek) => K.settle(kur(c, d, ek));
  assert.equal(el([12, 11], [8, 7]), 250); assert.equal(el([12, 11], [12, 10]), 100); assert.equal(el([8, 9], [8, 7]), 200); assert.equal(el([8, 9], [10, 11]), 100); assert.equal(el([8, 9, 3], [8, 7]), 0);
  /* Sigorta kasa blackjack yaparsa bahsi kurtarır; 21 yapmış üç kart blackjack'e kaybeder */
  assert.equal(el([8, 9], [12, 10], { ins: 50 }), 150); assert.equal(el([8, 9], [12, 6], { ins: 50 }), 200); assert.equal(el([5, 5, 5], [12, 10]), 0);
  let S = kur([8, 6], [8, 7]); K.act(S, 'fold'); assert.equal(K.step(S), 50); assert.equal(S.dealer.length, 2);
  /* Bölünen aslara tek kart gelir, 21 blackjack sayılmaz */
  S = kur([12, 25], [5, 8]); S.shoe = [9, 9, 10, 11]; assert.equal(K.act(S, 'split'), -100); assert.equal(S.phase, 'dealer'); assert.deepEqual([...S.seats[0].hands.map(h => h.c.length)], [2, 2]);
  assert.equal(K.step(S), 400);
  /* Kasa yumuşak 17'de durur */
  S = kur([8, 9], [12, 4]); S.phase = 'dealer'; assert.equal(K.step(S), 200);
});

test('Blackjack: masa boyunca kart ve fiş hesabı tutar, deste kesme kartında değişir', () => {
  const K = yukle(['js/ortak.js', 'js/blackjack-kural.js'], 'BlackjackKural');
  let girdi = 0, cikti = 0;
  for (const deste of K.DESTE) {
    const S = K.fresh(deste); let bank = 0, degisti = 0, onceki = S.shoe.length;
    for (let r = 0; r < 400; r++) {
      const dolu = [1, 2, 3].filter(p => S.seats[p].here).join(), azaldi = onceki <= K.kesme(deste);
      S.bet = 100; const once = bank; bank += K.deal(S);
      assert.equal(S.yeni, azaldi); degisti += S.yeni;
      const yeni = [1, 2, 3].filter(p => S.seats[p].here).join(); if (yeni.length > dolu.length) girdi++; if (dolu.split(',').some(p => p && !yeni.includes(p))) cikti++;
      const bas = [1, 2, 3].map(p => S.seats[p].chips);
      while (S.phase !== 'end') {
        if (K.bekler(S)) bank += K.step(S); else bank += S.phase === 'ins' ? K.insure(S, r % 2 === 0) : K.act(S, K.plan(S, 1e6));
        /* Aynı kart destede olduğundan fazla görünmez */
        const say = {}; for (const c of [...S.shoe, ...S.dealer, ...S.seats.flatMap(k => k.hands.flatMap(h => h.c))]) assert.ok((say[c] = (say[c] ?? 0) + 1) <= deste);
        bas.forEach((x, i) => assert.ok(!(S.seats[i + 1].chips < 0)));
      }
      assert.equal(bank - once, S.net); assert.ok(K.total(S.dealer).n >= 17 || S.dealer.length === 2);
      onceki = S.shoe.length;
    }
    assert.ok(degisti > 10);
  }
  assert.ok(girdi > 50 && cikti > 50);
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

test("Texas Hold'em: eli yapan beş kart ve ellerin açıldığı an", () => {
  const K = yukle(['js/ortak.js', 'js/kutuphane/pokersolver.js', 'js/holdem-kural.js'], 'HoldemKural'), sirala = a => [...a].sort((x, y) => x - y);
  /* As, 2, 3, 4, 5 kenti: as burada bir sayılır */
  assert.deepEqual(sirala(K.besli([12, 13, 1, 15, 3, 24, 50])), sirala([12, 13, 1, 15, 3]));
  /* Per ve en büyük üç kart */
  assert.deepEqual(sirala(K.besli([12, 25, 0, 14, 6, 34, 49])), sirala([12, 25, 6, 34, 49]));
  const S = K.match(); S.phase = 'street'; assert.ok(!K.acik(S));
  S.folded = [false, false, true, true, true]; S.chips = [0, 500, 900, 900, 900]; assert.ok(K.acik(S));
  S.folded[1] = true; assert.ok(!K.acik(S));
});

test('101: okeyli erkek per bütün sayılarda, renklerde ve sırada sayılır', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), tas = (c, n, x = 0) => (c * 13 + n - 1) * 2 + x;
  for (let on = 1; on < 14; on++) for (let s = 1; s < 14; s++) for (const cift of [1, 2]) for (let m = 1; m < 16; m++) {
    const renk = [0, 1, 2, 3].filter(c => m >> c & 1), okey = [tas(0, on), tas(0, on, 1)].slice(0, cift);
    if (renk.length + cift < 3 || renk.length + cift > 4 || (s === on && renk.includes(0))) continue;
    const g = renk.map(c => tas(c, s));
    for (let p = 0; p <= g.length; p++) {
      const rack = Array(30).fill(null); [...g.slice(0, p), ...okey, ...g.slice(p)].forEach((x, i) => { rack[3 + i] = x; });
      assert.ok(K.dizili(rack, { c: 0, n: on }).sum >= s * (g.length + cift), `okey ${on}, sayı ${s}`);
    }
  }
});

test('101: okey yer değiştirince yeni konduğu perin taşı olur, eski yerine dönmez', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), tas = (c, n, x = 0) => (c * 13 + n - 1) * 2 + x, ok = { c: 0, n: 1 }, O = tas(0, 1);
  let n = 0;
  /* Solda kırmızı bir seri, okey önce ona bağlı; sağda aynı sayıdan iki, üç ya da seri iki, üç, dört taş */
  for (let a = 2; a < 13; a++) for (let s = 2; s < 14; s++) for (const [tur, kac] of [['grp', 2], ['grp', 3], ['run', 2], ['run', 3], ['run', 4]]) for (const ara of [0, 1, 2]) for (const once of ['son', 'bas']) {
    if (tur === 'run' && s + kac > 14) continue;
    const g = Array.from({ length: kac }, (_, i) => tur === 'grp' ? tas(i + 1, s) : tas(1, s + i)), sol = once === 'son' ? [tas(0, a), tas(0, a + 1), O] : [O, tas(0, a), tas(0, a + 1)];
    const rack = Array(30).fill(null); [...sol, ...Array(ara).fill(null), ...g].forEach((x, i) => { rack[i] = x; });
    const bas = 3 + ara;
    /* Okey baştan sağdaki taşlarla aynı perdeyse taşınacak eski per yoktur */
    if (K.dizili(rack, ok).melds.find(m => m.ids.includes(O))?.ids.some(x => g.includes(x)) ?? true) continue;
    for (const [yer, to] of [['ön', bas], ['arka', bas + kac], ['ara', bas + 1], ...(ara ? [['ön boş', bas - 1]] : []), ['arka bir öte', bas + kac + 1]]) {
      if (Math.floor(to / 10) !== Math.floor((bas + kac) / 10)) continue;
      const y = K.yerlestir(rack, ok, O, to), m = K.dizili(y, ok).melds.find(m => m.ids.includes(O)), ad = `${a} ${s} ${tur} ${kac} ${ara} ${once} ${yer}`;
      assert.deepEqual([...y].filter(x => x !== null).sort(), rack.filter(x => x !== null).sort(), ad);
      assert.ok(m && m.ids.some(x => g.includes(x)) && !m.ids.some(x => x !== O && sol.includes(x)), ad);
      assert.equal(m.t, tur, ad); if (tur === 'grp') assert.equal(m.n, s); n++;
    }
  }
  assert.ok(n > 5000);
  /* Yerdeki seriye okey başa da sona da konur */
  for (const [basa, s] of [[true, 4], [false, 5]]) { const S = { ok, turn: 0, must: null, hands: [[O, 9]], melds: [{ t: 'run', c: 1, s: 5, ids: [tas(1, 5), tas(1, 6), tas(1, 7)] }] }; assert.ok(K.add(S, O, 0, basa)); assert.equal(S.melds[0].s, s); assert.equal(S.melds[0].ids.indexOf(O), basa ? 0 : 3); }
});

test('101: asıl taş konunca yerdeki okey ele gelir; seri açan çift indirir', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), tas = (c, n, x = 0) => (c * 13 + n - 1) * 2 + x, ok = { c: 0, n: 1 }, O = tas(0, 1), O2 = tas(0, 1, 1);
  const dene = (m, id, el = [id, 9]) => { const S = { ok, turn: 0, must: null, opened: ['s', null, null, null], hands: [el.slice()], melds: [m] }, r = K.add(S, id); return { r, S }; };
  /* Seride okeyin başta, ortada, sonda durduğu her yer */
  for (let s = 1; s < 12; s++) for (let k = 0; k < 3; k++) {
    const ids = [0, 1, 2].map(i => i === k ? O : tas(1, s + i)), { r, S } = dene({ t: 'run', c: 1, s, ids }, tas(1, s + k, 1));
    assert.equal(r.okey, O); assert.deepEqual([...S.hands[0]], [O, 9]); assert.equal(S.melds[0].ids[k], tas(1, s + k, 1)); assert.equal(S.melds[0].ids.length, 3);
    assert.ok(!dene({ t: 'run', c: 1, s, ids }, tas(2, s + k)).r); /* başka renk olmaz */
  }
  /* Dörtlüde eksik renkle alınır; üçlüde taş eklenir, okey kalır, sonra son renk okeyi alır */
  for (let n = 2; n < 14; n++) {
    const { r, S } = dene({ t: 'grp', n, ids: [tas(1, n), O, tas(2, n)] }, tas(3, n), [tas(3, n), tas(0, n), 9]);
    assert.equal(r, true); assert.ok(S.melds[0].ids.includes(O));
    assert.equal(K.add(S, tas(0, n)).okey, O); assert.deepEqual([...S.hands[0]].sort(), [O, 9].sort()); assert.ok(!S.melds[0].ids.includes(O));
    assert.ok(!dene({ t: 'grp', n, ids: [tas(1, n), O, O2, tas(2, n)] }, tas(3, n)).r); /* iki okeyle renk belli değil */
    assert.equal(dene({ t: 'pair', ids: [tas(1, n), O] }, tas(1, n, 1)).r.okey, O); assert.ok(!dene({ t: 'pair', ids: [tas(1, n), O] }, tas(2, n)).r);
  }
  assert.equal(dene({ t: 'run', c: 1, s: 5, ids: [tas(1, 5), O, tas(1, 7)] }, O2).S.melds[0].ids[1], O); /* okey okeyle değişmez, seriyi uzatır */
  const S = { ok, turn: 0, must: null, minS: 101, minP: 5, opened: ['s', null, null, null], hands: [[tas(1, 4), tas(1, 4, 1), tas(2, 9)]], melds: [] };
  assert.equal(K.offer(S, 0), null); S.opened[2] = 'p'; assert.equal(K.offer(S, 0).kind, 'p');
});

test('Barbut iki kişi: seri seçimi, tek zar, kazanan taraf, eşit şans, uzun masa', () => {
  const K = yukle(['js/ortak.js', 'js/barbut-kural.js'], 'BarbutKural');
  assert.equal(K.HEPSI.length, 21); assert.equal(Object.keys(K.AD).length, 21); assert.equal(K.sans(K.HEPSI), 36); assert.equal(K.AD[K.kod(5, 6)], 'Şeş beş');
  const S = K.fresh();
  for (const c of [66, 55, 33]) assert.ok(K.degistir(S, 0, c));
  assert.ok(!K.degistir(S, 0, 44), 'dördüncü eş zar'); assert.ok(!K.degistir(S, 0, 56), 'olmayan zar'); assert.ok(!K.hazir(S));
  assert.ok(K.degistir(S, 0, 65)); assert.ok(K.hazir(S)); assert.ok(!K.degistir(S, 0, 21), 'beşinci zar');
  assert.equal(new Set(S.sec.flat()).size, 8); assert.equal(K.sans(S.sec[0]), K.sans(S.sec[1]));
  assert.deepEqual([1, 2, 3].filter(p => S.seats[p].here), [S.kars]);
  /* Misafir kendi serisini kurar, benim zarımı alamaz. İkinci misafir gelince oyun klasik olur, gidince geri döner */
  const G = structuredClone(S); K.misafir(G, 2, true); assert.deepEqual([G.tip, G.who, G.kars, G.sec[1].length], ['iki', 0, 2, 0]); assert.deepEqual([1, 2, 3].filter(p => G.seats[p].here), [2]);
  assert.ok(!K.degistir(G, 2, 65)); assert.ok(K.degistir(G, 2, 64)); assert.ok(!K.degistir(G, 0, 64)); assert.ok(!K.degistir(G, 1, 63));
  K.misafir(G, 1, true); assert.equal(G.tip, 'klasik'); assert.ok(!K.degistir(G, 2, 63)); assert.ok(!K.tipSec(G, 'iki')); assert.equal([1, 2, 3].filter(p => G.seats[p].here).length, 3);
  K.misafir(G, 1, false); assert.deepEqual([G.tip, G.kars, [...G.sec[1]]], ['iki', 2, [64]]);
  /* El sürerken gelen ikinci misafir o eli bozmaz */
  for (const c of [63, 62, 61]) K.degistir(G, 2, c); G.bet = 10; K.start(G); K.misafir(G, 3, true); assert.equal(G.tip, 'iki'); while (G.phase === 'roll') K.roll(G, 1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)); assert.equal(G.seats[3].chips, 1000); K.hazirla(G); assert.equal(G.tip, 'klasik');
  /* Fişi biten misafirle el başlamaz */
  const F = structuredClone(S); K.misafir(F, 2, true, 0); for (const c of [44, 22, 11, 21]) K.degistir(F, 2, c); assert.ok(!K.hazir(F)); F.seats[2].chips = 100; assert.ok(K.hazir(F));
  /* Tek zar: eşitse yeniden, büyük atan başlar */
  const el = (tek, ...z) => { const T = structuredClone(S); T.sec[1] = [44, 22, 11, 21]; T.kars = 1; T.bet = 50; const l = tek.flat(); K.start(T, () => l.shift()); const ilk = T.sira; let g = 0; for (const [a, b] of z) g = K.roll(T, a, b); return [ilk, g, T.phase, T.net, T.sira]; };
  assert.deepEqual(el([[3, 3], [5, 2]]), [0, 0, 'roll', 0, 0]); assert.deepEqual(el([[2, 5]], [4, 3]), [1, 0, 'roll', 0, 0]);
  /* Kim atarsa atsın seri sahibi kazanır */
  for (const tek of [[[5, 2]], [[2, 5]]]) { assert.deepEqual(el(tek, [5, 6]).slice(1, 4), [100, 'end', 50]); assert.deepEqual(el(tek, [1, 2]).slice(1, 4), [0, 'end', -50]); assert.deepEqual(el(tek, [6, 4], [3, 3]).slice(1, 4), [100, 'end', 50]); }
  /* Uzun masa */
  let L = K.fresh(), bos = 0, kaz = 0; const n = 6000, Z = () => 1 + Math.floor(Math.random() * 6);
  for (const c of [66, 65, 43, 21]) K.degistir(L, 0, c);
  for (let i = 0; i < n; i++) {
    L.bet = 10; assert.ok(K.hazir(L)); assert.equal(new Set(L.sec.flat()).size, 8); assert.equal(K.sans(L.sec[0]), K.sans(L.sec[1])); assert.ok(L.seats[L.kars].here && L.seats[L.kars].bet >= 10);
    K.start(L); while (L.phase === 'roll') K.roll(L, Z(), Z());
    kaz += L.won; for (const p of [1, 2, 3]) { assert.ok(L.seats[p].chips >= 0); bos += !!L.seats[p].here; }
    K.hazirla(L);
  }
  assert.equal(bos, n); assert.ok(Math.abs(kaz / n - .5) < .035, `kazanma payı ${kaz / n}`);
});

test('Barbut klasik: kazanan, kaybeden ve boş zarlar, iki tarafa bahis, zarın dönmesi', () => {
  const K = yukle(['js/ortak.js', 'js/barbut-kural.js'], 'BarbutKural');
  const D = { tip: 'klasik', who: 0, sira: 0 };
  for (const [a, b] of [[3, 3], [5, 5], [6, 6], [5, 6]]) assert.equal(K.judge(D, a, b), 1);
  for (const [a, b] of [[1, 1], [2, 2], [4, 4], [1, 2]]) assert.equal(K.judge(D, a, b), -1);
  assert.equal(K.judge(D, 3, 4), 0);
  /* 36 atışta iki taraf eşit */
  let t = 0; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) t += K.judge(D, a, b); assert.equal(t, 0);
  /* Boşta zar karşıya geçer; yerler yalnız kurala göre değişir */
  const el = (who, yan, ...z) => { const S = { ...K.fresh('klasik'), who, kars: (who + 1) % 4, yan, bet: 50 }; K.start(S); let g = 0; for (const [a, b] of z) g = K.roll(S, a, b); return [g, S.who, S.kars]; };
  assert.deepEqual(el(0, 1, [6, 6]), [100, 0, 1]); assert.deepEqual(el(0, 1, [1, 1]), [0, 1, 2]); assert.deepEqual(el(0, 1, [1, 2]), [0, 0, 1]);
  assert.deepEqual(el(1, -1, [3, 4], [5, 5]), [100, 2, 3]); assert.deepEqual(el(1, -1, [3, 4], [6, 5]), [100, 1, 2]); assert.deepEqual(el(1, 1, [3, 4], [2, 1]), [100, 1, 2]); assert.deepEqual(el(3, -1, [6, 4], [6, 4], [4, 4]), [100, 0, 1]);
  /* Uzun masa: gelen giden olur, kimsenin fişi eksiye düşmez, boş koltuk zar atmaz */
  let S = K.fresh('klasik'), bos = 0;
  const Z = () => 1 + Math.floor(Math.random() * 6);
  for (let i = 0; i < 3000; i++) {
    S.bet = 10; assert.notEqual(S.who, S.kars); for (const p of [S.who, S.kars]) assert.ok(!p || (S.seats[p].here && S.seats[p].bet >= 10)); K.start(S);
    while (S.phase === 'roll') K.roll(S, Z(), Z());
    for (const p of [1, 2, 3]) { assert.ok(S.seats[p].chips >= 0); bos += !S.seats[p].here; }
    K.hazirla(S);
  }
  assert.ok(bos > 100);
});

test('101: çift açan yoksa çift, çift açan per indiremez', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), tas = (c, n, x = 0) => (c * 13 + n - 1) * 2 + x, ok = { c: 0, n: 1 };
  const per = [tas(1, 5), tas(1, 6), tas(1, 7)], cift = [tas(2, 9), tas(2, 9, 1)];
  const tur = (opened, el) => { const S = { ok, turn: 0, must: null, kat: false, opened, hands: [[...el, tas(3, 12)]], melds: [] }; return ['s', 'p'].map(k => K.offer(S, 0, k)?.kind ?? null).concat(['s', 'p'].map(k => K.offer(S, 0, k, { per: K.solve(el, ok).melds, cift: K.pairs(el, ok) })?.kind ?? null)); };
  assert.deepEqual(tur(['s', 's', null, null], cift), [null, null, null, null]);
  assert.deepEqual(tur(['s', null, 'p', null], cift), ['p', 'p', 'p', 'p']);
  assert.deepEqual(tur(['p', 's', null, null], per), [null, null, null, null]);
  assert.deepEqual(tur(['p', 's', null, null], [...per, ...cift]), ['p', 'p', 'p', 'p']);
  assert.deepEqual(tur(['s', null, null, null], per), ['s', 's', 's', 's']);
});

for (const kat of [false, true]) test(`101 Okey (${kat ? 'katlamalı' : 'katlamasız'}): 5 el kurallara uygun biter`, () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural');
  let S = K.match(kat, 5);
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
    assert.equal(S.eller.length, el); assert.equal(topla(S.eller.map(g => g[0])), S.total[0]);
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

test('Tavla: iki kat kararı ve toplama anı', () => {
  const K = yukle(['js/tavla-kural.js'], 'TavlaKural'), dizi = o => { const a = Array(26).fill(0); for (const [p, n] of Object.entries(o)) a[p] = n; return a; };
  const bas = K.start(); assert.ok(K.sans(bas, bas) > .45 && K.sans(bas, bas) < .65); assert.ok(!K.katTeklif(bas, bas, 'zor')); assert.ok(K.katKabul(bas, bas, 'zor'));
  const iyi = dizi({ 0: 11, 1: 4 }), kotu = dizi({ 6: 9, 5: 6 });
  assert.ok(K.katTeklif(iyi, kotu, 'zor')); assert.ok(!K.katKabul(kotu, iyi, 'zor')); assert.ok(!K.katTeklif(kotu, iyi, 'zor'));
  assert.ok(K.toplama(iyi, kotu)); assert.ok(!K.toplama(bas, bas));
  assert.ok(!K.toplama(dizi({ 6: 15 }), dizi({ 25: 1, 1: 14 })), 'kırık pul varken karşılaşma sürer');
});

test('101 Okey: okey eksik perin yanına konunca da sayılır', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), t = (c, n, x = 0) => (c * 13 + n - 1) * 2 + x, ok = { c: 0, n: 5 }, o = t(0, 5), o2 = t(0, 5, 1);
  const p = (...ids) => { const m = K.per(ids, ok); return m && [m.t, m.s ?? m.n, m.ids.join()]; };
  const bes = ['run', 5, [t(1, 5), o, t(1, 7)].join()];
  assert.deepEqual(p(t(1, 5), t(1, 7), o), bes); assert.deepEqual(p(o, t(1, 5), t(1, 7)), bes); assert.deepEqual(p(t(1, 7), t(1, 5), o), bes);
  assert.deepEqual(p(t(1, 5), t(1, 8), o, o2), ['run', 5, [t(1, 5), o, o2, t(1, 8)].join()]);
  assert.deepEqual(p(t(1, 11), t(1, 13), o, o2), ['run', 10, [o2, t(1, 11), o, t(1, 13)].join()]);
  assert.deepEqual(p(t(1, 9), o, t(2, 9)), ['grp', 9, [t(1, 9), o, t(2, 9)].join()]);
  assert.equal(p(t(1, 5), t(1, 8), o), null); assert.equal(p(t(1, 5), t(2, 7), o), null); assert.equal(p(t(1, 5), t(1, 5, 1), o), null); assert.equal(p(t(1, 5), t(1, 7), t(1, 6)), null);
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
  const e = K.offer(S, 0, 's', { per: K.dizili(elle.flatMap(m => [...m, _]), ok).melds, cift: [] });
  assert.equal(e.sum, 105); assert.ok(e.melds.some(m => m.ids.includes(o)));
  /* Dizilmemiş el, bilgisayar per bulsa da sayılmaz */
  assert.ok(K.offer(S, 0)); assert.equal(K.offer(S, 0, 's', { per: [], cift: [] }), null);
  assert.equal(K.ciftler([t(1, 4), t(1, 4, 1), t(2, 9), o, _, t(3, 1), _, t(3, 1, 1)], ok).length, 2);
});

test('101: çifte giden göstergeyi kullanır, perle açan kullanamaz', () => {
  const K = yukle(['js/ortak.js', 'js/okey-kural.js'], 'OkeyKural'), t = (c, n, x = 0) => (c * 13 + n - 1) * 2 + x, _ = null;
  const ind = t(0, 4), G = t(0, 4, 1), ok = { c: 0, n: 5 }, O = t(0, 5), dort = [1, 2, 3, 6].flatMap(n => [t(1, n), t(1, n, 1)]);
  const kur = (el, ek = {}) => ({ ok, ind, gos: { p: 0, id: G }, turn: 0, must: null, kat: false, opened: [null, null, null, null], hands: [el, [], [], []], melds: [], ...ek });
  /* Dört hazır çift ve gösterge: beşinci çift olur */
  const S = kur([...dort, G, t(2, 9), t(3, 12), t(2, 2)]);
  assert.equal(K.offer(S, 0).kind, 'p'); assert.equal(K.offer(S, 0).sum, 5);
  assert.equal(K.offer({ ...S, gos: null }, 0), null); assert.equal(K.offer({ ...S, gos: { p: 2, id: G } }, 0), null);
  /* Istakada yan yana dizince de sayılır; hazır çifti bozmaz, okeyle de çift olur */
  assert.equal(K.ciftler([G, t(2, 9)], ok, G).length, 1); assert.equal(K.ciftler([t(2, 9), G], ok, G).length, 1); assert.equal(K.ciftler([t(2, 9), G], ok).length, 0);
  assert.deepEqual([...K.ciftler([G, t(1, 7), t(1, 7, 1)], ok, G)[0].ids], [t(1, 7), t(1, 7, 1)]); assert.equal(K.ciftler([G, O, _, t(1, 7)], ok, G).length, 1);
  assert.equal(K.gos(kur([G], { opened: ['s', null, 'p', null] }), 0), null); assert.equal(K.gos(kur([G], { opened: ['p', null, null, null] }), 0), G); assert.equal(K.gos(kur([9]), 0), null);
  /* Perde yalnız kendi sayısıdır; dağıtınca hak, eşi elinde olanındır */
  assert.equal(K.per([t(1, 7), t(1, 8), G], ok), null);
  for (let i = 0; i < 300; i++) { const D = K.match(false), p = D.hands.findIndex(h => h.includes(D.ind ^ 1)); assert.equal(D.gos?.p ?? -1, p); }
});
