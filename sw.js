// Offline spielen: erst Netz (damit Updates ankommen), sonst Zwischenspeicher.
const CACHE = 'schuhstopp-4';
const FILES = ['./', 'css/style.css', 'js/rules.js', 'js/art.js', 'js/sound.js', 'js/game.js', 'js/link.js', 'js/room.js', 'js/menu.js', 'js/vendor/secp256k1.js', 'js/vendor/qrcode.js', 'manifest.webmanifest',
  'fonts/baloo-2.woff2', 'fonts/pixelify-sans.woff2', 'fonts/jost.woff2', 'fonts/tilt-neon.woff2', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('schuhstopp-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && !new URL(e.request.url).search) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
