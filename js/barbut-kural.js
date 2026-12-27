/* Barbut kuralları: 3-3, 5-5, 6-6 ve 6-5 atana kazandırır; 1-1, 2-2, 4-4 ve 1-2 kaybettirir.
   Diğer atışlar boştur, aynı kişi yeniden atar. Kaybeden zarı karşıya verir. */
const BarbutKural = (() => {
  const WIN = [[6, 6], [5, 5], [3, 3], [6, 5]], LOSE = [[4, 4], [2, 2], [1, 1], [2, 1]];
  const has = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const judge = (a, b) => has(WIN, a, b) ? 1 : has(LOSE, a, b) ? -1 : 0;
  /* who: zarı atan, 0 sen, 1 rakip */
  const fresh = () => ({ phase: 'bet', bet: 0, last: 0, who: 0, dice: [6, 5], thrown: false, rolls: 0, won: null, past: [] });
  function start(S) { S.phase = 'roll'; S.rolls = 0; S.won = null; S.last = S.bet; }
  function roll(S, a, b) {
    const r = judge(a, b);
    S.dice = [a, b]; S.thrown = true; S.rolls++;
    if (!r) return 0;
    S.won = (r > 0) === (S.who === 0);
    const back = S.won ? S.bet * 2 : 0;
    if (r < 0) S.who = 1 - S.who;
    S.past = [S.won ? 1 : 0, ...S.past].slice(0, 12); S.phase = 'end'; S.bet = 0;
    return back;
  }
  /* Zarlar bilerek oyuncudan yanadır: ona kaybettiren atış iki kez daha denenir. zar: 1-6 veren fonksiyon */
  function at(S, zar) {
    let z;
    for (let k = 0; k < 3; k++) {
      z = [zar(), zar()];
      const r = judge(...z);
      if (!r || (r > 0) === (S.who === 0)) break;
    }
    return z;
  }
  return { WIN, LOSE, judge, at, fresh, start, roll };
})();
