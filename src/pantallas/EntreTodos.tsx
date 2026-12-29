import { useState, type ReactNode } from 'react'
import { ArrowRight, MessageCircle, Shuffle } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { avisar, Avatar, Boton, Desplegable, Elegir, Esperando, Fallo, fecha, fmt, Gigante, Hoja, horas, plural, UN } from '../comunes'
import { Cuadro, Icono } from '../Figura'
import { Columnas } from '../graficos'
import { DOSIS, FUENTES } from '../salud'
import type { Ficha } from '../comunidad'

export type Modo = 'competencia' | 'equipo' | 'equipos'
export const MODOS: { id: Modo; nombre: string; ayuda: string }[] = [
  { id: 'competencia', nombre: 'Competencia', ayuda: 'Cada persona por su cuenta, con un ranking que se mueve todos los días.' },
  { id: 'equipo', nombre: 'Equipo', ayuda: 'Todo lo que hace cada uno se suma. Sin puestos: ven el total, el promedio y lo que lograron juntos.' },
  { id: 'equipos', nombre: 'Equipos que compiten', ayuda: 'De dos a cuatro equipos dentro del grupo, comparados por el promedio de cada persona.' },
]
export const nombreModo = (m?: Modo) => m === 'equipo' ? 'modo equipo' : m === 'equipos' ? 'equipos que compiten' : 'modo competencia'

export interface Suma { activas: number; actividades: number; minutos: number; kcal: number; dias: number; oms: number }
export interface Bando { id: string; nombre: string; orden: number; personas: number; promedio: number; kcal: number; minutos: number; dias: number; activas: number; puesto: number; mio: boolean }
export type Integrante = Ficha & { soy_yo: boolean; equipo: string | null; dias: number; /** Desde la 0016. */ cargo?: 'creo' | 'ayuda' | null }
export interface Conjunto {
  periodo: string; personas: number; ahora: Suma; antes: Suma | null; ritmo: number | null
  metas: { puestas: number; cumplidas: number; personas: number }; juntos: number; aplausos: number; semanas: { inicio: string; minutos: number }[]
  modo?: Modo; integrantes?: Integrante[]; equipos?: Bando[] | null
}
/** Todo lo de los modos llega con la actualización 0010 de la base. */
export const useModos = () => (useYo().base ?? 0) >= 10
export const useConjunto = (grupo: string | null, periodo = 'semana', si = true) => { const hay = useModos() && si; return useDatos<Conjunto>(hay ? 'entre_todos' : null, { p_grupo: grupo, p_periodo: periodo }) }

const PASADO: Record<string, string> = { semana: 'la semana pasada', mes: 'el mes pasado', anio: 'el año pasado' }
const POSES = ['correr', 'baile', 'bici', 'patada', 'salto', 'raqueta', 'caminar']
/** En un grupo el promedio reparte entre todos; en la comunidad, entre quienes se movieron en el período. */
const entre = (d: Conjunto) => Math.max(1, d.integrantes ? d.personas : d.ahora.activas)
const uno = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 })

/** Lo que un grupo, o la comunidad entera, suma junta. `children` va después de los totales. */
export function EntreTodos({ grupo, children }: { grupo: string | null; children?: ReactNode }) {
  const [p, setP] = useState('semana'), { datos: d, error, recargar } = useConjunto(grupo, p)
  return <div className="entre-todos">
    <div className="filtros"><Elegir etiqueta="Período" valor={p} cambiar={setP} opciones={[{ id: 'semana', nombre: 'Semana' }, { id: 'mes', nombre: 'Mes' }, { id: 'anio', nombre: 'Año' }, { id: 'siempre', nombre: 'Siempre' }]} /></div>
    {!d ? error ? <Fallo error={error} recargar={recargar} /> : <Esperando texto="Sumando…" /> : <>
      {d.equipos && grupo && <Marcador d={d} grupo={grupo} />}
      <Total d={d} p={p} />
      {children}
      <Semanas s={d.semanas} />
      {d.integrantes && d.personas > 1 && <Gente l={d.integrantes} equipos={d.equipos} />}
      <div className="desplegables"><Logros d={d} p={p} /><Ritmo d={d} /><ConOtros /></div>
    </>}
  </div>
}

