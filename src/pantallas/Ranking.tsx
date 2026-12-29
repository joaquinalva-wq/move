import { useState } from 'react'
import { ArrowRight, ChevronDown, ChevronUp, MessageCircle } from 'lucide-react'
import { useDatos } from '../datos'
import { A } from '../ruta'
import { Avatar, Desplegable, Elegir, Esperando, Fallo, fmt, plural, UN, Vacio } from '../comunes'
import { Cuadro, Figura, type Look } from '../Figura'
import { useYo } from '../Adentro'
import { useNueva } from '../comunidad'
import { kcalDe, opcionesDe } from '../reglas'
import { metDe } from './Intensidad'
import type { Catalogo, DatosInicio } from './Inicio'
import { EntreTodos, FranjaComunidad, useModos, type Integrante } from './EntreTodos'

export interface Fila extends Look { id: string; alias: string; color: string; pose: string; valor: number; puesto: number; /** Puesto de ayer (semana) o de hace siete días. */ antes?: number | null; nivel: string; soy_yo: boolean }
interface Puestos { filas: Fila[]; yo: { puesto: number; valor: number } | null; total: number }
interface Liga extends Puestos { fuera?: boolean; liga: number; ligas: number; personas: number }
type M = 'kcal' | 'dias' | 'minutos'
/** La liga y la tabla general cuentan lo mismo; en la base anterior a la 0006, la liga todavía cuenta XP. */
const unidad = (m: M, liga?: boolean) => m === 'minutos' ? 'min' : m === 'dias' ? 'días' : liga ? UN : 'kcal'

