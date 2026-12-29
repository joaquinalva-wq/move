import { createClient } from '@supabase/supabase-js'
import { enlace } from './ruta'
import { apagarAvisos } from './avisos'
import { alPedir, alValidar, pasajera } from './ingreso'
import { refrescar, type Motor } from './datos'

const URL_BASE = import.meta.env.VITE_SUPABASE_URL
// El mismo nombre que usa la biblioteca por defecto: quien ya había entrado sigue adentro.
const CAJA = `sb-${new URL(URL_BASE).hostname.split('.')[0]}-auth-token`
const sb = createClient(URL_BASE, import.meta.env.VITE_SUPABASE_CLAVE_PUBLICA, { auth: { storageKey: CAJA } })
/** Quién dejó su sesión en este dispositivo. La biblioteca la borra solo si la persona sale o si el servidor la rechaza:
 * mientras esté, no poder renovarla ahora (sin señal, servidor lento) no es haber salido. */
function guardada(): string | null {
  try { return JSON.parse(localStorage.getItem(CAJA) ?? 'null')?.user?.id ?? null } catch { return null }
}
const ok = <T extends { error: any }>(r: T) => { if (r.error) throw r.error; return r }

const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

/** Hubo pedidos que no salieron por no poder renovar la sesión: cuando se renueva, se piden de nuevo. */
let pendiente = false

export const motorServidor: Motor = {
  sesion: async () => guardada() ?? (await sb.auth.getSession()).data.session?.user.id ?? null,
  alCambiar: aviso => { sb.auth.onAuthStateChange((_, s) => setTimeout(() => { aviso(s?.user.id ?? guardada()); if (s && pendiente) { pendiente = false; refrescar() } })) },
  rpc: async (fn, args) => {
    // Con la sesión guardada pero sin poder renovarla, el pedido saldría como anónimo: es un problema de conexión y se dice así.
    const { error } = await sb.auth.getSession()
    if (error && guardada()) { pendiente = true; throw new Error('Failed to fetch') }
    let r = await sb.rpc(fn, args)
    // Recién ingresado, el pase puede llegar unos instantes antes de que la base lo dé por bueno: se renueva y se prueba una vez más.
    if (r.status === 401 && guardada()) { await espera(1200); await sb.auth.refreshSession().catch(console.warn); r = await sb.rpc(fn, args) }
    // Con el número de respuesta se sabe si conviene reintentar (servidor caído) o si hay algo para corregir.
    if (r.error) throw Object.assign(new Error(r.error.message), { estado: r.status })
    return r.data
  },
  salir: async () => {
    // Sin conexión igual hay que poder salir: si la baja falla, el aviso muere solo cuando el dispositivo deja de existir.
    await apagarAvisos(async (fn, args) => ok(await sb.rpc(fn, args))).catch(console.warn)
    const { error } = await sb.auth.signOut({ scope: 'local' }).catch(error => ({ error }))
    // Si el servidor no contesta, la biblioteca deja la sesión puesta: salir tiene que funcionar igual.
    if (error && guardada()) { localStorage.removeItem(CAJA); location.reload() }
  },
  google: async () => { ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: enlace('ir=inicio') } })) },
  pedirCodigo: async email => {
    let { error } = await sb.auth.signInWithOtp({ email })
    // Un tropiezo del correo o de la conexión se reintenta solo. Si el primero sí había salido, el segundo lo avisa y no se manda otro.
    if (error && pasajera(error)) { console.warn('código por mail', error.code, error.status); await espera(1500); ({ error } = await sb.auth.signInWithOtp({ email })) }
    if (!error) return
    console.error('código por mail', error.code, error.status)
    throw alPedir(error)
  },
  validarCodigo: async (email, token) => {
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' })
    if (error) { console.error('código', error.code, error.status); throw alValidar(error) }
  },
}
