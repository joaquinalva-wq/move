import { useEffect, useState } from 'react'
import mensajes from './mensajes.json'
import { esApp, esIphone } from './instalacion'

/** El mismo mensaje que llega por aviso ese día. Cambia a la medianoche argentina. */
export const mensajeDelDia = () => mensajes[Math.floor((Date.now() - 3 * 36e5) / 864e5) % mensajes.length]

export const HORARIOS = [{ id: 9, nombre: 'Mañana', ayuda: '9 a 11' }, { id: 13, nombre: 'Mediodía', ayuda: '13 a 15' }, { id: 19, nombre: 'Tarde', ayuda: '19 a 21' }]

const registro = async () => (await navigator.serviceWorker?.getRegistration()) ?? null
const suscripcion = async () => (await registro())?.pushManager?.getSubscription() ?? null

export type Permiso = 'mirando' | 'activo' | 'apagado' | 'fijar' | 'bloqueado' | 'no-hay'
async function mirar(): Promise<Permiso> {
  if (esIphone && !esApp()) return 'fijar' // en iPhone los avisos solo existen con la app fijada en el inicio
  if (!('PushManager' in window) || !('Notification' in window) || !(await registro())) return 'no-hay'
  if (Notification.permission === 'denied') return 'bloqueado'
  return (await suscripcion()) ? 'activo' : 'apagado'
}
/** Cómo están los avisos en este dispositivo. */
export function usePermiso() {
  const [p, setP] = useState<Permiso>('mirando')
  const revisar = () => mirar().then(setP)
  useEffect(() => { revisar(); document.addEventListener('visibilitychange', revisar); return () => document.removeEventListener('visibilitychange', revisar) }, [])
  return { permiso: p, revisar }
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>
export async function activarAvisos(rpc: Rpc, clave: string, hora: number) {
  // El permiso se pide primero: Safari solo lo muestra como respuesta directa al toque.
  if (await Notification.requestPermission() !== 'granted') throw new Error('El celular no dio permiso para los avisos. Podés cambiarlo en los ajustes del navegador.')
  const r = await navigator.serviceWorker.ready
  const s = await r.pushManager.getSubscription() ?? await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave })
  await rpc('avisar_alta', { p_endpoint: s.endpoint, p_hora: hora })
  const m = mensajeDelDia()
  await r.showNotification(m.q, { body: m.t, icon: 'icono-192.png', badge: 'insignia.png', tag: 'dia', lang: 'es-AR' })
}
export async function apagarAvisos(rpc: Rpc) {
  const s = await suscripcion()
  if (!s) return
  await rpc('avisar_baja', { p_endpoint: s.endpoint })
  await s.unsubscribe()
}
