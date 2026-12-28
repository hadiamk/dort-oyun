/* Barbut kuralları: masada istenen kadar kişi olur, zarı iki kişi atar: atan ve karşı. Önce atan atar, boş gelince zar öbürüne geçer.
   Zarı elinde tutana 3-3, 5-5, 6-6 ve 6-5 kazandırır; 1-1, 2-2, 4-4 ve 1-2 kaybettirir, diğerleri boştur.
   Atan kazanırsa, 1-2 ile kaybederse ya da karşı 6-5 ile kazanırsa yerler değişmez; yoksa karşı atan olur, karşısına sıradaki geçer.
   Ötekiler iki taraftan birine koyar, ödeme bire birdir; iki taraf eşit olasılıkla kazanır. 0 sensin, 1-3 bilgisayar ya da misafir.
   Misafir (k.misafir) bahsini ve tarafını kendi seçer, sırası gelince zarı kendi atar. */
const BarbutKural = (() => {
  const WIN = [[6, 6], [5, 5], [3, 3], [6, 5]], LOSE = [[4, 4], [2, 2], [1, 1], [2, 1]];
  const has = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const judge = (a, b) => has(WIN, a, b) ? 1 : has(LOSE, a, b) ? -1 : 0;
  const otur = () => ({ ...Ortak.otur(), yan: 1 });
  /* Sıradaki, parası olan oyuncu; kimse yoksa masaya yenisi oturur */
  function siradaki(S, p) {
    for (let q = (p + 1) % 4; q !== p; q = (q + 1) % 4) if (!q || S.seats[q].chips >= 10) return q;
    const y = [1, 2, 3].find(q => q !== p && !S.seats[q].misafir) ?? (p ? 0 : 1);
    if (y && !S.seats[y].misafir) S.seats[y] = otur();
    return y;
  }
  /* who: atan, kars: karşı, sira: zar şu an kimde. yan: 1 atandan, -1 karşıdan yana. İlk atanı zar belirler */
  function fresh() {
    const S = { phase: 'bet', bet: 0, last: 0, who: Ortak.rnd(4), kars: 0, sira: 0, yan: 1, dice: [6, 5], rolls: 0, won: null, past: [], seats: [null, otur(), otur(), otur()], seri: 0, net: 0, haber: '' };
    S.sira = S.who; S.kars = siradaki(S, S.who);
    hazirla(S);
    return S;
  }
  /* Zarı atan iki kişi kendine koyar */
  const zorunlu = (S, p) => p === S.who ? 1 : p === S.kars ? -1 : 0;

  /* Yeni el: kalkan gider, boş yere biri oturabilir, bilgisayarlar bahsini koyar */
  function hazirla(S) {
    const h = [];
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      if (k.misafir) continue;
      if (k.here && !zorunlu(S, p) && (k.left <= 0 || k.chips < 10)) { S.seats[p] = { here: false, chips: 0, bet: 0, son: 0 }; h.push(`${p} kalktı`); }
      else if (!k.here && Ortak.rnd(3) === 0) { S.seats[p] = otur(); h.push(`${p} oturdu`); }
    }
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      k.son = 0;
      if (!k.here) continue;
      if (k.misafir) { if (k.bet > k.chips) k.bet = 0; k.yan = zorunlu(S, p) || k.yan; continue; }
      k.bet = Math.min(Math.floor(k.chips / 10) * 10, k.taban * (1 + Ortak.rnd(3)));
      k.yan = zorunlu(S, p) || (Ortak.rnd(2) ? 1 : -1);
    }
    S.yan = zorunlu(S, 0) || S.yan;
    S.phase = 'bet'; S.haber = h.join(', ');
  }
  function start(S) { S.phase = 'roll'; S.rolls = 0; S.won = null; S.last = S.bet; S.sira = S.who;
    /* Zarı atacak misafir bahis koymadıysa en az bahisle girer */
    for (const p of [S.who, S.kars]) if (p && S.seats[p].misafir && !S.seats[p].bet) S.seats[p].bet = Math.min(10, S.seats[p].chips);
  }
  function misafir(S, p, geldi, fis = 1000) {
    const k = S.seats[p];
    if (geldi) { S.seats[p] = { here: true, misafir: true, chips: fis, bet: S.phase === 'roll' && k.here ? Math.min(fis, k.bet) : 0, yan: k.yan ?? 1, son: 0, seri: 0, past: [] }; return; }
    S.seats[p] = zorunlu(S, p) || (S.phase === 'roll' && k.bet) ? { ...otur(), bet: k.bet || 10, yan: k.yan, left: 0 } : { here: false, chips: 0, bet: 0, son: 0 };
  }
  function roll(S, a, b) {
    const r = judge(a, b), ilk = S.sira === S.who;
    S.dice = [a, b]; S.rolls++; S.atti = S.sira;
    if (!r) { S.sira = ilk ? S.kars : S.who; return 0; }
    const y = ilk ? r : -r;
    S.won = y === S.yan;
    const back = S.won ? S.bet * 2 : 0;
    S.net = S.won ? S.bet : -S.bet;
    S.seri = S.won ? Math.max(0, S.seri) + 1 : Math.min(0, S.seri) - 1;
    for (const p of [1, 2, 3]) { const k = S.seats[p]; if (k.here) { k.son = y === k.yan ? k.bet : -k.bet; k.chips += k.son; k.left--; if (k.misafir && k.son) { k.seri = k.son > 0 ? Math.max(0, k.seri) + 1 : Math.min(0, k.seri) - 1; k.past = [{ z: [a, b], r: Math.sign(k.son) }, ...k.past].slice(0, 8); } } }
    S.past = [{ z: [a, b], r: S.won ? 1 : -1 }, ...S.past].slice(0, 8); S.phase = 'end'; S.bet = 0; S.y = y;
    S.degisti = y < 0 && a + b !== (ilk ? 3 : 11);
    /* Fişi biten atan yerinde kalamaz */
    if (S.who && S.seats[S.who].chips < 10) S.degisti = true;
    if (S.degisti) { S.who = S.kars; S.kars = siradaki(S, S.who); }
    else if (S.kars && S.seats[S.kars].chips < 10) S.kars = siradaki(S, S.kars) === S.who ? siradaki(S, S.who) : siradaki(S, S.kars);
    S.sira = S.who;
    return back;
  }
  return { misafir, WIN, LOSE, judge, fresh, hazirla, zorunlu, start, roll };
})();
