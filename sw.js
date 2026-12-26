/* Prima la rete, chiedendo sempre a GitHub se c'è una versione nuova; se manca internet, la copia salvata. */
const CACHE = 'due-euro-6', FILES = ['./', 'engine.js', 'art.js', 'audio.js', 'duel.js', 'net.js', 'scene.js', 'app.js', 'intro.js', 'fonts/shrikhand.woff2', 'fonts/gabarito.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('due-euro-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const saved = r => caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('./') : Response.error()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(x => { if (!x.ok) return x; const copy = x.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r.url, copy))); return x; }).catch(() => saved(r)));
});
