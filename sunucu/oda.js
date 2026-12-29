/* Oyun odası sunucusu (Cloudflare Worker + Durable Object). Yalnızca mesaj taşır: oyunu masayı kuranın telefonu yönetir.
   Kart, taş ya da kişisel bilgi saklanmaz; odada yalnızca masa sahibinin anahtarı durur ve 12 saat sonra silinir.
   Sahipten sunucuya {k: misafir, d}, misafire {d} ya da {ev: sahip bağlı mı}, sahibe {k, d}, {g: gelen} ya da {c: çıkan}. */
const SURE = 12 * 3600e3, EN_COK = 8, BOY = 65536, HIZ = 60, SESSIZ = 10000;
const IZINLI = /^https:\/\/hadiamk\.github\.io$|^http:\/\/localhost(:\d+)?$/;

export default {
  fetch(istek, env) {
    const u = new URL(istek.url), kod = u.pathname.match(/^\/oda\/([A-HJ-NP-Z2-9]{5})$/)?.[1];
    if (!kod) return new Response('Oyun Salonu oda sunucusu', { status: u.pathname === '/' ? 200 : 404 });
    if (!IZINLI.test(istek.headers.get('Origin') ?? '')) return new Response('Yasak', { status: 403 });
    if (istek.headers.get('Upgrade') !== 'websocket' && !(istek.method === 'POST' && u.searchParams.has('ist'))) return new Response('WebSocket gerekir', { status: 426 });
    return env.ODA.get(env.ODA.idFromName(kod)).fetch(istek);
  }
};

/* Canlı bağlantının geçmediği telefonlar sıradan isteklerle konuşur; odaya WebSocket gibi görünür.
   Mesajlar telefon aldığını bildirene kadar bekler, böylece yarıda kalan istek mesaj yitirmez. */
class Hat {
  constructor(no) { this.no = no; this.ek = null; this.kuyruk = []; this.ilk = 0; this.gelen = 0; this.kod = null; this.uyan = null; this.sus = 0; this.sira = 0; }
  serializeAttachment(v) { this.ek = v; }
  deserializeAttachment() { return this.ek; }
  send(s) { if (this.kod !== null) throw Error('kapalı'); this.kuyruk.push(s); if (this.kuyruk.length > 1000) this.close(0); this.uyan?.(); }
  close(kod) { this.kod ??= kod; this.uyan?.(); }
}

