/* Modeller yalnızca bu telefonda, IndexedDB'de durur. Hiçbir yere gönderilmez. */
const AD = 'sanal-galeri', IMZA = 'GALERI1\n';
let vt;
const ac = () => vt ??= new Promise((tamam, hata) => {
  const i = indexedDB.open(AD, 1);
  i.onupgradeneeded = () => { i.result.createObjectStore('model'); i.result.createObjectStore('resim'); };
  i.onsuccess = () => { i.result.onversionchange = () => { i.result.close(); vt = null; }; tamam(i.result); };
  i.onerror = () => { vt = null; hata(i.error); };
});
const islem = async (kutu, tur, is) => { const d = await ac(); return new Promise((tamam, hata) => {
  const t = d.transaction(kutu, tur), i = is(t.objectStore(kutu));
  t.oncomplete = () => tamam(i.result); t.onerror = t.onabort = () => hata(t.error ?? new Error('Kayıt yarıda kaldı'));
}); };
export const oku = (kutu, ad) => islem(kutu, 'readonly', k => k.get(ad));
export const yaz = (kutu, ad, v) => islem(kutu, 'readwrite', k => k.put(v, ad));
export const sil = (kutu, ad) => islem(kutu, 'readwrite', k => k.delete(ad));
export const adlar = kutu => islem(kutu, 'readonly', k => k.getAllKeys());

/* Paket: imza + başlık uzunluğu (4 bayt) + JSON [{ad, kutu, boy, tur}] + ardışık dosyalar */
export function paketMi(b) { return b.byteLength > 12 && new TextDecoder().decode(new Uint8Array(b, 0, 8)) === IMZA; }
export function paketAc(b) {
  const L = new DataView(b).getUint32(8, true), o = 12 + L;
  if (o > b.byteLength) throw new Error('Dosya eksik inmiş');
  const liste = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 12, L)));
  let y = o;
  if (o + liste.reduce((t, d) => t + d.boy, 0) !== b.byteLength) throw new Error('Dosya eksik inmiş');
  return liste.map(d => { const veri = b.slice(y, y + d.boy); y += d.boy; return { ...d, veri }; });
}
/* GLB başlığını okur: {kimlik, tur, kaynak}. GLB değilse null */
export function glbBilgi(b) {
  if (b.byteLength < 20) return null;
  const d = new DataView(b);
  if (d.getUint32(0, true) !== 0x46546c67) return null;
  if (d.getUint32(8, true) > b.byteLength) throw new Error('Dosya eksik inmiş');
  const g = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, d.getUint32(12, true))));
  const e = (g.nodes ?? []).map(n => n.extras?.galeri).find(Boolean);
  return { kimlik: e?.kimlik, tur: e?.tur ?? 'dis', kaynak: g.asset?.extras ?? e?.kaynak ?? null, uzanti: g.extensionsRequired ?? [] };
}
