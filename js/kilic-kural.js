/* Kılıç kuralları: oyuncu bir kart seçer; kâğıtlar sırayla bir kasaya bir oyuncuya açılır.
   Seçilen sayı ilk kimin önüne düşerse o kazanır, ödeme bire birdir. İlk kart kasaya açılır. */
const KilicKural = (() => {
  const fresh = () => ({ phase: 'bet', pick: -1, bet: 0, last: 0, deck: [], sides: [[], []], won: null, past: [] });
  function start(S) {
    /* Deste bilerek oyuncudan yanadır: kasaya kazandıran dizilim iki kez daha karılır */
    for (let k = 0; k < 3; k++) {
      S.deck = Ortak.shuffle([...Array(52).keys()]);
      if (S.deck.slice().reverse().findIndex(c => c % 13 === S.pick) % 2) break;
    }
    S.sides = [[], []]; S.won = null; S.last = S.bet; S.phase = 'open';
  }
  /* Bir kart açar. Fişe dönen toplamı verir */
  function open(S) {
    const side = S.sides[0].length > S.sides[1].length ? 1 : 0, c = S.deck.pop();
    S.sides[side].push(c);
    if (c % 13 !== S.pick) return 0;
    const back = side ? S.bet * 2 : 0;
    S.won = side === 1; S.past = [side, ...S.past].slice(0, 12); S.phase = 'end'; S.bet = 0;
    return back;
  }
  return { fresh, start, open };
})();
