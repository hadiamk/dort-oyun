{
  const $ = id => document.getElementById(id);

  const GAMES = {
    'mayin-tarlasi': { play: Mayin, el: 'mayin' },
    'tavla':         { play: Tavla, el: 'tv' },
    'batak':         { play: Batak, el: 'bt' },
    'blackjack':     { play: Blackjack, el: 'bj' },
    'texas-holdem':  { play: Holdem, el: 'hd' },
    'kilic':         { play: Kilic, el: 'kl' },
    'barbut':        { play: Barbut, el: 'bb' },
    'sudoku':        { play: Sudoku, el: 'sd' }
  };
  const menu = $('menu'), game = $('game');
  let playing = null, last = null, fromMenu = false;

  for (const a of document.querySelectorAll('.game')) {
    a.addEventListener('click', () => { fromMenu = true; });
  }

  function show(first) {
    const id = location.hash.slice(1);
    const g = Object.hasOwn(GAMES, id) ? GAMES[id] : null;
    if (playing) { playing.close(); playing = null; }
    menu.hidden = !!g;
    game.hidden = !g;
    if (g) {
      last = id;
      scrollTo(0, 0);
      playing = g.play;
      playing.open($(g.el));
    } else {
      fromMenu = false;
      if (first !== true && last) document.querySelector(`.game[href="#${last}"]`).focus({ preventScroll: true });
    }
  }

  $('back').addEventListener('click', () => {
    if (fromMenu) history.back();
    else location.replace('#ana-menu');
  });
  addEventListener('hashchange', show);
  show(true);

  /* İnternetsiz çalışma */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
  }
}
