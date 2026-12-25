import { useSyncExternalStore } from 'react'

// Android ofrece instalar una sola vez por visita y muy temprano: se guarda la oferta hasta que haga falta.
interface Oferta extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let oferta: Oferta | null = null, recien = false
const oyentes = new Set<() => void>(), pintar = () => oyentes.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e as Oferta; pintar() })
addEventListener('appinstalled', () => { oferta = null; recien = true; pintar() })

const ua = navigator.userAgent
export const esIphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
export const esCelular = esIphone || /Android/.test(ua)
/** Instagram, Facebook y TikTok abren los enlaces en un navegador propio: ahí no se puede fijar ni entrar con Google. */
export const encerrada = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|LinkedInApp/i.test(ua)
export const esApp = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const estado = () => esApp() || recien ? 'fijada' as const : oferta ? 'ofrece' as const : 'a-mano' as const
/** 'fijada': ya está en el inicio. 'ofrece': alcanza con un botón. 'a-mano': hay que seguir los pasos del navegador. */
export const useInstalacion = () => useSyncExternalStore(f => { oyentes.add(f); return () => { oyentes.delete(f) } }, estado)
export async function instalar() {
  const o = oferta
  if (!o) return false
  await o.prompt()
  oferta = null; pintar()
  return (await o.userChoice).outcome === 'accepted'
}
