import { useSyncExternalStore } from 'react'
import { guardado } from './comunes'

// Android ofrece instalar una sola vez por visita y muy temprano: se guarda la oferta hasta que haga falta.
interface Oferta extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let oferta: Oferta | null = null
const oyentes = new Set<() => void>(), pintar = () => oyentes.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e as Oferta; pintar() })
addEventListener('appinstalled', () => { oferta = null; marcarFijada(true) })

const ua = navigator.userAgent
export const esIphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
export const esCelular = esIphone || /Android/.test(ua)
export const esApp = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** Instagram, Facebook, TikTok y otras abren los enlaces en un navegador propio: ahí no se puede fijar ni entrar con Google.
 * En general se delatan solas: en Android dicen "wv" y en el iPhone les falta "Safari". */
export const encerrada = !esApp() && (/Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|LinkedInApp|Snapchat|Pinterest\/|Twitter for|Barcelona|; wv\)/i.test(ua) || (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua)))

/** Desde el navegador no hay forma segura de saber si la app está en el inicio: se recuerda cuando avisa el sistema, cuando se abre desde el ícono o cuando lo dice la persona. */
export function marcarFijada(si: boolean) { guardado.poner('fijada', si ? 'si' : null); pintar() }
if (esApp()) marcarFijada(true)

const estado = () => esApp() || guardado.leer('fijada') ? 'fijada' as const : oferta ? 'ofrece' as const : 'a-mano' as const
/** 'fijada': ya está en el inicio. 'ofrece': alcanza con un botón. 'a-mano': hay que seguir los pasos del navegador. */
export const useInstalacion = () => useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, estado)
export async function instalar() {
  const o = oferta
  if (!o) return false
  await o.prompt()
  oferta = null; pintar()
  return (await o.userChoice).outcome === 'accepted'
}
