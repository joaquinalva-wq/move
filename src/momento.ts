import { fecha, fmt, horas, plural, UN } from './comunes'
import { cargarPlan, cuandoPlan, empieza, termina, van, type Comunidad, type Plan, type Resumen, type ResumenMes } from './comunidad'
import type { DatosInicio } from './pantallas/Inicio'
import type { Reglas } from './reglas'

/** Lo más importante para decirle a la persona ahora mismo. Una sola cosa, con sus números. */
export interface Momento { texto: string; detalle?: string; href?: string }

export function momento(d: DatosInicio, r: Reglas, com?: Comunidad, resumen?: Resumen, mes?: ResumenMes, ahora = new Date()): Momento {
  const hora = ahora.toTimeString().slice(0, 5), activo = r.dia_activo_minutos, hoy = d.semana.find(x => x.fecha === d.hoy), quieto = (hoy?.minutos ?? 0) < activo
  if (!d.xp) return { texto: 'Diez minutos y arrancás', detalle: `Una caminata corta ya cuenta como un día en movimiento.` }
  if (mes?.actividades) return { texto: `Tu ${fecha(mes.inicio, { month: 'long' })} está listo`, detalle: `${plural(mes.dias, 'día', 'días')} en movimiento y ${fmt(mes.xp)} ${UN}. Mirá cómo fue.`, href: '/mes' }
  if (resumen?.actividades) return { texto: 'Tu semana está lista', detalle: `${plural(resumen.dias, 'día', 'días')} en movimiento y ${fmt(resumen.xp)} ${UN}. Miralo en medio minuto.`, href: '/semana' }

  const con = (p: Plan) => { const otros = van(p).filter(x => x.id !== d.id); return otros.length ? ` con ${otros[0].alias}${otros.length > 1 ? ` y ${otros.length - 1} más` : ''}` : '' }
  const hecho = (com?.por_cargar ?? com?.planes.filter(p => p.voy && p.fecha === d.hoy && !d.recientes.some(a => a.fecha === d.hoy && a.deporte === p.deporte)))?.find(p => termina(p) < +ahora)
  if (hecho) return { texto: '¿Cómo te fue?', detalle: `${hecho.nombre}, ${cuandoPlan(hecho, d.hoy)}${con(hecho)}. Ya está completo: revisalo y sumá.`, href: cargarPlan(hecho) }
  const plan = com?.planes.find(p => p.voy && p.fecha === d.hoy && empieza(p) > +ahora)
  if (plan) return { texto: `${plan.nombre} ${cuandoPlan(plan, d.hoy)}`, detalle: `En ${plan.zona}${con(plan)}.`, href: '/plan/' + plan.id }

  const meta = d.metas.find(m => !m.cumplida && (m.tipo === 'dias' ? m.objetivo - m.progreso === 1 && quieto : m.objetivo - m.progreso <= 40))
  if (meta) return { texto: meta.tipo === 'dias' ? 'Te falta un día para tu meta' : `Te faltan ${horas(meta.objetivo - meta.progreso)} para tu meta`, detalle: `${meta.tipo === 'dias' ? 'Si te movés hoy, la cumplís' : 'Es una salida corta'}.` }

  if (quieto) {
    if (!d.racha) return { texto: 'Diez minutos y arranca tu racha', detalle: 'Una caminata corta ya cuenta como un día en movimiento.' }
    // Un descanso por semana no corta la racha (docs/GAMIFICATION.md).
    const libre = !d.semana.some(x => x.fecha < d.hoy && x.minutos < activo)
    if (libre && d.racha > 2 && hora >= '21:00') return { texto: 'Hoy podés descansar', detalle: `Tu racha de ${d.racha} días sigue igual: tenés un descanso por semana.` }
    return { texto: `Diez minutos y tu racha llega a ${d.racha + 1}`, detalle: libre ? 'Y si hoy toca descansar, no se corta: tenés un descanso por semana.' : hora < '12:00' ? 'Una caminata corta a la mañana ya lo asegura.' : hora < '20:00' ? 'Una caminata corta alcanza.' : 'Todavía estás a tiempo: moverte en casa también cuenta.' }
  }

  const nivel = d.nivel.hasta ? d.nivel.hasta - d.xp : Infinity, record = d.xp_record - d.xp_semana, oms = 150 - (d.salud?.equivalentes ?? 0), fuerza = 2 - (d.salud?.dias_fuerza ?? 0)
  if (nivel <= 200) return { texto: `A ${fmt(nivel)} ${UN} de ${d.nivel.siguiente}`, detalle: 'Ahí te espera el nivel siguiente.', href: '/niveles' }
  if (d.xp_record > 0 && record >= 0 && record <= 150) return { texto: `A ${fmt(record + 1)} ${UN} de tu mejor semana`, detalle: `Tu marca es ${fmt(d.xp_record)}.` }
  const s = d.programa?.semana ?? 0, plan4 = s > 0 && s < 5 ? d.programa!.semanas[s - 1] : null, resta = plan4 ? plan4.minutos - plan4.hechos : 0
  if (resta > 0) return { texto: 'Hoy ya te moviste', detalle: `Con ${resta} minutos moderados más, completás la semana ${s} de tu plan.`, href: '/programa' }
  if (oms > 0) return { texto: 'Hoy ya te moviste', detalle: `Con ${oms} minutos moderados más, llegás a lo que recomienda la OMS por semana.` }
  if (fuerza > 0) return { texto: 'Hoy ya te moviste', detalle: `Te ${fuerza === 1 ? 'falta un día' : 'faltan dos días'} de fuerza para completar la recomendación de la OMS.` }
  return { texto: 'Semana completa', detalle: 'Llegaste a lo que recomienda la OMS en minutos y en fuerza.' }
}
