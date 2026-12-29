/** Qué salió mal al pedir o al usar un código, dicho para la persona y con un detalle corto para quien tenga que arreglarlo. */
export interface ErrorDeIngreso { code?: string; status?: number; message?: string }
export class FallaIngreso extends Error {
  constructor(mensaje: string, readonly detalle = '',
    /** Ya había salido un código hace instantes y sigue sirviendo: hay que ir a escribirlo, no pedir otro. */ readonly yaSalio = false,
    /** Segundos hasta poder pedir otro. */ readonly espera = 0) { super(mensaje) }
}
const detalle = (e: ErrorDeIngreso) => [e.status || 'sin respuesta', e.code].filter(Boolean).join(' ')
/** El servidor falló o no se llegó a él. Vale la pena un segundo intento antes de molestar a la persona. */
export const pasajera = (e: ErrorDeIngreso) => !e.status || e.status >= 500

export function alPedir(e: ErrorDeIngreso): FallaIngreso {
  const d = detalle(e), s = Number(/after (\d+) second/i.exec(e.message ?? '')?.[1] ?? 0)
  // "Esperá N segundos" quiere decir que a esa casilla ya se le mandó uno. Sin ese dato, es el tope de mails por hora de toda la app.
  if (s) return new FallaIngreso('Ya te habíamos mandado un código hace un momento. Usá ese: sigue sirviendo.', '', true, s)
  if (e.code === 'over_email_send_rate_limit' || /email rate limit/i.test(e.message ?? '')) return new FallaIngreso('Se está sumando mucha gente a la vez y ahora no podemos mandar más mails. Entrá con Google, o probá de nuevo en un rato.', d)
  if (e.code === 'email_address_invalid' || e.code === 'validation_failed') return new FallaIngreso('Ese mail no parece estar bien escrito. Revisalo.', d)
  if (e.status === 429) return new FallaIngreso('Hubo muchos pedidos seguidos desde esta red. Esperá unos minutos, o entrá con Google.', d)
  if (e.status) return new FallaIngreso('El mail no salió. Es un problema nuestro, no de tu casilla: mientras tanto podés entrar con Google.', d)
  return new FallaIngreso('No pudimos conectarnos. Revisá tu internet y probá de nuevo.', d)
}
export function alValidar(e: ErrorDeIngreso): FallaIngreso {
  const d = detalle(e)
  if (e.status === 429) return new FallaIngreso('Hubo muchos intentos seguidos desde esta red. Esperá unos minutos y volvé a poner el mismo código.', d)
  if (!e.status) return new FallaIngreso('No pudimos conectarnos. Revisá tu internet y tocá Entrar otra vez.', d)
  if (e.status >= 500) return new FallaIngreso('No pudimos revisar el código: es un problema nuestro. Probá de nuevo en un minuto.', d)
  return new FallaIngreso('Ese código no sirve. Fijate que sea el del último mail que te llegó: cada código nuevo anula al anterior y dura una hora.', d)
}

/** Deja los números del código aunque se pegue la frase entera del mail o venga con espacios. */
export function soloCodigo(t: string) {
  const junto = /\d(?:[\s-]?\d){5,7}(?!\d)/.exec(t)?.[0] ?? t
  return junto.replace(/\D/g, '').slice(0, 8)
}

/** El código pedido se recuerda en el dispositivo: al ir a buscarlo al mail, muchos celulares cierran la app y al volver arranca de cero. */
export interface Pedido { email: string; hora: number }
const VALE = 60 * 60e3
export function pedidoVigente(guardado: string | null, ahora = Date.now()): Pedido | null {
  try { const p = JSON.parse(guardado ?? '') as Pedido; return p.email && ahora >= p.hora && ahora - p.hora < VALE ? p : null } catch { return null }
}
