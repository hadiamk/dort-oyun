// Gizli değerleri üretir: gizli.json (wrangler secret bulk) ve .dev.vars (yerel deneme).
import { writeFileSync, existsSync } from 'node:fs';
import { randomBytes, webcrypto } from 'node:crypto';

if (existsSync('gizli.json')) {
  console.error('gizli.json zaten var. Üzerine yazmak cihazı ve bildirimleri koparır; gerekiyorsa önce sil.');
  process.exit(1);
}
const rastgele = (n) => randomBytes(n).toString('base64url');
const cift = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const gizli = {
  CIHAZ_ANAHTARI: rastgele(32),
  PANEL_SIFRESI: rastgele(12),
  OTURUM_ANAHTARI: rastgele(32),
  VAPID_OZEL: JSON.stringify(await webcrypto.subtle.exportKey('jwk', cift.privateKey)),
  VAPID_ACIK: Buffer.from(await webcrypto.subtle.exportKey('raw', cift.publicKey)).toString('base64url'),
};
writeFileSync('gizli.json', JSON.stringify(gizli, null, 2), { mode: 0o600 });
writeFileSync('.dev.vars', Object.entries(gizli).map(([k, v]) => `${k}='${v}'`).join('\n') + '\n', { mode: 0o600 });
console.log('gizli.json ve .dev.vars yazıldı.');
