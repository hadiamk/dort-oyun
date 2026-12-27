/* Dosyalar değişince SURUM'u artır: telefonlar yeni sürümü böyle alır. */
const SURUM = 'dort-oyun-v14';
const DOSYALAR = [
  './', 'index.html', 'css/style.css', 'js/art.js', 'js/ortak.js', 'js/sorular.js', 'js/sorular/tarih.js', 'js/sorular/cografya.js', 'js/sorular/bilim.js', 'js/sorular/edebiyat.js', 'js/sorular/sanat.js', 'js/sorular/spor.js', 'js/yaris-kural.js', 'js/yaris.js', 'js/mayin.js', 'js/tavla-kural.js', 'js/tavla.js',
  'js/batak-kural.js', 'js/batak.js', 'js/kutuphane/sudoku.js', 'js/kutuphane/pokersolver.js', 'js/blackjack-kural.js', 'js/blackjack.js',
  'js/holdem-kural.js', 'js/holdem.js', 'js/kilic-kural.js', 'js/kilic.js', 'js/barbut-kural.js', 'js/barbut.js', 'js/sudoku-kural.js', 'js/sudoku.js',
  'js/app.js', 'manifest.json',
  'resim/acik-ahsap.webp', 'resim/ahsap.webp', 'resim/fis10.webp', 'resim/fis100.webp',
  'resim/fis50.webp', 'resim/fis500.webp', 'resim/kart/AS.webp', 'resim/kart/JC.webp',
  'resim/kart/JD.webp', 'resim/kart/JH.webp', 'resim/kart/JS.webp', 'resim/kart/KC.webp',
  'resim/kart/KD.webp', 'resim/kart/KH.webp', 'resim/kart/KS.webp', 'resim/kart/QC.webp',
  'resim/kart/QD.webp', 'resim/kart/QH.webp', 'resim/kart/QS.webp', 'resim/kart/arka.svg',
  'resim/cini.svg', 'resim/kece.webp', 'resim/menu/barbut.webp', 'resim/menu/batak.webp', 'resim/menu/blackjack.webp',
  'resim/menu/holdem.webp', 'resim/menu/kilic.webp', 'resim/menu/mayin.webp', 'resim/menu/sudoku.webp',
  'resim/menu/tavla.webp', 'resim/pul-beyaz.webp', 'resim/pul-siyah.webp', 'resim/zar.webp',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-512-maske.png',
  'fonts/bricolage-grotesque-latin-wght-normal.woff2', 'fonts/bricolage-grotesque-latin-ext-wght-normal.woff2',
  'fonts/zilla-slab-latin-500-normal.woff2', 'fonts/zilla-slab-latin-ext-500-normal.woff2',
  'fonts/zilla-slab-latin-700-normal.woff2', 'fonts/zilla-slab-latin-ext-700-normal.woff2'
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(SURUM)
    .then(c => c.addAll(DOSYALAR.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('dort-oyun-') && k !== SURUM).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  // Harita çevrimdışı değildir ve parça parça (Range) indirir: araya girme
  if (new URL(e.request.url).pathname.includes('/harita/')) return;
  // Galerinin kendi sw.js dosyası var
  if (new URL(e.request.url).pathname.includes('/galeri/')) return;
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(SURUM)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(r => r || fetch(e.request)));
});
