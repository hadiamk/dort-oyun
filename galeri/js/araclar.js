/* Dört araç. Bilgiler: yalnızca kaynakta görülen değerler; bulunamayan yazılmadı. */
export const ARACLAR = [
  { kimlik: 'sportage', marka: 'Kia', ad: 'Sportage', yil: 2026, govde: 'SUV', renk: '#e9e8e4', goz: [0.37, 1.24, -0.02],
    bilgi: [['Uzunluk', '4.540 mm'], ['Genişlik', '1.865 mm'], ['Yükseklik', '1.645 mm'], ['Dingil mesafesi', '2.680 mm'], ['Bagaj', '592 L']],
    motor: '1.6 T-GDi, 1.598 cc', guc: '150 PS, 250 Nm', sanziman: '7 ileri DCT',
    fark: 'Orijinal modelde döner vites düğmesi vardı; yerine temsili bir vites kolu kondu. Ekran görüntüleri de temsilidir.' },
  { kimlik: 'corolla', marka: 'Toyota', ad: 'Corolla 1.8 Hybrid', yil: 2021, govde: 'Sedan', renk: '#a8141a', goz: [0.36, 1.06, -0.12],
    bilgi: [['Uzunluk', '4.630 mm'], ['Genişlik', '1.780 mm'], ['Yükseklik', '1.435 mm'], ['Bagaj', '471 L'], ['0–100 km/s', '11,0 sn']],
    motor: '1.8 Hybrid, 1.798 cc', guc: '122 PS, 142 Nm', sanziman: 'e-CVT',
    fark: 'Model, 2023 Amerika sürümünden: ön tampon ve farlar seninkinden biraz farklı. İç mekân temsilidir: gerçek Corolla kabini değildir.' },
  { kimlik: 'juke', marka: 'Nissan', ad: 'Juke', yil: 2025, govde: 'Crossover', renk: '#c9a227', goz: [0.36, 1.25, -0.05],
    bilgi: [['Uzunluk', '4.210 mm'], ['Genişlik', '1.800 mm'], ['Yükseklik', '1.593 mm'], ['Dingil mesafesi', '2.636 mm'], ['Bagaj', '422 L']],
    motor: '1.0 DIG-T, 999 cc', guc: '114 PS', sanziman: '',
    fark: 'Dış gövde 2020 modelinden (aynı kuşak). İç mekân temsilidir: gerçek Juke kabini değildir.' },
  { kimlik: 'i30', marka: 'Hyundai', ad: 'i30', yil: 2014, govde: '5 kapı hatchback', renk: '#27507f', goz: [0.36, 1.19, -0.05],
    bilgi: [['Uzunluk', '4.300 mm'], ['Genişlik', '1.780 mm'], ['Yükseklik', '1.470 mm'], ['Dingil mesafesi', '2.650 mm']],
    motor: '', guc: '', sanziman: '',
    fark: 'Model 2013 tarihli; 2014 ile aynı kuşak.' }
];
export const RENKLER = [
  ['İnci beyaz', '#e9e8e4'], ['Gümüş', '#a9adb1'], ['Gri', '#5a5f65'], ['Siyah', '#0c0d0f'], ['Bordo', '#5a1118'], ['Kırmızı', '#a8141a'],
  ['Turuncu', '#c4511b'], ['Sarı', '#c9a227'], ['Zeytin', '#4c5238'], ['Yeşil', '#1d4a3a'], ['Mavi', '#27507f'], ['Lacivert', '#131f3d']
];
export const JANTRENK = [['Gümüş', '#b9bcc0'], ['Antrasit', '#4a4d52'], ['Siyah', '#101113'], ['Beyaz', '#dcdcd8'], ['Bronz', '#7d5a35'], ['Altın', '#b58b35']];
export const DOSEME = [['Siyah', '#1b1b1d'], ['Gri', '#6d6e70'], ['Bej', '#b8a387'], ['Kahve', '#5c3a26'], ['Bordo', '#541a1e'], ['Beyaz', '#cfccc4']];
export const KALIPER = [['Gri', '#7d8084'], ['Siyah', '#141416'], ['Kırmızı', '#a8141a'], ['Sarı', '#cfa21c'], ['Mavi', '#1f4f9a']];
