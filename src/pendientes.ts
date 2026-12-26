import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { avisar, fmt, plural, UN } from './comunes'
import { hacer, quien, refrescar, rpc } from './datos'
import { falla, Falla, vaciar, type Pendiente } from './fallas'
import type { Resultado } from './pantallas/Celebracion'

// Lo cargado sin señal queda en este dispositivo, por persona: si sale y vuelve a entrar, sigue ahí.
const caja = (id: string | null) => 'move.pendientes.' + id
const oyen = new Set<() => void>()
const crudo = (id = quien()) => { try { return localStorage.getItem(caja(id)) ?? '[]' } catch { return '[]' } }
const leer = (id = quien()): Pendiente[] => { try { return JSON.parse(crudo(id)) } catch { return [] } }
/** Devuelve si quedó guardado de verdad: en una ventana privada o sin lugar no se puede prometer. */
function escribir(l: Pendiente[], id = quien()) {
  if (!id) return false
  try { l.length ? localStorage.setItem(caja(id), JSON.stringify(l)) : localStorage.removeItem(caja(id)) } catch { return false }
  oyen.forEach(f => f())
  return true
}
export const descartar = (clave: string) => escribir(leer().filter(p => p.args.p_clave !== clave))
export const olvidarPendientes = () => escribir([])
export function usePendientes() {
  const t = useSyncExternalStore(f => { oyen.add(f); addEventListener('storage', f); return () => { oyen.delete(f); removeEventListener('storage', f) } }, () => crudo())
  return useMemo<Pendiente[]>(() => JSON.parse(t), [t])
}

const ESPERA = 12_000
/** Con una raya de señal el pedido puede colgarse minutos: pasado este rato cuenta como sin conexión. Si después llega igual, la clave evita que sume dos veces. */
const enTiempo = <T,>(p: Promise<T>) => { let t = 0; return Promise.race([p, new Promise<never>((_, no) => { t = window.setTimeout(() => no(new Falla('La conexión está muy lenta. Probá de nuevo en un rato.', true)), ESPERA) })]).finally(() => clearTimeout(t)) }

/** Carga una actividad. Si no hay conexión la guarda para sumarla después y devuelve null. */
export async function cargar(args: Pendiente['args'], vista: Pick<Pendiente, 'nombre' | 'minutos' | 'kcal'>): Promise<Resultado | null> {
  try { return await enTiempo(hacer<Resultado>('cargar_actividad', args)) } catch (e) {
    if (!falla(e).temporal || !escribir([...leer().filter(p => p.args.p_clave !== args.p_clave), { args, ...vista }])) throw e
    avisar('Guardado. Se suma solo cuando vuelva la conexión.')
    return null
  }
}

let enviando = false
/** Suma lo que esperaba. Con `pedido`, la persona tocó el botón: si sigue sin haber conexión, se le dice. */
export async function enviarPendientes(pedido = false) {
  const id = quien()
  if (enviando || !leer(id).some(p => !p.mal)) return
  enviando = true
  try {
    let problema: Falla | undefined
    const r = await vaciar(() => leer(id), l => escribir(l, id), async args => {
      if (quien() !== id) throw new Falla('', true) // cambió la persona: lo suyo la espera
      try { return await enTiempo(rpc<Resultado>('cargar_actividad', args)) } catch (e) { throw problema = falla(e) }
    })
    if (r.length) { refrescar(); avisar(`${plural(r.length, 'actividad que esperaba', 'actividades que esperaban')}: +${fmt(r.reduce((s, x) => s + x.actividad.xp, 0))} ${UN}`) }
    else if (pedido && problema) avisar(problema.message, { mal: true })
  } finally { enviando = false }
}
/** Mientras la app esté abierta, prueba al entrar, cuando vuelve la señal, al volver a mirarla y una vez por minuto. */
export function useEnvioPendientes() {
  const hay = usePendientes().some(p => !p.mal)
  useEffect(() => {
    if (!hay) return
    const probar = () => { if (document.visibilityState === 'visible' && navigator.onLine) enviarPendientes() }, t = setInterval(probar, 60_000)
    probar(); addEventListener('online', probar); document.addEventListener('visibilitychange', probar)
    return () => { clearInterval(t); removeEventListener('online', probar); document.removeEventListener('visibilitychange', probar) }
  }, [hay])
}
