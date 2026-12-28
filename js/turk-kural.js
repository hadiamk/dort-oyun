/* Türk pokeri kuralları: 5 oyuncu, 36 kart (6'dan asa), herkese kapalı 5 kart. Çip konur; açmak için en az papaz per gerekir.
   Açılınca bahis, sonra en çok 4 kart değişimi, sonra bir bahis daha. Kimse açmazsa pot kalır, yeniden dağıtılır.
   Renk fulü, üçlü kenti geçer; eşitlikte kupa, maça, karo, sinek sırası bakar. Bahis ve yan pot hesabı Hold'em ile ortaktır. */
const TurkKural = (() => {
  const H = HoldemKural, N = H.N, ALL = [0, 1, 2, 3, 4], EVERY = 8, CIP = [10, 20, 30, 50, 100, 150, 200, 300, 500, 1000];
  const deste = () => Ortak.shuffle([...Array(52).keys()].filter(c => c % 13 > 3));
  const AD = ['Yüksek kart', 'Per', 'Döper', 'Kent', 'Üçlü', 'Ful', 'Renk', 'Kare', 'Sıralı renk'];
  /* Kupa 3, maça 2, karo 1, sinek 0 */
  const SERI = [2, 3, 0, 1];

  /* {tur, puan}: büyük puan kazanır, iki el hiç eşit olmaz. sira: önemli kart önce */
  function deger(cards) {
    const say = Array(13).fill(0);
    for (const c of cards) say[c % 13]++;
    const sira = cards.slice().sort((a, b) => say[b % 13] - say[a % 13] || b % 13 - a % 13 || SERI[Math.floor(b / 13)] - SERI[Math.floor(a / 13)]);
    const r = sira.map(c => c % 13), k = say.filter(Boolean).sort((a, b) => b - a), renk = cards.every(c => Math.floor(c / 13) === Math.floor(cards[0] / 13));
    /* As, 6-7-8-9'un altına da girer */
    const alt = k.length === 5 && r.join() === '12,7,6,5,4', kent = alt || (k.length === 5 && r[0] - r[4] === 4);
    if (alt) { sira.push(sira.shift()); r.push(r.shift()); r[4] = 3; }
    const tur = kent && renk ? 8 : k[0] === 4 ? 7 : renk ? 6 : k[0] === 3 && k[1] === 2 ? 5 : k[0] === 3 ? 4 : kent ? 3 : k[1] === 2 ? 2 : k[0] === 2 ? 1 : 0;
    return { tur, puan: [tur, ...r, SERI[Math.floor(sira[0] / 13)]].reduce((a, x) => a * 14 + x, 0), sira };
  }
  const ad = cards => AD[deger(cards).tur];
  /* Papaz per ya da daha iyisi */
  const acar = cards => { const d = deger(cards); return d.tur > 1 || (d.tur === 1 && d.sira[0] % 13 >= 11); };

  const match = () => deal({ no: 0, chips: Array(N).fill(1000), dealer: Ortak.rnd(N) });
  function deal(old) {
    const chips = old.chips.slice(), out = chips.map(c => c === 0);
    const S = { no: old.no + 1, chips, out, cip: CIP[Math.min(CIP.length - 1, Math.floor(old.no / EVERY))], dealer: old.dealer, put: Array(N).fill(0), tur: 0 };
    if (old.no) S.dealer = H.after(S, S.dealer);
    else while (S.out[S.dealer]) S.dealer = (S.dealer + 1) % N;
    return dagit(S);
  }
  /* Çipler konur, kartlar verilir; pas geçilen elde ortadaki para kalır */
  function dagit(S) {
    const deck = deste();
    Object.assign(S, {
      deck, atik: [], board: [], cards: S.out.map(o => o ? [] : deck.splice(-5)), folded: S.out.slice(), bet: Array(N).fill(0), acted: Array(N).fill(false), say: Array(N).fill(''),
      degisti: Array(N).fill(-1), cur: 0, bb: S.cip * 2, minR: S.cip * 2, raises: 0, stage: 0, acan: -1, phase: 'act', turn: S.dealer, end: null, tur: S.tur + 1
    });
    for (const p of ALL) if (!S.out[p]) { H.pay(S, p, S.cip); if (!S.chips[p]) S.say[p] = 'Rest'; }
    S.bet.fill(0);
    H.advance(S);
    return S;
  }
  const kilit = (S, p) => !S.stage && !S.cur && !acar(S.cards[p]);
  function options(S) { const o = H.options(S); return kilit(S, S.turn) ? { ...o, raise: false } : o; }
  function act(S, what, to) {
    const p = S.turn, ilk = !S.cur;
    if (what === 'raise' && !options(S).raise) what = 'call';
    H.act(S, what, to);
    if (what === 'raise' && ilk && !S.stage) { S.acan = p; S.say[p] = S.say[p].replace('Bahis', 'Açtı'); }
  }

  const sirali = S => ALL.map(k => (S.dealer + 1 + k) % N).filter(p => !S.folded[p]);
  /* Bahis turu bitince: pas geçilen el, kart değişimi ya da kartların açılması */
  function street(S) {
    if (S.stage) return finish(S);
    if (S.acan < 0 && ALL.filter(p => S.chips[p] > 0).length > 1) return dagit(S);
    S.phase = 'degis'; S.turn = sirali(S)[0];
  }
  /* at: bırakılan kartlar, en çok 4. Deste biterse önce bırakılanlar karılıp yeniden verilir */
  function degis(S, at) {
    const p = S.turn, alinan = [];
    at = at.filter(c => S.cards[p].includes(c)).slice(0, 4);
    for (let i = 0; i < at.length; i++) {
      if (!S.deck.length) S.deck = Ortak.shuffle(S.atik.splice(0));
      alinan.push(S.deck.pop());
    }
    S.cards[p] = [...S.cards[p].filter(c => !at.includes(c)), ...alinan]; S.atik.push(...at);
    S.degisti[p] = at.length; S.say[p] = at.length ? `${at.length} kart` : 'Servi';
    const s = sirali(S), sonra = s[s.indexOf(p) + 1];
    if (sonra !== undefined) { S.turn = sonra; return; }
    S.stage = 1; S.bet.fill(0); S.acted.fill(false); S.cur = 0; S.minR = S.bb; S.raises = 0;
    /* İkinci turda önce açan konuşur */
    S.turn = S.acan < 0 ? S.dealer : (S.acan + N - 1) % N;
    H.advance(S);
  }

  function finish(S) {
    const left = H.inHand(S), gain = Array(N).fill(0), best = new Set(), v = S.cards.map((c, p) => S.folded[p] ? -1 : deger(c).puan);
    H.pots(S).forEach((x, i) => { const w = x.who.reduce((a, p) => v[p] > v[a] ? p : a); gain[w] += x.sum; if (!i || x.who.length > 1) best.add(w); });
    S.chips = S.chips.map((c, p) => c + gain[p]);
    S.phase = 'end';
    S.end = { show: left.length > 1, gain, win: [...best], name: S.cards.map((c, p) => S.folded[p] ? '' : ad(c)) };
  }

  /* Hangi kartlar bırakılır: hazır el tutulur, renge ya da kente bir kart kala tek kart alınır */
  function birak(cards) {
    const d = deger(cards), s = d.sira;
    if ([3, 5, 6, 7, 8].includes(d.tur)) return [];
    if (d.tur === 4) return s.slice(3);
    if (d.tur === 2) return s.slice(4);
    if (d.tur === 1) return s.slice(2);
    for (let q = 0; q < 4; q++) if (cards.filter(c => Math.floor(c / 13) === q).length === 4) return cards.filter(c => Math.floor(c / 13) !== q);
    const r = [...s].sort((a, b) => a % 13 - b % 13);
    if (r[3] % 13 - r[0] % 13 === 3) return [r[4]];
    if (r[4] % 13 - r[1] % 13 === 3) return [r[0]];
    return s.filter(c => c % 13 < 11).slice(-4).concat(s.every(c => c % 13 >= 11) ? s.slice(-1) : []).slice(0, 4);
  }

  /* Kazanma payı: görülmeyen kartlar rastgele dağıtılır. Açan papaz perden kötü olamaz; bilgisayar yalnızca herkesin gördüğünü bilir */
  function pay(S, p, tries = 160) {
    const mine = S.cards[p], q = H.inHand(S).filter(x => x !== p), rest = [...Array(52).keys()].filter(c => c % 13 > 3 && !mine.includes(c));
    let won = 0;
    for (let k = 0; k < tries; k++) {
      Ortak.shuffle(rest);
      let i = 0;
      const el = q.map(x => {
        let h = rest.slice(i, i + 5);
        if (x === S.acan) for (let y = 0; y < 25 && !acar(h); y++) { for (let z = i; z < i + 5; z++) { const j = z + Ortak.rnd(rest.length - z); [rest[z], rest[j]] = [rest[j], rest[z]]; } h = rest.slice(i, i + 5); }
        i += 5; return h;
      });
      const cek = h => { const at = birak(h), n = Math.min(at.length, rest.length - i); return [...h.filter(c => !at.slice(0, n).includes(c)), ...rest.slice(i, i += n)]; };
      const me = deger(S.stage ? mine : cek(mine)).puan;
      if (el.every((h, m) => (S.degisti[q[m]] ? deger(cek(h)) : deger(h)).puan < me)) won++;
    }
    return won / tries;
  }
  const STYLE = [null, { tight: .05, push: .55, bluff: .04 }, { tight: -.02, push: .35, bluff: .05 }, { tight: .01, push: .7, bluff: .12 }, { tight: .02, push: .45, bluff: .08 }];
  /* Bilgisayarın bahsi: ['fold'|'call'|'raise', tutar] */
  function ai(S) {
    const p = S.turn, o = options(S), st = STYLE[p], n = H.inHand(S).length - 1, sum = H.pot(S), luck = Math.random();
    if (!o.call && !o.raise) return ['call'];
    const e = pay(S, p) - (S.raises > 1 ? .06 : 0), fair = 1 / (n + 1);
    const size = () => { const r = Math.max(o.min, Math.round((S.cur + (sum + o.call) * (.4 + Math.random() * .4)) / 10) * 10); return r > o.max * .7 ? o.max : r; };
    const strong = e > fair * 1.450 + .05, great = e > Math.min(.85, fair * 2.200 + .12);
    if (!o.call) return (!S.stage && luck < .93) || (strong && luck < st.push + .25) || luck < st.bluff ? ['raise', size()] : ['call'];
    if (o.raise && great && (S.raises < 4 || e > .85) && luck < st.push + .2) return ['raise', size()];
    if (e > o.call / (sum + o.call) + st.tight + o.call / (o.call + S.chips[p]) * .12) return ['call'];
    if (o.raise && S.raises < 2 && luck < st.bluff * .4 && o.call < S.chips[p] * .2) return ['raise', size()];
    return ['fold'];
  }
  return { N, EVERY, SERI, match, deal, options, act, street, degis, birak, deger, ad, acar, ai, pot: H.pot, inHand: H.inHand };
})();