function Total({ d, p }: { d: Conjunto; p: string }) {
  const { ahora: a, antes: b } = d, n = entre(d), figs = d.integrantes?.slice(0, 7), dif = b && b.activas > 0 && PASADO[p] ? a.kcal - b.kcal : null
  return <section className="total">
    <h2>{d.integrantes ? d.equipos ? 'Lo que suman todos los equipos' : 'Lo que suman juntos' : 'Lo que suma la comunidad'}</h2>
    <Gigante valor={a.kcal} max={200} />
    <p className="total-media"><b>{fmt(a.kcal / n)} {UN}</b> en promedio por persona</p>
    <dl><div><dt>en movimiento</dt><dd>{a.minutos < 600 ? horas(a.minutos) : fmt(a.minutos / 60) + ' h'}</dd><dd className="media">{horas(Math.round(a.minutos / n))} por persona</dd></div>
      <div><dt>{a.dias === 1 ? 'día activo' : 'días activos, sumados'}</dt><dd>{fmt(a.dias)}</dd><dd className="media">{uno(a.dias / n)} por persona</dd></div>
      <div><dt>{a.actividades === 1 ? 'actividad' : 'actividades'}</dt><dd>{fmt(a.actividades)}</dd><dd className="media">{uno(a.actividades / n)} por persona</dd></div></dl>
    <div className="peloton" aria-hidden="true">{figs ? figs.map((x, i) => <Cuadro key={x.id} pose={i % 2 ? x.pose : 'correr'} de={x} sobre="negro" />) : POSES.map((x, i) => <Cuadro key={x} pose={x} de={{ cuerpo: ['a', 'b', 'c'][i % 3], pelo: i % 3 + 1 }} ropa={i % 2 ? 'blanca' : 'naranja'} />)}</div>
    <p className="total-pie">{a.activas === 0 ? 'Todavía no hay actividades en este período. La primera la puede cargar cualquiera.'
      : dif === null ? `${a.activas === 1 ? 'Se movió 1 persona' : `Se movieron ${fmt(a.activas)} personas`} de ${fmt(d.personas)}.`
      : dif > 0 ? `Llevan ${fmt(dif)} ${UN} más que ${PASADO[p]} a esta misma altura.` : `A esta misma altura, ${PASADO[p]} llevaban ${fmt(b!.kcal)} ${UN}.`}</p>
    <p className="total-pie nota">{d.integrantes ? 'El promedio reparte entre todos los integrantes.' : `Son ${fmt(d.personas)} personas en el ranking general. El promedio es de quienes se movieron en el período.`} Las calorías se cuentan con 70 kg para todos.</p>
  </section>
}

/** Los equipos se comparan por promedio: uno con más gente no corre con ventaja. */
function Marcador({ d, grupo }: { d: Conjunto; grupo: string }) {
  const l = d.equipos!, max = Math.max(1, ...l.map(e => e.promedio)), hay = l.some(e => e.promedio > 0), mio = l.find(e => e.mio), [abre, setAbre] = useState(false), [va, setVa] = useState(mio?.id ?? '')
  const de = (e: Bando) => d.integrantes!.filter(x => x.equipo === e.id)
  return <section className="marcador-equipos"><div className="titulo"><h2>{hay ? 'Cómo van los equipos' : 'Los equipos, en la largada'}</h2><Boton tipo="suave" onClick={() => { setVa(mio?.id ?? ''); setAbre(true) }}><Shuffle />Cambiar de equipo</Boton></div>
    <ol className="carrera">{l.map(e => { const g = de(e); return <li key={e.id} className={e.mio ? 'yo' : ''}><b className="puesto">{hay ? e.puesto : ''}</b><div><h3>{e.nombre}{e.mio && ' (tu equipo)'}</h3>
      <div className="pista"><i style={{ '--v': e.promedio / max } as any} /><span className="corredores" aria-hidden="true" style={{ '--v': e.promedio / max } as any}>{g.slice(0, 4).map(x => <Icono key={x.id} pose={x.pose} />)}</span></div>
      <small>{g.length ? g.slice(0, 6).map(x => x.soy_yo ? 'vos' : x.alias).join(', ') + (g.length > 6 ? ` y ${g.length - 6} más` : '') : 'Todavía sin gente'}. En total, {fmt(e.kcal)} {UN}.</small></div><em>{fmt(e.promedio)}<small> {UN} por persona</small></em></li> })}</ol>
    <p className="nota">Se compara el promedio por persona, así un equipo con más gente no tiene ventaja. No hay premio por salir primero: es para darse un empujón.</p>
    {abre && <Hoja titulo="Elegí tu equipo" alCerrar={() => setAbre(false)}><Elegir clase="como-fue" etiqueta="Equipo" valor={va} cambiar={setVa} opciones={[...l].sort((a, b) => a.orden - b.orden).map(e => ({ id: e.id, nombre: e.nombre, ayuda: plural(e.personas, 'persona', 'personas') }))} />
      <p>Lo que ya sumaste en el período se va con vos.</p>
      <Boton className="b-grande" falta={!va ? 'Elegí un equipo.' : va === mio?.id && 'Ya estás en ese equipo.'} hacer={async () => { await hacer('elegir_equipo', { p_grupo: grupo, p_usuario: d.integrantes!.find(x => x.soy_yo)!.id, p_equipo: va }); setAbre(false); avisar(`Ya estás en ${l.find(e => e.id === va)!.nombre}`) }}>Pasarme a este equipo</Boton></Hoja>}
  </section>
}

