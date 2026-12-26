/** Cuentas de semanas para los planes: solo fechas AAAA-MM-DD, sin pantalla. */
const mediodia = (iso: string) => new Date(iso + 'T12:00:00Z')
const mover = (iso: string, dias: number) => { const d = mediodia(iso); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10) }
const semanasEntre = (a: string, b: string) => Math.round((+mediodia(b) - +mediodia(a)) / 6048e5)
/** El lunes de la semana de una fecha AAAA-MM-DD. */
export const lunes = (iso: string) => mover(iso, -((mediodia(iso).getUTCDay() + 6) % 7))
/** En qué semana del plan cae hoy: 0 o menos si todavía no empezó, más que el largo si ya terminó. */
export const semanaDe = (inicio: string, hoy: string) => semanasEntre(inicio, lunes(hoy)) + 1
/** El lunes en que hay que empezar para llegar a la carrera, y cuántas semanas quedan contando esta. */
export function paraLlegar(semanas: number, dia: string, hoy: string) {
  const hay = semanasEntre(lunes(hoy), lunes(dia)) + 1
  return { inicio: mover(lunes(dia), -7 * (semanas - 1)), hay, alcanza: hay >= semanas }
}
