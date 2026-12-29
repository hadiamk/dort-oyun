/* İki telefon aynı masada oynar. Bağlantıyı gerçek oda sunucusunun kodu (sunucu/oda.js) taşır; yalnız ağ taklittir.
   npm run test:misafir [resim klasörü] */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), { pathToFileURL } = require('node:url');
const { chromium, devices } = require('playwright');
const { KOK } = require('./yukle'), resim = process.argv[2], yalniz = process.argv[3];
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };

/* Durable Object çevresinin küçük taklidi */
function odalar(Oda) {
  const hepsi = new Map();
  return kod => {
    if (!hepsi.has(kod)) {
      const depo = new Map(), ws = new Set();
      const o = new Oda({ getWebSockets: () => [...ws], storage: { get: async k => depo.get(k), put: async (k, v) => { depo.set(k, v); }, setAlarm: async () => {}, deleteAlarm: async () => {}, deleteAll: async () => depo.clear() } });
      o.bekle = 400; hepsi.set(kod, { ws, oda: o });
    }
    return hepsi.get(kod);
  };
}

/* Ekrandaki düğmelere rastgele basan oyuncu. Yeni eli yalnız masa sahibi başlatır. */
const oyna = ([ad, ev]) => {
  const g = q => [...document.querySelectorAll(q)].filter(b => !b.disabled && b.offsetParent && getComputedStyle(b).display !== 'none'), sec = l => l[Math.floor(Math.random() * l.length)];
  const bas = q => { const b = sec(g(q)); if (b) b.click(); return !!b; }, s = Math.random();
  if (ev) for (const k of Oda.konuklar) if (Oda.fisli && (k.fis < 10 || s < .02)) { Oda.ver(k.kim, 100); break; }
  if (ad === 'tavla') return bas('#tv-kat button') || bas('#tv-oto .sade') || (ev && (bas('[data-lv=kolay]') || bas('#tv-next'))) || (s < .03 && bas('#tv-undo.kat')) || bas('#tv-main') || bas('#tv-keys button[tabindex="0"]');
  if (ad === 'batak') return (ev && (bas('[data-mode=gom]') || bas('#bt-next'))) || bas('#bt-gom') || (g('.koz').length && !g('.koz[aria-pressed=true]').length && bas('.koz')) || (g('.koz').length ? bas('#bt-hand button:not(.secili)') : s < .4 ? bas('[data-bid]') : bas('[data-bid="0"]')) || bas('#bt-hand button:not(.yok)');
  if (ad === 'okey-101') {
    if (ev && (bas('#ok-setup [data-kat="0"]') || bas('#ok-next'))) return 1;
    const tas = g('#ok-rack button:not(.islek)');
    if (/Taş çek|Desteden|çek/.test(document.getElementById('ok-msg')?.textContent)) return bas('#ok-stock');
    if (bas('#ok-open')) return 1;
    const b = sec(tas); if (b) { const id = b.dataset.id; b.click(); document.querySelector(`#ok-rack [data-id="${id}"]`)?.click(); }
    return 1;
  }
  if (ad === 'blackjack') return bas('#bj-refill button') || bas(s < .5 ? '#bj-yes' : '#bj-no') || (g('#bj-chips button').length && s < .5 && bas('#bj-chips [data-n="50"]')) || (ev && bas('#bj-deal')) || bas('#bj-play button');
  if (ad === 'texas-holdem' || ad === 'turk-pokeri') {
    const k = ad[1] === 'e' ? 'hd' : 'tp';
    if (ev && (bas(`#${k}-start`) || bas(`#${k}-next`))) return 1;
    if (k === 'tp' && g('#tp-hand button').length) { bas('#tp-hand button'); return bas('#tp-degis'); }
    return s < .1 ? bas(`#${k}-fold`) || bas(`#${k}-call`) : s < .2 ? bas(`#${k}-up`) || bas(`#${k}-call`) : bas(`#${k}-call`);
  }
  if (ad === 'kilic') return bas('#kl-refill button') || (s < .3 && bas('#kl-ranks button')) || (s < .5 && bas('#kl-chips [data-n="10"]')) || (ev && s < .7 && bas('#kl-rol button')) || (ev && bas('#kl-fast button')) || (ev && bas('#kl-go'));
  if (ad === 'barbut') return bas('#bb-refill button') || (g('#bb-hepsi button').length && (g('#bb-hepsi [aria-pressed=true]').length < 4 ? bas('#bb-hepsi button:not([aria-pressed=true])') : bas('#bb-tamam'))) || (s < .4 && bas('#bb-chips [data-n="10"]')) || (s < .5 && g('#bb-yan button').length && bas('#bb-yan button')) || bas('#bb-go');
  if (ad === 'queens') { if (ev && bas('#qn-setup [data-lv]')) return 1; if (s < .15) return bas('#qn-hint'); const b = sec(g('#qn-grid button')); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; }
  if (ad === 'sudoku') return (ev && bas('#sd-setup [data-lv]')) || (bas('#sd-grid button, [data-c]') && s < .5 ? bas('[data-d]') : bas('#sd-hint'));
};

