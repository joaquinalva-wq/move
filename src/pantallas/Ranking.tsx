import { useState } from 'react'
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { useDatos } from '../datos'
import { A } from '../ruta'
import { Avatar, Elegir, Esperando, Fallo, fmt, plural, Vacio } from '../comunes'
import { Cuadro, Figura, type Look } from '../Figura'
import { useYo } from '../Adentro'
import { useNueva } from '../comunidad'
import { xpBase } from '../reglas'
import type { Catalogo, DatosInicio } from './Inicio'

export interface Fila extends Look { id: string; alias: string; color: string; pose: string; valor: number; puesto: number; /** Puesto de ayer (semana) o de hace siete días. */ antes?: number | null; nivel: string; soy_yo: boolean }
interface Puestos { filas: Fila[]; yo: { puesto: number; valor: number } | null; total: number }
interface Liga extends Puestos { fuera?: boolean; liga: number; ligas: number; personas: number }
export const UNIDAD = { xp: 'XP', minutos: 'min', dias: 'días', kcal: 'kcal' } as const
type M = keyof typeof UNIDAD

export default function Ranking() {
  const yo = useYo(), { datos: l } = useDatos<Liga>(useNueva() ? 'mi_liga' : null), [ver, setVer] = useState('todos')
  // Con una sola liga, la liga y la tabla general son lo mismo.
  const hay = !!l && !l.fuera && l.ligas > 1
  return <div className="ancho-app"><h1>Ranking</h1>
    {hay && <Elegir etiqueta="Qué ranking ver" clase="mitades" valor={ver} cambiar={setVer} opciones={[{ id: 'todos', nombre: 'Todos' }, { id: 'liga', nombre: 'Tu liga' }]} />}
    {hay && ver === 'liga' ? <div className="tabla"><p>Liga {l.liga} de {l.ligas}. Son {l.personas} personas que en el último mes sumaron parecido a vos. Los lunes se arma de nuevo.</p><Lugares d={l} m="xp" p="semana" /></div> : <Tabla grupo={null} />}
    {!yo.en_ranking && <p className="nota">Vos te ves, pero nadie más te ve: elegiste no aparecer. <A href="/ajustes">Cambiarlo</A></p>}</div>
}
export function Tabla({ grupo }: { grupo: string | null }) {
  const [p, setP] = useState('semana'), [m, setM] = useState<M>('xp')
  const { datos: d, error, recargar } = useDatos<Puestos>('ranking', { p_grupo: grupo, p_periodo: p, p_metrica: m })
  return <div className="tabla">
    <div className="filtros"><Elegir etiqueta="Período" valor={p} cambiar={setP} opciones={[{ id: 'semana', nombre: 'Semana' }, { id: 'mes', nombre: 'Mes' }, { id: 'anio', nombre: 'Año' }, { id: 'siempre', nombre: 'Siempre' }]} />
      <Elegir etiqueta="Ordenar por" clase="chicos" valor={m} cambiar={setM} opciones={[{ id: 'xp', nombre: 'XP' }, { id: 'dias', nombre: 'Días' }, { id: 'minutos', nombre: 'Minutos' }, { id: 'kcal', nombre: 'Calorías' }]} /></div>
    {m === 'kcal' && <p className="nota">Para que nadie quede en ventaja por su peso, acá se calcula como si todos pesaran 70 kg.</p>}
    {!d ? error ? <Fallo error={error} recargar={recargar} /> : <Esperando texto="Contando puntos…" /> : <Lugares d={d} m={m} p={p} />}
  </div>
}
function Lugares({ d, m, p }: { d: Puestos; m: M; p: string }) {
  const con = d.filas.filter(f => f.valor > 0), podio = con.slice(0, 3), max = podio[0]?.valor || 1, mia = d.filas.find(f => f.soy_yo), semana = p === 'semana'
  if (!con.length) return <Vacio pose="salto" titulo="Está todo por jugarse"><p>Nadie sumó todavía en este período. El primer puesto está libre.</p><A className="b" href="/cargar">Cargar actividad</A></Vacio>
  return <>
    <div className="podio-real">{[1, 0, 2].map(i => podio[i] && <A key={podio[i].id} href={podio[i].soy_yo ? '/yo' : '/persona/' + podio[i].id} className={'p' + i} style={{ '--h': podio[i].valor / max } as any}>
      {i ? <Cuadro pose={podio[i].pose} de={podio[i]} /> : <Figura pose={podio[i].pose} de={podio[i]} />}<span><b>{podio[i].puesto}</b><strong>{podio[i].alias}</strong><em>{fmt(podio[i].valor)}</em><Movio f={podio[i]} semana={semana} /></span></A>)}</div>
    {mia && <MiPuesto mia={mia} con={con} m={m} semana={semana} total={d.total} />}
    <ol className="lista puestos">{d.filas.filter(f => f.valor > 0 ? f.puesto > 3 || con.indexOf(f) > 2 || f.soy_yo : f.soy_yo).map(f => <li key={f.id} className={f.soy_yo ? 'yo' : ''}><A href={f.soy_yo ? '/yo' : '/persona/' + f.id}><span className="puesto"><b>{f.valor ? f.puesto : ''}</b><Movio f={f} semana={semana} /></span><Avatar de={f} /><span><b>{f.alias}{f.soy_yo && ' (vos)'}</b><small>{f.nivel}</small></span><em>{fmt(f.valor)} <small>{UNIDAD[m]}</small></em></A></li>)}</ol>
  </>
}
/** Cuántos puestos subió o bajó. Sin puesto anterior o sin cambios, no dice nada. */
function Movio({ f, semana }: { f: Fila; semana: boolean }) {
  const n = f.antes && f.valor > 0 ? f.antes - f.puesto : 0
  if (!n) return null
  const dice = `${n > 0 ? 'Subió' : 'Bajó'} ${plural(Math.abs(n), 'puesto', 'puestos')} ${semana ? 'desde ayer' : 'en siete días'}`
  return <small className={'movio ' + (n > 0 ? 'sube' : 'cae')} title={dice}>{n > 0 ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}<span aria-hidden>{Math.abs(n)}</span><i className="solo-lector">{dice}</i></small>
}
/** Dónde estás y, en la semana, con qué actividad de las tuyas pasás hoy a quien tenés adelante. */
function MiPuesto({ mia, con, m, semana, total }: { mia: Fila; con: Fila[]; m: M; semana: boolean; total: number }) {
  const { datos: i } = useDatos<DatosInicio>('inicio'), { datos: cat } = useDatos<Catalogo>('catalogo')
  if (!mia.valor) return <div className="mi-puesto"><p>Todavía no sumaste en este período. Con una caminata ya entrás.</p><A href="/cargar" className="b">Cargar actividad<ArrowRight /></A></div>
  const arriba = [...con].reverse().find(f => f.puesto < mia.puesto), subio = mia.antes ? mia.antes - mia.puesto : 0
  const dif = arriba ? arriba.valor - mia.valor : 0, idea = arriba && m === 'xp' && semana && i && cat ? alcanza(dif + 1, i, cat) : null
  return <div className="mi-puesto"><p>{arriba ? <>Vas <b>{mia.puesto}º</b>, a {fmt(dif)} {UNIDAD[m]} de {arriba.alias}.</> : <>Vas <b>primero</b>. {plural(total, 'persona participa', 'personas participan')}.</>}{subio > 0 && ` Subiste ${plural(subio, 'puesto', 'puestos')} ${semana ? 'desde ayer' : 'en siete días'}.`}</p>
    {idea && <A href={'/cargar?d=' + idea.deporte} className="b">Con {idea.minutos} minutos de {idea.nombre.toLowerCase()}, pasás adelante<ArrowRight /></A>}</div>
}
/** La más corta de tus actividades habituales que alcanza para sumar esos puntos hoy; si no hay, una caminata a ritmo medio. */
function alcanza(faltan: number, i: DatosInicio, cat: Catalogo) {
  const r = cat.reglas, dia = (i.semana.find(x => x.fecha === i.hoy)?.minutos ?? 0) < r.dia_activo_minutos ? r.dia_activo : 0
  if (i.xp_hoy + faltan > r.tope_diario) return null
  const nombre = (id: string) => cat.deportes.find(x => x.id === id)?.nombre
  const mias = i.habituales.filter(h => nombre(h.deporte) && xpBase(h.minutos, h.esfuerzo, r) + dia >= faltan).sort((a, b) => a.minutos - b.minutos)[0]
  if (mias) return { ...mias, nombre: nombre(mias.deporte)! }
  const minutos = Math.max(10, Math.ceil((faltan - dia) / r.por_minuto / r.factor.medio / 5) * 5)
  return minutos <= r.tope_minutos ? { deporte: 'caminar', minutos, nombre: 'caminata' } : null
}
