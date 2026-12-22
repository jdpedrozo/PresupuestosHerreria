/* Presupuestos Herrería: guarda la app en el teléfono para que abra sin internet.
   Para publicar una versión nueva, cambiá VERSION y subí la carpeta otra vez. */
const VERSION = '0.3.0';
const CACHE = 'presupuestos-herreria-' + VERSION;
const ARCHIVOS = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'lib/xlsx.full.min.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('presupuestos-herreria-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)); return res; }).catch(() => caches.match(r, { ignoreSearch: true }).then(h => h || caches.match('index.html'))));
});
