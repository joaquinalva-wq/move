// Guarda la app para que abra al instante y sin conexión. Los datos nunca se guardan acá.
// Al compilar, vite.config.ts completa estas dos líneas con los archivos de esa versión.
const VERSION = 'desarrollo'
const ARCHIVOS = []
const CAJA = 'move-' + VERSION

self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(caches.open(CAJA).then(c => c.addAll([new Request('/', { cache: 'reload' }), ...ARCHIVOS])))
})
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(l => Promise.all(l.filter(k => k !== CAJA).map(k => caches.delete(k)))).then(() => clients.claim())
))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  // Las páginas: primero la red (para tener siempre la última versión); sin conexión, la guardada.
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('/')))
  // Los archivos con huella en el nombre no cambian nunca: si están guardados, no se vuelven a bajar.
  if (u.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then(g => g || fetch(e.request)))
})
