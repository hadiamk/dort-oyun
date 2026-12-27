/* Uygulamanın dosyaları tarayıcı betiğidir; burada tek bir kapsamda çalıştırılıp istenen ad alınır. */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const KOK = path.join(__dirname, '..');
const oku = f => fs.readFileSync(path.join(KOK, f), 'utf8');
function yukle(dosyalar, ad) {
  const depo = new Map();
  const localStorage = { getItem: k => depo.get(k) ?? null, setItem: (k, v) => depo.set(k, String(v)), removeItem: k => depo.delete(k) };
  const kapsam = vm.createContext({ crypto: globalThis.crypto, localStorage, structuredClone, setTimeout, console });
  kapsam.window = kapsam;
  return vm.runInContext(`${dosyalar.map(oku).join('\n;')}\n;${ad}`, kapsam);
}
module.exports = { KOK, oku, yukle };
