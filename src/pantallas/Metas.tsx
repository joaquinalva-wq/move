import { useEffect, useState } from 'react'
import { ArrowRight, Check, Minus, Plus } from 'lucide-react'
import { hacer, rpc, useDatos } from '../datos'
import { avisar, Boton, Elegir, Esperando, Estrellas, Fallo, fecha, Hoja, horas, hoyLocal, Llave, PERIODOS, plural, sumarDias, type Periodo } from '../comunes'
import { Figura } from '../Figura'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { PorWhatsapp, TOPE, useRecomendar } from '../recomendar'

export interface TMeta { id: string; periodo: Periodo; inicio: string; fin: string; tipo: 'dias' | 'minutos'; objetivo: number; estrellas: number; cumplida: boolean; progreso: number }
interface Datos { hoy: string; metas: TMeta[]; fijas: Partial<Record<Periodo, { tipo: 'dias' | 'minutos'; objetivo: number }>>; estrellas: number }
const frase = (m: Pick<TMeta, 'tipo' | 'objetivo'>) => m.tipo === 'dias' ? plural(m.objetivo, 'día activo', 'días activos') : horas(m.objetivo)
/** El día y el mes, y el año solo si no es el de hoy. */
const diaDe = (iso: string) => fecha(iso, { day: 'numeric', month: 'long', ...iso.slice(0, 4) === hoyLocal().slice(0, 4) ? {} : { year: 'numeric' } })
const rotulo = (m: TMeta) => m.periodo === 'mes' && m.inicio.endsWith('-01') ? fecha(m.inicio, { month: 'long' }) : m.periodo === 'anio' && m.inicio.endsWith('-01-01') ? m.inicio.slice(0, 4) : `${PERIODOS[m.periodo]} del ${diaDe(m.inicio)}`
/** El último día de un mes o un año que arranca en esa fecha, igual que en la base: del 31 de enero, el mes termina el 27 de febrero. */
const finDe = (p: 'mes' | 'anio', i: string) => {
  const [a, m, d] = i.split('-').map(Number), t = a * 12 + m - 1 + (p === 'mes' ? 1 : 12), y = Math.floor(t / 12), n = t % 12
  return sumarDias(new Date(Date.UTC(y, n, Math.min(d, new Date(Date.UTC(y, n + 1, 0)).getUTCDate()))).toISOString().slice(0, 10), -1)
}

export const Meta = ({ m }: { m: TMeta }) => {
  const k = Math.min(1, m.progreso / m.objetivo), puntos = m.tipo === 'dias' && m.objetivo <= 31
  return <article className={'meta' + (m.cumplida ? ' cumplida' : '')}>
    <header><h3>{PERIODOS[m.periodo]}: {frase(m)}</h3><Estrellas n={m.cumplida ? m.estrellas : 0} de={m.estrellas} /></header>
    {puntos ? <div className="marcas" role="img" aria-label={`${m.progreso} de ${m.objetivo}`}>{Array.from({ length: m.objetivo }, (_, i) => <i key={i} className={i < m.progreso ? 'si' : ''} />)}</div>
      : <div className="tira" role="img" aria-label={`${Math.round(k * 100)} por ciento`}><i style={{ '--v': k } as any} /></div>}
    <p>{m.cumplida ? <><Check />Cumplida: {plural(m.estrellas, 'estrella', 'estrellas')}</> : <>{m.inicio > hoyLocal() ? `Arranca el ${diaDe(m.inicio)}` : `${m.tipo === 'dias' ? `Vas ${m.progreso}` : `Vas ${horas(m.progreso)}`}, hasta el ${diaDe(m.fin)}`}. Vale {plural(m.estrellas, 'estrella', 'estrellas')}.</>}</p>
  </article>
}

