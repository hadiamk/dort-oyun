/* Blackjack kuralları: 6 deste, kasa 17'de durur, blackjack 3'e 2 öder.
   Fonksiyonlar oyuncunun fişindeki değişimi döndürür. */
const BlackjackKural = (() => {
  const DECKS = 6;
  const shoe = () => Ortak.shuffle(Array.from({ length: 52 * DECKS }, (_, i) => i % 52));
  const fresh = () => ({ shoe: shoe(), phase: 'bet', bet: 0, last: 0, hands: [], at: 0, dealer: [], net: 0 });
  const worth = c => c % 13 === 12 ? 11 : Math.min(10, c % 13 + 2);
  /* {n: toplam, soft: as 11 sayılıyor mu} */
  function total(cards) {
    let n = cards.reduce((s, c) => s + worth(c), 0), aces = cards.filter(c => c % 13 === 12).length;
    while (n > 21 && aces) { n -= 10; aces--; }
    return { n, soft: aces > 0 };
  }
  const natural = cards => cards.length === 2 && total(cards).n === 21;

  /* Kartlar bilerek oyuncudan yanadır: sıradaki birkaç karttan oyuncuya en iyisi, kasaya en kötüsü gelir */
  const oyuncuya = cards => { const { n } = total(cards); return n > 21 ? -1 : n; };
  const kasaya = cards => { const { n } = total(cards); return n > 21 ? 100 : n < 17 ? 50 : 40 - n; };
  function cek(S, cards, puan) {
    const n = S.shoe.length, i = [n - 1, n - 2, n - 3].reduce((x, y) => puan([...cards, S.shoe[y]]) > puan([...cards, S.shoe[x]]) ? y : x);
    return S.shoe.splice(i, 1)[0];
  }
  /* Dört dağıtımın oyuncu için en iyisi: [oyuncu, oyuncu, kasanın açığı, kasanın kapalısı] */
  const BAS = { 21: 12, 20: 8, 11: 7, 19: 6, 10: 5, 9: 2, 18: 2 }, KASA = { 21: 14, 20: 8, 19: 6, 18: 4, 17: 1 };
  function hileliDagit(S) {
    const puan = k => (BAS[total(k.slice(0, 2)).n] ?? -2) - (KASA[total(k.slice(2)).n] ?? -2);
    const adaylar = [0, 1, 2, 3].map(() => S.shoe.splice(-4)), iyi = adaylar.reduce((x, y) => puan(y) > puan(x) ? y : x);
    S.shoe.unshift(...adaylar.filter(k => k !== iyi).flat());
    return iyi;
  }

  function deal(S) {
    if (S.shoe.length < 13 * DECKS) S.shoe = shoe();
    const [a, b, c, d] = hileliDagit(S);
    S.hands = [{ c: [a, b], bet: S.bet, done: false, res: '', aces: false }]; S.dealer = [c, d];
    S.at = 0; S.last = S.bet; S.net = 0; S.phase = 'play';
    if (natural(S.hands[0].c) || natural(S.dealer)) return settle(S);
    return 0;
  }
  const same = h => h.c.length === 2 && worth(h.c[0]) === worth(h.c[1]);
  const canDouble = (S, bank) => S.phase === 'play' && S.hands[S.at].c.length === 2 && !S.hands[S.at].aces && bank >= S.hands[S.at].bet;
  const canSplit = (S, bank) => S.phase === 'play' && same(S.hands[S.at]) && !S.hands[S.at].aces && S.hands.length < 4 && bank >= S.hands[S.at].bet;

  /* Sıradaki ele geçer; bütün eller bittiyse sıra kasadadır */
  function next(S) {
    while (S.at < S.hands.length && S.hands[S.at].done) S.at++;
    if (S.at < S.hands.length) return;
    S.at = S.hands.length - 1;
    S.phase = 'dealer';
  }
  function hit(S) {
    const h = S.hands[S.at];
    h.c.push(cek(S, h.c, oyuncuya));
    if (total(h.c).n >= 21) h.done = true;
    next(S);
    return 0;
  }
  function stand(S) { S.hands[S.at].done = true; next(S); return 0; }
  function double(S) {
    const h = S.hands[S.at], more = h.bet;
    h.bet *= 2; h.c.push(cek(S, h.c, oyuncuya)); h.done = true;
    next(S);
    return -more;
  }
  function split(S) {
    const h = S.hands[S.at], aces = worth(h.c[0]) === 11;
    const b = { c: [h.c.pop()], bet: h.bet, done: false, res: '', aces };
    h.aces = aces;
    S.hands.splice(S.at + 1, 0, b);
    for (const x of [h, b]) { x.c.push(cek(S, x.c, oyuncuya)); if (aces || total(x.c).n === 21) x.done = true; }
    next(S);
    return -b.bet;
  }
  /* Kasa kart çekmeli mi? Bütün eller battıysa çekmez */
  const draws = S => S.hands.some(h => total(h.c).n <= 21) && total(S.dealer).n < 17;
  const draw = S => { S.dealer.push(cek(S, S.dealer, kasaya)); };

  function settle(S) {
    const d = total(S.dealer).n, dn = natural(S.dealer);
    let back = 0;
    for (const h of S.hands) {
      const n = total(h.c).n, bj = S.hands.length === 1 && natural(h.c);
      let k;
      if (bj && !dn) { k = 2.5; h.res = 'Blackjack!'; }
      else if (n > 21) { k = 0; h.res = 'Battın'; }
      else if (dn && !bj) { k = 0; h.res = 'Kaybettin'; }
      else if (d > 21 || n > d) { k = 2; h.res = 'Kazandın'; }
      else if (n === d) { k = 1; h.res = 'Berabere'; }
      else { k = 0; h.res = 'Kaybettin'; }
      h.done = true;
      back += h.bet * k; S.net += h.bet * k - h.bet;
    }
    S.phase = 'end'; S.bet = 0;
    return back;
  }
  return { fresh, total, natural, worth, deal, canDouble, canSplit, hit, stand, double, split, draws, draw, settle };
})();
