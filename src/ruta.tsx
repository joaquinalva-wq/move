import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'
import { flushSync } from 'react-dom'

const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach(f => f())
addEventListener('popstate', avisar)
const actual = () => location.pathname + location.search
export function useRuta() {
  const r = useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, actual)
  const u = new URL(r, location.origin)
  return { camino: u.pathname.replace(/\/+$/, '') || '/', consulta: u.searchParams }
}
/** Cambia de pantalla. Si el navegador lo permite, con una transición corta. */
export function ir(a: string, reemplazar = false) {
  if (a === actual()) { scrollTo({ top: 0, behavior: 'smooth' }); return }
  const otra = a.split('?')[0] !== location.pathname
  history[reemplazar ? 'replaceState' : 'pushState'](null, '', a)
  const pintar = () => { flushSync(avisar); if (otra) scrollTo(0, 0) }
  if (otra && document.startViewTransition && document.visibilityState === 'visible' && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(pintar)
  else pintar()
}
export function A({ href, onClick, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={href} onClick={e => {
    onClick?.(e)
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || p.target) return
    e.preventDefault(); ir(href)
  }} {...p} />
}
