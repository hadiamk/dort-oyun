/* Kılıç kuralları: iki taraf vardır, kasa ve oyuncu. Oyuncu bir kart söyler; kâğıtlar sırayla bir kasaya bir oyuncuya açılır.
   Söylenen sayı ilk kimin önüne düşerse o kazanır, ödeme bire birdir. İlk kart kasaya açılır, bu yüzden kasa biraz avantajlıdır.
   Aynı kâğıda başkaları da kendi kartıyla kasaya karşı koyar (1-3 numara). Sen oyuncu da kasa da olabilirsin.
   Koltuktaki misafir (k.misafir) kartını ve bahsini kendi seçer; bahis koymayan o eli oynamaz. */
const KilicKural = (() => {
  const fresh = () => { const S = { phase: 'bet', kasa: false, pick: -1, bet: 0, last: 0, deck: [], sides: [[], []], won: null, net: 0, past: [], seats: [null, Ortak.otur(), Ortak.otur(), Ortak.otur()], haber: '' }; hazirla(S); return S; };
  const oyuncular = S => [1, 2, 3].filter(p => S.seats[p].here && (!S.seats[p].misafir || (S.seats[p].bet > 0 && S.seats[p].pick >= 0)));
  const toplam = S => oyuncular(S).reduce((a, p) => a + S.seats[p].bet, 0);
  function hazirla(S) {
    const h = [];
    for (const p of [1, 2, 3]) {
      const k = S.seats[p];
      if (k.misafir) { k.won = null; k.oynadi = 0; if (k.bet > k.chips) k.bet = 0; continue; }
      if (k.here && (k.left <= 0 || k.chips < 10)) { S.seats[p] = { here: false, chips: 0, bet: 0 }; h.push(`${p} kalktı`); }
      else if (!k.here && Ortak.rnd(3) === 0) { S.seats[p] = Ortak.otur(); h.push(`${p} oturdu`); }
    }
    const yer = [1, 2, 3].find(p => !S.seats[p].here);
    if (!oyuncular(S).length && yer) { S.seats[yer] = Ortak.otur(); h.push(`${yer} oturdu`); }
    for (const p of oyuncular(S)) {
      const k = S.seats[p];
      if (k.misafir) continue;
      k.pick = Ortak.rnd(13); k.won = null; k.bet = Math.min(Math.floor(k.chips / 10) * 10, k.taban * (1 + Ortak.rnd(2)));
    }
    S.phase = 'bet'; S.sides = [[], []]; S.won = null; S.haber = h.join(', ');
  }
  /* Ortaya konan fiş: oyuncunun bahsi ya da kasanın karşıladığı bütün bahisler */
  const konan = S => S.kasa ? toplam(S) : S.bet;
  function start(S) {
    S.deck = Ortak.shuffle([...Array(52).keys()]);
    S.sides = [[], []]; S.won = null; S.last = konan(S); S.phase = 'open';
    for (const p of oyuncular(S)) S.seats[p].oynadi = S.seats[p].bet;
  }
  /* Bir kart açar; bütün kartlar çıkınca el biter. Fişe dönen toplamı verir */
  function open(S) {
    const side = S.sides[0].length > S.sides[1].length ? 1 : 0, c = S.deck.pop(), r = c % 13, o = oyuncular(S);
    S.sides[side].push(c);
    for (const p of o) { const k = S.seats[p]; if (k.won === null && k.pick === r) { k.won = side === 1; k.chips += k.won ? k.bet : -k.bet; k.left--; if (k.misafir) k.past = [k.won ? 1 : -1, ...k.past].slice(0, 10); } }
    if (!S.kasa && S.won === null && S.pick === r) S.won = side === 1;
    if (o.some(p => S.seats[p].won === null) || (!S.kasa && S.won === null)) return 0;
    const back = S.kasa ? o.reduce((a, p) => a + (S.seats[p].won ? 0 : 2 * S.seats[p].bet), 0) : S.won ? 2 * S.last : 0;
    S.net = back - S.last;
    if (S.kasa) S.won = S.net > 0;
    S.past = [Math.sign(S.net), ...S.past].slice(0, 10); S.phase = 'end'; S.bet = 0;
    return back;
  }
  /* Misafir oturur ya da kalkar. Açık elde oturanın kartı ve bahsi, o koltuktaki bilgisayarınkidir */
  function misafir(S, p, geldi, fis = 1000) {
    const k = S.seats[p], acik = S.phase !== 'bet' && k.here;
    if (geldi) S.seats[p] = { here: true, misafir: true, chips: fis, left: 0, past: [], pick: acik ? k.pick : -1, bet: acik ? Math.min(fis, k.bet) : 0, won: acik ? k.won ?? null : null, oynadi: 0 };
    else S.seats[p] = S.phase === 'bet' || !k.oynadi ? { here: false, chips: 0, bet: 0 } : { ...k, misafir: false, left: 0 };
    if (geldi && acik && S.phase === 'open') S.seats[p].oynadi = S.seats[p].bet;
  }
  return { misafir, fresh, hazirla, oyuncular, toplam, konan, start, open };
})();
