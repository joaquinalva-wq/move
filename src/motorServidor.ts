import { createClient } from '@supabase/supabase-js'
import { enlace } from './ruta'
import { apagarAvisos } from './avisos'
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

/** Hubo pedidos que no salieron por no poder renovar la sesión: cuando se renueva, se piden de nuevo. */
let pendiente = false

export const motorServidor: Motor = {
  sesion: async () => guardada() ?? (await sb.auth.getSession()).data.session?.user.id ?? null,
  alCambiar: aviso => { sb.auth.onAuthStateChange((_, s) => setTimeout(() => { aviso(s?.user.id ?? guardada()); if (s && pendiente) { pendiente = false; refrescar() } })) },
  rpc: async (fn, args) => {
    // Con la sesión guardada pero sin poder renovarla, el pedido saldría como anónimo: es un problema de conexión y se dice así.
    const { error } = await sb.auth.getSession()
    if (error && guardada()) { pendiente = true; throw new Error('Failed to fetch') }
    const r = await sb.rpc(fn, args)
    // Con el número de respuesta se sabe si conviene reintentar (servidor caído) o si hay algo para corregir.
    if (r.error) throw Object.assign(new Error(r.error.message), { estado: r.status })
    return r.data
  },
  salir: async () => {
    // Sin conexión igual hay que poder salir: si la baja falla, el aviso muere solo cuando el dispositivo deja de existir.
    await apagarAvisos(async (fn, args) => ok(await sb.rpc(fn, args))).catch(console.warn)
    await sb.auth.signOut({ scope: 'local' })
  },
  google: async () => { ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: enlace('ir=inicio') } })) },
  pedirCodigo: async email => {
    const { error } = await sb.auth.signInWithOtp({ email })
    if (!error) return
    // Cada falla dice lo suyo: si el problema es el envío de la app, revisar el mail o esperar un minuto no sirve.
    console.error('código por mail', error.code, error.status)
    throw new Error(error.code === 'email_address_invalid' || error.code === 'validation_failed' ? 'Ese mail no parece estar bien escrito. Revisalo.'
      : error.code === 'over_email_send_rate_limit' && !/after \d+ second/i.test(error.message) ? 'Ahora mismo no podemos mandar más mails. Entrá con Google, o probá de nuevo en una hora.'
      : error.status === 429 ? 'Pediste varios códigos seguidos. Esperá un minuto y probá de nuevo.'
      : error.status ? 'El mail no salió: es un problema nuestro, no de tu casilla. Mientras lo arreglamos, entrá con Google.'
      : 'No pudimos conectarnos. Revisá tu internet y probá de nuevo.')
  },
  validarCodigo: async (email, token) => {
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' })
    if (error) throw new Error('Ese código no es correcto o ya venció. Pedí uno nuevo.')
  },
}
