{
  const $ = id => document.getElementById(id);

  const GAMES = {
    'yaris':         { play: Yaris, el: 'yr' },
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

  function show(first) {
    const id = location.hash.slice(1);
    const g = Object.hasOwn(GAMES, id) ? GAMES[id] : null;
    if (playing) { playing.close(); playing = null; }
    if (g) {
      if (!menu.hidden) fromMenu = first !== true;
      menu.hidden = true; game.hidden = false;
      last = id;
      $('back-text').textContent = id === 'yaris' ? 'Ana sayfa' : 'Oyunlar';
      scrollTo(0, 0);
      playing = g.play;
      playing.open($(g.el));
      return;
    }
    const oyunlar = id === 'oyunlar', back = game.hidden === false;
    fromMenu = false;
    menu.hidden = false; game.hidden = true;
    $('ev').hidden = oyunlar; $('oyunlar').hidden = !oyunlar;
    for (const a of $('sekmeler').children) {
      if (a.hash === (oyunlar ? '#oyunlar' : '#yarisma')) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    if (!oyunlar) Yaris.anaSayfa($('ev'));
    if (first === true) return;
    if (back && oyunlar && last) document.querySelector(`.game[href="#${last}"]`)?.focus({ preventScroll: true });
    else { scrollTo(0, 0); (oyunlar ? $('oyunlar') : $('ev')).querySelector('h1').focus({ preventScroll: true }); }
  }

  $('back').addEventListener('click', () => {
    if (fromMenu) history.back();
    else location.replace(last === 'yaris' ? '#yarisma' : '#oyunlar');
  });
  /* Sekmeler geçmişe yeni sayfa eklemez */
  $('sekmeler').addEventListener('click', e => {
    const a = e.target.closest('a');
    if (a) { e.preventDefault(); location.replace(a.hash); }
  });
  addEventListener('hashchange', show);
  show(true);

  /* İnternetsiz çalışma */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
  }
}
