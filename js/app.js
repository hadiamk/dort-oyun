{
  const $ = id => document.getElementById(id);

  const GAMES = {
    'tavla':         { play: Tavla, el: 'tv' },
    'batak':         { play: Batak, el: 'bt' },
    'okey-101':      { play: Okey, el: 'ok' },
    'blackjack':     { play: Blackjack, el: 'bj' },
    'texas-holdem':  { play: Holdem, el: 'hd' },
    'turk-pokeri':   { play: Turk, el: 'tp' },
    'kilic':         { play: Kilic, el: 'kl' },
    'barbut':        { play: Barbut, el: 'bb' },
    'sudoku':        { play: Sudoku, el: 'sd' }
  };
  const menu = $('menu'), game = $('game');
  let playing = null, last = null, fromMenu = false, acik = '';

  function ekran(g) {
    if (playing) { playing.close(); playing = null; }
    menu.hidden = !!g; game.hidden = !g;
    if (g) scrollTo(0, 0);
  }
  function show(first) {
    const id = location.hash.slice(1), kod = id.match(/^oda-([A-Z2-9]{5})$/)?.[1];
    if (kod) {
      if (Oda.kod !== kod || !Oda.rol) Oda.katil(kod);
      if (Oda.misafir) { ekran(null); acik = ''; pencere = false; return ciz(); }
      return location.replace('#oyunlar');
    }
    if (Oda.misafir) { Oda.birak(); acik = ''; }
    const g = Object.hasOwn(GAMES, id) ? GAMES[id] : null, back = !game.hidden, menude = !menu.hidden;
    ekran(g);
    if (g) {
      if (menude) fromMenu = first !== true;
      last = id; playing = g.play; playing.open($(g.el));
      return;
    }
    fromMenu = false;
    if (first === true) return;
    if (back && last) document.querySelector(`.game[href="#${last}"]`)?.focus({ preventScroll: true });
    else { scrollTo(0, 0); menu.querySelector('h1').focus({ preventScroll: true }); }
  }

  /* ---- Misafir oyuncu ---- */
  let pencere = false, uyari = '', mesaj = null;
  const adres = () => `${location.origin}${location.pathname}#oda-${Oda.kod}`;
  const kisi = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4 0-8 2-8 5v2h11v-3h-1v-2h1v-1.600A13 13 0 0 0 9 13zm9-1h2v3h3v2h-3v3h-2v-3h-3v-2h3z"/></svg>';

  /* Misafirin ekranı: sahibinin açtığı oyun, onun koltuğundan */
  function geldi(d) {
    mesaj = d;
    const g = d.v && Object.hasOwn(GAMES, d.o) && GAMES[d.o];
    if (!g) { if (playing) ekran(null); acik = ''; return; }
    if (acik !== d.o) { ekran(g); acik = d.o; playing = g.play; playing.open($(g.el), d.v); } else playing.goster(d.v);
  }
  function ciz(neden, onceki) {
    if (neden !== undefined) {
      if (onceki === 'misafir') { ekran(null); acik = ''; mesaj = null; history.replaceState(null, '', '#oyunlar'); }
      uyari = neden; pencere = !!neden;
    }
    const ev = Oda.rol === 'ev', mis = Oda.misafir, k = Oda.konuklar;
    document.body.classList.toggle('misafir', mis);
    $('back-text').textContent = mis ? 'Kalk' : 'Oyunlar';
    $('oda-ac').innerHTML = kisi + (ev && k.length ? `<b>${k.length}</b>` : '');
    menu.querySelector('[data-oda]').textContent = ev ? `Masa ${Oda.kod}` : mis ? 'Masadasın' : 'Misafir çağır';
    const d = $('oda-durum');
    const s = !Oda.rol ? '' : Oda.kopuk ? 'Bağlantı koptu, yeniden bağlanılıyor' : !mis ? '' : !Oda.evde ? 'Masa sahibi bekleniyor' : !mesaj?.v ? mesaj?.y === false ? 'Bu oyunda boş yer yok, sonraki oyunu bekle' : 'Masa sahibi oyunu açınca başlayacak' : '';
    d.hidden = !s; if (d.textContent !== s) d.textContent = s;
    $('oda').hidden = !pencere;
    if (!pencere) return;
    $('oda').firstElementChild.innerHTML = (uyari ? `<p class="uyari">${uyari}</p>` : '') + (ev ? `<h2>Masan açık</h2><p>Linki ya da kodu gönder. Sen hangi oyunu açarsan misafirler de o oyuna oturur, boş yerlerde bilgisayar oynar.</p>
      <p class="oda-kod">${Oda.kod}</p><button type="button" data-is="gonder">Linki gönder</button>
      <ul>${k.map(x => `<li><span>${x.no}. misafir<small>${x.bag ? x.yer > 0 ? `${x.yer} numarada` : 'Bekliyor' : 'Bağlantısı koptu'}</small></span><button type="button" data-at="${x.kim}">Çıkar</button></li>`).join('') || '<li>Henüz gelen yok</li>'}</ul>
      <button type="button" class="sade" data-is="kapat">Masayı kapat</button><button type="button" class="vazgec" data-is="tamam">Oyuna dön</button>`
      : mis ? `<h2>Masa ${Oda.kod}</h2><p>Oyunu masa sahibi açar ve yeni eli o başlatır.</p><button type="button" data-is="tamam">Oyuna dön</button><button type="button" class="vazgec" data-is="kapat">Masadan kalk</button>`
      : `<h2>Misafir oyuncu</h2><p>Herkes kendi telefonundan oynar. İnternet gerekir, üyelik gerekmez.</p><button type="button" data-is="kur">Masa kur</button>
      <form><label for="oda-gir">Kodun varsa yaz</label><input id="oda-gir" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC23"><button class="sade">Masaya otur</button></form><button type="button" class="vazgec" data-is="tamam">Vazgeç</button>`);
  }
  async function gonder() {
    try { if (navigator.share) return await navigator.share({ title: 'Oyun Salonu', text: `Masaya gel, kod ${Oda.kod}`, url: adres() }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(adres()); uyari = 'Link kopyalandı'; } catch { uyari = adres(); }
    ciz();
  }
  Oda.dinle(geldi, ciz);
  document.addEventListener('click', e => {
    if (e.target.closest('[data-oda]')) { pencere = true; uyari = ''; return ciz(); }
    const b = e.target.closest('#oda button');
    if (!b) return;
    const is = b.dataset.is;
    if (b.dataset.at) Oda.at(b.dataset.at);
    else if (is === 'kur') { uyari = ''; Oda.kur(); }
    else if (is === 'gonder') gonder();
    else if (is === 'tamam') { pencere = false; uyari = ''; ciz(); }
    else if (is === 'kapat') { if (Oda.misafir) location.hash = '#oyunlar'; else Oda.birak(); pencere = false; ciz(); }
  });
  $('oda').addEventListener('submit', e => {
    e.preventDefault();
    const k = $('oda-gir').value.trim().toUpperCase();
    if (/^[A-HJ-NP-Z2-9]{5}$/.test(k)) location.hash = `#oda-${k}`;
    else { uyari = 'Kod 5 harf ya da rakamdır'; ciz(); $('oda-gir').value = k; }
  });

  $('back').addEventListener('click', () => {
    if (fromMenu && !Oda.misafir) history.back();
    else location.replace('#oyunlar');
  });
  addEventListener('hashchange', show);
  if (!location.hash.startsWith('#oda-')) Oda.don();
  show(true); ciz();

  /* Kaldırılan oyunların telefonda kalan kayıtları silinir */
  try { for (const k of ['bilgi.yaris', 'bilgi.rekor', 'bilgi.gorulen', 'bilgi.skor', 'dort-oyun.spider', 'dort-oyun.spider-skor', 'dort-oyun.mayin', 'dort-oyun.soliter', 'dort-oyun.soliter-skor']) localStorage.removeItem(k); } catch {}

  /* İnternetsiz çalışma */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch {}
  }
}
