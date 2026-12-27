const test = require('node:test'), assert = require('node:assert/strict');
const { yukle } = require('./yukle');
const DOSYALAR = ['js/sorular.js', ...['tarih', 'cografya', 'bilim', 'edebiyat', 'sanat', 'spor'].map(k => `js/sorular/${k}.js`), 'js/yaris-kural.js'];
const { K, SORULAR, KATEGORILER } = yukle(DOSYALAR, '({ K: YarisKural, SORULAR, KATEGORILER })');
const kar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const bul = id => SORULAR.find(q => q.id === id);

test('Soru bankası: eksik, tekrar ve boş alan yok', () => {
  const sorulan = new Set();
  for (const q of SORULAR) {
    assert.ok(q.soru.endsWith('?'), q.id);
    assert.ok(!sorulan.has(q.soru), `tekrar: ${q.soru}`); sorulan.add(q.soru);
    assert.equal(q.siklar.length, 4);
    assert.ok([...q.siklar, ...(q.tur ? [] : [q.bilgi])].every(s => typeof s === 'string' && s.trim() === s && s), q.id);
    assert.equal(new Set(q.siklar.map(s => s.toLocaleLowerCase('tr'))).size, 4, `aynı şık: ${q.id}`);
  }
  assert.equal(new Set(SORULAR.map(q => q.id)).size, SORULAR.length);
  for (const kat in KATEGORILER) assert.ok(SORULAR.filter(q => q.kat === kat).length > 500, kat);
  for (const kat in KATEGORILER) for (const z of [1, 2, 3])
    assert.ok(SORULAR.filter(q => q.kat === kat && q.zorluk === z).length > 90, `${kat} ${z}`);
});

test('Soru bankası açılışı bekletmez', () => {
  const t = performance.now();
  yukle(DOSYALAR, 'SORULAR.length');
  assert.ok(performance.now() - t < 500);
});

/* Hep doğru cevaplayarak n soru ilerler */
function oyna(kat, n, gorulen = []) {
  const S = K.yeni(SORULAR, kat, gorulen, kar);
  while (S.sorular.length < n) { K.cevapla(S, bul(S.sorular[S.no]), 0); K.sonraki(S, SORULAR, gorulen, kar); }
  return S;
}

test('Yarış: seçilen konudan, kolaydan zora, tekrarsız sorular', () => {
  for (const kat of ['', ...Object.keys(KATEGORILER)]) {
    const q = oyna(kat, 30).sorular.map(bul);
    assert.equal(new Set(q).size, 30);
    assert.ok(q.every(x => !kat || x.kat === kat));
    assert.equal(q.map(x => x.zorluk).join(''), '1'.repeat(5) + '2'.repeat(7) + '3'.repeat(18));
  }
});

test('Görülmemiş sorular önce gelir', () => {
  const kolay = SORULAR.filter(q => q.kat === 'spor' && q.zorluk === 1).map(q => q.id), eski = kar(kolay).slice(0, 50);
  for (const id of oyna('spor', 5, eski).sorular) assert.ok(!eski.includes(id));
});

test('Art arda 10 soruda aynı kalıptan en çok 2 soru', () => {
  for (const kat of ['', ...Object.keys(KATEGORILER)]) {
    const q = oyna(kat, 40).sorular.map(bul);
    for (let i = 0; i + 10 <= q.length; i++) {
      const say = {};
      for (const x of q.slice(i, i + 10)) if (x.tur) say[x.kat + x.tur] = (say[x.kat + x.tur] ?? 0) + 1;
      assert.ok(Object.values(say).every(n => n <= 2));
    }
  }
});

test('Yanlış şıklar o konunun başka bir doğru cevabı değil', () => {
  const dogru = new Map();
  for (const q of SORULAR.filter(q => q.tur)) { const k = `${q.kat}|${q.tur}|${q.soru}`; dogru.set(k, [...(dogru.get(k) ?? []), q.siklar[0]]); }
  for (const q of SORULAR.filter(q => q.tur)) for (const s of q.siklar.slice(1)) assert.ok(!dogru.get(`${q.kat}|${q.tur}|${q.soru}`).includes(s), q.id);
});

test('İlk yanlışta ya da süre bitince yarış biter, puan kalır', () => {
  for (const sik of [1, -1]) {
    const S = K.yeni(SORULAR, 'tarih', [], kar);
    K.cevapla(S, bul(S.sorular[0]), 0);
    assert.equal(S.puan, 100 + 20 * 5); assert.ok(!K.yandi(S));
    assert.equal(K.cevapla(S, bul(S.sorular[0]), 0), false, 'iki kez cevaplanamaz');
    K.sonraki(S, SORULAR, [], kar); assert.equal(S.faz, 'soru');
    K.cevapla(S, bul(S.sorular[1]), sik); assert.ok(K.yandi(S));
    K.sonraki(S, SORULAR, [], kar);
    assert.equal(S.faz, 'bitti'); assert.equal(S.puan, 200); assert.equal(K.dogru(S), 1); assert.equal(S.sorular.length, 2);
    assert.ok(K.gecerli(JSON.parse(JSON.stringify(S)), SORULAR));
  }
});

test('Zor sorular tükenince yarış biter', () => {
  const az = SORULAR.filter(q => q.kat === 'spor' && !q.tur), S = K.yeni(az, 'spor', [], kar);
  for (let i = 0; i < 100 && S.faz !== 'bitti'; i++) { K.cevapla(S, bul(S.sorular[S.no]), 0); K.sonraki(S, az, [], kar); }
  assert.equal(S.faz, 'bitti'); assert.equal(K.dogru(S), 5 + 7 + 12);
});

test('Jokerler birer kez çalışır', () => {
  const S = K.yeni(SORULAR, 'bilim', [], kar);
  K.yariYariya(S, kar);
  assert.equal(S.gizli.length, 2); assert.ok(!S.gizli.includes(0));
  assert.equal(K.cevapla(S, bul(S.sorular[0]), S.gizli[0]), false, 'elenen şık seçilemez');
  K.ekSure(S); K.ekSure(S); assert.equal(S.kalan, 35);
  const eski = S.sorular[0];
  K.degistir(S, bul(eski), SORULAR, [], kar);
  assert.notEqual(S.sorular[0], eski); assert.equal(bul(S.sorular[0]).zorluk, 1);
  assert.equal(S.gizli.length, 0);
  const yeni = S.sorular[0];
  K.degistir(S, bul(yeni), SORULAR, [], kar); assert.equal(S.sorular[0], yeni);
});
