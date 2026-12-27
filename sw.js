/* Dosyalar değişince SURUM'u artır: telefonlar yeni sürümü böyle alır. */
const SURUM = 'dort-oyun-v9';
const DOSYALAR = [
  './', 'index.html', 'css/style.css', 'js/art.js', 'js/ortak.js', 'js/mayin.js', 'js/tavla-kural.js', 'js/tavla.js',
  'js/batak-kural.js', 'js/batak.js', 'js/kutuphane/sudoku.js', 'js/kutuphane/pokersolver.js', 'js/blackjack-kural.js', 'js/blackjack.js',
  'js/holdem-kural.js', 'js/holdem.js', 'js/craps-kural.js', 'js/craps.js', 'js/sudoku-kural.js', 'js/sudoku.js',
  'js/app.js', 'manifest.json',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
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
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(SURUM)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(r => r || fetch(e.request)));
});
