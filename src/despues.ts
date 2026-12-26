import type { Plan } from './comunidad'
import type { Catalogo, DatosInicio } from './pantallas/Inicio'
import { FUENTES } from './salud'

export interface Consejo { titulo: string; texto: string; fuente: keyof typeof FUENTES; dibujo?: 'plato' | 'agua' }
interface Hecho { deporte: string; minutos: number; fuerza: boolean; aerobico: boolean; met: number }
/** Lo que conviene saber después de moverse. Mismas reglas que `salud.ts`: con fuente, sobre poblaciones, sin prometer nada. */
const CONSEJOS: [(h: Hecho) => boolean, Consejo][] = [
  [h => h.fuerza, { titulo: 'Para comer hoy', texto: 'El músculo sigue respondiendo por lo menos un día entero. Ayuda repartir proteína en las comidas, unos 20 gramos en cada una: dos huevos y un yogur ya llegan.', fuente: 'proteina', dibujo: 'plato' }],
  [h => h.fuerza, { titulo: 'Qué aporta', texto: 'Lo que hiciste cuenta para los dos días de fuerza por semana que recomienda la OMS. En los estudios, lo mejor se vio con 30 a 60 minutos semanales en total.', fuente: 'momma' }],
  [h => h.aerobico && h.met >= 6, { titulo: 'Qué aporta', texto: 'Fue intenso: para la OMS cada minuto así vale por dos moderados. Con 75 por semana alcanzás lo que recomienda.', fuente: 'oms' }],
  [h => h.minutos >= 60 && h.met >= 5, { titulo: 'Para recuperarte', texto: 'Los hidratos reponen lo que gastaste: arroz, fideos, papa, fruta. Si no volvés a entrenar en las próximas horas no hay apuro, alcanza con tu comida de siempre.', fuente: 'momento', dibujo: 'plato' }],
  [h => h.aerobico && h.met >= 3, { titulo: 'Qué aporta', texto: 'Quienes hacen la mitad de lo recomendado por semana tuvieron 18 % menos casos de depresión que quienes no hacen nada. No hace falta llegar a todo para que cuente.', fuente: 'pearce' }],
  [h => h.deporte === 'caminar' || h.deporte === 'senderismo', { titulo: 'Qué aporta', texto: 'Unos 7.000 pasos por día ya se asocian con menos muertes y menos enfermedad del corazón que 2.000. Lo que caminaste es parte de eso.', fuente: 'pasos' }],
  [h => h.minutos >= 30 && h.met >= 4, { titulo: 'Para tomar', texto: 'Agua. Una gaseosa común de medio litro trae unos 50 gramos de azúcar, el máximo que sugiere la OMS para todo el día.', fuente: 'comida', dibujo: 'agua' }],
  [h => h.met < 4, { titulo: 'Para seguir', texto: 'Cortar el rato sentado con unos minutos de caminata suave, sobre todo después de comer, baja el azúcar en sangre.', fuente: 'sentado' }],
  [() => true, { titulo: 'Para comer hoy', texto: 'Medio plato de verduras y una fruta de postre. Con eso al mediodía y a la noche estás cerca de los 400 gramos diarios que recomienda la OMS.', fuente: 'comida', dibujo: 'plato' }],
]
/** Un consejo que corresponde a lo que se cargó. Cambia de una actividad a otra, pero es siempre el mismo para la misma. `comida` deja solo los de comer y tomar. */
export function consejo(a: { id: string; deporte: string; minutos: number; met: number }, cat?: Catalogo, comida = false): Consejo | null {
  const d = cat?.deportes.find(x => x.id === a.deporte)
  if (!d) return null
  const h: Hecho = { deporte: a.deporte, minutos: a.minutos, fuerza: d.fuerza, aerobico: d.aerobico, met: a.met }
  const sirven = CONSEJOS.filter(([va, c]) => va(h) && (!comida || c.dibujo)).map(([, c]) => c)
  return sirven[[...a.id].reduce((s, c) => s + c.charCodeAt(0), 0) % sirven.length]
}

/** Antes de moverse, cuando no hay un plan para hoy: uno por día, para que la semana no se repita. */
const DE_CADA_DIA: Consejo[] = [
  { titulo: 'Un plato que acompaña', texto: 'Medio plato de verduras, un cuarto de cereales o papa y un cuarto de proteínas. Vale para el almuerzo y para la cena.', fuente: 'harvard', dibujo: 'plato' },
  { titulo: 'El agua se reparte', texto: 'Las guías argentinas indican ocho vasos por día. Es más fácil si uno va con cada comida y otro con cada pausa.', fuente: 'gapa', dibujo: 'agua' },
  { titulo: 'Cortá la silla', texto: 'Unos minutos de caminata suave cada tanto, sobre todo después de comer, bajan el azúcar en sangre más que quedarse parado.', fuente: 'sentado' },
  { titulo: 'Comer antes de entrenar', texto: 'Después de una comida completa, dejá pasar 3 o 4 horas. Si vas a moverte más de una hora, sumá algo liviano antes: una fruta, un yogur o una tostada con mermelada.', fuente: 'medline', dibujo: 'plato' },
  { titulo: 'Las dos cosas juntas', texto: `En un seguimiento de ${FUENTES.ding.muestra}, les fue mejor a quienes se movían y además comían bien. Una no reemplaza a la otra.`, fuente: 'ding' },
  { titulo: 'Agua antes que gaseosa', texto: 'Una gaseosa común de medio litro trae unos 50 gramos de azúcar: el máximo que sugiere la OMS para todo el día.', fuente: 'comida', dibujo: 'agua' },
  { titulo: 'Siete mil pasos', texto: 'Quienes caminan unos 7.000 pasos por día tuvieron menos muertes y menos enfermedad del corazón que quienes caminan 2.000. No hace falta llegar a diez mil.', fuente: 'pasos' },
]
const enMinutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
/** El consejo del inicio sigue el día: antes del plan, qué comer o tomar después de moverse, o uno general. Todos salen de `FUENTES`. */
export function consejoDeHoy(d: Pick<DatosInicio, 'hoy' | 'recientes'>, cat: Catalogo, planes: Plan[] = [], ahora = new Date()): Consejo {
  const hora = ahora.toTimeString().slice(0, 5), plan = planes.find(p => p.voy && p.fecha === d.hoy && p.hora > hora)
  if (plan) {
    const falta = enMinutos(plan.hora) - enMinutos(hora), que = plan.nombre.toLowerCase()
    if (falta < 60) return { titulo: 'Llevá agua', texto: `Para ${que}, entre medio vaso y uno cada 15 o 20 minutos, aunque no tengas sed. Durante la primera hora alcanza con agua.`, fuente: 'medline', dibujo: 'agua' }
    if (plan.minutos > 60) return { titulo: `Antes de ${que}`, texto: 'Dura más de una hora: conviene llegar con energía. Una fruta, un yogur o una tostada con mermelada. Si va a ser una comida completa, que sea 3 o 4 horas antes.', fuente: 'medline', dibujo: 'plato' }
    return { titulo: `Antes de ${que}`, texto: 'Tomá unos dos vasos y medio de agua entre una y dos horas antes. Para menos de una hora de actividad suele alcanzar con eso.', fuente: 'medline', dibujo: 'agua' }
  }
  const hecha = d.recientes.find(a => a.fecha === d.hoy)
  return (hecha && consejo(hecha, cat, true)) || DE_CADA_DIA[Math.floor(Date.parse(d.hoy) / 864e5) % DE_CADA_DIA.length]
}
