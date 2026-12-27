/* Dosyalar değişince SURUM'u artır. Modeller burada değil, telefonun IndexedDB deposundadır. */
const SURUM = 'galeri-v1';
const DOSYALAR = [
  './', 'index.html', 'stil.css', 'manifest.json', 'js/uygulama.js', 'js/depo.js', 'js/araclar.js', 'js/sahne.js', 'js/teker.js', 'js/kabin.js',
  'kutuphane/three.module.min.js', 'kutuphane/three.core.min.js', 'kutuphane/GLTFLoader.js', 'kutuphane/OrbitControls.js', 'kutuphane/BufferGeometryUtils.js', 'kutuphane/RoundedBoxGeometry.js', 'kutuphane/meshopt_decoder.js',
  'simge/simge-180.png', 'simge/simge-192.png', 'simge/simge-512.png',
  '../fonts/bricolage-grotesque-latin-wght-normal.woff2', '../fonts/bricolage-grotesque-latin-ext-wght-normal.woff2'
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(SURUM).then(c => c.addAll(DOSYALAR.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('galeri-') && k !== SURUM).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(SURUM).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
