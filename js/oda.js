/* Misafir oyuncu: masayı kuranın telefonu oyunu yönetir, misafirler kendi telefonundan oynar.
   Sahip her çizimde misafire onun koltuğundan görünen durumu yollar; kapalı kart ve taşlar gönderilmez.
   Misafir yalnızca hamlesini bildirir, kurala uyup uymadığına sahibin telefonu bakar.
   Her oyun Oda.ac ile şunları verir: yer (misafirin oturabileceği koltuklar), esle(p) (koltuğu p'nin gözünden çevirir),
   gorus(p), hamle(p, e), degis(p, geldi) ve misafir telefonunda goster(v). */
const Oda = (() => {
  const SUNUCU = globalThis.ODA_SUNUCU ?? 'wss://oyun-odasi.ADRES.workers.dev/oda/', HARF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', BEKLE = 20000, SURE = 12 * 3600e3;
  const kayit = Ortak.store('dort-oyun.oda', d => typeof d.kod === 'string' && typeof d.kim === 'string');
  const kimlik = () => Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Ortak.rnd(36)]).join('');
  /* konuk: sıra sıra misafirler {kim, bag, saat}; çıkanın yeri null kalır */
  let rol = '', kod = '', kim = '', ws = null, oyun = null, konuk = [], son = new Map(), deneme = 0, sayac = 0, yokla = 0, evde = false, kopuk = false, insanlar = [], dinleyen = () => {}, ekran = () => {};

  const yeri = i => oyun?.yer[i] ?? -1;
  const konukNo = p => konuk.findIndex((k, i) => k && yeri(i) === p);
  /* p koltuğunda misafir var mı; bağlantısı kopan 20 saniye beklenir */
  const insan = p => rol === 'ev' && p > 0 && konukNo(p) >= 0 && !konuk[konukNo(p)].gitti;
  const im = p => (rol === 'ev' ? insan(p) : rol === 'misafir' && insanlar.includes(p)) ? ' insan' : '';
  const yolla = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

  /* Karşıdan gelen yazı ekrana HTML olarak giremez */
  const oku = s => { try { return JSON.parse(s, (k, x) => typeof x === 'string' ? x.replace(/[<>&"]/g, '') : x); } catch { return null; } };

  function yay() {
    if (rol !== 'ev') return;
    const dolu = [0, ...konuk.map((k, i) => k && !k.gitti ? yeri(i) : -1).filter(p => p > 0)];
    konuk.forEach((k, i) => {
      if (!k?.bag) return;
      const p = yeri(i), v = p > 0 ? oyun.gorus(p) : null, e = p > 0 ? oyun.esle(p) : null;
      const d = JSON.stringify({ o: oyun?.id ?? '', v, i: v ? dolu.filter(q => q !== p).map(e) : [], y: !oyun || p > 0 });
      if (son.get(k.kim) === d) return;
      son.set(k.kim, d); yolla({ k: k.kim, d: JSON.parse(d) });
    });
  }
  const degisti = () => { ekran(); yay(); };
  function yerlesti(i, geldi) { const p = yeri(i); if (p > 0) oyun.degis?.(p, geldi); }

  function geldi(id) {
    let i = konuk.findIndex(k => k?.kim === id);
    son.delete(id);
    if (i < 0) {
      i = konuk.findIndex(k => !k);
      if (i < 0) i = konuk.findIndex(k => k.gitti);
      if (i < 0) i = konuk.length;
      konuk[i] = { kim: id, bag: true };
      yerlesti(i, true);
    } else {
      const k = konuk[i], yeni = k.gitti;
      clearTimeout(k.saat); k.bag = true; k.gitti = false;
      if (yeni) yerlesti(i, true);
    }
    degisti();
  }
  function cikti(id, hemen) {
    const i = konuk.findIndex(k => k?.kim === id), k = konuk[i];
    if (!k) return;
    k.bag = false; clearTimeout(k.saat);
    const bitir = () => { const var_ = !k.gitti; k.gitti = true; if (hemen) konuk[i] = null; if (var_) yerlesti(i, false); degisti(); };
    if (hemen) bitir(); else { k.saat = setTimeout(bitir, BEKLE); ekran(); }
  }

  function al(m) {
    if (rol === 'ev') {
      if (m.g) geldi(m.g);
      else if (m.c) cikti(m.c);
      else if (m.k && m.d) {
        const i = konuk.findIndex(k => k?.kim === m.k), p = yeri(i);
        if (m.d.kalk) return cikti(m.k, true);
        if (i < 0 || p <= 0 || m.d.o !== oyun.id) return;
        /* Bozuk ya da kurala aykırı hamle oyunu durduramaz; misafire son durum yeniden gider */
        try { oyun.hamle(p, m.d.e ?? {}); } catch (e) { console.warn('hamle', e); }
        son.delete(m.k); yay();
      }
    } else if ('ev' in m) { evde = m.ev; ekran(); }
    else if (m.d) { evde = true; insanlar = m.d.i ?? []; dinleyen(m.d); ekran(); }
  }

  function baglan() {
    clearTimeout(sayac); clearInterval(yokla);
    const w = ws = new WebSocket(`${SUNUCU}${kod}?kim=${kim}${rol === 'ev' ? '&kur=1' : ''}`);
    let cevap = Date.now();
    w.onopen = () => { deneme = 0; kopuk = false; ekran(); };
    w.onmessage = e => { if (w !== ws) return; cevap = Date.now(); if (e.data !== '!') { const m = oku(e.data); if (m) al(m); } };
    w.onclose = e => {
      if (w !== ws) return;
      clearInterval(yokla);
      if (e.code === 4009 && rol === 'ev') { kod = yeniKod(); sakla(); return baglan(); }
      const neden = { 4000: 'Bağlanılamadı', 4001: 'Bu masa başka bir ekranda açık', 4003: 'Masadan kaldırıldın', 4004: 'Böyle bir masa yok ya da kapandı', 4008: 'Masa dolu', 4029: 'Bağlantı kesildi' }[e.code];
      if (neden) return birak(neden);
      kopuk = true; ekran();
      sayac = setTimeout(baglan, Math.min(8000, 500 * 2 ** deneme++));
    };
    /* Telefon ağ değiştirince kopukluk hemen anlaşılmaz; cevap gelmezse yeniden bağlanılır */
    yokla = setInterval(() => { if (Date.now() - cevap > 25000) { w.close(); w.onclose({ code: 0 }); } else if (w.readyState === 1) w.send('?'); }, 10000);
  }
  const yeniKod = () => Array.from({ length: 5 }, () => HARF[Ortak.rnd(HARF.length)]).join('');
  const sakla = () => kayit.save({ kod, kim, rol, t: Date.now() });

  function birak(neden = '') {
    const eski = ws, onceki = rol;
    ws = null; rol = ''; kopuk = false; evde = false; insanlar = [];
    clearTimeout(sayac); clearInterval(yokla);
    try { eski?.close(); } catch {}
    try { localStorage.removeItem('dort-oyun.oda'); } catch {}
    const gidenler = konuk.map((k, i) => { clearTimeout(k?.saat); return k && !k.gitti ? i : -1; }).filter(i => i >= 0);
    konuk = []; son.clear();
    if (onceki === 'ev') for (const i of gidenler) yerlesti(i, false);
    ekran(neden, onceki);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden && rol && ws?.readyState !== 1) { deneme = 0; baglan(); } });

  return {
    get misafir() { return rol === 'misafir'; }, get rol() { return rol; }, get kod() { return kod; }, get evde() { return evde; }, get kopuk() { return kopuk; },
    get konuklar() { return konuk.map((k, i) => k && !k.gitti ? { kim: k.kim, no: i + 1, yer: yeri(i), bag: k.bag } : null).filter(Boolean); },
    insan, im, yay,
    ac(o) { oyun = o; if (rol === 'ev') konuk.forEach((k, i) => { if (k && !k.gitti) yerlesti(i, true); }); yay(); },
    kapat() { oyun = null; yay(); },
    gonder: e => yolla({ o: oyun?.id, e }),
    dinle(f, e) { dinleyen = f; ekran = e; },
    kur() { rol = 'ev'; kod = yeniKod(); kim = kimlik(); konuk = []; sakla(); baglan(); oyun && yay(); ekran(); },
    katil(k) {
      const d = kayit.load();
      if (d?.kod === k && d.rol === 'ev') return this.don();
      rol = 'misafir'; kod = k; kim = d?.kod === k ? d.kim : kimlik(); evde = false; sakla(); baglan(); ekran();
    },
    /* Sayfa yenilenince masa sahibinin odası sürer */
    don() { const d = kayit.load(); if (d?.rol !== 'ev' || Date.now() - d.t > SURE) return false; rol = 'ev'; kod = d.kod; kim = d.kim; baglan(); ekran(); return true; },
    at(id) { yolla({ at: id }); cikti(id, true); },
    birak() { if (rol === 'ev') yolla({ kapat: true }); else yolla({ kalk: true }); birak(); }
  };
})();
