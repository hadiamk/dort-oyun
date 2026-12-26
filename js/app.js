{
  const $ = id => document.getElementById(id);

  /* Yeni oyun yazıldıkça bu listeye bağlanacak. */
  const GAMES = {
    'mayin-tarlasi': { art: 'mayin', name: 'Mayın Tarlası', info: 'Tek kişilik', play: Mayin, el: 'mayin' },
    'tavla':         { art: 'tavla', name: 'Tavla',         info: 'Sen ve 1 bilgisayar rakip', play: Tavla, el: 'tv' },
    'batak':         { art: 'batak', name: 'Batak',         info: 'Sen ve 3 bilgisayar rakip' },
    'okey-101':      { art: 'okey',  name: '101 Okey',      info: 'Sen ve 3 bilgisayar rakip' }
  };
  const menu = $('menu'), game = $('game'), stage = $('stage');
  let playing = null, last = null, fromMenu = false;

  for (const a of document.querySelectorAll('.game')) {
    a.insertAdjacentHTML('beforeend', ART[GAMES[a.hash.slice(1)].art]);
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
      stage.hidden = !!g.play;
      if (g.play) {
        playing = g.play;
        playing.open($(g.el));
        return;
      }
      stage.className = g.art;
      $('art').innerHTML = ART[g.art];
      $('name').textContent = g.name;
      $('info').textContent = g.info;
      if (first !== true) $('name').focus({ preventScroll: true });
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
