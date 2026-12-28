{
  const $ = id => document.getElementById(id);

  const GAMES = {
    'mayin-tarlasi': { play: Mayin, el: 'mayin' },
    'tavla':         { play: Tavla, el: 'tv' },
    'batak':         { play: Batak, el: 'bt' },
    'okey-101':      { play: Okey, el: 'ok' },
    'soliter':       { play: Soliter, el: 'sl' },
    'blackjack':     { play: Blackjack, el: 'bj' },
    'texas-holdem':  { play: Holdem, el: 'hd' },
    'turk-pokeri':   { play: Turk, el: 'tp' },
    'kilic':         { play: Kilic, el: 'kl' },
    'barbut':        { play: Barbut, el: 'bb' },
    'sudoku':        { play: Sudoku, el: 'sd' }
  };
  const menu = $('menu'), game = $('game');
  let playing = null, last = null, fromMenu = false;

  function show(first) {
    const id = location.hash.slice(1);
    const g = Object.hasOwn(GAMES, id) ? GAMES[id] : null;
    if (playing) { playing.close(); playing = null; }
    if (g) {
      if (!menu.hidden) fromMenu = first !== true;
      menu.hidden = true; game.hidden = false;
      last = id;
      scrollTo(0, 0);
      playing = g.play;
      playing.open($(g.el));
      return;
    }
    const back = !game.hidden;
    fromMenu = false;
    menu.hidden = false; game.hidden = true;
    if (first === true) return;
    if (back && last) document.querySelector(`.game[href="#${last}"]`)?.focus({ preventScroll: true });
    else { scrollTo(0, 0); menu.querySelector('h1').focus({ preventScroll: true }); }
  }

  $('back').addEventListener('click', () => {
    if (fromMenu) history.back();
    else location.replace('#oyunlar');
  });
  addEventListener('hashchange', show);
  show(true);

  /* Kaldırılan bilgi yarışmasının ve Spider'ın telefonda kalan kayıtları silinir */
  try { for (const k of ['bilgi.yaris', 'bilgi.rekor', 'bilgi.gorulen', 'bilgi.skor', 'dort-oyun.spider', 'dort-oyun.spider-skor']) localStorage.removeItem(k); } catch {}

  /* İnternetsiz çalışma */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
  }
}
