const test = require('node:test'), assert = require('node:assert/strict');
const { yukle } = require('./yukle');
const { K, SORULAR, KATEGORILER } = yukle(['js/sorular.js', 'js/yaris-kural.js'], '({ K: YarisKural, SORULAR, KATEGORILER })');
const kar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bul = id => SORULAR.find(q => q.id === id);

test('Soru bankası: eksik, tekrar ve boş alan yok', () => {
  const sorulan = new Set();
  for (const q of SORULAR) {
    assert.ok(q.soru.endsWith('?'), q.id);
    assert.ok(!sorulan.has(q.soru), `tekrar: ${q.soru}`); sorulan.add(q.soru);
    assert.equal(q.siklar.length, 4);
    assert.ok([...q.siklar, q.bilgi].every(s => typeof s === 'string' && s.trim() === s && s), q.id);
    assert.equal(new Set(q.siklar.map(s => s.toLocaleLowerCase('tr'))).size, 4, `aynı şık: ${q.id}`);
  }
  /* Soru değiştirme jokeri için yarıştan en az bir fazla soru gerekir */
  for (const kat in KATEGORILER) for (const z of [1, 2, 3])
    assert.ok(SORULAR.filter(q => q.kat === kat && q.zorluk === z).length > K.ADET, `${kat} ${z}`);
});

test('Yarış: seçilen konu ve zorluktan 10 farklı soru', () => {
  for (const kat of ['', ...Object.keys(KATEGORILER)]) for (const z of [0, 1, 2, 3]) {
    const S = K.yeni(SORULAR, kat, z, [], kar);
    assert.equal(new Set(S.sorular).size, 10);
    for (const q of S.sorular.map(bul)) { assert.ok(!kat || q.kat === kat); assert.ok(!z || q.zorluk === z); }
  }
});

test('Görülmemiş sorular önce gelir', () => {
  const hepsi = SORULAR.filter(q => q.kat === 'spor' && q.zorluk === 1).map(q => q.id);
  const S = K.yeni(SORULAR, 'spor', 1, hepsi.slice(0, 5), kar);
  for (const id of hepsi.slice(5)) assert.ok(S.sorular.includes(id));
});

test('Puan, süre bitmesi ve yarışın sonu', () => {
  const S = K.yeni(SORULAR, 'tarih', 2, [], kar);
  K.cevapla(S, bul(S.sorular[0]), 0);
  assert.equal(S.puan, 150 + 20 * 5);
  assert.equal(K.cevapla(S, bul(S.sorular[0]), 0), false, 'iki kez cevaplanamaz');
  K.sonraki(S); K.cevapla(S, bul(S.sorular[1]), -1);
  assert.equal(S.puan, 250);
  for (let i = 2; i < 10; i++) { K.sonraki(S); K.cevapla(S, bul(S.sorular[i]), 1); }
  K.sonraki(S);
  assert.equal(S.faz, 'bitti'); assert.equal(K.dogru(S), 1);
  assert.ok(K.gecerli(JSON.parse(JSON.stringify(S)), SORULAR));
});

test('Jokerler birer kez çalışır', () => {
  const S = K.yeni(SORULAR, 'bilim', 3, [], kar);
  K.yariYariya(S, kar);
  assert.equal(S.gizli.length, 2); assert.ok(!S.gizli.includes(0));
  assert.equal(K.cevapla(S, bul(S.sorular[0]), S.gizli[0]), false, 'elenen şık seçilemez');
  K.ekSure(S); K.ekSure(S); assert.equal(S.kalan, 35);
  const eski = S.sorular[0];
  K.degistir(S, bul(eski), SORULAR, [], kar);
  assert.notEqual(S.sorular[0], eski); assert.equal(bul(S.sorular[0]).zorluk, 3);
  assert.equal(S.gizli.length, 0);
  const yeni = S.sorular[0];
  K.degistir(S, bul(yeni), SORULAR, [], kar); assert.equal(S.sorular[0], yeni);
});
