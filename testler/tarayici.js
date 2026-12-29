/* Uygulamayı iPhone boyutunda açıp dolaşır. Playwright gerekir: npm run test:tarayici [resim klasörü] */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const { KOK } = require('./yukle'), resim = process.argv[2];
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const OYUN = { tavla: 'tv', batak: 'bt', 'okey-101': 'ok', blackjack: 'bj', 'texas-holdem': 'hd', 'turk-pokeri': 'tp', kilic: 'kl', barbut: 'bb', sudoku: 'sd', queens: 'qn' };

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
      p.setDefaultTimeout(12000);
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
      await p.goto(adres + '#okey-101'); await p.click('[data-el="11"]'); await p.click('[data-kat="0"]');
      const sira = () => p.waitForFunction(() => /köşeye sürükle|Taş çek ya|Desteden taş/.test(document.getElementById('ok-msg').textContent), null, { timeout: 30000 });
      const tut = async (a, z) => {
        const orta = async q => { const k = await p.locator(q).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; };
        await p.mouse.move(...await orta(a)); await p.mouse.down(); const [x, y] = await orta(z);
        await p.mouse.move(x - 20, y - 20, { steps: 4 }); await p.mouse.move(x, y, { steps: 2 }); await p.mouse.up();
      };
      for (let i = 0; i < 2; i++) {
        await sira();
        /* Taş desteden ıstakanın son gözüne sürüklenir */
        if (await p.locator('#ok-stock:enabled').count()) await tut('#ok-stock .tas', '#ok-rack > :nth-child(30)');
        const n = await p.locator('#ok-rack button').count(); assert.equal(n, 22);
        if (!i) { await cek('okey-oyun'); await tasma('101'); assert.ok(await p.evaluate(() => document.getElementById('ok-bar').getBoundingClientRect().bottom <= innerHeight), `${cihaz} 101: düğmeler ekranın altında`); }
        await p.click('[data-sort=p]');
        /* Birinde sürükleyip, birinde iki kez dokunup atılır; cezalı taş ikinci kez ister */
        const id = await p.locator('#ok-rack button').last().getAttribute('data-id'), t = `#ok-rack [data-id="${id}"]`;
        if (i) { await p.click(t); await p.click(t); } else await tut(t, '#ok-mine');
        if (await p.locator('#ok-rack button').count() === 22) if (i) await p.click(t); else await tut(t, '#ok-mine');
        assert.equal(await p.locator('#ok-rack button').count(), 21);
      }
      /* Puan tablosu kenardaki düğmeyle açılır */
      await sira(); await p.click('#ok-puan'); assert.match(await p.textContent('#ok-kacinci'), /1\. el \/ 11/); await cek('okey-puan'); await tasma('puan'); await p.click('#ok-kapat');
      /* Taşların yazısı taşın dışına çıkmaz */
      assert.deepEqual(await p.$$eval('#ok-rack .tas', x => x.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map(b => b.textContent)), []);
      /* Elle dizilen okeyli per sayılır, okeyin yerine geçtiği sayı görünür */
      await sira(); await p.click('#back'); await p.waitForSelector('#menu:not([hidden])');
      const yedek = await p.evaluate(() => {
        const eski = localStorage.getItem('dort-oyun.okey'), S = JSON.parse(eski), t = (c, n) => (c * 13 + n - 1) * 2, o = t(S.ok.c, S.ok.n), c = (S.ok.c + 1) % 4;
        S.pen = [0, 0, 0, 0]; S.eller = [[-101, 88, 202, 41], [130, -202, 64, 202]]; S.no = 3; S.total = [29, -114, 266, 243]; S.hands[0] = [t(c, 12), t(c, 13), o, t((c + 1) % 4, 2), 104]; S.rack = Array(30).fill(null); S.rack.splice(0, 5, t(c, 12), t(c, 13), null, null, t((c + 1) % 4, 2)); S.rack[29] = o; S.rack[12] = 104;
        S.turn = 0; S.phase = 'play'; S.must = null; localStorage.setItem('dort-oyun.okey', JSON.stringify(S)); return eski;
      });
      await p.click('.game[href="#okey-101"]'); await p.waitForSelector('#ok:not([hidden])'); assert.match(await p.textContent('#ok-sum'), /Per 0 \/ 101,/);
      await tut('#ok-rack > :nth-child(30)', '#ok-rack > :nth-child(3)'); assert.match(await p.textContent('#ok-sum'), /Per 36 \/ 101/); assert.equal(await p.textContent('#ok-rack .sirt u'), '11'); await cek('okey-per'); await tasma('101 per'); 
      /* 13-13'ün yanına, hatta bir boşluk ötesine bırakılan okey üçlü per yapar */
      const eski13 = await p.evaluate(() => localStorage.getItem('dort-oyun.okey'));
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.okey')), t = (c, n) => (c * 13 + n - 1) * 2, c = (S.ok.c + 1) % 4, o = (S.ok.c * 13 + S.ok.n - 1) * 2;
        S.hands[0] = [t(c, 13), t((c + 1) % 4, 13), o, t(c, 2)]; if (S.ok.n === 13) S.ok.n = 5, S.hands[0][2] = (S.ok.c * 13 + 4) * 2; S.rack = Array(30).fill(null); S.rack[0] = S.hands[0][0]; S.rack[1] = S.hands[0][1]; S.rack[25] = S.hands[0][2]; S.rack[20] = S.hands[0][3]; localStorage.setItem('dort-oyun.okey', JSON.stringify(S)); });
      await p.reload(); await p.waitForSelector('#ok:not([hidden])');
      { const a = await p.locator('#ok-rack > :nth-child(26)').boundingBox(), h = await p.locator('#ok-rack > :nth-child(4)').boundingBox();
        await p.mouse.move(a.x + 15, a.y + 15); await p.mouse.down(); await p.mouse.move(a.x, a.y - 20, { steps: 3 }); await p.mouse.move(h.x + 15, h.y + 20, { steps: 3 }); await p.mouse.up();
        assert.match(await p.textContent('#ok-sum'), /Per 39 \/ 101/); assert.equal(await p.textContent('#ok-rack .sirt u'), '13'); await cek('okey-13'); }
      /* 11-12-okey'den alınan okey, aradaki boşluğa bırakılınca 5-5'in olur; eski sayısı sürüklerken de görünmez */
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.okey')), t = (c, n) => (c * 13 + n - 1) * 2, o = t(0, 1);
        S.ok = { c: 0, n: 1 }; S.hands[0] = [t(1, 11), t(1, 12), o, t(1, 5), t(2, 5)]; S.rack = Array(30).fill(null); S.rack.splice(0, 6, t(1, 11), t(1, 12), o, null, t(1, 5), t(2, 5)); localStorage.setItem('dort-oyun.okey', JSON.stringify(S)); });
      await p.reload(); await p.waitForSelector('#ok:not([hidden])'); assert.equal(await p.textContent('#ok-rack .sirt u'), '13');
      { const a = await p.locator('#ok-rack .sirt').boundingBox(), h = await p.locator('#ok-rack > :nth-child(4)').boundingBox();
        await p.mouse.move(a.x + 15, a.y + 15); await p.mouse.down(); await p.mouse.move(h.x + 15, h.y + 20, { steps: 4 }); assert.equal(await p.locator('.ucan u').count(), 0); await p.mouse.up();
        assert.match(await p.textContent('#ok-sum'), /Per 15 \/ 101/); assert.equal(await p.textContent('#ok-rack .sirt u'), '5'); await cek('okey-tasi'); }
      /* Yerdeki 5-okey-7'ye asıl 6 sürüklenince okey ele gelir; kurallar penceresi sığar */
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.okey')), t = (c, n) => (c * 13 + n - 1) * 2, o = t(0, 1);
        S.ok = { c: 0, n: 1 }; S.opened = ['s', null, 's', null]; S.hands[0] = [t(1, 6), t(2, 9), t(3, 9)]; S.rack = Array(30).fill(null); S.rack.splice(12, 3, ...S.hands[0]); S.melds = [{ t: 'grp', n: 11, ids: [t(1, 11), t(2, 11), t(3, 11)], by: 2 }, { t: 'run', c: 1, s: 5, ids: [t(1, 5), o, t(1, 7)], by: 2 }]; localStorage.setItem('dort-oyun.okey', JSON.stringify(S)); });
      await p.reload(); await p.waitForSelector('#ok:not([hidden])'); await p.click('#ok-rack > :nth-child(13)'); assert.equal(await p.textContent('#ok-rack .secili em'), 'Okeyi al'); await cek('okey-al');
      await tut('#ok-rack > :nth-child(13)', '#ok-melds [data-m="1"]');
      assert.equal(await p.locator('#ok-rack > :nth-child(13).sirt').count(), 1); assert.equal(await p.locator('#ok-melds .sirt').count(), 0); assert.equal(await p.textContent('#ok-msg'), 'Okeyi aldın'); assert.match(await p.textContent('#ok-sum'), /3 taş/);
      await tut('#ok-rack > :nth-child(13)', '#ok-rack > :nth-child(16)'); assert.equal(await p.textContent('#ok-rack .sirt u'), '9'); await cek('okey-alindi');
      await p.click('#ok-puan'); await p.click('#ok-tablo [data-kural]'); await cek('okey-kural'); await tasma('101 kurallar'); { const k = await p.locator('#ok-kural-kapat').boundingBox(); assert.ok(k.y + k.height <= await p.evaluate(() => innerHeight), 'kural düğmesi'); } await p.click('#ok-kural-kapat'); await p.click('#ok-kapat');
      await p.evaluate(x => localStorage.setItem('dort-oyun.okey', x), eski13); await p.reload(); await p.waitForSelector('#ok:not([hidden])');
      await p.click('#ok-puan'); assert.equal(await p.locator('#ok-dokum tbody tr').count(), 2); await cek('okey-tablo'); await p.click('#ok-kapat');
      await p.click('#back'); await p.waitForSelector('#menu:not([hidden])'); await p.evaluate(x => localStorage.setItem('dort-oyun.okey', x), yedek); await p.click('.game[href="#okey-101"]'); await p.waitForSelector('#ok:not([hidden])');
      const el = () => p.$$eval('#ok-rack button', x => x.map(b => b.dataset.id).join());
      const once = await el(); await p.click('#back'); await p.click('.game[href="#okey-101"]'); await p.waitForSelector('#ok:not([hidden])'); assert.equal(await el(), once); await p.click('#back');

      await c.close();
    };
    const tavla = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz); await p.goto(adres);
      const kur = async ek => {
        const d = o => { const a = Array(26).fill(0); for (const [k, n] of Object.entries(o)) a[k] = n; return a; };
        const S = { me: d({ 6: 5, 5: 5, 4: 5 }), op: d({ 6: 5, 5: 5, 4: 5 }), turn: 0, phase: 'roll', dice: [], by: 0, left: [], undo: [], score: [0, 0], level: 'zor', msg: '', won: null, live: true, kat: 1, sahip: -1, ...ek };
        await p.evaluate(() => { location.hash = '#oyunlar'; }); await p.waitForSelector('#menu:not([hidden])');
        await p.evaluate(S => localStorage.setItem('dort-oyun.tavla', JSON.stringify(S)), S); await p.click('.game[href="#tavla"]'); await p.waitForSelector('#tv:not([hidden])');
      };
      const d = o => { const a = Array(26).fill(0); for (const [k, n] of Object.entries(o)) a[k] = n; return a; };
      /* Bütün pullar evde: sorar, kabul edince oyunu sonuna kadar kendi oynar */
      await kur({ me: d({ 0: 9, 1: 6 }), sahip: 0, kat: 2 }); await p.waitForSelector('#tv-oto:not([hidden])'); await cek('tavla-oto'); await tasma('tavla');
      await p.click('[data-oto="1"]'); await p.waitForSelector('#tv-over:not([hidden])', { timeout: 40000 }); assert.match(await p.textContent('#tv-text'), /Skor: sen [24]/); await cek('tavla-son');
      /* Teklif ediyorum: çok önde olduğum için rakip çekilir */
      await kur({ me: d({ 0: 11, 1: 4 }), op: d({ 7: 9, 5: 6 }), oto: false }); assert.equal(await p.textContent('#tv-undo'), 'İki kat'); await cek('tavla-kat');
      await p.click('#tv-undo'); await p.waitForSelector('#tv-over:not([hidden])'); assert.match(await p.textContent('#tv-text'), /çekildi.*sen 1/);
      /* Rakip teklif eder: kabul edince oyun iki puan olur */
      await kur({ me: d({ 7: 9, 5: 6 }), op: d({ 0: 5, 1: 5, 2: 5 }), turn: 1 }); await p.waitForSelector('#tv-kat:not([hidden])'); await cek('tavla-teklif');
      await p.click('[data-kabul="1"]'); await p.waitForSelector('#tv-k0:not([hidden])'); assert.equal(await p.textContent('#tv-k0'), '2');
      await c.close();
    };
    const masa = async cihaz => {
      const { c, p, cek } = await ac(cihaz); await p.goto(adres);
      await p.evaluate(() => { const S = BarbutKural.fresh(); for (const c of [66, 55, 33, 65]) BarbutKural.degistir(S, 0, c); localStorage.setItem('dort-oyun.barbut', JSON.stringify(S)); }); await p.goto(adres + '#barbut');
      assert.match(await p.textContent('#bb-laf'), /abi|alışverişler/); await p.click('#bb-chips [data-n="100"]'); await p.click('#bb-dice');
      const atis = await p.textContent('#bb-laf'); assert.match(atis, /abi/);
      await p.waitForFunction(x => document.getElementById('bb-laf').textContent !== x, atis);
      await p.goto(adres + '#kilic'); await p.click('#kl-shut'); await cek('kl-bos'); await p.click('#kl-ranks [data-r="5"]'); await p.click('#kl-chips [data-n="100"]');
      await p.click('#kl-go'); await p.waitForTimeout(1700); await cek('kl-acik'); await p.evaluate(() => document.querySelector('#kl-fast button').click()); /* el ilk kartta bitmiş olabilir */
      const bitti = () => p.waitForFunction(() => document.getElementById('kl-go').textContent === 'Yeni el' && !document.getElementById('kl-bet').hidden); await bitti(); await cek('kl-son');
      const fis = () => p.evaluate(() => JSON.parse(localStorage.getItem('dort-oyun.kasa')).chips), once = await fis();
      await p.click('#kl-go'); await p.click('#kl-rol [data-k="1"]'); await cek('kl-kasa'); await p.click('#kl-go'); await p.evaluate(() => document.querySelector('#kl-fast button').click()); await bitti(); await cek('kl-kasason');
      assert.equal(await fis() - once, await p.evaluate(() => JSON.parse(localStorage.getItem('dort-oyun.kilic')).net));
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#kl button')].filter(x => x.offsetParent && x.getBoundingClientRect().bottom > innerHeight + 1).map(x => x.id || x.textContent)), [], `${cihaz} kılıç`);
      await p.click('#kl-go'); await p.click('#kl-rol [data-k="0"]'); await cek('kl-yeni'); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#kl button')].filter(x => x.offsetParent && x.getBoundingClientRect().bottom > innerHeight + 1).map(x => x.id || x.textContent)), [], `${cihaz} kılıç oyuncu`);
      for (const [oyun, dugme] of [['batak', '[data-mode=ihale]'], ['texas-holdem', '#hd-dialog button']]) { await p.goto(adres + '#' + oyun); await p.locator(dugme).first().click(); await p.waitForTimeout(500); await cek(oyun + '-oyun'); }
      await c.close();
    };
    /* Blackjack masası: oyuncular, deste seçimi, dağıtma, sigorta ve kalabalık el */
    const blackjack = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz);
      /* Önceki sürümde yarım kalan elin bahsi geri gelir */
      await p.goto(adres); await p.evaluate(() => { localStorage.setItem('dort-oyun.kasa', '{"chips":900}'); localStorage.setItem('dort-oyun.blackjack', '{"shoe":[],"hands":[{"bet":100}],"dealer":[1],"phase":"play"}'); });
      await p.goto(adres + '#blackjack'); assert.match(await p.textContent('#bj-bank'), /1\.000/); await cek('bj-bahis');
      await p.click('.arac'); await p.click('[data-d="8"]'); await cek('bj-deste'); await p.click('#bj-kapat');
      const sigar = async ad => { await tasma(ad); assert.ok(await p.evaluate(() => [...document.querySelectorAll('#bj .tuslar')].filter(x => x.offsetParent).every(x => x.getBoundingClientRect().bottom <= innerHeight)), `${cihaz} ${ad}: düğmeler sığmıyor`);
        assert.deepEqual(await p.evaluate(() => { const k = [...document.querySelectorAll('#bj>:not(.pencere)')].filter(x => x.offsetParent), o = []; k.slice(1).forEach((x, i) => { if (x.getBoundingClientRect().top < k[i].getBoundingClientRect().bottom - 1) o.push(x.id); }); for (const x of document.querySelectorAll('.koltuk')) if (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1) o.push('koltuk taştı'); return o; }), [], `${cihaz} ${ad}`); };
      await sigar('bahis'); await p.click('#bj-chips [data-n="100"]'); await p.click('#bj-deal'); await p.waitForTimeout(700);
      assert.match(await p.textContent('#bj-shoe'), /8 deste/);
      for (let i = 0; i < 12; i++) {
        await p.waitForFunction(() => ['bj-ins', 'bj-bet'].some(x => !document.getElementById(x).hidden) || !document.querySelector('[data-do=stand]').disabled);
        if (await p.isVisible('#bj-bet')) break;
        if (await p.isVisible('#bj-ins')) { await p.click('#bj-no'); continue; }
        if (!i) await cek('bj-oyun'); await p.click('[data-do=stand]');
      }
      await p.waitForSelector('#bj-bet:not([hidden])'); assert.match(await p.textContent('#bj-msg'), /kazandın|kaybettin|geri geldi/); await cek('bj-son');
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.blackjack')); S.phase = 'dealer'; S.dealer = [8, 5]; S.last = 100; S.seats[0].hands = [{ c: [8, 25], bet: 100, done: true, res: '' }]; localStorage.setItem('dort-oyun.blackjack', JSON.stringify(S)); });
      await p.reload(); await p.waitForSelector('#bj-kutla b'); await p.waitForTimeout(350); await cek('bj-kutla'); await sigar('son');
      const kur = async (ad, f) => { await p.evaluate(f); await p.reload(); await p.waitForSelector('#bj:not([hidden])'); await cek(ad); await sigar(ad); };
      await kur('bj-sigorta', () => { const S = JSON.parse(localStorage.getItem('dort-oyun.blackjack')); S.phase = 'ins'; S.dealer = [12, 5]; S.last = 100; S.seats[0].hands = [{ c: [8, 21], bet: 100 }]; localStorage.setItem('dort-oyun.blackjack', JSON.stringify(S)); });
      /* En kalabalık hal: herkes bölmüş, eller uzamış */
      await kur('bj-dolu', () => { const S = JSON.parse(localStorage.getItem('dort-oyun.blackjack')), h = (n, d) => Array.from({ length: n }, () => ({ c: [0, 13, 1, 14, 2], bet: 100, done: d, res: d ? 'Kazandı' : '' }));
        S.phase = 'play'; S.turn = 0; S.at = 1; S.dealer = [9, 5]; [4, 4, 2, 3].forEach((n, p) => S.seats[p] = { here: true, chips: 500, taban: 10, left: 3, bet: 100, hands: h(n, p > 0) }); localStorage.setItem('dort-oyun.blackjack', JSON.stringify(S)); });
      await c.close();
    };
    /* Türk pokeri: kart değiştirme ve kapanış; Barbut: zar başkasındayken taraf seçme */
    const poker = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz);
      const sigar = async (kok, ad) => { await cek(ad); await tasma(ad); assert.deepEqual(await p.evaluate(kok => { const k = [...document.querySelectorAll(kok + '>:not(.pencere)')].filter(x => x.offsetParent), o = []; k.slice(1).forEach((x, i) => { if (x.getBoundingClientRect().top < k[i].getBoundingClientRect().bottom - 1) o.push(x.id); });
        for (const x of document.querySelectorAll(kok + ' button')) if (x.offsetParent && (x.getBoundingClientRect().bottom > innerHeight + 1 || x.scrollWidth > x.clientWidth + 1)) o.push('düğme ' + (x.id || x.textContent)); for (const x of document.querySelectorAll(kok + '-seats>*')) if (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1) o.push('koltuk ' + x.id); return o; }, kok), [], `${cihaz} ${ad}`); };
      await p.goto(adres + '#turk-pokeri'); await cek('tp-basla'); await p.click('#tp-start'); await sigar('#tp', 'tp-oyun');
      const kur = async f => { await p.goto(adres + '#'); await p.waitForSelector('#tp', { state: 'hidden' }); await p.evaluate(f); await p.goto(adres + '#turk-pokeri'); await p.waitForSelector('#tp:not([hidden])'); };
      await kur(() => { for (;;) { const S = TurkKural.match(); let n = 0; while (S.phase !== 'end' && n++ < 80 && !(S.turn === 0 && S.phase === 'degis')) { if (S.phase === 'street') TurkKural.street(S); else if (S.phase === 'degis') TurkKural.degis(S, TurkKural.birak(S.cards[S.turn])); else TurkKural.act(S, ...(S.turn ? TurkKural.ai(S) : ['call'])); } if (S.phase === 'degis') { localStorage.setItem('dort-oyun.turk', JSON.stringify(S)); return; } } });
      for (const i of [1, 3, 5]) await p.click(`#tp-hand button:nth-child(${i})`); await p.waitForTimeout(200);
      assert.equal(await p.textContent('#tp-degis'), '3 kart değiştir'); await sigar('#tp', 'tp-degis');
      const once = await p.$$eval('#tp-hand button', x => x.map(b => b.dataset.c)); await p.click('#tp-degis');
      const sonra = await p.$$eval('#tp-hand button', x => x.map(b => b.dataset.c)); assert.equal(sonra.length, 5); assert.equal(sonra.filter(x => once.includes(x)).length, 2);
      for (let i = 0; i < 120 && !/Sonraki|Sonucu/.test(await p.textContent('#tp-next')); i++) { if (await p.isEnabled('#tp-call') && await p.isVisible('#tp-call')) await p.click('#tp-call'); else await p.evaluate(() => { const b = document.getElementById('tp-next'); if (b.offsetParent && !b.disabled && /hızlı/.test(b.textContent)) b.click(); }); await p.waitForTimeout(250); }
      await p.waitForFunction(() => /aldı/.test(document.getElementById('tp-msg').textContent)); await sigar('#tp', 'tp-son');
      await p.goto(adres + '#barbut'); await p.waitForSelector('#bb:not([hidden])'); await sigar('#bb', 'bb-bos');
      /* Seri seçme: dört zar, sonra karşı taraf kendininkini kurar */
      assert.ok(await p.isVisible('#bb-secim')); for (const c of [66, 33, 65]) await p.click(`#bb-hepsi [data-c="${c}"]`); await sigar('#bb-secim', 'bb-secim'); await p.click('#bb-hepsi [data-c="54"]');
      assert.match(await p.textContent('#bb-kac'), /36 atışta 6/); assert.ok(await p.evaluate(() => document.getElementById('bb-tamam').getBoundingClientRect().bottom <= innerHeight && document.querySelector('#bb-secim h2').getBoundingClientRect().top >= document.getElementById('back').getBoundingClientRect().bottom), `${cihaz}: seri penceresi sığmıyor`); await p.click('#bb-tamam');
      assert.equal(await p.locator('#bb-list [data-pair]').count(), 8);
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.barbut')); S.past = [[6, 6, 1], [2, 1, -1], [5, 6, 1], [4, 4, -1], [3, 3, 1], [1, 1, -1], [2, 2, -1], [5, 5, 1]].map(([a, b, r]) => ({ z: [a, b], r })); S.seri = 3; localStorage.setItem('dort-oyun.barbut', JSON.stringify(S)); }); await p.reload(); await p.waitForSelector('#bb:not([hidden])');
      await p.click('#bb-chips [data-n="50"]'); await sigar('#bb', 'bb-karsi'); await p.click('#bb-go'); await p.waitForTimeout(330); await cek('bb-atis');
      /* Bakma ve basma tek adımda: el bitmişse yeni ele geçilmez */
      await p.waitForFunction(() => { const t = id => document.getElementById(id), g = t('bb-go'); if (/kazandın|kaybettin/.test(t('bb-msg').textContent)) return true; if (!g.disabled && g.textContent === 'Zarı at') g.click(); return false; }, null, { timeout: 60000, polling: 250 });
      await sigar('#bb', 'bb-son'); assert.match(await p.textContent('#bb-laf'), /abi/);
      const r = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.barbut')), c = Math.max(...S.dice) * 10 + Math.min(...S.dice); return [S.sec[0].includes(c), S.sec[1].includes(c), S.net, JSON.parse(localStorage.getItem('dort-oyun.kasa')).chips]; }); assert.notEqual(r[0], r[1]); assert.equal(r[2], r[0] ? 50 : -50); assert.equal(r[3], 1000 + r[2]);
      assert.equal(await p.locator('#bb-seats>:not([hidden])').count(), 1);
      /* Klasik: herkes masada, zar başkasındayken taraf seçilir */
      await p.click('#bb-tip [data-tip=klasik]'); assert.equal(await p.locator('#bb-seats>:not([hidden])').count(), 3); assert.match(await p.textContent('#bb-list'), /Kazandırır/);
      await p.evaluate(() => { const S = BarbutKural.fresh('klasik'); S.who = 2; S.kars = 3; BarbutKural.hazirla(S); S.bet = 50; localStorage.setItem('dort-oyun.barbut', JSON.stringify(S)); localStorage.setItem('dort-oyun.kasa', JSON.stringify({ chips: 1000 })); }); await p.reload(); await p.waitForSelector('#bb:not([hidden])');
      await p.click('#bb-yan [data-y="-1"]'); await sigar('#bb', 'bb-klasik'); await p.click('#bb-go');
      await p.waitForFunction(() => /kazandın|kaybettin/.test(document.getElementById('bb-msg').textContent), null, { timeout: 60000 }); await sigar('#bb', 'bb-klasik-son');
      const q = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('dort-oyun.barbut')); return [S.y, S.net, JSON.parse(localStorage.getItem('dort-oyun.kasa')).chips]; }); assert.equal(q[1], q[0] < 0 ? 50 : -50); assert.equal(q[2], 1000 + q[1]);
      await p.click('.arac:has-text("Kurallar")'); await cek('bb-kural'); assert.ok(await p.evaluate(() => { const r = document.querySelector('#bb-dialog>div').getBoundingClientRect(); return r.top >= document.getElementById('back').getBoundingClientRect().bottom && r.bottom <= innerHeight; }), `${cihaz}: barbut kuralları sığmıyor`);
      await c.close();
    };
    /* 101 masası, iki rakip açmış, sıra bende */
    const gorunum = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz); await p.goto(adres);
      await p.evaluate(() => {
        for (;;) {
          const S = OkeyKural.match(false, 7); let n = 0;
          while (S.phase !== 'end' && n < 60 && !(S.turn === 0 && S.phase === 'draw' && S.opened.filter(Boolean).length > 1 && !S.opened[0])) { for (const _ of OkeyKural.ai(S)); n++; }
          if (S.phase !== 'draw' || S.opened[0] || !S.hands[0].some(t => OkeyKural.live(S, t))) continue;
          OkeyKural.draw(S); S.rack = Array(30).fill(null); S.sort = 's'; localStorage.setItem('dort-oyun.okey', JSON.stringify(S)); return;
        }
      });
      await p.click('.game[href="#okey-101"]'); await p.waitForSelector('#ok:not([hidden])'); await p.click('[data-sort=s]');
      assert.ok(await p.locator('#ok-rack .islek').count() > 0, 'açmadan da işlek taş görünmeli');
      for (let i = 1; i <= 1; i++) { await cek('gorunum' + i); await tasma('görünüm ' + i);
        /* Masadaki hiçbir parça masanın dışına ya da birbirinin üstüne binmez */
        const sorun = await p.evaluate(() => { const k = ['ok-d2', 'ok-p2', 'ok-d1', 'ok-p3', 'ok-melds', 'ok-p1', 'ok-take', 'ok-orta', 'ok-mine'].map(id => [id, document.getElementById(id).getBoundingClientRect()]), o = [];
          k.forEach(([a, x], i) => k.slice(i + 1).forEach(([b, y]) => { if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 3) o.push(a + '/' + b); }));
          if (document.getElementById('ok-bar').getBoundingClientRect().bottom > innerHeight) o.push('düğmeler ekran altında'); return o; });
        assert.deepEqual(sorun, [], `${cihaz} görünüm ${i}`);
      }
      /* Yer tıka basa dolu: bütün taşlar kaydırmadan görünür */
      await p.evaluate(() => {
        const S = JSON.parse(localStorage.getItem('dort-oyun.okey')), t = (c, n, x) => (c * 13 + n - 1) * 2 + x;
        S.ok = { c: 0, n: 13 }; S.melds = []; S.must = null;
        for (let c = 0; c < 4; c++) for (let x = 0; x < 2; x++) for (const s of x ? [1, 4, 7] : [1, 5, 9]) S.melds.push({ t: 'run', c, s, by: 1, ids: [0, 1, 2].map(i => t(c, s + i, x)) });
        S.melds.push({ t: 'grp', n: 12, by: 1, ids: [t(1, 12, 0), t(2, 12, 0), t(0, 13, 0)] }); S.opened = [null, 's', 's', 's'];
        S.hands[0] = [t(3, 13, 0), t(3, 12, 0)]; S.rack = Array(30).fill(null); S.rack[0] = S.hands[0][0]; S.rack[1] = S.hands[0][1]; localStorage.setItem('dort-oyun.okey', JSON.stringify(S));
      });
      await p.reload(); await p.waitForSelector('#ok:not([hidden])');
      for (let i = 1; i <= 1; i++) {
        const d = await p.evaluate(() => { const k = document.getElementById('ok-melds').getBoundingClientRect(), x = [...document.querySelectorAll('.per .tas')].map(e => e.getBoundingClientRect()); return { disarda: x.filter(r => r.top < k.top - 1 || r.bottom > k.bottom + 1 || r.left < k.left - 1 || r.right > k.right + 1).length, en: x[0].width }; });
        await cek('dolu' + i); assert.equal(d.disarda, 0, `${cihaz} görünüm ${i}: ${d.disarda} taş görünmüyor`);
      }
      await c.close();
    };
    /* Parçalar birbirinden bağımsızdır, birlikte koşar */
    /* Queens: üç seviye, dokunma, sürükleme, çakışma, geri alma, ipucu, çözüm, rekor, yarım kalan oyun */
    const queens = async cihaz => {
      const { c, p, cek, tasma } = await ac(cihaz), kay = () => p.evaluate(() => JSON.parse(localStorage.getItem('dort-oyun.queens')));
      const orta = async i => { const k = await p.locator(`#qn-grid [data-c="${i}"]`).boundingBox(); return [k.x + k.width / 2, k.y + k.height / 2]; }, bas = async i => p.touchscreen.tap(...await orta(i));
      await p.goto(adres + '#queens');
      for (const lv of ['zor', 'orta', 'kolay']) {
        if (await p.isHidden('#qn-setup')) await p.click('.arac:has-text("Yeni")');
        if (lv === 'zor') await cek('qn-sec');
        await p.click(`#qn-setup [data-lv=${lv}]`); await p.waitForSelector('#qn-dialog', { state: 'hidden' }); await tasma(`queens ${lv}`);
        assert.ok(await p.evaluate(() => { const r = document.getElementById('qn-hint').getBoundingClientRect(), k = document.querySelector('#qn-grid button').getBoundingClientRect(); return r.bottom <= innerHeight && k.width >= 27 && Math.abs(k.width - k.height) < 3; }), `${cihaz}: queens ${lv} sığmıyor`);
        const S = await kay(), n = S.sol.length, yer = S.sol.map((k, r) => r * n + k), bos = [...S.renk.keys()].filter(i => !yer.includes(i));
        /* Boş, çarpı, vezir, boş */
        for (const v of [1, 2, 0]) { await bas(bos[0]); assert.equal((await kay()).m[bos[0]], v); }
        /* Sürükleme bir satırı çarpılar, geri al hepsini kaldırır */
        const [x0, y0] = await orta(0), [x1, y1] = await orta(n - 1); await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 3 }); await p.mouse.up();
        assert.deepEqual((await kay()).m.slice(0, n), Array(n).fill(1)); await p.click('#qn-undo'); assert.ok((await kay()).m.every(x => !x));
        /* Yanlış vezir: çakışma görünür, ipucu yanlışı gösterir */
        await bas(yer[0]); await bas(yer[0]); const kot = bos.find(i => Math.floor(i / n) === 0); await p.click('#qn-oto'); await bas(kot); await bas(kot);
        assert.equal(await p.locator('#qn-grid .hata').count(), 2); await p.click('#qn-hint'); assert.match(await p.textContent('#qn-msg'), /yanlış yerde/); await cek(`qn-${lv}-hata`); await p.click('#qn-undo'); await p.click('#qn-undo'); await p.click('#qn-oto');
        await p.click('#qn-hint'); assert.match(await p.textContent('#qn-msg'), /Vezir buraya/);
        if (lv === 'zor') { await p.reload(); await p.waitForSelector('#qn-grid svg'); assert.equal((await kay()).m.filter(x => x === 2).length, 2); await p.click('.arac:has-text("Kurallar")'); await cek('qn-kural'); assert.ok(await p.evaluate(() => document.querySelector('#qn-dialog>div').getBoundingClientRect().top >= document.querySelector('#game header').getBoundingClientRect().bottom), `${cihaz}: queens kuralları sığmıyor`); await p.click('#qn-shut'); }
        await p.click('#qn-sil'); for (const i of yer.slice(0, -1)) { while ((await kay()).m[i] !== 2) await bas(i); } await cek(`qn-${lv}`);
        while ((await kay()).m[yer.at(-1)] !== 2) await bas(yer.at(-1)); await p.waitForSelector('#qn-end:not([hidden])'); if (lv === 'kolay') await cek('qn-son'); await p.click('#qn-next');
      }
      /* İpuçsuz bitince süre rekora yazılır */
      await p.click('#qn-setup [data-lv=kolay]'); await p.waitForSelector('#qn-dialog', { state: 'hidden' }); const S = await kay(), yer = S.sol.map((k, r) => r * 7 + k); await p.waitForTimeout(1100);
      for (const i of yer) while ((await kay()).m[i] !== 2) await bas(i);
      assert.match(await p.textContent('#qn-result'), /Kolay, süre 0:\d\d\. En iyi süren 0:/); assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('dort-oyun.queens-rekor')).kolay > 0));
      await c.close();
    };
    await Promise.all(['iPhone SE', 'iPhone 13'].flatMap(cihaz => [gez, okey, tavla, masa, gorunum, blackjack, poker, queens].map(async f => { await f(cihaz); console.log(`${cihaz}, ${f.name}: tamam`); })));
    assert.deepEqual(hata, []);
  } finally { await b.close(); sunucu.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
