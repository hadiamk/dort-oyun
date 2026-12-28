/* Uygulamayı iPhone boyutunda açıp dolaşır. Playwright gerekir: npm run test:tarayici [resim klasörü] */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { KOK } = require('./yukle'), resim = process.argv[2];
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const OYUN = { 'mayin-tarlasi': 'mayin', tavla: 'tv', batak: 'bt', 'okey-101': 'ok', soliter: 'sl', blackjack: 'bj', 'texas-holdem': 'hd', kilic: 'kl', barbut: 'bb', sudoku: 'sd' };

(async () => {
  const sunucu = http.createServer((q, r) => {
    const f = path.join(KOK, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(KOK) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TUR[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const adres = `http://localhost:${sunucu.address().port}/`, b = await chromium.launch(), hata = [];
  try {
    const ac = async cihaz => {
      const c = await b.newContext({ ...devices[cihaz] }), p = await c.newPage();
      p.setDefaultTimeout(8000);
      p.on('pageerror', e => hata.push(e.message));
      return {
        c, p,
        cek: ad => resim && p.screenshot({ path: path.join(resim, `${cihaz.replace(' ', '-')}-${ad}.png`) }),
        tasma: async ad => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${cihaz} ${ad}: yana taşma`)
      };
    };
    const gez = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz);
      await p.goto(adres);
      /* Eski sürümden kalan kayıtlar korunmalı */
      await p.evaluate(() => localStorage.setItem('dort-oyun.kasa', '{"chips":4321}'));
      await p.evaluate(() => localStorage.setItem('bilgi.rekor', '{}'));
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.waitForFunction(() => navigator.serviceWorker.controller);
      await c.setOffline(true); await p.reload();
      await p.evaluate(() => document.fonts.ready);
      await cek('ev'); await tasma('ana sayfa');
      assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('bilgi.'))), []);
      for (const [ad, id] of Object.entries(OYUN)) {
        await p.click(`.game[href="#${ad}"]`); await p.waitForSelector(`#${id}:not([hidden])`);
        await p.waitForTimeout(200); await cek(ad); await tasma(ad);
        await p.click('#back'); await p.waitForSelector('#menu:not([hidden])');
      }
      await p.goto(adres + '#blackjack'); assert.match(await p.textContent('#bj-bank'), /4\.321/);
      await p.goto('about:blank'); await p.goto(adres + '#sudoku'); await p.click('#back'); await p.waitForSelector('#menu:not([hidden])');

      await c.close();
    };
    const okey = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz);
      /* 101: maç kurulur, taş çekilip atılır, sıra döner; çıkıp dönünce el aynıdır */
      await p.goto(adres + '#okey-101'); await p.click('[data-kat="0"]');
      const sira = () => p.waitForFunction(() => /iki kez dokun|Taş çek/.test(document.getElementById('ok-msg').textContent), null, { timeout: 30000 });
      for (let i = 0; i < 2; i++) {
        await sira();
        if (await p.locator('#ok-stock:enabled').count()) await p.click('#ok-stock');
        const n = await p.locator('#ok-rack button').count(); assert.equal(n, 22);
        if (!i) { await cek('okey-oyun'); await tasma('101'); }
        await p.click('[data-sort=p]');
        const tas = p.locator('#ok-rack button').last(); await tas.click(); const id = await tas.getAttribute('data-id');
        await p.click(`#ok-rack [data-id="${id}"]`);
        if (await p.locator('#ok-rack button').count() === 22) await p.click(`#ok-rack [data-id="${id}"]`);
        assert.equal(await p.locator('#ok-rack button').count(), 21);
      }
      const el = () => p.$$eval('#ok-rack button', x => x.map(b => b.dataset.id).join());
      const once = await el(); await p.click('#back'); await p.click('.game[href="#okey-101"]'); assert.equal(await el(), once); await p.click('#back');

      await c.close();
    };
    const soliter = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz); await p.goto(adres);
      /* Soliter: dokunarak ve sürükleyerek oynanır, geri alınır, sona kadar toplanır */
      await p.click('.game[href="#soliter"]'); await p.click('[data-cek="3"]'); await p.click('#sl-masa .kart[data-yer=d][tabindex="0"]');
      assert.equal(await p.locator('#sl-masa .kart[data-yer=a]').count(), 3); await p.waitForTimeout(250); await cek('soliter-uc');
      await p.click('#sl-geri'); assert.equal(await p.locator('#sl-masa .kart[data-yer=a]').count(), 0);
      await p.click('#sl-ipucu'); assert.notEqual(await p.textContent('#sl-msg'), '');
      const kur = S => p.evaluate(S => { location.hash = '#oyunlar'; localStorage.setItem('dort-oyun.soliter', JSON.stringify({ S, geri: [] })); }, S);
      const yukle = async S => { await p.waitForTimeout(50); await kur(S); await p.waitForSelector('#menu:not([hidden])'); await p.click('.game[href="#soliter"]'); await p.waitForTimeout(250); };
      /* Uzun sütun: papazdan ikiliye 12 açık kart, altında 6 kapalı */
      const papazdan = Array.from({ length: 12 }, (_, i) => (i % 2 ? 13 : 0) + 11 - i), kalan = [...Array(52).keys()].filter(c => !papazdan.includes(c));
      await yukle({ cek: 1, d: kalan.slice(6), a: [], h: [[], [], [], []], s: [[], [], [], [], [], [], [...kalan.slice(0, 6), ...papazdan]].map((k, i) => ({ k, kapali: i === 6 ? 6 : 0 })), hamle: 5 });
      await cek('soliter-uzun'); await tasma('soliter');
      const alt = await p.evaluate(() => { const m = document.getElementById('sl-masa').getBoundingClientRect(); return Math.max(...[...document.querySelectorAll('#sl-masa .kart')].map(k => k.getBoundingClientRect().bottom)) - m.bottom; });
      assert.ok(alt < 2, `${cihaz} soliter: kart masadan ${alt} px taşıyor`);
      /* Papazlı diziyi boş sütuna sürükle */
      const k = await p.locator('#sl-masa [data-c="11"]').boundingBox(), y = await p.locator('#sl-masa .yer[data-yer=s2]').boundingBox();
      await p.mouse.move(k.x + 20, k.y + 6); await p.mouse.down(); await p.mouse.move(k.x - 30, k.y + 20, { steps: 3 }); await p.mouse.move(y.x + 22, y.y + 12, { steps: 4 }); await p.mouse.up();
      assert.equal(await p.locator('#sl-masa .kart[data-yer=s2]:not(.yer)').count(), 12); assert.match(await p.textContent('#sl-hamle'), /6/);
      /* Toplama: kapalı kart yok */
      const seri = s => [12, ...Array(12).keys()].map(r => s * 13 + r);
      await yukle({ cek: 1, d: seri(3).reverse(), a: [], h: [seri(0), seri(1), seri(2).slice(0, 12), []], s: [[37], [], [], [], [], [], []].map(k => ({ k, kapali: 0 })), hamle: 90 });
      await p.click('#sl-topla'); await p.waitForSelector('#sl-son:not([hidden])'); await cek('soliter-son');
      assert.match(await p.textContent('#sl-puan'), /1 galibiyet/);
      await p.click('#sl-yeni'); await p.click('[data-cek="1"]'); assert.match(await p.textContent('#sl-hamle'), /0/); await p.waitForTimeout(250); await cek('soliter-yeni');
      await p.setViewportSize({ width: 667, height: 330 }); await p.waitForTimeout(250); await cek('soliter-yan'); await tasma('soliter yan');
      await c.close();
    };
    /* Parçalar birbirinden bağımsızdır, birlikte koşar */
    await Promise.all(['iPhone SE', 'iPhone 13'].flatMap(cihaz => [gez, okey, soliter].map(async f => { await f(cihaz); console.log(`${cihaz}, ${f.name}: tamam`); })));
    assert.deepEqual(hata, []);
  } finally { await b.close(); sunucu.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