/* Misafire giden durumda başkasının kapalı kartı ya da taşı olmamalı */
const BAK = {
  batak: v => v.hands.slice(1).flat().every(c => c === null) && v.talon.every(c => c === null) && !v.played.length && (v.by === 0 || v.buried.every(c => c === null)),
  'okey-101': v => v.hands.slice(1).flat().every(c => c === null) && v.stock.every(c => c === null) && !v.rack,
  blackjack: v => !Array.isArray(v.shoe) && (!['deal', 'ins', 'play'].includes(v.phase) || v.dealer.slice(1).every(c => c === null)),
  'texas-holdem': v => !v.deck.length && (v.phase === 'end' && v.end.show || v.cards.slice(1).flat().every(c => c === null)),
  'turk-pokeri': v => !v.deck.length && !v.atik.length && (v.phase === 'end' && v.end.show || v.cards.slice(1).flat().every(c => c === null)),
  kilic: v => !v.deck
};
/* Bu kadar oynanınca oyun yürüyor sayılır */
const YETER = {
  tavla: (v, h) => v.score[0] + v.score[1] >= 1 && h.at > 8 && h.oyna > 8, batak: (v, h) => v.no >= 3 && h.kart > 14, 'okey-101': (v, h) => v.no >= 2 && h.at > 5,
  blackjack: (v, h) => h.koy > 5 && h.stand + h.hit > 3, 'texas-holdem': (v, h) => v.no > 5 && h.call > 4, 'turk-pokeri': (v, h) => v.no > 5 && h.degis > 1, kilic: (v, h) => h.kart > 4 && v.past.length > 3, barbut: (v, h) => h.zar > 3 && h.sec > 3 && v.past.length > 3 && v.tip === 'iki', 'barbut-klasik': (v, h) => h.zar > 3 && h.yan > 0 && v.past.length > 3 && v.tip === 'klasik', sudoku: (v, h) => h.yaz > 5, queens: (v, h) => h.koy > 8 && h.ipucu > 0
};

