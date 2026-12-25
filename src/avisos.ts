import { useEffect, useState } from 'react'
import mensajes from './mensajes.json'
import { esApp, esIphone } from './instalacion'

/** El mismo mensaje que llega por aviso ese día. Cambia a la medianoche argentina. */
export const mensajeDelDia = () => mensajes[Math.floor((Date.now() - 3 * 36e5) / 864e5) % mensajes.length]

export const HORARIOS = [{ id: 9, nombre: 'Mañana', ayuda: '9 a 11' }, { id: 13, nombre: 'Mediodía', ayuda: '13 a 15' }, { id: 19, nombre: 'Tarde', ayuda: '19 a 21' }]

/** Lo que no responde en un rato se corta, para no dejar el botón girando para siempre. */
const enTiempo = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('Sin respuesta')), ms))])
/** El que recibe los avisos. En la primera visita puede no estar todavía: se registra acá en vez de darlo por imposible. */
const registro = async () => {
  if (!('serviceWorker' in navigator)) return null
  return await navigator.serviceWorker.getRegistration()
    ?? (import.meta.env.PROD ? await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => null) : null)
}
const suscripcion = async () => (await registro())?.pushManager?.getSubscription() ?? null

const deBytes = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
/** Una suscripción hecha con otra clave no recibe nada, y además impide crear la nueva. */
const sirve = (s: PushSubscription, clave: string | null) => !s.options?.applicationServerKey || deBytes(s.options.applicationServerKey) === clave

export type Permiso = 'mirando' | 'activo' | 'apagado' | 'fijar' | 'bloqueado' | 'no-hay'
async function mirar(clave: string | null): Promise<Permiso> {
  if (esIphone && !esApp()) return 'fijar' // en iPhone los avisos solo existen con la app fijada en el inicio
  if (!('PushManager' in window) || !('Notification' in window) || !(await registro())) return 'no-hay'
  if (Notification.permission === 'denied') return 'bloqueado'
  const s = await suscripcion()
  return s && sirve(s, clave) ? 'activo' : 'apagado'
}
/** Cómo están los avisos en este dispositivo. Para darlos por activos tienen que coincidir el celular y el servidor: si la primera vez se cortó por la mitad, se ofrece activarlos de nuevo. */
export function usePermiso({ clave, hora }: { clave: string | null; hora: number | null }) {
  const [p, setP] = useState<Permiso>('mirando')
  const revisar = () => mirar(clave).then(x => { setP(x); return x })
  useEffect(() => { revisar(); document.addEventListener('visibilitychange', revisar); return () => document.removeEventListener('visibilitychange', revisar) }, [clave])
  return { permiso: p === 'activo' && hora === null ? 'apagado' as const : p, revisar }
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>
/** Por qué no se pudo, en palabras de la persona. `detalle` es lo que dijo el navegador, para poder ayudarla a distancia. */
export class ProblemaAviso extends Error { constructor(mensaje: string, public detalle = '') { super(mensaje) } }

export async function activarAvisos(rpc: Rpc, clave: string, hora: number) {
  // El permiso se pide primero: Safari solo lo muestra como respuesta directa al toque.
  const permiso = await Notification.requestPermission()
  if (permiso === 'denied') return false // la pantalla pasa a "bloqueado" y muestra cómo destrabarlo
  if (permiso !== 'granted') throw new ProblemaAviso('El permiso quedó sin responder. Tocá Activar de nuevo y elegí «Permitir». Si no aparece ninguna pregunta, el navegador la está escondiendo: buscala en el ícono a la izquierda de la dirección.')
  let endpoint: string, r: ServiceWorkerRegistration
  try {
    await registro()
    r = await enTiempo(navigator.serviceWorker.ready, 15_000)
    let s = await r.pushManager.getSubscription()
    if (s && !sirve(s, clave)) { await s.unsubscribe(); s = null }
    s ??= await enTiempo(r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave }), 20_000)
    endpoint = s.endpoint
  } catch (e) {
    throw new ProblemaAviso(navigator.onLine ? 'Diste el permiso, pero el navegador no pudo conectarse con el servicio que entrega los avisos. Pasa en Brave, en ventanas privadas y en celulares sin servicios de Google. Probá desde Chrome.' : 'No hay conexión. Probá de nuevo cuando vuelva.', `${(e as Error).name}: ${(e as Error).message}`)
  }
  await rpc('avisar_alta', { p_endpoint: endpoint, p_hora: hora })
  const m = mensajeDelDia()
  await r.showNotification(m.q, { body: m.t, icon: 'icono-192.png', badge: 'insignia.png', tag: 'dia', lang: 'es-AR' })
  return true
}
export async function apagarAvisos(rpc: Rpc) {
  const s = await suscripcion()
  if (!s) return
  await rpc('avisar_baja', { p_endpoint: s.endpoint })
  await s.unsubscribe()
}
