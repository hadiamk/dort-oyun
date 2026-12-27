/* Çevrimdışı dosya listesi elle yazılıyor: eksik kalan dosya telefonda oyunu bozar. */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { KOK, oku } = require('./yukle');
const liste = [...oku('sw.js').match(/DOSYALAR = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('Çevrimdışı listedeki her dosya var', () => {
  for (const f of liste) assert.ok(f === './' || fs.existsSync(path.join(KOK, f)), f);
  assert.equal(new Set(liste).size, liste.length);
});
test('Uygulamanın kullandığı her dosya çevrimdışı listede', () => {
  const html = [...oku('index.html').matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]).filter(f => f !== 'harita/' && f !== 'galeri/');
  const css = [...oku('css/style.css').matchAll(/url\(\.\.\/([^)]+)\)/g)].map(m => m[1]);
  const manifest = JSON.parse(oku('manifest.json')).icons.map(i => i.src);
  const klasor = ['js', 'js/sorular', 'resim', 'resim/kart', 'resim/menu'].flatMap(k => fs.readdirSync(path.join(KOK, k)).filter(f => /\.(js|webp|svg)$/.test(f)).map(f => `${k}/${f}`));
  for (const f of new Set([...html, ...css, ...manifest, ...klasor])) assert.ok(liste.includes(f), f);
});
