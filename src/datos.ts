import { useCallback, useEffect, useRef, useState } from 'react'

/** Una sola puerta: con servidor habla con Supabase; sin configurar, usa la misma base dentro del navegador. */
export interface Motor {
  sesion(): Promise<string | null>
  alCambiar(aviso: (id: string | null) => void): void
  rpc(fn: string, args: Record<string, unknown>): Promise<any>
  salir(): Promise<void>
  google?(): Promise<void>
  pedirCodigo?(email: string): Promise<void>
  validarCodigo?(email: string, codigo: string): Promise<void>
  probar?(): Promise<void>
  simularAmigo?(codigo: string): Promise<string>
}
export const MODO_PRUEBA = !import.meta.env.VITE_SUPABASE_URL
let cargado: Promise<Motor> | undefined
export const motorDatos = () => (cargado ??= MODO_PRUEBA ? import('./motorPrueba').then(m => m.motorPrueba) : import('./motorServidor').then(m => m.motorServidor))

export async function rpc<T = any>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  try { return await (await motorDatos()).rpc(fn, args) } catch (e) { throw new Error(explicar(e)) }
}
export function explicar(e: unknown): string {
  const x = e as { message?: string; code?: string }
  const m = x?.message ?? String(e)
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'No hay conexión. Revisá internet y probá de nuevo: no se perdió lo que escribiste.'
  if (/jwt|not authenticated/i.test(m)) return 'Se venció tu ingreso. Volvé a entrar.'
  return m
}

// ── Lecturas con memoria: se muestra lo último que se vio y se actualiza por detrás ──
const memoria = new Map<string, unknown>()
const oyentes = new Set<() => void>()
// Lo de la primera pantalla queda en el dispositivo, para abrir al instante aunque la conexión sea lenta. Al salir se borra.
const AL_ABRIR = ['yo{}', 'inicio{}', 'catalogo{}', 'comunidad{}'], CAJA = 'move.visto'
let duenio: string | null = null
/** De quién es lo que se recuerda. Si cambia la persona no queda nada de la anterior. */
export function recordar(id: string | null) {
  if (id && id === duenio) return
  memoria.clear(); duenio = id
  try {
    const g = JSON.parse(localStorage.getItem(CAJA) ?? 'null')
    if (!id || g?.id !== id) { localStorage.removeItem(CAJA); return }
    for (const [k, v] of g.datos) if (!v?.hoy || v.hoy === new Date().toLocaleDateString('sv')) memoria.set(k, v)
  } catch { /* navegación privada: se pide todo de nuevo */ }
}
function anotar(clave: string) {
  if (!duenio || !AL_ABRIR.includes(clave)) return
  try { localStorage.setItem(CAJA, JSON.stringify({ id: duenio, datos: AL_ABRIR.filter(k => memoria.get(k)).map(k => [k, memoria.get(k)]) })) } catch { /* sin lugar o en privado: no pasa nada */ }
}
/** Si dos partes de la pantalla piden lo mismo a la vez, se pide una sola vez. */
const enCamino = new Map<string, Promise<unknown>>()
function pedir(clave: string, fn: string, args: Record<string, unknown>) {
  let p = enCamino.get(clave)
  if (!p) { p = rpc(fn, args).finally(() => { if (enCamino.get(clave) === p) enCamino.delete(clave) }); enCamino.set(clave, p) }
  return p
}
export const refrescar = () => { enCamino.clear(); oyentes.forEach(f => f()) }
export function useDatos<T = any>(fn: string | null, args: Record<string, unknown> = {}) {
  const clave = fn ? fn + JSON.stringify(args) : '', [, pintar] = useState(0), [error, setError] = useState(''), turno = useRef(0)
  const cargar = useCallback(async () => {
    if (!clave) return
    const t = ++turno.current
    try { const r = await pedir(clave, fn!, args); memoria.set(clave, r); anotar(clave); if (t === turno.current) { setError(''); pintar(n => n + 1) } }
    catch (e) { if (t === turno.current) setError((e as Error).message) }
  }, [clave])
  useEffect(() => { cargar(); oyentes.add(cargar); return () => { oyentes.delete(cargar); turno.current++ } }, [cargar])
  return { datos: memoria.get(clave) as T | undefined, error, recargar: cargar }
}
/** Escribe y actualiza todo lo que está en pantalla. */
export async function hacer<T = any>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const r = await rpc<T>(fn, args)
  refrescar()
  return r
}
