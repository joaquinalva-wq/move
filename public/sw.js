// Hace tres cosas: abre la app sin conexión, muestra los avisos y los abre al tocarlos.
// Los datos de las personas nunca se guardan acá.
// Al compilar, vite.config.ts completa estas cuatro líneas con los archivos, los mensajes y la base de esa versión.
const VERSION = 'desarrollo'
const ARCHIVOS = []
const MENSAJES = []
const SERVIDOR = null
const CAJA = 'move-' + VERSION
// Los atletas pesan: se guardan a medida que se ven. Si se regeneran las imágenes, subir el número acá y en src/Figura.tsx.
const ATLETAS = 'move-atletas-4'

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
  if (u.pathname.includes('/atleta/') || u.pathname.includes('/gestos/')) e.respondWith(caches.open(ATLETAS).then(c => c.match(e.request).then(g => g || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r }))))
})

// La señal llega vacía: no viaja ningún dato por los servicios que la entregan. El celular le pregunta a MOVE qué mostrar.
// Si no hay nada, no hay conexión o tarda, muestra la frase del día, que ya está guardada acá.
async function pendiente() {
  if (!SERVIDOR) return null
  try {
    const s = await self.registration.pushManager.getSubscription()
    if (!s) return null
    const r = await fetch(SERVIDOR.url + '/rest/v1/rpc/aviso_para', {
      method: 'POST', headers: { apikey: SERVIDOR.clave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_endpoint: s.endpoint }), signal: AbortSignal.timeout(8000),
    })
    return r.ok ? await r.json() : null
  } catch { return null }
}
function cuando(fecha, hora) {
  const [a, m, d] = fecha.split('-').map(Number), dia = new Date(a, m - 1, d), hoy = new Date().setHours(0, 0, 0, 0), faltan = Math.round((dia - hoy) / 864e5)
  return (faltan === 0 ? 'hoy' : faltan === 1 ? 'mañana' : dia.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' }).replace(',', '')) + ' a las ' + hora
}
/** Título, texto y pantalla de cada aviso. Nunca dice qué te escribieron: eso se lee adentro. */
function armar(a) {
  const quienes = a?.mas ? a.quien + ' y ' + a.mas + ' más' : a?.quien
  if (a?.tipo === 'mensaje') return { titulo: quienes + (a.mas ? ' te escribieron' : ' te escribió'), texto: 'Tocá para leer y contestar.', ir: a.ir, tag: 'mensaje' }
  if (a?.tipo === 'muro') return { titulo: quienes + (a.mas ? ' comentaron lo que hiciste' : ' comentó lo que hiciste'), texto: a.deporte + '. Tocá para leer y contestar.', ir: a.ir, tag: a.ir }
  if (a?.tipo === 'plan') return { titulo: quienes + (a.mas ? ' se suman a tu plan' : ' se suma a tu plan'), texto: a.deporte + ', ' + cuando(a.fecha, a.hora), ir: a.ir, tag: a.ir }
  if (a?.tipo === 'hora') return { titulo: 'Tu plan es a las ' + a.hora, texto: a.deporte + (a.zona ? ' en ' + a.zona : '') + (a.van > 1 ? '. Van ' + a.van : ''), ir: a.ir, tag: a.ir }
  if (a?.tipo === 'premio') return { titulo: (a.clase === 'pose' ? 'Tu atleta aprendió: ' : 'Desbloqueaste: ') + a.que.toLowerCase(), texto: (a.mas ? 'Y ' + a.mas + ' más. ' : '') + 'Tocá para usarlo en tu atleta.', ir: a.ir, tag: 'premio' }
  if (a?.tipo === 'habito') return a.que.length > 1 ? { titulo: 'Tus hábitos de hoy', texto: a.que.join(', ') + '. ¿Ya los hiciste? Tocá para tildarlos.', ir: a.ir, tag: 'habito' }
    : { titulo: a.que[0], texto: '¿Ya lo hiciste hoy? Tocá para tildarlo.' + (a.dias > 0 && a.dias < 21 ? ' Llevás ' + a.dias + ' de 21 días.' : '') + (a.con ? ' ' + a.con + ' ya lo hizo.' : ''), ir: a.ir, tag: 'habito' }
  if (a?.tipo === 'grupo') return a.que === 'sumo' ? { titulo: quienes + (a.mas ? ' se sumaron a ' : ' se sumó a ') + a.grupo, texto: a.mas ? 'Tocá para darles la bienvenida.' : 'Tocá para darle la bienvenida.', ir: a.ir, tag: a.ir }
    : a.que === 'desafio' ? { titulo: a.quien + ' desafía a ' + a.grupo, texto: 'Una semana, por promedio por persona. Tocá para contestar.', ir: a.ir, tag: a.ir }
      : { titulo: a.quien + ' aceptó el desafío', texto: 'Una semana, por promedio por persona. Tocá para ver cuándo arranca.', ir: a.ir, tag: a.ir }
  if (a?.tipo === 'nuevo') return { titulo: a.quien + ' busca con quién: ' + a.deporte.toLowerCase(), texto: cuando(a.fecha, a.hora).replace(/^./, x => x.toUpperCase()) + (a.zona ? ', en ' + a.zona : '') + '. ¿Te sumás?', ir: a.ir, tag: a.ir }
  const m = MENSAJES[Math.floor((Date.now() - 3 * 36e5) / 864e5) % MENSAJES.length] ?? { q: 'MOVE', t: 'Hoy también suma. ¿Qué vas a hacer?' }
  return { titulo: m.q, texto: m.t, ir: 'inicio', tag: 'dia' }
}
self.addEventListener('push', e => e.waitUntil(pendiente().then(armar).then(m => self.registration.showNotification(m.titulo, {
  body: m.texto, icon: 'icono-192.png', badge: 'insignia.png', tag: m.tag, renotify: m.tag !== 'dia', data: { ir: m.ir }, lang: 'es-AR',
}))))
// Con la app abierta no se recarga nada: se le pide que vaya a esa pantalla. El del día solo la trae al frente.
self.addEventListener('notificationclick', e => {
  const a = e.notification.data?.ir ?? 'inicio'
  e.notification.close()
  e.waitUntil(clients.matchAll({ type: 'window' }).then(async ([v]) => {
    if (!v) return clients.openWindow('./?ir=' + a)
    await v.focus()
    if (a !== 'inicio') v.postMessage({ ir: a })
  }))
})
