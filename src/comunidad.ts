import { useYo } from './Adentro'
import { fecha, sumarDias } from './comunes'
import { useDatos } from './datos'
import type { Look } from './Figura'
import type { TDuelo } from './pantallas/Duelo'

/** Lo que comparten las personas entre sí. Todo llega con la actualización 0005 de la base; sin ella, estas partes no se muestran. */
export interface Ficha extends Look { id: string; alias: string; color: string; pose: string; xp?: number }
export interface Plan { id: string; deporte: string; nombre: string; pose: string; fecha: string; hora: string; minutos: number; zona: string; nota: string | null; cupo: number | null; alcance: 'grupos' | 'todos'; es_mio: boolean; creador: Ficha; voy: boolean; gente: Ficha[]; /** Desde la 0009. */ cargue?: boolean; hicieron?: number; /** Desde la 0016: se repite todas las semanas. `sigue`, si hay fechas después de esta; `siempre`, si voy a todas. */ serie?: { id: string; hasta: string; sigue: boolean; siempre: boolean } | null }
export interface Desafio { clase: 'minutos' | 'variedad' | 'dias' | 'personas'; objetivo: number; valor: number; cumplido: boolean; personas: number; grupo: string; nombre: string; miembros: number }
export interface Comunidad { sin_leer: number; desafios: Desafio[]; desafio_ganado: boolean; planes: Plan[]; por_cargar?: Plan[]; /** Desde la 0016. */ duelos?: TDuelo[]; reloj: { id: string; nombre: string; minutos: number; xp: number; fecha: string; llego: string }[]; reloj_ultima: string | null }
export interface ResumenMes { inicio: string; fin: string; en_curso: boolean; minutos: number; actividades: number; dias: number; hay_antes: boolean; xp: number; xp_anterior: number; deportes: { id: string; nombre: string; pose: string; minutos: number; veces: number }[]; variedad: number; nuevos: string[]; juntos: number; aplausos: number; estrellas: number; insignias: { id: string; nombre: string; forma: string }[]; semanas_oms: number; por_dia: number[] }
export interface Resumen { inicio: string; minutos: number; actividades: number; dias: number; xp: number; xp_anterior: number; record: number; aplausos: number; deportes: { id: string; nombre: string; pose: string; minutos: number }[]; por_dia: number[] }

export const useNueva = () => useYo().cuerpo !== undefined
export const useComunidad = () => useDatos<Comunidad>(useNueva() ? 'comunidad' : null).datos

export const textoDesafio = (d: Desafio) => ({ minutos: `${d.objetivo} minutos entre todos`, variedad: `${d.objetivo} actividades distintas entre todos`, dias: `${d.objetivo} días en movimiento entre todos`, personas: `${d.objetivo} personas con dos días en movimiento` })[d.clase]
/** "hoy a las 20:00", "mañana a las 9:30", "el jueves 8 a las 20:00". */
export const cuandoPlan = (p: Pick<Plan, 'fecha' | 'hora'>, hoy: string) => (p.fecha === hoy ? 'hoy' : p.fecha === sumarDias(hoy, 1) ? 'mañana' : p.fecha === sumarDias(hoy, -1) ? 'ayer' : 'el ' + fecha(p.fecha, { weekday: 'long', day: 'numeric' })) + ' a las ' + p.hora.replace(/^0/, '')
/** Cuándo empieza y cuándo termina, en la hora de este dispositivo. */
export const empieza = (p: Plan) => new Date(`${p.fecha}T${p.hora}`).getTime()
export const termina = (p: Plan) => empieza(p) + p.minutos * 6e4
/** Cargar lo que se hizo en un plan: llega con la actividad, los minutos y el día puestos. */
export const cargarPlan = (p: Plan) => '/cargar?' + new URLSearchParams({ d: p.deporte, del: p.id, m: String(p.minutos), f: p.fecha })
/** Quiénes van, contando a quien lo armó. */
/** "todos los martes". */
export const todosLos = (f: string) => 'todos los ' + fecha(f, { weekday: 'long' }).replace(/o$/, 'os')
/** De cada plan que se repite, solo la próxima vez. */
export const unaPorSerie = (l: Plan[]) => l.filter(p => !p.serie || !l.some(o => o.serie?.id === p.serie!.id && o.fecha < p.fecha))
export const van = (p: Plan) => [p.creador, ...p.gente]
export const lleno = (p: Plan) => p.cupo !== null && van(p).length >= p.cupo
