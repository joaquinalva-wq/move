import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'
import { flushSync } from 'react-dom'

/** Carpeta donde está publicada la app: '' en un dominio propio, '/move' en GitHub Pages. */
export const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '')

/** Dirección completa para compartir. Va siempre por la raíz con un parámetro: así WhatsApp
 *  encuentra la página y muestra la vista previa en cualquier alojamiento. */
export const enlace = (consulta: string) => `${location.origin}${BASE}/?${consulta}`

/** Con qué problema volvió Google, si volvió con uno. */
export let errorGoogle = ''

/** Traduce la dirección compartida (?i= grupo o competencia, ?p= actividad, ?plan= plan, ?ir= pantalla, como inicio o mensajes/ID, ?de= quién lo recomendó) a la pantalla que corresponde. */
function traducir() {
  const c = new URLSearchParams(location.search)
  const clase = ['i', 'p', 'plan'].find(k => c.has(k)) ?? 'i'
  const codigo = (c.get(clase) ?? '').replace(/[^\w-]/g, '')
  const pantalla = c.get('ir')?.match(/^[\w-]+(\/[\w-]+)?$/)?.[0]
  for (const k of ['i', 'p', 'plan', 'ir']) c.delete(k)
  // Google (o el servidor de ingreso) puede volver con un problema en vez de con la cuenta: se guarda para decirlo y sale de la dirección.
  const h = new URLSearchParams(location.hash.slice(1)), mal = [c, h].find(x => x.has('error'))
  if (mal) { errorGoogle = [mal.get('error'), mal.get('error_code')].filter(Boolean).join(' '); for (const k of ['error', 'error_code', 'error_description', 'error_uri', 'sb']) c.delete(k) }
  // Quién recomendó MOVE: se recuerda hasta crear el usuario y sale de la dirección.
  const de = c.get('de')?.match(/^\w{4,12}$/)?.[0]; c.delete('de')
  if (de) try { localStorage.setItem('move.de', de) } catch { /* navegación privada */ }
  const resto = c.toString() // lo que vuelve de Google (?code=) tiene que llegar entero
  const a = codigo ? `/${clase}/${codigo}` : pantalla ? `/${pantalla}` : null
  if (a || de || mal) history.replaceState(null, '', BASE + (a ?? '/') + (resto && '?' + resto) + (mal ? '' : location.hash))
}
traducir()

const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach(f => f())
addEventListener('popstate', avisar)

/** La pantalla en la que está la persona, con sus parámetros. */
export const actual = () => (location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) || '/' : location.pathname) + location.search

export function useRuta() {
  const r = useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, actual)
  const u = new URL(r, location.origin)
  return { camino: u.pathname.replace(/\/+$/, '') || '/', consulta: u.searchParams }
}

/** Cambia de pantalla. Si el navegador lo permite, con una transición corta. */
export function ir(a: string, reemplazar = false) {
  if (a === actual()) { scrollTo({ top: 0, behavior: 'smooth' }); return }
  const otra = a.split(/[?#]/)[0] !== actual().split('?')[0]
  history[reemplazar ? 'replaceState' : 'pushState'](null, '', BASE + a)
  if (otra && document.startViewTransition && document.visibilityState === 'visible' && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => { flushSync(avisar); scrollTo(0, 0) })
  else { avisar(); if (otra) queueMicrotask(() => scrollTo(0, 0)) }
}

export function A({ href, onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={BASE + href} onClick={e => {
    onClick?.(e)
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || p.target) return
    e.preventDefault(); ir(href)
  }} {...p} />
}
