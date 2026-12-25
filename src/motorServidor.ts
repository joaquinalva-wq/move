import { createClient } from '@supabase/supabase-js'
import { enlace } from './ruta'
import { apagarAvisos } from './avisos'
import type { Motor } from './datos'

const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_CLAVE_PUBLICA)
const ok = <T extends { error: any }>(r: T) => { if (r.error) throw r.error; return r }

export const motorServidor: Motor = {
  sesion: async () => (await sb.auth.getSession()).data.session?.user.id ?? null,
  alCambiar: aviso => { sb.auth.onAuthStateChange((_, s) => setTimeout(() => aviso(s?.user.id ?? null))) },
  rpc: async (fn, args) => ok(await sb.rpc(fn, args)).data,
  salir: async () => {
    // Sin conexión igual hay que poder salir: si la baja falla, el aviso muere solo cuando el dispositivo deja de existir.
    await apagarAvisos(async (fn, args) => ok(await sb.rpc(fn, args))).catch(console.warn)
    await sb.auth.signOut({ scope: 'local' })
  },
  google: async () => { ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: enlace('ir=inicio') } })) },
  pedirCodigo: async email => {
    const { error } = await sb.auth.signInWithOtp({ email })
    if (error?.status === 429) throw new Error('Pediste varios códigos seguidos. Esperá un minuto y probá de nuevo.')
    if (error) throw new Error('No pudimos mandar el código. Revisá el mail o entrá con Google.')
  },
  validarCodigo: async (email, token) => {
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' })
    if (error) throw new Error('Ese código no es correcto o ya venció. Pedí uno nuevo.')
  },
}
