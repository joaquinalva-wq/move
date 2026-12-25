// Hace tres cosas: abre la app sin conexión, muestra el aviso diario y lo abre al tocarlo.
// Los datos de las personas nunca se guardan acá.
// Al compilar, vite.config.ts completa estas tres líneas con los archivos y mensajes de esa versión.
const VERSION = 'desarrollo'
const ARCHIVOS = []
const MENSAJES = []
const CAJA = 'move-' + VERSION
// Los atletas pesan: se guardan a medida que se ven. Si se regeneran las imágenes, subir el número.
const ATLETAS = 'move-atletas-2'

self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(caches.open(CAJA).then(c => c.addAll([new Request('./', { cache: 'reload' }), ...ARCHIVOS])))
})
// Solo se borran las cajas de MOVE: en GitHub Pages el mismo dominio puede tener otras páginas.
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('move-') && k !== CAJA && k !== ATLETAS).map(k => caches.delete(k)))).then(() => clients.claim())
))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') return e.respondWith(fetch(e.request).catch(() => caches.match('./')))
  if (u.pathname.includes('/assets/')) e.respondWith(caches.match(e.request).then(g => g || fetch(e.request)))
  if (u.pathname.includes('/atleta/')) e.respondWith(caches.open(ATLETAS).then(c => c.match(e.request).then(g => g || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r }))))
})

// El aviso llega vacío (no viaja ningún dato): el texto del día sale de la lista guardada en el celular.
self.addEventListener('push', e => {
  const m = MENSAJES[Math.floor((Date.now() - 3 * 36e5) / 864e5) % MENSAJES.length] ?? { q: 'MOVE', t: 'Hoy también suma. ¿Qué vas a hacer?' }
  e.waitUntil(self.registration.showNotification(m.q, { body: m.t, icon: 'icono-192.png', badge: 'insignia.png', tag: 'dia', lang: 'es-AR' }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : clients.openWindow('./?ir=inicio')))
})
