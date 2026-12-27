/* Galeriyi iPhone boyutunda dener: npm run test:galeri [galerim.paket]
   Paket verilmezse yalnızca paketsiz adımlar çalışır (modeller depoda durmaz). */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium, devices } = require('playwright'), { KOK } = require('./yukle'), PAKET = process.argv[2];
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };

function kutuGlb() { /* tek üçgenli en küçük GLB */
  const v = Buffer.from(new Float32Array([0, 0, 0, 2, 0, 0, 0, 1, 1]).buffer);
  let j = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], materials: [{ name: 'body_paint' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [2, 1, 1] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36 }] });
  j += ' '.repeat(-j.length & 3); const b = Buffer.alloc(28 + j.length + 36); [0x46546c67, 2, b.length, j.length, 0x4e4f534a].forEach((n, i) => b.writeUInt32LE(n, i * 4)); b.write(j, 20); b.writeUInt32LE(36, 20 + j.length); b.writeUInt32LE(0x004e4942, 24 + j.length); v.copy(b, 28 + j.length); return b;
}
(async () => {
  const sunucu = http.createServer((q, r) => {
    const f = path.join(KOK, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    if (!f.startsWith(KOK) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TUR[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), hata = [];
  try {
    const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => hata.push(e.message));
    p.on('console', m => m.type() === 'error' && hata.push(m.text()));
    const hazir = () => p.waitForFunction(() => document.getElementById('yukleniyor').hidden && !document.getElementById('arac').hidden), tasma = async ad => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${ad}: yana taşma`);
    await p.goto(`http://localhost:${sunucu.address().port}/galeri/?sinama`); await p.waitForSelector('.kart'); assert.equal(await p.locator('.kart:disabled').count(), 4); assert.ok(await p.isVisible('#once')); await tasma('boş ev');
    await p.setInputFiles('#dosya', { name: 'not.txt', mimeType: 'text/plain', buffer: Buffer.from('merhaba dünya, bu bir model değil') }); await p.waitForSelector('#durum.hata'); assert.match(await p.textContent('#durum'), /GLB modeli değil/);
    /* Dışarıdan GLB */
    await p.setInputFiles('#dosya', { name: 'benim.glb', mimeType: 'model/gltf-binary', buffer: kutuGlb() }); await p.waitForSelector('.kart:not(:disabled)'); await p.tap('.kart:not(:disabled)'); await hazir();
    assert.equal(await p.evaluate(() => sahne.dis.boya), 'body_paint'); await p.tap('#sekme button:has-text("Boya")'); await p.tap('.renk:has-text("Mavi")'); assert.equal(await p.evaluate(() => '#' + sahne.dis.malz.get('body_paint').color.getHexString()), '#27507f');
    await p.tap('#sekme button:has-text("Bilgi")'); const sil = p.locator('.sec:has-text("sil"), .sec:has-text("Silmek")'); await sil.tap(); await sil.tap(); await p.waitForSelector('#ev:not([hidden])'); await p.waitForFunction(() => document.querySelectorAll('.kart').length === 4);
    if (PAKET) {
      await p.setInputFiles('#dosya', PAKET); await p.waitForFunction(() => document.querySelectorAll('.kart:not(:disabled) img').length === 4); assert.ok(await p.isHidden('#kurulum'));
      await p.tap('.kart:has-text("Corolla")'); await hazir(); await p.tap('#sekme button:has-text("Jant")');
      const eski = await p.evaluate(() => sahne.r.info.memory.geometries); await p.tap('.sec:has-text("BBS")'); assert.ok(await p.evaluate(() => !!sahne.teker.FL.yeni));
      for (let i = 0; i < 4; i++) for (const j of ['Beş', 'Türbin', 'Orijinal']) await p.tap(`.sec:has-text("${j}")`); await p.waitForTimeout(200); assert.ok(await p.evaluate(() => sahne.r.info.memory.geometries) <= eski + 4, 'jant değişince bellek birikiyor');
      await p.tap('.sec:has-text("BBS")'); await p.tap('#sekme button:has-text("Boya")'); await p.tap('.renk:has-text("Zeytin")');
      /* sürükleyince döner */
      const aci = () => p.evaluate(() => sahne.k.position.toArray()), a0 = await aci(), k = await p.locator('#tuval').boundingBox(); await p.mouse.move(200, 200); await p.mouse.down(); await p.mouse.move(90, 210, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(150); assert.notDeepEqual(await aci(), a0); assert.ok(k.height > 600);
      await p.tap('#sekme button:text-is("İç")'); assert.equal(await p.evaluate(() => sahne.ic.yer), 'surucu'); const y0 = await p.evaluate(() => sahne.ic.yaw); await p.mouse.move(200, 200); await p.mouse.down(); await p.mouse.move(120, 200, { steps: 4 }); await p.mouse.up(); assert.notEqual(await p.evaluate(() => sahne.ic.yaw), y0);
      await p.tap('#bakis button:has-text("Dışarı")'); assert.equal(await p.evaluate(() => sahne.ic), null); await p.tap('#geri'); await p.waitForSelector('#ev:not([hidden])');
      /* Araçlar arası geçiş belleği büyütmez */
      const say = []; for (const ad of ['Juke', 'i30', 'Juke']) { await p.tap(`.kart:has-text("${ad}")`); await hazir(); await p.waitForTimeout(200); say.push(await p.evaluate(() => sahne.r.info.memory.geometries)); await p.tap('#geri'); await p.waitForSelector('#ev:not([hidden])'); } assert.ok(say[2] <= say[0] + 2, `bellek: ${say}`);
    }
    /* İnternetsiz yeniden açılış: seçimler ve modeller yerinde */
    await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller); await c.setOffline(true); await p.reload(); await p.waitForSelector('.kart'); await p.evaluate(() => document.fonts.ready); await tasma('çevrimdışı ev');
    if (PAKET) { await p.tap('.kart:has-text("Corolla")'); await hazir(); assert.equal(await p.evaluate(() => '#' + sahne.m.boya.color.getHexString()), '#4c5238'); assert.ok(await p.evaluate(() => !!sahne.teker.FL.yeni)); await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300); await tasma('yatay'); if (process.argv[3]) await p.screenshot({ path: process.argv[3] }); }
    assert.deepEqual(hata, []); console.log(PAKET ? 'Galeri (modellerle): tamam' : 'Galeri (modelsiz): tamam');
  } finally { await b.close(); sunucu.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