function Logros({ d, p }: { d: Conjunto; p: string }) {
  const semana = p === 'semana'
  return <Desplegable id="logros" clase="logros-juntos" titulo="Objetivos cumplidos" dato={plural(d.metas.cumplidas, 'meta', 'metas')}>
    <p>Salir primero no tiene premio. Las estrellas y las insignias se ganan cumpliendo objetivos: los que se pone cada persona y los que logran entre varias.</p>
    <dl className="numeros"><div><dt>{d.metas.cumplidas === 1 ? 'meta personal cumplida' : 'metas personales cumplidas'}</dt><dd>{fmt(d.metas.cumplidas)}</dd></div>
      <div><dt>{semana ? d.ahora.oms === 1 ? 'persona llegó a 150 minutos' : 'personas llegaron a 150 minutos' : 'semanas de 150 minutos, sumando a todos'}</dt><dd>{fmt(d.ahora.oms)}</dd></div>
      <div><dt>{d.juntos === 1 ? 'actividad hecha con otro' : 'actividades hechas con otros'}</dt><dd>{fmt(d.juntos)}</dd></div>
      <div><dt>{'me gusta'}</dt><dd>{fmt(d.aplausos)}</dd></div></dl>
    <p className="nota">150 minutos moderados por semana es lo mínimo que recomienda la <Fuente f="oms">OMS</Fuente> para adultos. Un minuto fuerte vale por dos.</p>
  </Desplegable>
}

/** El promedio del conjunto en la escala de los estudios. Asociación en poblaciones, nunca una promesa personal. */
function Ritmo({ d }: { d: Conjunto }) {
  const r = d.ritmo ?? 0, dosis = [...DOSIS].reverse().find(x => x.minutos <= r)!, sigue = DOSIS.find(x => x.minutos > r), v = Math.min(1, r / 300)
  if (!r) return <Desplegable id="ritmo" titulo="Lo que les deja en salud" dato="Desde la primera semana completa"><p>Cuando pase la primera semana completa van a ver acá los minutos promedio por persona y qué encontraron los estudios sobre ese ritmo.</p></Desplegable>
  return <Desplegable id="ritmo" clase="ritmo" titulo="Lo que les deja en salud" dato={`${fmt(r)} minutos por persona`}>
    <p className="juntos-numero"><b>{fmt(r)}</b> minutos por persona y por semana, en promedio</p>
    <div className="juntos-pista" role="img" aria-label={`${fmt(r)} minutos, en una escala de 0 a 300`}><i style={{ '--v': v } as any} /><span style={{ '--v': v } as any}><Cuadro pose="correr" /></span></div>
    <ol className="ritmo-marcas" aria-hidden="true">{DOSIS.slice(1).map(x => <li key={x.minutos} className={r >= x.minutos ? 'si' : ''} style={{ left: `${x.minutos / 3}%` }}>{x.minutos}</li>)}</ol>
    {dosis.minutos > 0 ? <p>En los estudios, las personas que hacían unos {dosis.minutos} minutos por semana tuvieron un <b>{dosis.total} % menos de mortalidad</b> por cualquier causa que las que no hacían actividad.</p>
      : <p>En los estudios, el beneficio ya se nota con {DOSIS[1].minutos} minutos por semana: un <b>{DOSIS[1].total} % menos de mortalidad</b> por cualquier causa que sin hacer actividad.</p>}
    {sigue && <p>Con {fmt(sigue.minutos - r)} minutos más por persona, el promedio llega a {sigue.minutos}.</p>}
    <p className="nota">Promedio de las últimas cuatro semanas completas, en minutos moderados. Es del conjunto, no de cada persona, y una asociación en poblaciones, no una promesa. Sale de {FUENTES.garcia.muestra}: <Fuente f="garcia" /></p>
    <A href="/salud" className="b b-suave">Más sobre salud<ArrowRight /></A>
  </Desplegable>
}

