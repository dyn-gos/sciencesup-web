// Código y datos: primero la red y, si falla, la copia guardada. Así siempre se ve la última versión publicada
// y no hay que acordarse de cambiar ningún número al actualizar.
// Imágenes, letras y librerías: se guardan y no se vuelven a pedir. Si alguna cambia sin cambiar de nombre, hay que subir el número de CACHE.
const CACHE = 'sciencesup-2';
const CODE = ['./', 'css/bootstrap.min.css', 'css/app.css', 'js/app.js', 'js/tour.js', 'js/game.js', 'js/store.js', 'js/i18n.js', 'js/sound.js', 'js/config.js',
  'data/scientists.json', 'manifest.webmanifest'];
// Lo necesario para jugar sin internet con un solo móvil.
const FIXED = ['js/vendor/qrcode-2.0.4.js', 'img/Logo.webp',
  ...['button', 'dur20', 'dur30', 'dur40', 'level-1', 'level-2', 'level-3', 'field1', 'field2', 'field3', 'field4', 'field5', 'round-1', 'round-2', 'round-3', 'trophy', 'menu-rules', 'menu-bio', 'menu-print', 'menu-share', 'menu-about', 'mode-each', 'mode-one', 'mode-class', 'time-up', 'all-done'].map(n => `img/${n}.svg`),
  ...['titillium-web-latin-400-normal', 'titillium-web-latin-600-normal', 'titillium-web-latin-700-normal', 'homemade-apple-campos', 'lilita-one-latin-400-normal', 'titillium-web-extra-700-normal', 'lilita-one-extra-400-normal'].map(n => `fonts/${n}.woff2`)];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll([...CODE.map(u => new Request(u, { cache: 'no-cache' })), ...FIXED])));
});
self.addEventListener('activate', e => e.waitUntil(Promise.all([
  // Solo se borran las copias propias: las demás webs de dyn-gos.github.io comparten este almacén.
  self.clients.claim(), caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sciencesup') && k !== CACHE).map(k => caches.delete(k))))
])));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fixed = /\/(img|fonts|print|vendor)\//.test(url.pathname), key = url.origin + url.pathname;      // sin lo que siga a «?», para no guardar copias repetidas
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(key);
    if (fixed && saved) return saved;
    try {
      // Se pregunta siempre al servidor: así no se mezclan archivos de dos versiones tras una actualización.
      const res = await fetch(e.request, fixed ? {} : { cache: 'no-cache' });
      if (res.status === 200) e.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch (err) {
      if (saved) return saved;
      if (e.request.mode === 'navigate') return (await cache.match('./')) || Promise.reject(err);
      throw err;
    }
  })());
});
