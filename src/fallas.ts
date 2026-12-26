/** Por qué no salió un pedido, y qué se puede hacer: reintentar solo, o decirle a la persona qué corregir. */
export class Falla extends Error {
  /** `temporal`: el pedido está bien, pero ahora no llegó (sin señal, servidor caído, ingreso vencido). Repetirlo más tarde puede funcionar. */
  constructor(mensaje: string, readonly temporal: boolean) { super(mensaje) }
}
export function falla(e: unknown): Falla {
  if (e instanceof Falla) return e
  const m = (e as { message?: string })?.message ?? String(e), estado = (e as { estado?: number })?.estado ?? 0
  if (/failed to fetch|networkerror|load failed|network connection/i.test(m)) return new Falla('No hay conexión. Revisá internet y probá de nuevo: no se perdió lo que escribiste.', true)
  if (/jwt|not authenticated/i.test(m) || estado === 401) return new Falla('Se venció tu ingreso. Volvé a entrar.', true)
  if (estado >= 500 || estado === 429) return new Falla('MOVE no está respondiendo. Probá de nuevo en un rato: no se perdió lo que escribiste.', true)
  return new Falla(m, false)
}

/** Algo que se cargó sin conexión y espera para sumarse. `args` es el pedido tal cual: lleva su clave, así que mandarlo dos veces suma una. */
export interface Pendiente { args: Record<string, unknown> & { p_clave: string; p_fecha: string }; nombre: string; minutos: number; kcal: number; mal?: string }

/** Manda lo que esperaba, en orden. Corta al primer problema de conexión; lo que el servidor rechaza queda con su motivo y no frena al resto. */
export async function vaciar<T>(leer: () => Pendiente[], escribir: (l: Pendiente[]) => unknown, mandar: (args: Pendiente['args']) => Promise<T>): Promise<T[]> {
  const hechas: T[] = []
  for (const { args } of leer().filter(p => !p.mal)) {
    const cambiar = (f: (p: Pendiente) => Pendiente[]) => escribir(leer().flatMap(p => p.args.p_clave === args.p_clave ? f(p) : [p]))
    try { hechas.push(await mandar(args)); cambiar(() => []) } catch (e) {
      const x = falla(e)
      if (x.temporal) break
      cambiar(p => [{ ...p, mal: x.message }])
    }
  }
  return hechas
}