function Semanas({ s }: { s: Conjunto['semanas'] }) {
  const desde = s.findIndex(x => x.minutos > 0), l = desde < 0 ? [] : s.slice(desde)
  if (l.length < 2) return null
  const corta = (x: string) => fecha(x, { day: 'numeric', month: 'numeric' })
  return <section className="total-semanas"><h2>Semana a semana</h2><Columnas un="minutos" l={l.map((x, i) => ({ id: x.inicio, valor: x.minutos, titulo: i === l.length - 1 ? 'Esta semana' : `Semana del ${corta(x.inicio)}`, nota: x.minutos >= 60 ? horas(x.minutos) : undefined, eje: i === l.length - 1 ? 'Esta' : corta(x.inicio) }))} />
    <p className="nota">Tiempo en movimiento, sumado entre todos. La última semana todavía está en curso.</p></section>
}

/** En orden alfabético y sin puestos: acá se viene a dar ánimo. */
function Gente({ l, equipos }: { l: Integrante[]; equipos?: Bando[] | null }) {
  const [todos, setTodos] = useState(false)
  return <section><h2>Quiénes son</h2><ul className="lista">{l.slice(0, todos ? undefined : 8).map(x => <li key={x.id}><A className="lista-persona" href={x.soy_yo ? '/yo' : '/persona/' + x.id}><Avatar de={x} /><span><b>{x.soy_yo ? 'Vos' : x.alias}</b><small>{[equipos?.find(e => e.id === x.equipo)?.nombre, x.dias ? plural(x.dias, 'día activo', 'días activos') : 'Un mensaje puede ser el empujón'].filter(Boolean).join(', ')}</small></span></A>
    {!x.soy_yo && <A href={'/mensajes/' + x.id} className="b b-suave" aria-label={`Alentar a ${x.alias}`}><MessageCircle />Alentar</A>}</li>)}</ul>
    {!todos && l.length > 8 && <Boton tipo="suave" onClick={() => setTodos(true)}>Ver a las {l.length} personas</Boton>}</section>
}

const Fuente = ({ f, children }: { f: keyof typeof FUENTES; children?: ReactNode }) => <a href={FUENTES[f].url} target="_blank" rel="noreferrer">{children ?? FUENTES[f].cita}</a>
export function ConOtros() {
  return <Desplegable id="con-otros" clase="con-otros" titulo="Por qué conviene con otros" dato="Tres estudios">
    <ul><li><h3>El entusiasmo se contagia</h3><p>Entre 1,1 millones de personas que corren, por cada kilómetro de más que hacían sus amigos, cada una corría en promedio 300 metros más ese mismo día.</p><Fuente f="aral" /></li>
      <li><h3>Competir y colaborar funcionan</h3><p>En un ensayo de seis meses con 602 adultos con sobrepeso u obesidad, quienes jugaron con otros caminaron más pasos por día que quienes solo tenían su meta: 920 compitiendo, 689 con el apoyo de alguien cercano y 637 colaborando. Al terminar el juego, la diferencia se achicó.</p><Fuente f="stepup" /></li>
      <li><h3>En grupo se sostiene</h3><p>En 42 estudios de grupos de caminata, con 1.843 personas, los participantes terminaron con la presión y el pulso en reposo más bajos y con menos síntomas de depresión que al empezar, con buena constancia y sin efectos adversos de importancia.</p><Fuente f="caminata" /></li></ul>
    <p className="nota">Son promedios de muchas personas: cuentan lo que suele pasar, no lo que le va a pasar a cada una.</p></Desplegable>
}
/** Franja corta para arriba del ranking: también somos una comunidad. */
export function FranjaComunidad({ ver }: { ver: () => void }) {
  const { datos: d } = useConjunto(null, 'semana')
  if (!d || !d.ahora.activas) return null
  return <button className="franja-comunidad" onClick={ver}><span><b>{fmt(d.ahora.kcal)} {UN}</b> entre todos esta semana. {d.ahora.activas === 1 ? 'Se movió 1 persona' : <>Se movieron {fmt(d.ahora.activas)} personas, {fmt(d.ahora.kcal / d.ahora.activas)} {UN} cada una en promedio</>}.</span><ArrowRight /></button>
}
