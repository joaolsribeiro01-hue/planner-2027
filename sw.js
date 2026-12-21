/* Guarda o app para abrir sem internet. Os dados do João não passam por aqui. */
const CACHE = 'planner2027-v4';
const FILES = ['./', 'index.html', 'styles.css', 'js/core.js', 'js/ui.js', 'js/views.js', 'js/money.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('planner2027-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// rede primeiro, para receber atualizações; sem rede, usa a cópia guardada
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
      return r;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))
  );
});
