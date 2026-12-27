/* Uygulamayı iPhone boyutunda açıp dolaşır. Playwright gerekir: npm run test:tarayici [resim klasörü] */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { KOK } = require('./yukle'), resim = process.argv[2];
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const OYUN = { 'mayin-tarlasi': 'mayin', tavla: 'tv', batak: 'bt', blackjack: 'bj', 'texas-holdem': 'hd', kilic: 'kl', barbut: 'bb', sudoku: 'sd' };

(async () => {
  const sunucu = http.createServer((q, r) => {
    const f = path.join(KOK, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(KOK) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TUR[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const adres = `http://localhost:${sunucu.address().port}/`, b = await chromium.launch(), hata = [];
  try {
    await Promise.all(['iPhone SE', 'iPhone 13'].map(async cihaz => {
      const c = await b.newContext({ ...devices[cihaz] }), p = await c.newPage();
      p.setDefaultTimeout(5000);
      p.on('pageerror', e => hata.push(e.message));
      const cek = ad => resim && p.screenshot({ path: path.join(resim, `${cihaz.replace(' ', '-')}-${ad}.png`) });
      const tasma = async ad => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${cihaz} ${ad}: yana taşma`);
      await p.goto(adres);
      /* Eski sürümden kalan kayıtlar korunmalı */
      await p.evaluate(() => localStorage.setItem('dort-oyun.kasa', '{"chips":4321}'));
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.waitForFunction(() => navigator.serviceWorker.controller);
      await c.setOffline(true); await p.reload();
      await p.evaluate(() => document.fonts.ready);
      await cek('ev'); await tasma('ana sayfa');

      await p.click('[data-kat="tarih"]');
      await p.waitForSelector('#yr-siklar'); await cek('soru'); await tasma('soru');
      await p.click('[data-joker=yari]'); assert.equal(await p.locator('.elendi').count(), 2);
      await p.click('[data-joker=degis]'); assert.equal(await p.locator('.elendi').count(), 0);
      await p.click('[data-joker=sure]'); assert.ok(+await p.textContent('#yr-sn') > 30);
      await p.click('[data-sik="0"]'); await p.waitForSelector('#yr-bilgi'); await cek('dogru');
      await p.click('#yr-sonraki'); await p.click('[data-sik="0"]');
      /* Çıkıp dönünce kaldığı yerden sürer */
      const puan = await p.textContent('#yr-ust p:last-child');
      await p.click('#back'); await p.waitForSelector('#ev-devam'); await cek('devam');
      await p.reload(); await p.click('#ev-devam');
      assert.equal(await p.textContent('#yr-ust p:last-child'), puan);
      for (let i = 0; i < 12; i++) { await p.click('#yr-sonraki'); await p.click('[data-sik="0"]'); }
      assert.match(await p.textContent('#yr-soru .konu'), /zor/);
      /* İlk yanlışta biter; sonuç ekranına geçmeden kapatılsa da skor yazılmıştır */
      await p.click('#yr-sonraki'); await p.click('[data-sik="1"]'); await cek('yanlis'); await tasma('cevap');
      await p.goto('about:blank'); await p.goto(adres);
      assert.match(await p.textContent('[data-kat=tarih]'), /Rekor \d/); assert.match(await p.textContent('#ev-skor'), /Tarih14 doğru/);
      assert.equal(await p.locator('#ev-devam').count(), 0);
      await p.goto(adres + '#yaris'); await p.click('#yr-sonraki');
      await p.waitForSelector('#yr-sonuc'); assert.match(await p.textContent('#yr-sonuc'), /14 doğru cevap, yeni rekor/);
      await cek('sonuc'); await tasma('sonuç');
      await p.click('#yr-ev'); assert.match(await p.textContent('[data-kat=tarih]'), /Rekor \d/);
      assert.equal(await p.locator('#ev-skor li').count(), 1); await p.locator('#ev-skor').scrollIntoViewIfNeeded(); await cek('skor'); await tasma('skorlar');

      await p.click('#sekmeler [href="#oyunlar"]'); await cek('oyunlar'); await tasma('oyunlar');
      for (const [ad, id] of Object.entries(OYUN)) {
        await p.click(`.game[href="#${ad}"]`); await p.waitForSelector(`#${id}:not([hidden])`);
        await p.waitForTimeout(200); await cek(ad); await tasma(ad);
        await p.click('#back'); await p.waitForSelector('#oyunlar:not([hidden])');
      }
      await p.goto(adres + '#blackjack'); assert.match(await p.textContent('#bj-bank'), /4\.321/);
      await p.goto('about:blank'); await p.goto(adres + '#sudoku'); await p.click('#back'); await p.waitForSelector('#oyunlar:not([hidden])');
      await c.close();
      console.log(`${cihaz}: tamam`);
    }));
    /* Süre dolunca soru kapanır */
    const p = await b.newPage(); await p.clock.install(); await p.goto(adres);
    await p.click('[data-kat=""]'); await p.clock.runFor(21000);
    assert.match(await p.textContent('#yr-bilgi'), /Süre bitti/);
    assert.deepEqual(hata, []);
    console.log('Süre: tamam');
  } finally { await b.close(); sunucu.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
