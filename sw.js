// Primero la red y, si falla, la copia guardada: siempre se ve la última versión publicada
// y no hay que acordarse de cambiar ningún número al actualizar.
const CACHE = 'sciencesup';
const CORE = ['./', 'css/bootstrap.min.css', 'css/app.css', 'js/app.js', 'js/game.js', 'js/store.js', 'js/i18n.js', 'js/sound.js', 'js/config.js',
  'js/vendor/qrcode.js', 'data/scientists.json', 'img/Logo.png', 'img/button.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fixed = /\/(img|fonts|print)\//.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(e.request, { ignoreSearch: true });
    if (fixed && saved) return saved;
    try {
      // Se pregunta siempre al servidor: así no se mezclan archivos de dos versiones tras una actualización.
      const res = await fetch(e.request, fixed ? {} : { cache: 'no-cache' });
      if (res.status === 200) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      if (saved) return saved;
      if (e.request.mode === 'navigate') return (await cache.match('./')) || Promise.reject(err);
      throw err;
    }
  })());
});
