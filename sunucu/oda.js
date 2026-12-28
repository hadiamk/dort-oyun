/* Oyun odası sunucusu (Cloudflare Worker + Durable Object). Yalnızca mesaj taşır: oyunu masayı kuranın telefonu yönetir.
   Kart, taş ya da kişisel bilgi saklanmaz; odada yalnızca masa sahibinin anahtarı durur ve 12 saat sonra silinir.
   Sahipten sunucuya {k: misafir, d}, misafire {d} ya da {ev: sahip bağlı mı}, sahibe {k, d}, {g: gelen} ya da {c: çıkan}. */
const SURE = 12 * 3600e3, EN_COK = 8, BOY = 65536, HIZ = 60;
const IZINLI = /^https:\/\/hadiamk\.github\.io$|^http:\/\/localhost(:\d+)?$/;

export default {
  fetch(istek, env) {
    const u = new URL(istek.url), kod = u.pathname.match(/^\/oda\/([A-HJ-NP-Z2-9]{5})$/)?.[1];
    if (!kod) return new Response('Oyun Salonu oda sunucusu', { status: u.pathname === '/' ? 200 : 404 });
    if (!IZINLI.test(istek.headers.get('Origin') ?? '')) return new Response('Yasak', { status: 403 });
    if (istek.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket gerekir', { status: 426 });
    return env.ODA.get(env.ODA.idFromName(kod)).fetch(istek);
  }
};

export class Oda {
  constructor(ctx) {
    this.ctx = ctx; this.sayac = new Map();
    /* Bağlantı yoklaması odayı uyandırmaz */
    if (typeof WebSocketRequestResponsePair !== 'undefined') ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('?', '!'));
  }
  async fetch(istek) {
    const q = new URL(istek.url).searchParams, [istemci, ws] = Object.values(new WebSocketPair());
    const kim = q.get('kim') ?? '', kur = q.get('kur') === '1', ret = await this.ret(kim, kur);
    /* Reddedilen bağlantı uyutulan türden açılmaz; yoksa kapanış nedeni telefona ulaşmaz */
    if (ret) { ws.accept(); ws.close(...ret); }
    else { this.ctx.acceptWebSocket(ws); await this.gir(ws, kim, kur); }
    return new Response(null, { status: 101, webSocket: istemci });
  }
  bul(f) { return this.ctx.getWebSockets().filter(w => { const b = w.deserializeAttachment(); return b && f(b); }); }
  yolla(liste, m) { const s = JSON.stringify(m); for (const w of liste) try { w.send(s); } catch {} }

  /* Girişe engel varsa kapanış kodu ve nedeni */
  async ret(kim, kur) {
    if (!/^[a-z0-9]{16,40}$/.test(kim)) return [4000, 'Geçersiz'];
    const ev = await this.ctx.storage.get('ev');
    if (kur) return ev && ev !== kim ? [4009, 'Kod dolu'] : null;
    if (!ev || ev === kim) return [4004, 'Masa yok'];
    return this.bul(b => !b.ev && b.kim !== kim).length >= EN_COK ? [4008, 'Masa dolu'] : null;
  }
  async gir(ws, kim, kur) {
    if (kur) { await this.ctx.storage.put('ev', kim); await this.ctx.storage.setAlarm(Date.now() + SURE); }
    const eski = this.bul(b => b.kim === kim);
    ws.serializeAttachment({ kim, ev: kur });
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
    for (const w of this.ctx.getWebSockets()) { w.serializeAttachment(null); w.close(4004, 'Masa kapandı'); }
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  alarm() { return this.kapat(); }
}