(async () => {
  const { Oda } = await import(pathToFileURL(path.join(KOK, 'sunucu/oda.js')).href), oda = odalar(Oda);
  const sunucu = http.createServer((q, r) => {
    const f = path.join(KOK, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(KOK) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TUR[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const adres = `http://localhost:${sunucu.address().port}/`, b = await chromium.launch(), hata = [];
  /* istek: canlı bağlantı engelli, telefon sıradan isteklerle konuşur */
  const telefon = async (ad, cihaz, gelen = () => {}, giden = () => {}, istek = false) => {
    const c = await b.newContext({ ...devices[cihaz], serviceWorkers: 'block' }), p = await c.newPage(), hat = { kes: false, ws: null };
    p.setDefaultTimeout(12000);
    p.on('pageerror', e => hata.push(`${ad}: ${e.message}`));
    p.on('console', m => { if (m.type() === 'warning' && m.text().startsWith('hamle')) hata.push(`${ad}: ${m.text()}`); });
    /* Beklemeler kısalır, oyun hızlı akar; mesaj balonu (5 sn) aynı kalır */
    await p.addInitScript(() => { const s = setTimeout; window.setTimeout = (f, ms, ...a) => s(f, ms === 5000 ? ms : (ms || 0) / 15, ...a); });
    await p.routeWebSocket(/\/oda\//, w => {
      if (hat.kes || istek) return w.close({ code: 1001 });
      const u = new URL(w.url()), o = oda(u.pathname.split('/').pop());
      let ek = null, acik = true;
      const bitti = () => { if (!acik) return; acik = false; o.oda.webSocketClose(x); o.ws.delete(x); };
      const x = { serializeAttachment: v => { ek = v; }, deserializeAttachment: () => ek, send: s => { if (!acik) throw Error('kapalı'); gelen(JSON.parse(s)); w.send(s); }, close: (code, reason) => { bitti(); w.close({ code, reason }); } };
      hat.ws = { kes() { bitti(); w.close({ code: 1001 }); } };
      w.onMessage(s => { if (s === '?') return w.send('!'); giden(JSON.parse(s)); o.oda.webSocketMessage(x, s); });
      w.onClose(bitti);
      const k = [u.searchParams.get('kim'), u.searchParams.get('kur') === '1'];
      o.oda.ret(...k).then(r => { if (r) return x.close(...r); o.ws.add(x); return o.oda.gir(x, ...k); });
    });
    if (istek) {
      hat.ws = { kes() { hat.tek = true; } };
      await p.route(/\/oda\//, async r => {
        const u = new URL(r.request().url()), o = oda(u.pathname.split('/').pop());
        if (hat.kes) return r.abort();
        if (hat.tek) { hat.tek = false; for (const h of [...o.oda.hatlar.values()]) if (h.no === u.searchParams.get('no')) { o.oda.webSocketClose(h); o.oda.sil(h); } }
        const g = r.request().postDataJSON(); hat.istek = (hat.istek ?? 0) + 1;
        if (u.searchParams.get('ist') === 'ver') for (const s of g.l) giden(JSON.parse(s));
        const c = await o.oda.fetch(new Request(u, { method: 'POST', body: r.request().postData(), headers: { Origin: adres.slice(0, -1) } })), yazi = await c.text();
        for (const s of JSON.parse(yazi).m ?? []) gelen(JSON.parse(s));
        await r.fulfill({ status: 200, headers: Object.fromEntries(c.headers), body: yazi }).catch(() => {});
      });
    }
    return { c, p, hat, cek: r => resim && p.screenshot({ path: path.join(resim, r + '.png') }) };
  };
  const kur = async p => { await p.goto(adres); await p.click('#menu [data-oda]'); await p.click('[data-is=kur]'); const k = (await p.textContent('.oda-kod')).trim(); await p.waitForFunction(() => Oda.rol === 'ev'); return k; };

  const mac = async (is, yol = '', ad = is.replace('-klasik', '')) => {
    const son = { v: null, i: null, g: [] }, h = new Proxy({}, { get: (o, k) => o[k] ?? 0 });
    const ev = await telefon(`${ad} sahip`, 'iPhone 13', undefined, undefined, yol === 'istek' || yol === 'sahip');
    const mi = await telefon(`${ad} misafir`, 'iPhone SE', m => {
      if (!m.d) return;
      if (m.d.v) { assert.ok(BAK[ad]?.(m.d.v) ?? true, `${ad}: kapalı bilgi misafire gitti`); son.v = m.d.v; if ((son.v.gecmis?.length ?? 0) > son.g.length) son.g = son.v.gecmis; }
      son.i = m.d;
    }, m => { if (m.e) h[m.e.a] = h[m.e.a] + 1; }, yol === 'istek' || yol === 'misafir');
    const kod = await kur(ev.p);
    if (ad === 'tavla') await ev.cek('masa-acik');
    await ev.p.click('[data-is=tamam]');
    await mi.p.goto(`${adres}#oda-${kod}`);
    await mi.p.waitForFunction(() => Oda.evde);
    await ev.p.waitForFunction(() => Oda.konuklar.length === 1);
    if (ad === 'tavla') await mi.cek('misafir-bekler');
    await ev.p.click(`.game[href="#${ad}"]`);
    if (is === 'barbut-klasik') { await ev.p.click('#bb-tamam'); await ev.p.click('#bb-tip [data-tip=klasik]'); await mi.p.waitForSelector('#bb-p1:not([hidden])'); }
    const t0 = Date.now();
    let cekildi = false;
    while (!(son.v && YETER[is](son.v, h))) {
      assert.ok(Date.now() - t0 < 80000, `${ad} takıldı: ${JSON.stringify(son.v)?.slice(0, 600)} hamle: ${JSON.stringify(h)} sahip: ${await ev.p.evaluate(() => document.getElementById('game').innerText.slice(0, 300))}`);
      await Promise.all([ev.p.evaluate(oyna, [ad, true]), mi.p.evaluate(oyna, [ad, false])]);
      await ev.p.waitForTimeout(25);
      if (!cekildi && son.v && Object.keys(h).length && Date.now() - t0 > 1500) {
        cekildi = true; await Promise.all([ev.cek(`${is}-sahip`), mi.cek(`${is}-misafir`)]);
        for (const x of [ev, mi]) assert.ok(await x.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${ad}: yana taşma`);
      }
    }
    if (ad === 'tavla') {
      const g = son.g; /* yeni oyun başlamış olabilir */ assert.ok(g.some(x => x.s === 0 && x.m.length) && g.some(x => x.s === 1 && x.m.length), 'tavla: hamle dökümü eksik');
      await mi.p.evaluate(() => { document.querySelectorAll('#game .arac')[0].click(); }); await mi.cek('tavla-dokum'); assert.ok(await mi.p.locator('#tv-hamle li').count() > 0);
      assert.ok(await mi.p.evaluate(() => { const r = document.getElementById('tv-shut').getBoundingClientRect(); return r.bottom <= document.getElementById('tv-board').getBoundingClientRect().bottom; }), 'tavla: döküm ekrana sığmıyor');
      await mi.p.click('#tv-shut');
    }
    /* Kısa kopukluk oyunu bozmaz, misafir yerine döner */
    mi.hat.ws.kes();
    await mi.p.waitForFunction(() => Oda.kopuk === false && Oda.evde);
    assert.equal(await ev.p.evaluate(() => Oda.konuklar.length), 1, `${ad}: kopan misafir yerini yitirdi`);
    /* Misafir kalkınca yerine bilgisayar geçer */
    await mi.p.click('#back'); await mi.p.waitForSelector('#menu:not([hidden])');
    await ev.p.waitForFunction(() => Oda.konuklar.length === 0);
    assert.equal(await mi.p.evaluate(() => Oda.rol), '');
    /* Misafirlik kendi kayıtlarına dokunmaz */
    assert.deepEqual(await mi.p.evaluate(() => Object.keys(localStorage).filter(k => k !== 'dort-oyun.yol')), [], `${ad}: misafirin telefonuna kayıt yazıldı`);
    if (yol) assert.ok((ev.hat.istek ?? 0) + (mi.hat.istek ?? 0) > 10);
    await ev.c.close(); await mi.c.close();
    console.log(`${ad}${yol && ` (${yol} engelli)`}: tamam (${((Date.now() - t0) / 1000).toFixed(0)} sn, misafirin hamleleri ${JSON.stringify(h)})`);
  };

  /* Dört misafirli masa, oyun değiştirme, çıkarma, yenileme, yanlış kod, kapatma */
  const masa = async () => {
    const ev = await telefon('sahip', 'iPhone 13'), m = await Promise.all([1, 2, 3, 4].map(i => telefon(`misafir ${i}`, 'iPhone SE')));
    const kod = await kur(ev.p); await ev.p.click('[data-is=tamam]');
    await m[0].p.goto(adres); await m[0].p.click('#menu [data-oda]'); await m[0].cek('kod-gir');
    await m[0].p.fill('#oda-gir', kod.toLowerCase()); await m[0].p.click('#oda form button');
    await ev.p.waitForFunction(() => Oda.konuklar.length === 1);
    for (const x of m.slice(1)) { await x.p.goto(`${adres}#oda-${kod}`); await x.p.waitForFunction(() => Oda.evde); }
    await ev.p.waitForFunction(() => Oda.konuklar.length === 4);
    await ev.p.click('.game[href="#texas-holdem"]'); await ev.p.click('#hd-start');
    for (const x of m) await x.p.waitForSelector('#hd:not([hidden])');
    assert.equal(await m[0].p.locator('#hd .insan').count(), 4);
    /* Sohbet: herkes görür, yazılan kod çalışmaz */
    await m[0].p.click('#game [data-soz]'); await m[0].p.fill('#soz-yaz', '<img src=x onerror=1> "selam" & 100% 👍'); await m[0].p.click('#soz-form button');
    await ev.p.waitForSelector('#soz-balon:not([hidden])'); assert.match(await ev.p.textContent('#soz-balon'), /^1\. oyuncu<img src=x onerror=1> "selam" & 100% 👍$/); await ev.cek('sohbet-balon');
    await m[2].p.waitForSelector('#soz-balon:not([hidden])'); assert.match(await m[0].p.textContent('#soz-liste'), /^Sen</);
    await ev.p.click('#game [data-soz]'); await ev.p.click('#soz-hazir button'); await m[0].p.waitForFunction(() => /Sıra sende/.test(document.getElementById('soz-liste').textContent));
    await m[0].cek('sohbet-misafir'); await ev.cek('sohbet-sahip'); await ev.p.click('#soz-kapat'); await m[0].p.click('#soz-kapat');
    /* Fiş dağıtma: turnuvada el bitince, blackjackte hemen; oyundan oyuna taşınır */
    const ver = async n => { await ev.p.click('#oda-ac'); await ev.p.click('#oda li:nth-child(1) .ver'); await ev.p.click(`#oda [data-ver="${n}"]`); await ev.cek('fis-ver'); await ev.p.click('#oda .ver[aria-expanded=true]'); await ev.p.click('#oda [data-is=tamam]'); };
    await ver(500); await m[0].p.waitForFunction(() => /500 fiş verdim/.test(document.getElementById('soz-liste').textContent));
    assert.ok(await ev.p.evaluate(() => Oda.konuklar[0].fis) >= 1400);
    await ev.p.click('#back'); await ev.p.click('.game[href="#blackjack"]'); await m[0].p.waitForSelector('#bj:not([hidden])');
    await ver(1000); await m[0].p.waitForFunction(() => /2\.000/.test(document.getElementById('bj-bank').textContent));
    await ev.p.click('#back'); await ev.p.click('.game[href="#barbut"]'); await m[0].p.waitForFunction(() => /2\.000/.test(document.getElementById('bb-bank')?.textContent)); assert.ok(await ev.p.isHidden('#bb-tip') && await m[0].p.isVisible('#bb-p3') && /Kazandırır/.test(await m[0].p.textContent('#bb-list')), 'kalabalık masada klasik barbut açılmadı');
    await ev.p.click('#back'); await ev.p.click('.game[href="#batak"]'); await ev.p.click('[data-mode=ihale]');
    for (const x of m.slice(0, 3)) await x.p.waitForSelector('#bt:not([hidden])');
    await m[3].p.waitForFunction(() => /boş yer yok/.test(document.getElementById('oda-durum').textContent));
    /* Sahibi sayfayı yenilerse masa sürer */
    await ev.p.reload(); await ev.p.waitForFunction(() => Oda.konuklar.length === 4);
    await ev.p.click('#oda-ac'); await ev.cek('misafirler'); await ev.p.click('#oda li:nth-child(1) [data-at]');
    await m[0].p.waitForFunction(() => /kaldırıldın/.test(document.getElementById('oda').textContent));
    await ev.p.click('#oda [data-is=kapat]');
    await m[1].p.waitForFunction(() => Oda.rol === '' && /kapandı/.test(document.getElementById('oda').textContent));
    await m[0].p.goto('about:blank'); await m[0].p.goto(`${adres}#oda-ZZZZZ`); await m[0].p.waitForFunction(() => /Böyle bir masa yok/.test(document.getElementById('oda').textContent));
    for (const x of [ev, ...m]) await x.c.close();
    console.log('masa: tamam');
  };
  try {
    const isler = yalniz ? yalniz.split(',') : ['masa', ...Object.keys(YETER), 'tavla:istek', 'blackjack:istek', 'queens:sahip', 'texas-holdem:misafir'], sonuc = [];
    const kos = async () => { for (let ad; (ad = isler.shift());) await (ad === 'masa' ? masa() : mac(...ad.split(':'))).catch(e => { sonuc.push(ad); console.error(`${ad}: ${e.message}`); }); };
    await Promise.all([kos(), kos(), kos(), kos()]);
    assert.deepEqual(hata, []); assert.deepEqual(sonuc, []);
  } finally { await b.close(); sunucu.close(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
