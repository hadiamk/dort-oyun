const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process'), { KOK } = require('./yukle'), G = path.join(KOK, 'galeri');
const depo = () => import('../galeri/js/depo.js');
const paket = (liste, veri) => { const j = Buffer.from(JSON.stringify(liste)), n = Buffer.alloc(4); n.writeUInt32LE(j.length); const b = Buffer.concat([Buffer.from('GALERI1\n'), n, j, ...veri]); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

test('galeri: çevrimdışı listedeki her dosya var, her dosya listede', () => {
  const sw = fs.readFileSync(path.join(G, 'sw.js'), 'utf8'), liste = [...sw.match(/DOSYALAR = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  for (const f of liste.slice(1)) assert.ok(fs.existsSync(path.join(G, f)), f);
  for (const f of fs.readdirSync(G, { recursive: true })) if (fs.statSync(path.join(G, f)).isFile() && f !== 'sw.js' && !f.endsWith('.txt')) assert.ok(liste.includes(f.split(path.sep).join('/')), `${f} listede yok`);
  for (const f of fs.readdirSync(path.join(G, 'js'))) for (const [, i] of fs.readFileSync(path.join(G, 'js', f), 'utf8').matchAll(/from '(\.[^']+)'/g)) assert.ok(fs.existsSync(path.join(G, 'js', i)), i);
});
test('galeri: araç modelleri depoya girmemiş', () => {
  assert.deepEqual(execFileSync('git', ['ls-files'], { cwd: KOK, encoding: 'utf8' }).split('\n').filter(f => /\.(glb|gltf|paket|obj|fbx)$/i.test(f)), []);
});
test('galeri: paket açılır, eksik paket reddedilir', async () => {
  const d = await depo(), l = [{ ad: 'a', kutu: 'model', boy: 3 }, { ad: 'b', kutu: 'resim', boy: 2 }], v = [Buffer.from('abc'), Buffer.from('de')];
  const p = paket(l, v); assert.ok(d.paketMi(p)); assert.deepEqual(d.paketAc(p).map(x => Buffer.from(x.veri).toString()), ['abc', 'de']);
  assert.throws(() => d.paketAc(p.slice(0, -1)), /eksik/); assert.equal(d.paketMi(new ArrayBuffer(40)), false); assert.equal(d.glbBilgi(new ArrayBuffer(40)), null);
});
