/** El plan de carrera que la persona está siguiendo. Vive en este dispositivo: no pasa por la base ni suma al ranking. */
import { fecha, guardado, hoyLocal } from './comunes'
import { semanaDe } from './semanas'

export interface EnCarrera { id: string; nombre: string; semanas: number; inicio: string; dia: string | null; hechas: string[] }
export function planEnMarcha(): EnCarrera | null { try { return JSON.parse(guardado.leer('carrera') ?? 'null') } catch { return null } }
export function enQue(p: EnCarrera) {
  const s = semanaDe(p.inicio, hoyLocal())
  return s < 1 ? `Empieza el ${fecha(p.inicio, { weekday: 'long', day: 'numeric', month: 'long' })}` : s > p.semanas ? 'Terminaste el plan' : `Semana ${s} de ${p.semanas}`
}