export class Oda {
  constructor(ctx) {
    this.ctx = ctx; this.sayac = new Map(); this.hatlar = new Map(); this.bekle = 15000;
    /* Bağlantı yoklaması odayı uyandırmaz */
    if (typeof WebSocketRequestResponsePair !== 'undefined') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('?', '!'));
  }
  async fetch(istek) {
    const q = new URL(istek.url).searchParams;
    if (q.has('ist')) return this.istek(q, istek);
    const [istemci, ws] = Object.values(new WebSocketPair());
    const kim = q.get('kim') ?? '', kur = q.get('kur') === '1', z = +q.get('z') || 0, ret = await this.ret(kim, kur, z);
    /* Reddedilen bağlantı uyutulan türden açılmaz; yoksa kapanış nedeni telefona ulaşmaz */
    if (ret) { ws.accept(); ws.close(...ret); }
    else { this.ctx.acceptWebSocket(ws); await this.gir(ws, kim, kur, z); }
    return new Response(null, { status: 101, webSocket: istemci });
  }
  /* ist: ac (gir), al (sıradaki mesajları bekle), ver (mesaj yolla, kapa ile çık). x: kapanış kodu */
  async istek(q, istek) {
    const kim = q.get('kim') ?? '', kur = q.get('kur') === '1', z = +q.get('z') || 0, no = q.get('no') ?? '', ist = q.get('ist');
    const cevap = o => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': istek.headers.get('Origin') ?? '' } });
    const yazi = await istek.text();
    let g = {};
    if (yazi.length > BOY * 16 || !/^[a-z0-9]{16,40}$/.test(no)) return cevap({ x: 4000 });
    try { g = JSON.parse(yazi) ?? {}; } catch {}
    if (ist === 'ac') {
      const ret = await this.ret(kim, kur, z);
      if (ret) return cevap({ x: ret[0] });
      const h = new Hat(no);
      this.hatlar.set(no, h); this.dinle(h);
      await this.gir(h, kim, kur, z);
      return cevap({});
    }
    const h = this.hatlar.get(no);
    if (!h) return cevap({ x: 0 });
    if (ist === 'ver') {
      if (Array.isArray(g.l)) for (let i = Math.max(0, h.gelen - g.n); i < g.l.length && h.kod === null; i++) { h.gelen = g.n + i + 1; await this.webSocketMessage(h, g.l[i]); }
      if (g.kapa) { this.webSocketClose(h); this.sil(h); }
      return cevap({});
    }
    const sira = ++h.sira;
    h.uyan?.();
    clearTimeout(h.sus);
    const at = Math.min(h.kuyruk.length, Math.max(0, g.n - h.ilk || 0));
    h.kuyruk.splice(0, at); h.ilk += at;
    if (!h.kuyruk.length && h.kod === null) await new Promise(r => { const s = setTimeout(r, this.bekle); h.uyan = () => { clearTimeout(s); r(); }; });
    if (sira === h.sira && this.hatlar.has(no)) this.dinle(h);
    return cevap({ n: h.ilk, m: h.kuyruk, ...(h.kod === null ? {} : { x: h.kod }) });
  }
  /* Bir süre istek gelmezse telefon gitmiş sayılır */
  dinle(h) { clearTimeout(h.sus); h.sus = setTimeout(() => { this.webSocketClose(h); this.sil(h); }, SESSIZ); }
  sil(h) { clearTimeout(h.sus); h.close(0); if (this.hatlar.get(h.no) === h) this.hatlar.delete(h.no); }
  bul(f) { return [...this.ctx.getWebSockets(), ...this.hatlar.values()].filter(w => { const b = w.deserializeAttachment(); return b && f(b); }); }
  yolla(liste, m) { const s = JSON.stringify(m); for (const w of liste) try { w.send(s); } catch {} }

  /* Girişe engel varsa kapanış kodu ve nedeni */
  async ret(kim, kur, z = 0) {
    if (!/^[a-z0-9]{16,40}$/.test(kim)) return [4000, 'Geçersiz'];
    /* Telefonun sonradan ulaşan eski denemesi yeni bağlantısını kapatamaz */
    if (this.bul(b => b.kim === kim && b.z > z).length) return [4010, 'Eski'];
    const ev = await this.ctx.storage.get('ev');
    if (kur) return ev && ev !== kim ? [4009, 'Kod dolu'] : null;
    if (!ev || ev === kim) return [4004, 'Masa yok'];
    return this.bul(b => !b.ev && b.kim !== kim).length >= EN_COK ? [4008, 'Masa dolu'] : null;
  }
  async gir(ws, kim, kur, z = 0) {
    if (kur) { await this.ctx.storage.put('ev', kim); await this.ctx.storage.setAlarm(Date.now() + SURE); }
    const eski = this.bul(b => b.kim === kim);
    ws.serializeAttachment({ kim, ev: kur, z });
    for (const w of eski) { w.serializeAttachment(null); w.close(4001, 'Başka yerden bağlandın'); }
    if (kur) {
      this.yolla(this.bul(b => !b.ev), { ev: true });
      for (const w of this.bul(b => !b.ev)) this.yolla([ws], { g: w.deserializeAttachment().kim });
    } else {
      const sahip = this.bul(b => b.ev);
      this.yolla([ws], { ev: sahip.length > 0 }); this.yolla(sahip, { g: kim });
    }
  }
  webSocketMessage(ws, s) {
    const b = ws.deserializeAttachment(), an = Math.floor(Date.now() / 1000);
    if (!b || typeof s !== 'string') return;
    const h = this.sayac.get(b.kim);
    if (h?.an === an) h.n++; else this.sayac.set(b.kim, { an, n: 1 });
    if (s.length > BOY || h?.n > HIZ * (b.ev ? EN_COK : 1)) return ws.close(4029, 'Çok fazla');
    let m;
    try { m = JSON.parse(s); } catch { return; }
    if (!b.ev) return this.yolla(this.bul(x => x.ev), { k: b.kim, d: m });
    if (m?.at) { for (const w of this.bul(x => !x.ev && x.kim === m.at)) w.close(4003, 'Masadan kaldırıldın'); return; }
    if (m?.kapat) return this.kapat();
    this.yolla(this.bul(x => !x.ev && x.kim === m?.k), { d: m?.d });
  }
  webSocketClose(ws) {
    const b = ws.deserializeAttachment();
    if (!b) return;
    ws.serializeAttachment(null); this.sayac.delete(b.kim);
    if (b.ev) this.yolla(this.bul(x => !x.ev), { ev: false });
    else this.yolla(this.bul(x => x.ev), { c: b.kim });
  }
  webSocketError(ws) { this.webSocketClose(ws); }
  async kapat() {
    for (const w of [...this.ctx.getWebSockets(), ...this.hatlar.values()]) { w.serializeAttachment(null); w.close(4004, 'Masa kapandı'); }
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  alarm() { return this.kapat(); }
}
