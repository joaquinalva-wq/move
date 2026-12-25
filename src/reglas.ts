/**
 * Copia de las reglas de XP, solo para mostrar cuántos puntos vas a sumar ANTES de guardar.
 * La que vale es la del servidor (app.reglas); tests/reglas.test.ts avisa si dejan de coincidir.
 */
export const REGLAS = {
  por_minuto: 2, tope_minutos: 90, tope_diario: 400, dia_activo: 30, dia_activo_minutos: 10, dias_atras: 7, peso_ref: 70,
  factor: { suave: 1, medio: 1.15, fuerte: 1.3 },
  meta_xp: { semana: 40, mes: 200, anio: 1500 },
}
export type Reglas = typeof REGLAS
export type Esfuerzo = keyof Reglas['factor']
/** El paso por toFixed evita que 103,5 quede en 103,4999 y se vea un punto menos que en el servidor. */
export const xpBase = (minutos: number, esfuerzo: Esfuerzo, r: Reglas = REGLAS) => Math.round(+(Math.min(minutos, r.tope_minutos) * r.por_minuto * r.factor[esfuerzo]).toFixed(4))
export const ESFUERZOS: { id: Esfuerzo; nombre: string; ayuda: string }[] = [
  { id: 'suave', nombre: 'Suave', ayuda: 'Podía charlar tranquilo' },
  { id: 'medio', nombre: 'Medio', ayuda: 'Hablaba entrecortado' },
  { id: 'fuerte', nombre: 'Fuerte', ayuda: 'No podía hablar' },
]
export const RITMO: Record<Esfuerzo, number> = { suave: 0.65, medio: 1, fuerte: 1.5 }