const ORDEN: Periodo[] = ['semana', 'mes', 'anio'], LA = { semana: 'la de la semana', mes: 'la del mes', anio: 'la del año' }
const porPeriodo = (a: TMeta, b: TMeta) => ORDEN.indexOf(a.periodo) - ORDEN.indexOf(b.periodo) || a.inicio.localeCompare(b.inicio)
const LARGO = { semana: 7, mes: 30, anio: 365 }, POR = { semana: 1, mes: 30 / 7, anio: 52 }
export default function Metas() {
  const { datos: d, error, recargar } = useDatos<Datos>('mis_metas'), nueve = (useYo().base ?? 0) >= 9
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const ahora = d.metas.filter(m => m.fin >= d.hoy).sort(porPeriodo), antes = d.metas.filter(m => m.fin < d.hoy)
  return <div className="ancho-app metas">
    <header className="metas-tapa"><div><h1>Metas</h1><p>{d.estrellas ? <><b>{plural(d.estrellas, 'estrella', 'estrellas')}</b> ganadas hasta hoy.</> : 'Cuanto más te exigís, más estrellas. Si no llegás, no perdés nada.'}</p></div><Figura pose="trepar" /></header>
    <div className="dos">
      <Nueva d={d} />
      <section><h2>En marcha</h2>{ahora.length ? ahora.map(m => <Meta key={m.id} m={m} />) : <p>Todavía no hay ninguna. Tres días por semana es un gran comienzo.</p>}
        <SumarGente />
        {nueve && <A href="/programa" className="b b-suave">Plan de 4 semanas<ArrowRight /></A>}
        {antes.length > 0 && <><h2>Anteriores</h2><ul className="lista viejas">{antes.slice(0, 20).map(m => <li key={m.id}><span><b>{rotulo(m)}</b><small>{frase(m)}: llegaste a {m.tipo === 'dias' ? m.progreso : horas(m.progreso)}</small></span>{m.cumplida ? <Estrellas n={m.estrellas} de={m.estrellas} /> : <small>No esta vez</small>}</li>)}</ul></>}
      </section>
    </div>
  </div>
}
/** La meta que no depende de la semana: contarle a alguien que MOVE existe. */
function SumarGente() {
  const r = useRecomendar()
  if (!r.doce) return null
  const lista = r.estrellas >= 5
  return <article className={'meta sumar-gente' + (lista ? ' cumplida' : '')}><header><h3><A href="/recomendar">Sumá gente a MOVE</A></h3><Estrellas n={r.estrellas} /></header>
    <div className="marcas" role="img" aria-label={`${r.estrellas} de 5`}>{Array.from({ length: 1 + TOPE }, (_, i) => <i key={i} className={i < r.estrellas ? 'si' : ''} />)}</div>
    <p>{lista ? <><Check />Cumplida: cinco estrellas</> : r.conto ? `Una estrella más por cada persona que crea su usuario con tu enlace. Van ${r.trajo}.` : 'Una estrella por contarlo y otra por cada persona que entra con tu enlace, hasta cinco.'}</p>{!lista && <PorWhatsapp clase="b-suave" />}</article>
}
function Nueva({ d }: { d: Datos }) {
  // Desde la 0014 el mes y el año arrancan el día en que cada uno se los pone.
  const propias = (useYo().base ?? 0) >= 14, [pisa, setPisa] = useState<TMeta[]>()
  const arranque = (q: Periodo) => d.metas.reduce((i, m) => m.periodo === q && m.cumplida && m.fin >= i ? sumarDias(m.fin, 1) : i, d.hoy)
  const [per, setPer] = useState<Periodo | 'todas'>('todas'), base: Periodo = per === 'todas' ? 'semana' : per
  const [tipo, setTipo] = useState<'dias' | 'minutos'>('dias'), [obj, setObj] = useState(3), [rep, setRep] = useState(true), [sim, setSim] = useState<{ estrellas: number }>()
  const min = tipo === 'dias' ? { semana: 1, mes: 4, anio: 52 }[base] : { semana: 30, mes: 120, anio: 1800 }[base], max = tipo === 'dias' ? (propias && base === 'mes' && finDe('mes', arranque('mes')) < sumarDias(arranque('mes'), 29) ? 28 : LARGO[base]) : { semana: 600, mes: 2600, anio: 31200 }[base], salto = tipo === 'dias' ? (base === 'anio' ? 5 : 1) : { semana: 15, mes: 60, anio: 600 }[base]
  useEffect(() => { const f = d.fijas[base]; if (f && per !== 'todas') { setTipo(f.tipo); setObj(f.objetivo) } else setObj(tipo === 'dias' ? { semana: 3, mes: 12, anio: 150 }[base] : { semana: 150, mes: 600, anio: 7800 }[base]) }, [per])
  useEffect(() => { let vivo = true; rpc('simular_meta', { p_periodo: base, p_inicio: propias ? arranque(base) : d.hoy, p_tipo: tipo, p_objetivo: obj }).then(x => vivo && setSim(x), () => { /* la vista previa es opcional; al guardar se avisa */ }); return () => { vivo = false } }, [base, tipo, obj])
  const cambiarTipo = (t: 'dias' | 'minutos') => { setTipo(t); setObj(t === 'dias' ? { semana: 3, mes: 12, anio: 150 }[base] : { semana: 150, mes: 600, anio: 7800 }[base]) }
  const poner = (n: number) => setObj(Math.max(min, Math.min(max, n)))
  const elegidas: Periodo[] = per === 'todas' ? ORDEN : [per]
  // Volver a poner la del mes o la del año la empieza de cero: si ya venía avanzada, se pregunta antes.
  const comprometerse = async () => {
    const m = propias ? d.metas.filter(m => m.periodo !== 'semana' && elegidas.includes(m.periodo) && m.inicio < d.hoy && m.fin >= d.hoy && !m.cumplida && m.progreso > 0).sort(porPeriodo) : []
    if (m.length) setPisa(m); else await guardar(elegidas)
  }
  const guardar = async (para: Periodo[]) => {
    const proximas: string[] = []
    for (const q of para) {
      const o = Math.min(per === 'todas' ? Math.round(obj * POR[q]) : obj, tipo === 'dias' ? (q === 'mes' ? 28 : LARGO[q]) : 1e6), arg = { p_periodo: q, p_tipo: tipo, p_objetivo: o, p_repetir: rep }
      try {
        const r = await rpc<Datos>('fijar_meta', { ...arg, p_inicio: d.hoy }), i = r.metas.filter(m => m.periodo === q)[0]?.inicio
        if (propias && i > d.hoy) proximas.push(`${LA[q]} el ${diaDe(i)}`)
      } catch (e) {
        // Pasada la mitad (o ya cumplida), vale desde el próximo período.
        if (!(per === 'todas' ? /mitad|cumpli|suficientes/ : /mitad|cumpliste|suficientes/).test((e as Error).message)) throw e
        const i = propias && q !== 'semana' ? sumarDias(d.hoy, 1) : proximo(q, d.hoy)
        await rpc('fijar_meta', { ...arg, p_inicio: i }); proximas.push(propias ? (q === 'semana' ? 'la de la semana, el lunes que viene' : `${LA[q]}, mañana`) : { semana: 'la semana que viene', mes: 'el mes que viene', anio: 'el año que viene' }[q])
      }
    }
    await hacer('mis_metas')
    setPisa(undefined)
    avisar(proximas.length ? propias ? `Meta puesta. Arranca ${proximas.join(' y ')}.` : `Guardado. Arranca ${proximas.join(' y ')}, porque a este ya no le quedan días suficientes o está cumplido.` : 'Meta puesta. A moverse.')
  }
  return <section className="nueva-meta"><h2>Poner una meta</h2>
    <Elegir etiqueta="Período de la meta" valor={per} cambiar={setPer} opciones={[{ id: 'todas', nombre: 'Todas' }, { id: 'semana', nombre: 'Semana' }, { id: 'mes', nombre: 'Mes' }, { id: 'anio', nombre: 'Año' }]} />
    {per === 'todas' && <p className="nota">El mismo ritmo semanal para la semana, el mes y el año.{propias && ` La semana va de lunes a domingo; el mes y el año ${arranque('mes') === d.hoy && arranque('anio') === d.hoy ? 'arrancan hoy' : 'arrancan hoy o cuando termine la que ya cumpliste'}.`}</p>}
    {propias && per === 'semana' && <p className="nota">De lunes a domingo, como el ranking.</p>}
    {propias && (per === 'mes' || per === 'anio') && <p className="nota">{arranque(per) === d.hoy ? <>Arranca hoy y termina el <b>{diaDe(finDe(per, d.hoy))}</b>.</> : <>La que tenés ya la cumpliste. Esta arranca cuando termina, el <b>{diaDe(arranque(per))}</b>.</>}</p>}
    <Elegir etiqueta="Qué medir" clase="chicos" valor={tipo} cambiar={cambiarTipo} opciones={[{ id: 'dias', nombre: 'Días que me muevo' }, { id: 'minutos', nombre: 'Minutos' }]} />
    <div className="minutos"><button className="redondo" aria-label="Menos" onClick={() => poner(obj - salto)}><Minus /></button><label><output>{tipo === 'dias' ? obj : horas(obj)}</output><span>{tipo === 'dias' ? 'días' : ''} por {{ semana: 'semana', mes: 'mes', anio: 'año' }[base]}</span></label><button className="redondo" aria-label="Más" onClick={() => poner(obj + salto)}><Plus /></button></div>
    <label className="deslizar"><span className="solo-lector">Objetivo</span><input type="range" min={min} max={max} step={tipo === 'dias' ? 1 : salto} value={obj} style={{ '--p': (obj - min) / (max - min) } as any} onChange={e => poner(+e.target.value)} /></label>
    <div className="vale"><Estrellas n={sim?.estrellas ?? 0} /><p>{sim ? <><b>{plural(sim.estrellas, 'estrella', 'estrellas')}</b> cada {{ semana: 'semana', mes: 'mes', anio: 'año' }[base]} que la cumplas</> : ' '}</p></div>
    <Llave valor={rep} cambiar={setRep} ayuda={propias ? 'Cuando termina una, arranca la siguiente.' : 'Se renueva sola en cada período.'}>Repetir siempre</Llave>
    <Boton className="b-grande" hacer={comprometerse}>Comprometerme</Boton>
    {pisa && <Hoja titulo="¿Empezar de nuevo hoy?" alCerrar={() => setPisa(undefined)}>
      <p>Ya tenés en marcha {pisa.map(m => `${LA[m.periodo]} (vas ${m.tipo === 'dias' ? plural(m.progreso, 'día', 'días') : horas(m.progreso)} desde el ${diaDe(m.inicio)})`).join(' y ')}. Si empezás de nuevo, ese avance deja de contar para la meta. Tus actividades y calorías no se tocan.</p>
      <Boton className="b-grande" hacer={() => guardar(elegidas)}>Empezar de nuevo hoy</Boton>
      <Boton tipo="suave" hacer={async () => { const otras = elegidas.filter(q => !pisa.some(m => m.periodo === q)); if (otras.length) await guardar(otras); else setPisa(undefined) }}>{per === 'todas' ? `Dejar ${pisa.length > 1 ? 'esas' : 'esa'} y poner el resto` : 'Dejar la que tengo'}</Boton>
    </Hoja>}
  </section>
}
function proximo(p: Periodo, hoy: string) {
  if (p === 'semana') return sumarDias(hoy, 7)
  const [a, m] = hoy.split('-').map(Number)
  return p === 'anio' ? `${a + 1}-01-01` : m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`
}
