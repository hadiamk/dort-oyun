// İçeriksiz web push: yalnız "uyan" sinyali gider, metni telefon oturumuyla kendisi alır.
// Böylece ölçümler Apple ya da Google sunucusuna yazılmaz.
const b64u = (v) => {
  const b = typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const SUNUCULAR = ['push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'];

export function adresGecerli(adres) {
  try {
    const u = new URL(adres);
    return u.protocol === 'https:' && adres.length < 1000 && !u.port &&
      SUNUCULAR.some((s) => u.hostname === s || u.hostname.endsWith('.' + s));
  } catch { return false; }
}

export async function vapidBasligi(adres, konu, env, simdi = Math.floor(Date.now() / 1000)) {
  const anahtar = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_OZEL),
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const govde = `${b64u('{"typ":"JWT","alg":"ES256"}')}.${b64u(JSON.stringify({
    aud: new URL(adres).origin, exp: simdi + 12 * 3600, sub: konu,
  }))}`;
  const imza = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, anahtar, new TextEncoder().encode(govde));
  return `vapid t=${govde}.${b64u(imza)}, k=${env.VAPID_ACIK}`;
}

export async function herkeseGonder(env) {
  const { results } = await env.DB.prepare('SELECT adres FROM abone').all();
  const sonuc = await Promise.all(results.map(async ({ adres }) => {
    try {
      const y = await fetch(adres, {
        method: 'POST',
        headers: { Authorization: await vapidBasligi(adres, env.VAPID_KONU || 'https://ortam-izleme.invalid', env), TTL: '3600', Urgency: 'high' },
      });
      if (y.status === 404 || y.status === 410) await env.DB.prepare('DELETE FROM abone WHERE adres = ?').bind(adres).run();
      else if (!y.ok) console.error('push', y.status, await y.text());
      return y.ok;
    } catch (h) { console.error('push', h.message); return false; }
  }));
  return sonuc.filter(Boolean).length;
}
