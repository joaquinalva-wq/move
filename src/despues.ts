import type { Catalogo } from './pantallas/Inicio'
import { FUENTES } from './salud'

export interface Consejo { titulo: string; texto: string; fuente: keyof typeof FUENTES }
interface Hecho { deporte: string; minutos: number; fuerza: boolean; aerobico: boolean; met: number }
/** Lo que conviene saber después de moverse. Mismas reglas que `salud.ts`: con fuente, sobre poblaciones, sin prometer nada. */
const CONSEJOS: [(h: Hecho) => boolean, Consejo][] = [
  [h => h.fuerza, { titulo: 'Para comer hoy', texto: 'El músculo sigue respondiendo por lo menos un día entero. Ayuda repartir proteína en las comidas, unos 20 gramos en cada una: dos huevos y un yogur ya llegan.', fuente: 'proteina' }],
  [h => h.fuerza, { titulo: 'Qué aporta', texto: 'Lo que hiciste cuenta para los dos días de fuerza por semana que recomienda la OMS. En los estudios, lo mejor se vio con 30 a 60 minutos semanales en total.', fuente: 'momma' }],
  [h => h.aerobico && h.met >= 6, { titulo: 'Qué aporta', texto: 'Fue intenso: para la OMS cada minuto así vale por dos moderados. Con 75 por semana alcanzás lo que recomienda.', fuente: 'oms' }],
  [h => h.minutos >= 60 && h.met >= 5, { titulo: 'Para recuperarte', texto: 'Los hidratos reponen lo que gastaste: arroz, fideos, papa, fruta. Si no volvés a entrenar en las próximas horas no hay apuro, alcanza con tu comida de siempre.', fuente: 'momento' }],
  [h => h.aerobico && h.met >= 3, { titulo: 'Qué aporta', texto: 'Quienes hacen la mitad de lo recomendado por semana tuvieron 18 % menos casos de depresión que quienes no hacen nada. No hace falta llegar a todo para que cuente.', fuente: 'pearce' }],
  [h => h.deporte === 'caminar' || h.deporte === 'senderismo', { titulo: 'Qué aporta', texto: 'Unos 7.000 pasos por día ya se asocian con menos muertes y menos enfermedad del corazón que 2.000. Lo que caminaste es parte de eso.', fuente: 'pasos' }],
  [h => h.minutos >= 30 && h.met >= 4, { titulo: 'Para tomar', texto: 'Agua. Una gaseosa común de medio litro trae unos 50 gramos de azúcar, el máximo que sugiere la OMS para todo el día.', fuente: 'comida' }],
  [h => h.met < 4, { titulo: 'Para seguir', texto: 'Cortar el rato sentado con unos minutos de caminata suave, sobre todo después de comer, baja el azúcar en sangre.', fuente: 'sentado' }],
  [() => true, { titulo: 'Para comer hoy', texto: 'Medio plato de verduras y una fruta de postre. Con eso al mediodía y a la noche estás cerca de los 400 gramos diarios que recomienda la OMS.', fuente: 'comida' }],
]
/** Un consejo que corresponde a lo que se cargó. Cambia de una actividad a otra, pero es siempre el mismo para la misma. */
export function consejo(a: { id: string; deporte: string; minutos: number; esfuerzo: string }, cat?: Catalogo): Consejo | null {
  const d = cat?.deportes.find(x => x.id === a.deporte)
  if (!d) return null
  const h: Hecho = { deporte: a.deporte, minutos: a.minutos, fuerza: d.fuerza, aerobico: d.aerobico, met: d.met[a.esfuerzo as 'medio']?.valor ?? 4 }
  const sirven = CONSEJOS.filter(([va]) => va(h)).map(([, c]) => c)
  return sirven[[...a.id].reduce((s, c) => s + c.charCodeAt(0), 0) % sirven.length]
}
