// Ölçüm doğrulama ve uyarı kuralları. Veritabanı bilmez, tek başına denenir.
export const ALANLAR = {
  sicaklik: [-40, 85], nem: [0, 100], basinc: [300, 1100], voc: [1, 500], isik: [0, 100000], sinyal: [-127, 0],
};

export const VARSAYILAN_AYAR = {
  sicaklikAlt: 10, sicaklikUst: 30, nemAlt: 30, nemUst: 65, vocUst: 200, baglanti: true,
};

export const KURALLAR = [
  { ad: 'sicaklikAlt', alan: 'sicaklik', yon: -1, pay: 0.5, metin: (d, s) => `Sıcaklık düştü: ${tr(d)} °C (sınır ${tr(s)} °C)` },
  { ad: 'sicaklikUst', alan: 'sicaklik', yon: 1, pay: 0.5, metin: (d, s) => `Sıcaklık yükseldi: ${tr(d)} °C (sınır ${tr(s)} °C)` },
  { ad: 'nemAlt', alan: 'nem', yon: -1, pay: 2, metin: (d, s) => `Hava kuru: nem %${tr(d, 0)} (sınır %${tr(s, 0)})` },
  { ad: 'nemUst', alan: 'nem', yon: 1, pay: 2, metin: (d, s) => `Nem yükseldi: %${tr(d, 0)} (sınır %${tr(s, 0)})` },
  { ad: 'vocUst', alan: 'voc', yon: 1, pay: 20, metin: (d, s) => `Hava kalitesi bozuldu: VOC ${tr(d, 0)} (sınır ${tr(s, 0)}). Odayı havalandır.` },
];

// Tek bir sıçrama bildirim göndermesin diye sınır üst üste bu kadar ölçümde aşılmalıdır.
export const ART_ARDA = 3;

const tr = (n, basamak = 1) => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: basamak });

export function olcumuTemizle(govde) {
  if (!govde || typeof govde !== 'object' || Array.isArray(govde)) return null;
  const olcum = {};
  let var_ = false;
  for (const [alan, [alt, ust]] of Object.entries(ALANLAR)) {
    const d = govde[alan];
    const gecerli = typeof d === 'number' && Number.isFinite(d) && d >= alt && d <= ust;
    olcum[alan] = gecerli ? Math.round(d * 100) / 100 : null;
    if (gecerli && alan !== 'sinyal') var_ = true;
  }
  return var_ ? olcum : null;
}

// Yeni durumu ve gönderilecek metni verir. Sınırın hemen çevresinde gidip gelen değer
// tekrar tekrar uyarmasın diye uyarı, değer "pay" kadar geri dönünce kapanır.
export function kuraliIsle(kural, deger, sinir, onceki = { sayac: 0, aktif: 0 }) {
  if (sinir == null) return { sayac: 0, aktif: 0, metin: null };
  if (deger == null) return { ...onceki, metin: null };
  const fark = (deger - sinir) * kural.yon;
  if (onceki.aktif) {
    return fark <= -kural.pay ? { sayac: 0, aktif: 0, metin: null } : { ...onceki, metin: null };
  }
  if (fark <= 0) return { sayac: 0, aktif: 0, metin: null };
  const sayac = onceki.sayac + 1;
  return sayac >= ART_ARDA
    ? { sayac, aktif: 1, metin: kural.metin(deger, sinir) }
    : { sayac, aktif: 0, metin: null };
}

export function ayariTemizle(govde) {
  if (!govde || typeof govde !== 'object') return null;
  const ayar = { baglanti: govde.baglanti === true };
  for (const k of KURALLAR) {
    const d = govde[k.ad];
    const [alt, ust] = ALANLAR[k.alan];
    if (d === null) ayar[k.ad] = null; // null: bu uyarı kapalı
    else if (typeof d === 'number' && d >= alt && d <= ust) ayar[k.ad] = d;
    else return null;
  }
  for (const a of ['sicaklik', 'nem']) {
    const alt = ayar[a + 'Alt'], ust = ayar[a + 'Ust'];
    if (alt !== null && ust !== null && alt >= ust) return null;
  }
  return ayar;
}
