import { KURALLAR, VARSAYILAN_AYAR, ayariTemizle, kuraliIsle, olcumuTemizle } from './kurallar.js';
import { adresGecerli, herkeseGonder } from './push.js';

const GUN = 86400;
const OTURUM_SURESI = 180 * GUN;
const SAKLAMA = 90 * GUN;
const SESSIZLIK = 15 * 60;
const ARALIKLAR = { '24s': [GUN, 300], '7g': [7 * GUN, 1800], '30g': [30 * GUN, 7200] };

const simdi = () => Math.floor(Date.now() / 1000);
const json = (veri, status = 200, basliklar = {}) =>
  Response.json(veri, { status, headers: { 'Cache-Control': 'no-store', ...basliklar } });
const hata = (metin, status) => json({ hata: metin }, status);
const kodla = (s) => new TextEncoder().encode(s);

async function hmac(env, veri) {
  const a = await crypto.subtle.importKey('raw', kodla(env.OTURUM_ANAHTARI), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', a, kodla(veri)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Özetler karşılaştırılır; süre, gizli değerin ne kadarının doğru olduğunu ele vermez.
async function esit(env, a, b) {
  const [x, y] = await Promise.all([hmac(env, 'k:' + a), hmac(env, 'k:' + b)]);
  let fark = 0;
  for (let i = 0; i < x.length; i++) fark |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return fark === 0;
}

async function cerez(env) {
  const bitis = simdi() + OTURUM_SURESI;
  return `oturum=${bitis}.${await hmac(env, 'o:' + bitis)}; Path=/; Max-Age=${OTURUM_SURESI}; HttpOnly; Secure; SameSite=Strict`;
}

async function oturumVar(istek, env) {
  const m = /(?:^|;\s*)oturum=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(istek.headers.get('Cookie') || '');
  return !!m && Number(m[1]) > simdi() && esit(env, m[2], await hmac(env, 'o:' + m[1]));
}

async function govdeOku(istek) {
  if (Number(istek.headers.get('Content-Length') || 0) > 4096) return null;
  try { return JSON.parse((await istek.text()).slice(0, 4096)); } catch { return null; }
}

async function ayarOku(env) {
  const s = await env.DB.prepare('SELECT veri FROM ayar WHERE id = 1').first();
  return s ? { ...VARSAYILAN_AYAR, ...JSON.parse(s.veri) } : VARSAYILAN_AYAR;
}

const durumYaz = (env, kural, d) => env.DB.prepare('INSERT OR REPLACE INTO kural_durumu (kural, sayac, aktif) VALUES (?, ?, ?)').bind(kural, d.sayac, d.aktif);
const uyariYaz = (env, metin) => env.DB.prepare('INSERT INTO uyari (zaman, metin) VALUES (?, ?)').bind(simdi(), metin);

async function olcumAl(istek, env, ctx) {
  const yetki = istek.headers.get('Authorization') || '';
  if (!(await esit(env, yetki, 'Bearer ' + env.CIHAZ_ANAHTARI))) return hata('Yetkisiz', 401);
  const o = olcumuTemizle(await govdeOku(istek));
  if (!o) return hata('Geçersiz ölçüm', 400);

  const [ayar, durumlar] = await Promise.all([ayarOku(env), env.DB.prepare('SELECT * FROM kural_durumu').all()]);
  const onceki = Object.fromEntries(durumlar.results.map((d) => [d.kural, d]));
  const islemler = [env.DB.prepare(
    'INSERT OR REPLACE INTO olcum (zaman, sicaklik, nem, basinc, voc, isik, sinyal) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).bind(simdi(), o.sicaklik, o.nem, o.basinc, o.voc, o.isik, o.sinyal)];
  const metinler = [];
  for (const k of KURALLAR) {
    const e = onceki[k.ad] || { sayac: 0, aktif: 0 };
    const y = kuraliIsle(k, o[k.alan], ayar[k.ad], e);
    if (y.metin) metinler.push(y.metin);
    if (y.sayac !== e.sayac || y.aktif !== e.aktif) islemler.push(durumYaz(env, k.ad, y));
  }
  if (onceki.baglanti?.aktif) {
    islemler.push(durumYaz(env, 'baglanti', { sayac: 0, aktif: 0 }));
    metinler.push('Cihaz yeniden bağlandı.');
  }
  // Tek bildirimde hepsi görünsün diye aynı andaki uyarılar birleştirilir.
  if (metinler.length) islemler.push(uyariYaz(env, metinler.join('\n')));
  await env.DB.batch(islemler);
  if (metinler.length) ctx.waitUntil(herkeseGonder(env));
  return json({ tamam: true });
}

async function giris(istek, env) {
  const ip = istek.headers.get('CF-Connecting-IP') || 'yerel';
  const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM giris_hatasi WHERE ip = ? AND zaman > ?').bind(ip, simdi() - 900).first();
  if (n >= 10) return hata('Çok fazla deneme. 15 dakika sonra tekrar dene.', 429);
  const g = await govdeOku(istek);
  if (typeof g?.sifre !== 'string' || !(await esit(env, g.sifre, env.PANEL_SIFRESI))) {
    await env.DB.prepare('INSERT INTO giris_hatasi (ip, zaman) VALUES (?, ?)').bind(ip, simdi()).run();
    return hata('Şifre yanlış.', 401);
  }
  return json({ tamam: true }, 200, { 'Set-Cookie': await cerez(env) });
}

async function gecmis(env, aralik) {
  const a = Object.hasOwn(ARALIKLAR, aralik) ? ARALIKLAR[aralik] : null;
  if (!a) return hata('Geçersiz aralık', 400);
  const [sure, dilim] = a;
  const { results } = await env.DB.prepare(
    `SELECT CAST(zaman / ?1 AS INTEGER) * ?1 AS zaman, AVG(sicaklik) sicaklik, AVG(nem) nem, AVG(basinc) basinc, AVG(voc) voc, AVG(isik) isik
     FROM olcum WHERE zaman > ?2 GROUP BY 1 ORDER BY 1`,
  ).bind(dilim, simdi() - sure).all();
  return json({ dilim, bas: simdi() - sure, son: simdi(), noktalar: results });
}

async function api(istek, env, ctx) {
  const url = new URL(istek.url);
  const yol = `${istek.method} ${url.pathname}`;
  if (yol === 'POST /api/olcum') return olcumAl(istek, env, ctx);
  if (yol === 'POST /api/giris') return giris(istek, env);
  if (!(await oturumVar(istek, env))) return hata('Giriş gerekli', 401);

  switch (yol) {
    case 'GET /api/son': {
      const [son, uyarilar, ayar] = await Promise.all([
        env.DB.prepare('SELECT * FROM olcum ORDER BY zaman DESC LIMIT 1').first(),
        env.DB.prepare('SELECT zaman, metin FROM uyari ORDER BY id DESC LIMIT 10').all(),
        ayarOku(env),
      ]);
      return json({ simdi: simdi(), son, uyarilar: uyarilar.results, ayar, vapid: env.VAPID_ACIK }, 200, { 'Set-Cookie': await cerez(env) });
    }
    case 'GET /api/gecmis': return gecmis(env, url.searchParams.get('aralik'));
    case 'PUT /api/ayar': {
      const ayar = ayariTemizle(await govdeOku(istek));
      if (!ayar) return hata('Sınırlar geçersiz. Alt sınır üst sınırdan küçük olmalı.', 400);
      await env.DB.prepare('INSERT OR REPLACE INTO ayar (id, veri) VALUES (1, ?)').bind(JSON.stringify(ayar)).run();
      return json(ayar);
    }
    case 'POST /api/abone': {
      const g = await govdeOku(istek);
      if (!adresGecerli(g?.adres)) return hata('Geçersiz bildirim adresi', 400);
      await env.DB.prepare('INSERT OR REPLACE INTO abone (adres, zaman) VALUES (?, ?)').bind(g.adres, simdi()).run();
      return json({ tamam: true });
    }
    case 'POST /api/bildirim-dene': {
      await uyariYaz(env, 'Deneme bildirimi. Uyarılar bu telefona gelecek.').run();
      return json({ gonderilen: await herkeseGonder(env) });
    }
    case 'POST /api/cikis': return json({ tamam: true }, 200, { 'Set-Cookie': 'oturum=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
  }
  return hata('Bulunamadı', 404);
}

export async function denetle(env) {
  const [son, durum, ayar] = await Promise.all([
    env.DB.prepare('SELECT zaman FROM olcum ORDER BY zaman DESC LIMIT 1').first(),
    env.DB.prepare("SELECT aktif FROM kural_durumu WHERE kural = 'baglanti'").first(),
    ayarOku(env),
  ]);
  if (ayar.baglanti && son && simdi() - son.zaman > SESSIZLIK && !durum?.aktif) {
    await env.DB.batch([
      durumYaz(env, 'baglanti', { sayac: 0, aktif: 1 }),
      uyariYaz(env, 'Cihazdan 15 dakikadır veri gelmiyor. Modemi, interneti ve kabloyu kontrol et.'),
    ]);
    await herkeseGonder(env);
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM olcum WHERE zaman < ?').bind(simdi() - SAKLAMA),
    env.DB.prepare('DELETE FROM uyari WHERE zaman < ?').bind(simdi() - SAKLAMA),
    env.DB.prepare('DELETE FROM giris_hatasi WHERE zaman < ?').bind(simdi() - 900),
  ]);
}

export default {
  async fetch(istek, env, ctx) {
    if (!new URL(istek.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(istek);
    try { return await api(istek, env, ctx); } catch (h) { console.error(h); return hata('Sunucu hatası', 500); }
  },
  scheduled: (olay, env) => denetle(env),
};
