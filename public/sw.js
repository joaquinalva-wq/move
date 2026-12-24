// Guarda la app para que abra al instante y sin conexión. Los datos nunca se guardan acá.
const CAJA = 'move-1'
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CAJA).then(c => c.add('/'))) })
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CAJA).map(k => caches.delete(k)))).then(() => clients.claim())))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  // Las páginas: primero la red (para tener siempre la última versión); sin conexión, la guardada.
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CAJA).then(x => x.put('/', c)) } return r }).catch(() => caches.match('/')))
  // Los archivos con huella en el nombre no cambian nunca.
  if (u.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then(g => g || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CAJA).then(x => x.put(e.request, c)) } return r })))
})
