// Bildirim içeriksiz gelir; metin oturum çereziyle sunucudan alınır.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let metin = 'Yeni bir uyarı var. Ayrıntı için paneli aç.';
  try {
    const y = await fetch('/api/son');
    if (y.ok) metin = (await y.json()).uyarilar[0]?.metin || metin;
  } catch { /* metin alınamasa da bildirim gösterilmelidir */ }
  await self.registration.showNotification('Ortam İzleme', { body: metin, icon: '/simge.png' });
})()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((p) => (p[0] ? p[0].focus() : self.clients.openWindow('/'))));
});