export default function Ranking() {
  const yo = useYo(), { datos: l } = useDatos<Liga>(useNueva() ? 'mi_liga' : null), [ver, setVer] = useState('todos')
  // Con una sola liga, la liga y la tabla general son lo mismo.
  const hay = !!l && !l.fuera && l.ligas > 1, modos = useModos()
  return <div className="ancho-app"><h1>Ranking</h1>
    {(hay || modos) && <Elegir etiqueta="Qué ver" clase={hay && modos ? 'mitades tercios' : 'mitades'} valor={ver} cambiar={setVer} opciones={[{ id: 'todos', nombre: modos ? 'Ranking' : 'Todos' }, ...hay ? [{ id: 'liga', nombre: 'Tu liga' }] : [], ...modos ? [{ id: 'comunidad', nombre: 'Comunidad' }] : []]} />}
    {modos && ver === 'comunidad' ? <EntreTodos grupo={null} /> : hay && ver === 'liga' ? <div className="tabla"><p>Liga {l.liga} de {l.ligas}. Son {l.personas} personas que en el último mes sumaron parecido a vos. Los lunes se arma de nuevo.</p><Lugares d={l} m="kcal" p="semana" liga /></div> : <><FranjaComunidad ver={() => setVer('comunidad')} /><Tabla grupo={null} /></>}
    {!yo.en_ranking && <p className="nota">Vos te ves, pero nadie más te ve: elegiste no aparecer. <A href="/ajustes">Cambiarlo</A></p>}</div>
}
/** `gente`: los integrantes del grupo. Quien todavía no sumó también se ve, abajo: si no, parece que no entró. */
export function Tabla({ grupo, gente }: { grupo: string | null; gente?: Integrante[] }) {
  const [p, setP] = useState('semana'), [m, setM] = useState<M>('kcal')
  const { datos: d, error, recargar } = useDatos<Puestos>('ranking', { p_grupo: grupo, p_periodo: p, p_metrica: m })
  return <div className="tabla">
    <div className="filtros"><Elegir etiqueta="Período" valor={p} cambiar={setP} opciones={[{ id: 'semana', nombre: 'Semana' }, { id: 'mes', nombre: 'Mes' }, { id: 'anio', nombre: 'Año' }, { id: 'siempre', nombre: 'Siempre' }]} />
      <Elegir etiqueta="Ordenar por" clase="chicos" valor={m} cambiar={setM} opciones={[{ id: 'kcal', nombre: 'Calorías' }, { id: 'dias', nombre: 'Días' }, { id: 'minutos', nombre: 'Minutos' }]} /></div>
    {!d ? error ? <Fallo error={error} recargar={recargar} /> : <Esperando texto="Contando…" /> : <Lugares d={d} m={m} p={p} />}
    {d && gente && <PorArrancar l={gente.filter(x => !x.soy_yo && !d.filas.some(f => f.id === x.id))} />}
    <div className="desplegables"><Desplegable id="ranking" titulo="Cómo se cuenta" dato="Igual para todos"><p>Las calorías se cuentan como si todos pesaran 70 kg, para que nadie tenga ventaja por su peso. Salir primero no da premio: las estrellas y las insignias son por cumplir objetivos.</p><A href="/metodo#energia" className="b b-suave">Ver el método<ArrowRight /></A></Desplegable></div>
  </div>
}
function PorArrancar({ l }: { l: Integrante[] }) {
  return l.length > 0 && <section className="por-arrancar"><h3>También están en el grupo</h3><p>Todavía no cargaron nada en este período. Un mensaje puede ser el empujón.</p>
    <ul className="lista">{l.map(x => <li key={x.id}><A className="lista-persona" href={'/persona/' + x.id}><Avatar de={x} /><span><b>{x.alias}</b></span></A><A href={'/mensajes/' + x.id} className="b b-suave" aria-label={`Alentar a ${x.alias}`}><MessageCircle />Alentar</A></li>)}</ul></section>
}
function Lugares({ d, m, p, liga }: { d: Puestos; m: M; p: string; liga?: boolean }) {
  const con = d.filas.filter(f => f.valor > 0), podio = con.slice(0, 3), max = podio[0]?.valor || 1, mia = d.filas.find(f => f.soy_yo), semana = p === 'semana'
  if (!con.length) return <Vacio pose="salto" titulo="Está todo por empezar"><p>Nadie sumó todavía en este período. Con tu primera actividad arrancan todos.</p><A className="b" href="/cargar">Cargar actividad</A></Vacio>
  return <>
    <div className="podio-real">{[1, 0, 2].map(i => podio[i] && <A key={podio[i].id} href={podio[i].soy_yo ? '/yo' : '/persona/' + podio[i].id} className={'p' + i} style={{ '--h': podio[i].valor / max } as any}>
      {i ? <Cuadro pose={podio[i].pose} de={podio[i]} /> : <Figura pose={podio[i].pose} de={podio[i]} />}<span><b>{podio[i].puesto}</b><strong>{podio[i].alias}</strong><em>{fmt(podio[i].valor)}</em><Movio f={podio[i]} semana={semana} /></span></A>)}</div>
    {mia && <MiPuesto mia={mia} con={con} m={m} liga={liga} semana={semana} total={d.total} />}
    <ol className="lista puestos">{d.filas.filter(f => f.valor > 0 ? f.puesto > 3 || con.indexOf(f) > 2 || f.soy_yo : f.soy_yo).map(f => <li key={f.id} className={f.soy_yo ? 'yo' : ''}><A href={f.soy_yo ? '/yo' : '/persona/' + f.id}><span className="puesto"><b>{f.valor ? f.puesto : ''}</b><Movio f={f} semana={semana} /></span><Avatar de={f} /><span><b>{f.alias}{f.soy_yo && ' (vos)'}</b><small>{f.nivel}</small></span><em>{fmt(f.valor)} <small>{unidad(m, liga)}</small></em></A></li>)}</ol>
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
function MiPuesto({ mia, con, m, semana, total, liga }: { mia: Fila; con: Fila[]; m: M; liga?: boolean; semana: boolean; total: number }) {
  const { datos: i } = useDatos<DatosInicio>('inicio'), { datos: cat } = useDatos<Catalogo>('catalogo')
  if (!mia.valor) return <div className="mi-puesto"><p>Todavía no sumaste en este período. Con una caminata ya entrás.</p><A href="/cargar" className="b">Cargar actividad<ArrowRight /></A></div>
  const arriba = [...con].reverse().find(f => f.puesto < mia.puesto), subio = mia.antes ? mia.antes - mia.puesto : 0
  const dif = arriba ? arriba.valor - mia.valor : 0, idea = arriba && m === 'kcal' && UN === 'kcal' && semana && i && cat ? alcanza(dif + 1, i, cat) : null
  return <div className="mi-puesto"><p>{arriba ? <>Vas <b>{mia.puesto}º</b>, a {fmt(dif)} {unidad(m, liga)} de {arriba.alias}.</> : <>Vas <b>primero</b>. {plural(total, 'persona participa', 'personas participan')}.</>}{subio > 0 && ` Subiste ${plural(subio, 'puesto', 'puestos')} ${semana ? 'desde ayer' : 'en siete días'}.`}</p>
    {idea && <A href={'/cargar?d=' + idea.deporte} className="b">Con {idea.minutos} minutos de {idea.nombre.toLowerCase()}, pasás adelante<ArrowRight /></A>}</div>
}
/** La más corta de tus actividades habituales que alcanza para sumar esas calorías hoy; si no hay, una caminata común. */
function alcanza(faltan: number, i: DatosInicio, cat: Catalogo) {
  const de = (id: string) => cat.deportes.find(x => x.id === id)
  const mias = i.habituales.filter(h => { const d = de(h.deporte); return d && kcalDe(metDe(d, h.esfuerzo, h.dato, h.minutos), h.minutos) >= faltan }).sort((a, b) => a.minutos - b.minutos)[0]
  if (mias) return { deporte: mias.deporte, minutos: mias.minutos, nombre: de(mias.deporte)!.nombre }
  const met = opcionesDe(de('caminar')!).find(o => o.defecto)!.met, minutos = Math.max(10, Math.ceil(faltan / kcalDe(met, 60) * 12) * 5)
  return minutos <= 120 ? { deporte: 'caminar', minutos, nombre: 'caminata' } : null
}
