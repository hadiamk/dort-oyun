import test from 'node:test';
import assert from 'node:assert/strict';
import { KURALLAR, VARSAYILAN_AYAR, ayariTemizle, kuraliIsle, olcumuTemizle } from '../src/kurallar.js';
import { adresGecerli, vapidBasligi } from '../src/push.js';

const ust = KURALLAR.find((k) => k.ad === 'sicaklikUst'), alt = KURALLAR.find((k) => k.ad === 'nemAlt');
const oynat = (k, sinir, degerler) => { let d; return degerler.map((v) => { d = kuraliIsle(k, v, sinir, d); return !!d.metin; }); };

test('uyarı üçüncü ölçümde bir kez gelir, pay kadar dönünce yeniden kurulur', () => {
  assert.deepEqual(oynat(ust, 30, [31, 31, 31, 31, 29.8, 31, 31, 31, 29.4, 31, 31, 31]),
    [false, false, true, false, false, false, false, false, false, false, false, true]);
  assert.deepEqual(oynat(alt, 30, [29, 31, 29, 29, 29]), [false, false, false, false, true]);
});
test('okunamayan değer durumu bozmaz, kapalı sınır uyarmaz', () => {
  assert.deepEqual(oynat(ust, 30, [31, 31, null, 31]), [false, false, false, true]);
  assert.deepEqual(oynat(ust, null, [90, 90, 90]), [false, false, false]);
});
test('ölçüm temizliği', () => {
  assert.equal(olcumuTemizle({ sicaklik: 21.456, nem: 'x', voc: 0 }).sicaklik, 21.46);
  assert.equal(olcumuTemizle({ sicaklik: 21, nem: 'x', voc: 0 }).nem, null);
  assert.equal(olcumuTemizle({ sinyal: -60 }), null);
  assert.equal(olcumuTemizle(null), null);
});
test('ayar temizliği', () => {
  assert.deepEqual(ayariTemizle(VARSAYILAN_AYAR), VARSAYILAN_AYAR);
  assert.equal(ayariTemizle({ ...VARSAYILAN_AYAR, sicaklikAlt: 35 }), null);
  assert.equal(ayariTemizle({ ...VARSAYILAN_AYAR, nemUst: null }).nemUst, null);
});
test('push adresi yalnız bilinen sunucular', () => {
  assert.ok(adresGecerli('https://web.push.apple.com/abc'));
  for (const a of ['http://web.push.apple.com/a', 'https://push.apple.com.kotu.com/a', 'https://localhost/', 'x', undefined]) assert.ok(!adresGecerli(a));
});
test('VAPID imzası açık anahtarla doğrulanır', async () => {
  const c = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const b = await vapidBasligi('https://web.push.apple.com/abc', 'mailto:a@b.c', { VAPID_OZEL: JSON.stringify(await crypto.subtle.exportKey('jwk', c.privateKey)), VAPID_ACIK: 'K' });
  const [h, g, i] = /^vapid t=(.+), k=K$/.exec(b)[1].split('.');
  assert.equal(JSON.parse(Buffer.from(g, 'base64url')).aud, 'https://web.push.apple.com');
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, c.publicKey, Buffer.from(i, 'base64url'), Buffer.from(`${h}.${g}`)));
});
