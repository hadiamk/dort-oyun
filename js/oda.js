/* Misafir oyuncu: masayı kuranın telefonu oyunu yönetir, misafirler kendi telefonundan oynar.
   Sahip her çizimde misafire onun koltuğundan görünen durumu yollar; kapalı kart ve taşlar gönderilmez.
   Misafir yalnızca hamlesini bildirir, kurala uyup uymadığına sahibin telefonu bakar.
   Her oyun Oda.ac ile şunları verir: yer (misafirin oturabileceği koltuklar), esle(p) (koltuğu p'nin gözünden çevirir),
   gorus(p), hamle(p, e), degis(p, geldi) ve misafir telefonunda goster(v). */
const Oda = (() => {
  const SUNUCU = globalThis.ODA_SUNUCU ?? 'wss://oyun-odasi.pages.dev/oda/', HARF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', BEKLE = 20000, SURE = 12 * 3600e3;
  const kayit = Ortak.store('dort-oyun.oda', d => typeof d.kod === 'string' && typeof d.kim === 'string');
  /* Son açılan bağlantı sıradan istekse o gün önce o denenir */
  const yolKayit = Ortak.store('dort-oyun.yol', d => typeof d.t === 'number');
  const kimlik = () => Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Ortak.rnd(36)]).join('');
  /* konuk: sıra sıra misafirler {kim, bag, saat}; çıkanın yeri null kalır */
  let rol = '', kod = '', kim = '', ws = null, oyun = null, konuk = [], son = new Map(), deneme = 0, sayac = 0, yokla = 0, evde = false, kopuk = false, bagli = false, ulasti = false, insanlar = [], dinleyen = () => {}, ekran = () => {}, duyan = () => {}, cuzdan = {};

  const yeri = i => oyun?.yer[i] ?? -1;
  const konukNo = p => konuk.findIndex((k, i) => k && yeri(i) === p);
  /* p koltuğunda misafir var mı; bağlantısı kopan 20 saniye beklenir */
  const insan = p => rol === 'ev' && p > 0 && konukNo(p) >= 0 && !konuk[konukNo(p)].gitti;
  const im = p => (rol === 'ev' ? insan(p) : rol === 'misafir' && insanlar.includes(p)) ? ' insan' : '';
  const yolla = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

  /* Bazı ağlar canlı bağlantıyı (WebSocket) geçirmez. Aynı işi sıradan isteklerle yapar, dışarıdan WebSocket gibi kullanılır */
  class Istek {
    constructor(adres) {
      this.readyState = 0; this.adres = `${adres.replace(/^ws/, 'http')}&no=${kimlik()}`; this.giden = []; this.ilk = this.gelen = 0; this.dolu = false;
      this.sor('ac', {}).then(r => { if (this.readyState) return; if ('x' in r) return this.bit(r.x); this.readyState = 1; this.onopen(); this.al(); this.bosalt(); }, () => this.bit(0));
    }
    async sor(ist, g, sure = 10000) {
      const k = new AbortController(), s = setTimeout(() => k.abort(), sure);
      try { const r = await fetch(`${this.adres}&ist=${ist}`, { method: 'POST', body: JSON.stringify(g), credentials: 'omit', cache: 'no-store', signal: k.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(s); }
    }
    /* Tek istek takılırsa bağlantı kopmuş sayılmaz */
    async israr(...a) { for (let i = 0; ; i++) try { return await this.sor(...a); } catch (e) { if (i === 2 || this.readyState !== 1) throw e; await new Promise(r => setTimeout(r, 500)); } }
    async al() {
      try {
        while (this.readyState === 1) {
          const r = await this.israr('al', { n: this.gelen }, 25000);
          this.onmessage({ data: '!' });
          for (const s of (r.m ?? []).slice(this.gelen - r.n)) { if (this.readyState !== 1) return; this.gelen++; this.onmessage({ data: s }); }
          if ('x' in r) return this.bit(r.x);
        }
      } catch { this.bit(0); }
    }
    async bosalt() {
      if (this.dolu || this.readyState !== 1) return;
      this.dolu = true;
      try {
        while (this.giden.length && this.readyState === 1) {
          const l = this.giden.slice(0, 40), r = await this.israr('ver', { n: this.ilk, l });
          if ('x' in r) return this.bit(r.x);
          this.giden.splice(0, l.length); this.ilk += l.length;
        }
      } catch { this.bit(0); } finally { this.dolu = false; }
    }
    send(s) { if (s === '?') return; this.giden.push(s); this.bosalt(); }
    close() {
      if (this.readyState > 1) return;
      this.readyState = 3;
      fetch(`${this.adres}&ist=ver`, { method: 'POST', body: JSON.stringify({ n: this.ilk, l: this.giden, kapa: true }), credentials: 'omit', keepalive: true }).catch(() => {});
    }
    bit(code) { if (this.readyState > 1) return; this.readyState = 3; this.onclose({ code }); }
  }
  let istekle = false;

  /* Karşıdan gelen yazı ekrana HTML olarak giremez */
  const oku = s => { try { return JSON.parse(s, (k, x) => typeof x === 'string' ? x.replace(/[<>&"]/g, '') : x); } catch { return null; } };

  function yay() {
    if (rol !== 'ev') return;
    const dolu = [0, ...konuk.map((k, i) => k && !k.gitti ? yeri(i) : -1).filter(p => p > 0)];
    konuk.forEach((k, i) => {
      if (!k?.bag) return;
      const p = yeri(i), v = p > 0 ? oyun.gorus(p) : null;
      /* Fiş oyundan oyuna taşınır; turnuvaların fişi ayrıdır */
      if (v && oyun.para && !oyun.turnuva && cuzdan[k.kim] !== oyun.para(p)) { cuzdan[k.kim] = oyun.para(p); sakla(); }
      const e = p > 0 ? oyun.esle(p) : null;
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

  /* Sohbet: yazı kodlanmış gider, ekrana düz metin olarak basılır. Kimden -1 ise masa sahibi */
  const kodla = m => encodeURIComponent(Array.from(m.trim()).slice(0, 200).join(''));
  const coz = m => { try { return decodeURIComponent(m); } catch { return ''; } };
  const soz = (kimden, kime) => {
    const q = kimden < 0 ? 0 : yeri(kimden), p = kime < 0 ? 0 : yeri(kime);
    return { ben: kimden === kime, ev: kimden < 0, no: kimden + 1, yer: oyun && q >= 0 && p >= 0 ? oyun.esle(p)(q) : 0, o: oyun?.id ?? '' };
  };
  function dagit(kimden, m, yalniz) {
    konuk.forEach((k, i) => { if (k?.bag && (yalniz === undefined || yalniz === i)) yolla({ k: k.kim, d: { s: { ...soz(kimden, i), m } } }); });
    if (yalniz === undefined) duyan({ ...soz(kimden, -1), m: coz(m) });
  }

  function al(m) {
    if (rol === 'ev') {
      if (m.g) geldi(m.g);
      else if (m.c) cikti(m.c);
      else if (m.k && m.d) {
        const i = konuk.findIndex(k => k?.kim === m.k), p = yeri(i);
        if (m.d.kalk) return cikti(m.k, true);
        if (typeof m.d.s === 'string') {
          const k = konuk[i], an = Date.now(), t = coz(m.d.s);
          if (!k || !t.trim() || an - (k.soz ?? 0) < 300) return;
          k.soz = an; return dagit(i, kodla(t));
        }
        if (i < 0 || p <= 0 || m.d.o !== oyun.id) return;
        /* Bozuk ya da kurala aykırı hamle oyunu durduramaz; misafire son durum yeniden gider */
        try { oyun.hamle(p, m.d.e ?? {}); } catch (e) { console.warn('hamle', e); }
        son.delete(m.k); yay();
      }
    } else if ('ev' in m) { evde = m.ev; ekran(); }
    else if (m.d?.s) duyan({ ...m.d.s, m: coz(m.d.s.m) });
    else if (m.d) { evde = true; insanlar = m.d.i ?? []; dinleyen(m.d); ekran(); }
  }

  function baglan() {
    clearTimeout(sayac); clearInterval(yokla);
    if (!deneme) istekle = Date.now() - (yolKayit.load()?.t ?? 0) < 24 * 3600e3;
    const yol = istekle, w = ws = new (yol ? Istek : WebSocket)(`${SUNUCU}${kod}?kim=${kim}${rol === 'ev' ? '&kur=1' : ''}&z=${Date.now()}`);
    let cevap = Date.now(), cevapli = false;
    bagli = false;
    /* Hiç açılmayan bağlantı bırakılır, sıradaki deneme öbür yoldan yapılır */
    const acilis = setTimeout(() => { if (w === ws && w.readyState === 0) { w.close(); w.onclose({ code: 0 }); } }, yol ? 10000 : 5000);
    w.onopen = () => { clearTimeout(acilis); if (w !== ws) return; kopuk = false; bagli = ulasti = true; if (yol || yolKayit.load()?.t) yolKayit.save({ t: yol ? Date.now() : 0 }); ekran(); };
    w.onmessage = e => { if (w !== ws) return; cevap = Date.now(); cevapli = true; deneme = 0; if (e.data !== '!') { const m = oku(e.data); if (m) al(m); } };
    w.onclose = e => {
      clearTimeout(acilis);
      if (w !== ws) return;
      ws = null; bagli = false;
      clearInterval(yokla);
      if (e.code === 4009 && rol === 'ev') { kod = yeniKod(); sakla(); return baglan(); }
      const neden = { 4000: 'Bağlanılamadı', 4001: 'Bu masa başka bir ekranda açık', 4003: 'Masadan kaldırıldın', 4004: 'Böyle bir masa yok ya da kapandı', 4008: 'Masa dolu', 4029: 'Bağlantı kesildi' }[e.code];
      if (neden) return birak(neden);
      if (!cevapli) istekle = !yol;
      kopuk = true; deneme++; ekran();
      sayac = setTimeout(baglan, Math.min(8000, 250 * 2 ** deneme));
    };
    /* Telefon ağ değiştirince kopukluk hemen anlaşılmaz; cevap gelmezse yeniden bağlanılır */
    yokla = setInterval(() => { if (Date.now() - cevap > 25000) { w.close(); w.onclose({ code: 0 }); } else if (w.readyState === 1) w.send('?'); }, 10000);
  }
  const yeniKod = () => Array.from({ length: 5 }, () => HARF[Ortak.rnd(HARF.length)]).join('');
  const sakla = () => kayit.save({ kod, kim, rol, cuzdan, t: Date.now() });

  function birak(neden = '') {
    const eski = ws, onceki = rol;
    ws = null; rol = ''; kopuk = bagli = ulasti = false; evde = false; deneme = 0; insanlar = [];
    clearTimeout(sayac); clearInterval(yokla);
    try { eski?.close(); } catch {}
    try { localStorage.removeItem('dort-oyun.oda'); } catch {}
    const gidenler = konuk.map((k, i) => { clearTimeout(k?.saat); return k && !k.gitti ? i : -1; }).filter(i => i >= 0);
    konuk = []; son.clear(); cuzdan = {};
    if (onceki === 'ev') for (const i of gidenler) yerlesti(i, false);
    ekran(neden, onceki);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden && rol && ws?.readyState !== 1) { deneme = 0; baglan(); } });

  return {
    get misafir() { return rol === 'misafir'; }, get rol() { return rol; }, get kod() { return kod; }, get evde() { return evde; }, get kopuk() { return kopuk; }, get bagli() { return bagli; },
    /* Kısa kopukluk söylenmez: 'koptu' üst üste üç deneme tutmayınca, 'yok' sunucuya hiç ulaşılamayınca */
    get sorun() { return !kopuk || deneme < 3 ? '' : ulasti ? 'koptu' : 'yok'; },
    get konuklar() { return konuk.map((k, i) => k && !k.gitti ? { kim: k.kim, no: i + 1, yer: yeri(i), bag: k.bag, fis: oyun?.para && yeri(i) > 0 ? oyun.para(yeri(i)) : cuzdan[k.kim] ?? 1000 } : null).filter(Boolean); },
    insan, im, yay,
    get fisli() { return !!oyun?.para; },
    fisi: p => cuzdan[konuk[konukNo(p)]?.kim] ?? 1000,
    /* Masa sahibi misafire fiş verir; turnuvada el sürüyorsa el bitince eklenir */
    ver(id, n) {
      const i = konuk.findIndex(k => k?.kim === id), p = yeri(i);
      if (i < 0 || rol !== 'ev') return;
      let sonra = false;
      if (oyun?.para && p > 0) { sonra = oyun.ver(p, n); if (sonra === false) return; }
      else { cuzdan[id] = (cuzdan[id] ?? 1000) + n; sakla(); }
      dagit(-1, kodla(`Sana ${Ortak.fis(n)} fiş verdim${sonra ? ', el bitince eklenir' : ''}`), i);
      ekran();
    },
    soyle(m) {
      const k = kodla(m);
      if (!k || ws?.readyState !== 1) return false;
      if (rol === 'ev') dagit(-1, k); else yolla({ s: k });
      return true;
    },
    ac(o) { oyun = o; if (rol === 'ev') konuk.forEach((k, i) => { if (k && !k.gitti) yerlesti(i, true); }); yay(); },
    kapat() { oyun = null; yay(); },
    gonder: e => yolla({ o: oyun?.id, e }),
    dinle(f, e, s) { dinleyen = f; ekran = e; duyan = s; },
    kur() { rol = 'ev'; kod = yeniKod(); kim = kimlik(); konuk = []; cuzdan = {}; sakla(); baglan(); oyun && yay(); ekran(); },
    katil(k) {
      const d = kayit.load();
      if (d?.kod === k && d.rol === 'ev') return this.don();
      rol = 'misafir'; kod = k; kim = d?.kod === k ? d.kim : kimlik(); evde = false; sakla(); baglan(); ekran();
    },
    /* Sayfa yenilenince masa sahibinin odası sürer */
    don() { const d = kayit.load(); if (d?.rol !== 'ev' || Date.now() - d.t > SURE) return false; rol = 'ev'; kod = d.kod; kim = d.kim; cuzdan = d.cuzdan ?? {}; baglan(); ekran(); return true; },
    at(id) { yolla({ at: id }); cikti(id, true); },
    birak() { if (rol === 'ev') yolla({ kapat: true }); else yolla({ kalk: true }); birak(); }
  };
})();
