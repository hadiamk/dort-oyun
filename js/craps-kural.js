/* Craps kuralları. Bahisler masaya konunca fişten düşer; roll() her bahsin sonucunu ve
   fişe dönen toplamı verir. */
const CrapsKural = (() => {
  const PLACES = [4, 5, 6, 8, 9, 10];
  const PLACE = { 4: 9 / 5, 5: 7 / 5, 6: 7 / 6, 8: 7 / 6, 9: 7 / 5, 10: 9 / 5 };
  const ODDS = { 4: 2, 5: 3 / 2, 6: 6 / 5, 8: 6 / 5, 9: 3 / 2, 10: 2 };
  const NAME = { pass: 'Geçer', dont: 'Geçmez', odds: 'Destek', field: 'Saha', any7: 'Yedi', craps: 'Craps', ...Object.fromEntries(PLACES.map(n => ['p' + n, 'Sayı ' + n])) };
  const fresh = () => ({ point: 0, bets: {}, rolls: [] });

  /* Şu an o bahse en çok ne kadar konabilir */
  function room(S, k) {
    if (k === 'pass' || k === 'dont') return S.point ? 0 : Infinity;
    if (k === 'odds') return S.point && S.bets.pass ? S.bets.pass * 3 - (S.bets.odds || 0) : 0;
    return Infinity;
  }
  /* Sayı tutulduktan sonra Geçer bahsi geri alınamaz */
  const fixed = (S, k) => k === 'pass' && S.point > 0;

  function roll(S, a, b) {
    const n = a + b, pt = S.point, bets = S.bets, out = [];
    let back = 0;
    /* k: kazanç katı; stay: bahis masada kalır */
    const win = (key, k, stay) => { const w = Math.floor(bets[key] * k + 1e-9); back += w + (stay ? 0 : bets[key]); out.push({ key, win: w }); if (!stay) delete bets[key]; };
    const lose = key => { out.push({ key, win: -bets[key] }); delete bets[key]; };
    const tie = key => { back += bets[key]; out.push({ key, win: 0 }); delete bets[key]; };

    if (bets.field) [2, 3, 4, 9, 10, 11, 12].includes(n) ? win('field', n === 2 ? 2 : n === 12 ? 3 : 1) : lose('field');
    if (bets.any7) n === 7 ? win('any7', 4) : lose('any7');
    if (bets.craps) n < 4 || n === 12 ? win('craps', 7) : lose('craps');
    /* Sayı bahisleri ilk atışta beklemededir */
    if (pt) for (const x of PLACES) if (bets['p' + x]) { if (n === x) win('p' + x, PLACE[x], true); else if (n === 7) lose('p' + x); }

    if (!pt) {
      if (n === 7 || n === 11) { if (bets.pass) win('pass', 1); if (bets.dont) lose('dont'); }
      else if (n < 4 || n === 12) { if (bets.pass) lose('pass'); if (bets.dont) n === 12 ? tie('dont') : win('dont', 1); }
      else S.point = n;
    } else if (n === pt || n === 7) {
      const made = n === pt;
      if (bets.pass) made ? win('pass', 1) : lose('pass');
      if (bets.odds) made ? win('odds', ODDS[pt]) : lose('odds');
      if (bets.dont) made ? lose('dont') : win('dont', 1);
      S.point = 0;
    }
    S.rolls = [[a, b], ...S.rolls].slice(0, 12);
    return { n, back, out, was: pt };
  }
  return { PLACES, NAME, fresh, room, fixed, roll };
})();
