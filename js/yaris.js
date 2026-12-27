/* Bilgi yarışması ekranları: ana sayfa (bir yarış seçme) ve yarışın kendisi */
const Yaris = (() => {
  const K = YarisKural, $ = id => document.getElementById(id), kar = Ortak.shuffle, fis = Ortak.fis;
  const SORU = new Map(SORULAR.map(q => [q.id, q]));
  const nesne = d => typeof d === 'object' && !Array.isArray(d);
  const kayit = Ortak.store('bilgi.yaris', d => K.gecerli(d, SORULAR));
  const rekorlar = Ortak.store('bilgi.rekor', nesne);
  const gecmis = Ortak.store('bilgi.gorulen', Array.isArray);
  /* Son 20 yarış, yenisi önde */
  const skorlar = Ortak.store('bilgi.skor', Array.isArray);
  const HARF = 'ABCD';
  /* Kategori işaretleri, 24x24 çizgi */
  const CIZIM = {
    tarih: 'M4 20h16M5 9h14M12 4l8 5H4zM7 9v8M12 9v8M17 9v8M5 17h14',
    cografya: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
    bilim: 'M9 3h6M10 3v6L4.500 18.500A1.700 1.700 0 0 0 6 21h12a1.700 1.700 0 0 0 1.500-2.500L14 9V3M7.500 15h9',
    edebiyat: 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
    sanat: 'M12 3a9 9 0 1 0 0 18c2 0 2-1.500 1.500-2.500-.7-1.500.3-3 2-3H18a3 3 0 0 0 3-3C21 7 17 3 12 3zM7.500 12h.01M9.500 7.500h.01M14.500 7.500h.01',
    spor: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.500 5 4 5M16 6h4c0 3-1.500 5-4 5M12 14v4M8 20h8M9.500 18h5'
  };
  const isaret = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${CIZIM[k]}"/></svg>`;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const katAd = k => KATEGORILER[k] ?? 'Karışık';

  let ev, root, S = null, saat = null, son = 0;
  const q = () => SORU.get(S.sorular[S.no]);
  const rekor = k => rekorlar.load()?.[k || 'karisik'] ?? 0;
  const goruldu = id => gecmis.save([...(gecmis.load() ?? []).filter(x => x !== id), id]);
  const save = () => kayit.save(S);
  /* Skoru ve rekoru bir kez yazar */
  function isle(Y) {
    if (Y.islendi) return;
    Y.islendi = true; Y.rekor = Y.puan > rekor(Y.kat);
    if (Y.rekor) rekorlar.save({ ...rekorlar.load(), [Y.kat || 'karisik']: Y.puan });
    skorlar.save([{ kat: Y.kat, puan: Y.puan, dogru: K.dogru(Y), tarih: Date.now() }, ...(skorlar.load() ?? [])].slice(0, 20));
  }

  /* Ana sayfa */
  function anaSayfa(el) {
    if (!ev) {
      ev = el;
      ev.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.kat !== undefined) basla(b.dataset.kat);
        else if (b.id === 'ev-devam') location.hash = '#yaris';
      });
    }
    ciz();
  }
  function ciz() {
    const y = kayit.load(), acik = y && y.faz !== 'bitti' && !K.yandi(y), son = (skorlar.load() ?? []).slice(0, 5);
    const puan = k => rekor(k) ? `Rekor ${fis(rekor(k))}` : 'Henüz oynamadın';
    const gun = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
    ev.innerHTML = `
      <header><h1 tabindex="-1">Bilgi Yarışması</h1></header>
      <div class="ic">
        ${acik ? `<button type="button" id="ev-devam"><span><b>Yarışa devam et</b><small>${katAd(y.kat)}, ${y.no + 1}. soru, ${fis(y.puan)} puan</small></span><svg viewBox="0 0 12 20" aria-hidden="true"><path d="m2 2 8 8-8 8"/></svg></button>` : ''}
        <button type="button" id="ev-karisik" data-kat=""><b>Bütün konular</b><small>Kolaydan zora gider, ilk yanlışta biter</small><em>${puan('')}</em></button>
        <h2>Konunu seç</h2>
        <div id="ev-katlar">${Object.entries(KATEGORILER).map(([k, ad]) => `<button type="button" data-kat="${k}">${isaret(k)}<b>${ad}</b><small>${puan(k)}</small></button>`).join('')}</div>
        ${son.length ? `<h2>Son skorların</h2>
        <ol id="ev-skor">${son.map(x => `<li><span><b>${katAd(x.kat)}</b><small>${x.dogru} doğru, ${gun(x.tarih)}</small></span><strong>${fis(x.puan)}</strong></li>`).join('')}</ol>` : ''}
      </div>`;
  }

  function basla(kat) {
    /* Yarım bırakılan yarışın puanı kaybolmasın */
    const eski = kayit.load();
    if (eski?.puan) isle(eski);
    S = K.yeni(SORULAR, kat, gecmis.load() ?? [], kar);
    goruldu(S.sorular[0]); save();
    if (location.hash === '#yaris') { yaz(); calis(); } else location.hash = '#yaris';
  }

  /* Süre: uygulama arka plandayken durur */
  function calis() {
    clearInterval(saat); saat = null;
    if (!S || S.faz !== 'soru' || !root || root.hidden || document.hidden) return;
    son = performance.now();
    saat = setInterval(() => {
      const t = performance.now(), once = Math.ceil(S.kalan);
      S.kalan = Math.max(0, S.kalan - (t - son) / 1000); son = t;
      if (!S.kalan) return cevap(-1);
      sure();
      if (Math.ceil(S.kalan) !== once) save();
    }, 100);
  }
  function sure() {
    const n = Math.ceil(S.kalan);
    $('yr-sure').style.setProperty('--dolu', Math.min(1, S.kalan / K.SURE));
    $('yr-sure').classList.toggle('az', S.faz === 'soru' && n <= 5);
    $('yr-sn').textContent = n;
  }

  function cevap(sik) {
    if (!K.cevapla(S, q(), sik)) return;
    if (K.yandi(S)) isle(S);
    calis(); save(); yaz();
    $('yr-sonraki').focus({ preventScroll: true });
    /* Küçük ekranda açıklama da görünsün */
    scrollTo(0, document.documentElement.scrollHeight);
  }
  function ilerle() {
    K.sonraki(S, SORULAR, gecmis.load() ?? [], kar);
    if (S.faz === 'bitti') isle(S); else goruldu(S.sorular[S.no]);
    save(); yaz(); calis(); scrollTo(0, 0);
    root.querySelector('h2').focus({ preventScroll: true });
  }

  const aciklama = (x, verilen) => x.bilgi || (verilen > 0 && x.karsilik ? `${x.siklar[verilen]} şununla eşleşir: ${x.karsilik[verilen]}` : '');
  function yaz() { if (S.faz === 'bitti') sonuc(); else soru(); }
  function soru() {
    const x = q(), acik = S.faz === 'soru', verilen = acik ? null : S.cevaplar[S.no];
    const joker = (id, ad, var_) => `<button type="button" data-joker="${id}" ${var_ ? '' : 'disabled'}>${ad}</button>`;
    root.innerHTML = `
      <div id="yr-ust"><p><b>${S.no + 1}.</b> soru</p><ol aria-hidden="true">${[1, 2, 3].map(z => `<li class="${z < x.zorluk ? 'dogru' : z > x.zorluk ? '' : verilen ? 'yanlis' : 'simdi'}"></li>`).join('')}</ol><p><b>${fis(S.puan)}</b> puan</p></div>
      <div id="yr-soru">
        <p class="konu">${katAd(x.kat)}, ${ZORLUKLAR[x.zorluk].toLocaleLowerCase('tr')}</p>
        <h2 tabindex="-1">${esc(x.soru)}</h2>
        <div id="yr-sure" role="timer" aria-label="Kalan saniye"><i></i><span id="yr-sn"></span></div>
      </div>
      <div id="yr-siklar">${S.dizi[S.no].map((s, i) => {
        const cls = acik ? '' : s === 0 ? 'dogru' : s === verilen ? 'yanlis' : 'sonuk';
        const ek = cls === 'dogru' ? ' <span class="gizli-yazi">(doğru cevap)</span>' : cls === 'yanlis' ? ' <span class="gizli-yazi">(senin cevabın, yanlış)</span>' : '';
        return `<button type="button" data-sik="${s}" class="${cls}${S.gizli.includes(s) ? ' elendi' : ''}" ${acik && !S.gizli.includes(s) ? '' : 'disabled'}><i aria-hidden="true">${cls === 'dogru' ? '✓' : cls === 'yanlis' ? '✕' : HARF[i]}</i><span>${esc(x.siklar[s])}${ek}</span></button>`;
      }).join('')}</div>
      ${acik ? `<div id="yr-joker" role="group" aria-label="Jokerler">${joker('yari', 'Yarı yarıya', S.joker.yari)}${joker('degis', 'Soruyu değiştir', S.joker.degis)}${joker('sure', `+${K.EK} saniye`, S.joker.sure)}</div>`
        : `<div id="yr-bilgi" role="status"><p><b>${verilen === 0 ? `Doğru, ${fis(S.kazanc)} puan` : verilen < 0 ? 'Süre bitti' : 'Yanlış'}</b>${esc(aciklama(x, verilen))}</p></div>
        <button type="button" id="yr-sonraki" class="buyuk">${verilen ? 'Sonucu gör' : 'Sonraki soru'}</button>`}`;
    sure();
  }
  function sonuc() {
    const yanlis = S.sorular.map((id, i) => [SORU.get(id), S.cevaplar[i]]).filter(([, c]) => c !== 0);
    root.innerHTML = `
      <div id="yr-sonuc"><p>${katAd(S.kat)}</p>
        <h2 tabindex="-1">${fis(S.puan)} puan</h2>
        <p>${K.dogru(S)} doğru cevap${S.rekor ? ', yeni rekor!' : `. Rekorun ${fis(rekor(S.kat))}`}</p></div>
      <button type="button" id="yr-tekrar" class="buyuk">Yeniden yarış</button>
      <button type="button" id="yr-ev" class="ikinci">Başka konu seç</button>
      ${yanlis.length ? `<div id="yr-yanlis"><h3>Kaçırdığın soru</h3><ul>${yanlis.map(([x, c]) => `<li><p>${esc(x.soru)}</p><b>${esc(x.siklar[0])}</b><small>${c < 0 ? 'Süre bitti' : `Senin cevabın: ${esc(x.siklar[c])}`}</small></li>`).join('')}</ul></div>` : ''}`;
  }

  function init(el) {
    root = el;
    root.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const j = b.dataset.joker;
      if (b.dataset.sik) cevap(+b.dataset.sik);
      else if (b.id === 'yr-sonraki') ilerle();
      else if (b.id === 'yr-tekrar') basla(S.kat);
      else if (b.id === 'yr-ev') $('back').click();
      else if (j) {
        if (j === 'yari') K.yariYariya(S, kar);
        else if (j === 'sure') K.ekSure(S);
        else { K.degistir(S, q(), SORULAR, gecmis.load() ?? [], kar); goruldu(S.sorular[S.no]); }
        save(); yaz();
        root.querySelector('h2').focus({ preventScroll: true });
      }
    });
    document.addEventListener('visibilitychange', () => { if (S && !root.hidden) { calis(); save(); } });
  }
  return {
    anaSayfa,
    open(el) {
      if (!root) init(el);
      S = kayit.load();
      if (!S) return location.replace('#');
      el.hidden = false;
      yaz(); calis();
    },
    close() { if (S) save(); root.hidden = true; calis(); }
  };
})();
