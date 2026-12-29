import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, CalendarCheck, Minus, Plus, Search, Watch } from 'lucide-react'
import { useDatos } from '../datos'
import { cargar } from '../pendientes'
import { A, ir, useRuta } from '../ruta'
import { avisar, Boton, cuando, Elegir, Esperando, Fallo, fecha, fmt, guardado, sumarDias, UN, hoyLocal } from '../comunes'
import { Figura, Icono, poseDe } from '../Figura'
import { useYo } from '../Adentro'
import { animo, kcalDe } from '../reglas'
import { claveDe, datoDe, leerReloj, type Traida } from '../reloj'
import { celebrar } from './Celebracion'
import { Intensidad, useIntensidad } from './Intensidad'
import { buscarDeportes } from '../buscar'
import type { Catalogo, DatosInicio } from './Inicio'

export default function Cargar() {
  const { datos: cat, error, recargar } = useDatos<Catalogo>('catalogo'), yo = useYo(), primera = yo.xp === 0, { consulta } = useRuta(), id = consulta.get('d'), [reloj, setReloj] = useState<DelReloj | null>(null)
  if (!cat) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const elegido = cat.deportes.find(d => d.id === id), f = consulta.get('f') ?? '', hoy = hoyLocal()
  const plan = consulta.get('del') && f <= hoy && f >= sumarDias(hoy, -cat.reglas.dias_atras) ? { id: consulta.get('del')!, minutos: Math.max(1, Math.min(600, Math.trunc(Number(consulta.get('m'))) || 45)), fecha: f } : null
  return <div className={'cargar' + (elegido ? ' con' : '')}>
    <section className="elegir-deporte">
      <h1>¿Qué hiciste?</h1>
      {primera && <p className="cargar-primera">Empezá por algo que ya hayas hecho hoy o ayer. Una caminata de 15 minutos cuenta.</p>}
      <TraerDelReloj cat={cat} traida={reloj} alTraer={r => { setReloj(r); ir('/cargar' + (r.deporte ? '?d=' + r.deporte : ''), !!id) }} />
      <ElegirDeporte cat={cat} id={id} alElegir={x => ir('/cargar?d=' + x, !!id)} />
    </section>
    {elegido ? <Detalle key={elegido.id + (reloj?.clave ?? '')} d={elegido} cat={cat} reloj={reloj} plan={plan} /> : <aside className="detalle detalle-vacio"><Figura pose="patinar" rastro={4} /><p>Elegí una actividad y te mostramos cuánto suma.</p></aside>}
  </div>
}
type DelReloj = Traida & { clave: string }
/** Trae el archivo que exporta el reloj. Se lee en el teléfono y completa el tiempo, el día y la distancia; la persona revisa y suma. */
function TraerDelReloj({ cat, traida, alTraer }: { cat: Catalogo; traida: DelReloj | null; alTraer: (r: DelReloj) => void }) {
  const [mal, setMal] = useState(''), yo = useYo(), alta = new Date(yo.creado).toLocaleDateString('sv')
  return <div className="del-reloj">
    <label><Watch /><span><b>Traer de tu reloj</b><small>{traida && !traida.deporte ? `${traida.minutos} minutos, ${fecha(traida.fecha, { weekday: 'long', day: 'numeric' })}. ¿Qué actividad fue?` : 'Con el archivo que exporta: FIT, TCX o GPX.'}</small></span>
      <input type="file" onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
        try {
          if (f.size > 30e6) throw new Error('Ese archivo es demasiado grande para ser una actividad.')
          const t = await leerReloj(new Uint8Array(await f.arrayBuffer()))
          if (t.fecha < sumarDias(hoyLocal(), -cat.reglas.dias_atras)) throw new Error(`Esa actividad es del ${fecha(t.fecha, { day: 'numeric', month: 'long' })}. Se puede cargar hasta ${cat.reglas.dias_atras} días para atrás.`)
          if (t.fecha < alta) throw new Error(`Esa actividad es del ${fecha(t.fecha, { day: 'numeric', month: 'long' })}. Lo del reloj cuenta desde que te sumaste, el ${fecha(alta, { day: 'numeric', month: 'long' })}.`)
          setMal(''); alTraer({ ...t, clave: await claveDe(t) })
        } catch (x) { setMal((x as Error).message) }
      }} /></label>
    {mal && <p role="alert" className="mal-texto">{mal}</p>}
    {yo.reloj === false && <p className="nota">¿Usás Garmin? <A href="/garmin">Conectalo y suma solo</A>.</p>}
  </div>
}
/** Buscador y grilla de actividades, con las que la persona usa siempre arriba. */
export function ElegirDeporte({ cat, id, alElegir }: { cat: Catalogo; id?: string | null; alElegir: (id: string) => void }) {
  const [q, setQ] = useState(''), [tipo, setTipo] = useState(''), usados = useMemo<string[]>(() => JSON.parse(guardado.leer('usados') ?? '[]'), [id])
  const hallados = buscarDeportes(cat.deportes, q)
  const tipos = [...new Set(cat.deportes.map(d => d.categoria))]
  const grupos = q.trim() ? [['', hallados] as const] : [
    ...(usados.length && !tipo ? [['Lo tuyo', usados.map(u => cat.deportes.find(d => d.id === u)!).filter(Boolean)] as const] : []),
    // El catálogo ya viene con las que más se hacen primero.
    ...(tipo ? [] : [['Las más elegidas', cat.deportes.filter(d => !usados.includes(d.id)).slice(0, 9)] as const]),
    ...tipos.filter(c => !tipo || c === tipo).map(c => [c, cat.deportes.filter(d => d.categoria === c)] as const)]
  return <>
      <label className="buscar"><Search /><span className="solo-lector">Buscar actividad</span><input type="search" placeholder="Buscar: tenis, running, yoga…" value={q} onChange={e => setQ(e.target.value)} /></label>
      {!q.trim() && <Elegir etiqueta="Tipo de actividad" clase="tipos" valor={tipo} cambiar={setTipo} opciones={[{ id: '', nombre: 'Todas' }, ...tipos.map(c => ({ id: c, nombre: c }))]} />}
      {grupos.map(([c, l]) => <div key={c || 'b'}>{c && <h2>{c}</h2>}<div className="deportes">{l.map(d => <button key={d.id} aria-pressed={d.id === id} onClick={() => alElegir(d.id)}><Icono pose={poseDe(d.id, d.pose)} /><span>{d.nombre}</span></button>)}</div></div>)}
      {!hallados.length && <p>No la tenemos con ese nombre. Elegí la que más se parezca, que las calorías van a dar parecido, o <A href="/ideas">pedila en el buzón</A> y la sumamos.</p>}
  </>
}

function Detalle({ d, cat, reloj, plan }: { d: Catalogo['deportes'][number]; cat: Catalogo; reloj: DelReloj | null; plan: { id: string; minutos: number; fecha: string } | null }) {
  const antes = JSON.parse(guardado.leer('ultima.' + d.id) ?? 'null') as { m: number; e?: string; d?: number | null } | null
  const [min, setMin] = useState(reloj?.minutos ?? plan?.minutos ?? antes?.m ?? 45), [hoy] = useState(hoyLocal), [dia, setDia] = useState(reloj?.fecha ?? plan?.fecha ?? hoy), [otros, setOtros] = useState(dia < sumarDias(hoy, -1)), nueve = (useYo().base ?? 0) >= 9
  const clave = useRef(reloj?.clave ?? crypto.randomUUID()), i = useIntensidad(d, min, reloj ? { dato: datoDe(d, reloj.kmh, reloj.minutos) } : { dato: antes?.d, esfuerzo: antes?.e }), kcal = i.met ? kcalDe(i.met, min || 0) : 0, poner = (m: number) => setMin(Math.max(1, Math.min(600, m)))
  const dias = Array.from({ length: cat.reglas.dias_atras + 1 }, (_, i) => sumarDias(hoy, -i))
  const { datos: mio } = useDatos<DatosInicio>('inicio'), efecto = mio ? queLogra(d, i.met, min, dia, kcal, mio, cat) : []
  return <section className="detalle">
    <div className="detalle-escena"><button className="redondo volver" aria-label="Elegir otra actividad" onClick={() => ir('/cargar', true)}><ArrowLeft /></button><Figura pose={poseDe(d.id, d.pose)} ritmo={animo(i.met ?? 5)} /><h2>{d.nombre}</h2></div>
    <div className="detalle-datos">
      {reloj && <p className="vino-del-reloj"><Watch />Esto dice tu reloj. Revisalo y sumá.</p>}
      {plan && !reloj && <p className="vino-del-reloj"><CalendarCheck />Es lo que decía el plan. Si duró otra cosa, corregilo.</p>}
      <div className="minutos"><button className="redondo" aria-label="5 minutos menos" onClick={() => poner(min - 5)}><Minus /></button>
        <label><input type="number" inputMode="numeric" min={1} max={600} value={min || ''} onChange={e => setMin(Math.min(600, Math.abs(Math.trunc(+e.target.value))))} aria-label="Minutos" /><span>minutos</span></label>
        <button className="redondo" aria-label="5 minutos más" onClick={() => poner(min + 5)}><Plus /></button></div>
      <Elegir etiqueta="Minutos rápidos" clase="chicos" valor={min} cambiar={setMin} opciones={[15, 30, 45, 60, 90].map(m => ({ id: m, nombre: String(m) }))} />
      {d.nota && <p className="nota">{d.nota}</p>}
      <Intensidad d={d} min={min} i={i} />
      <h3>¿Cuándo?</h3>
      {otros ? <Elegir etiqueta="Día" clase="chicos dias" valor={dia} cambiar={setDia} opciones={dias.map(x => ({ id: x, nombre: x === hoy ? 'Hoy' : fecha(x, { weekday: 'short', day: 'numeric' }) }))} />
        : <Elegir etiqueta="Día" clase="chicos" valor={dia} cambiar={v => v === 'mas' ? setOtros(true) : setDia(v)} opciones={[...dias.slice(0, 2).map(x => ({ id: x, nombre: cuando(x, hoy) })), { id: 'mas', nombre: 'Otro día' }]} />}
      {efecto.length > 0 && <ul className="logra" aria-live="polite">{efecto.map(x => <li key={x[0]}><b>{x[0]}</b>{x[1]}</li>)}</ul>}
    </div>
    <div className="detalle-pie"><Boton tipo="xp" className="b-grande" falta={!min ? 'Poné cuántos minutos fueron.' : !i.listo && 'Falta completar el dato de la intensidad.'} hacer={async () => {
      const r = await cargar({ p_deporte: d.id, ...i.pedido, p_minutos: min, p_fecha: dia, p_clave: clave.current, ...(nueve && plan && { p_plan: plan.id }) }, { nombre: d.nombre, minutos: min, kcal })
      if (reloj && r && !r.ganado) { avisar('Esa actividad ya estaba cargada.'); return ir('/inicio', true) }
      guardado.poner('ultima.' + d.id, JSON.stringify({ m: min, ...i.recuerdo }))
      guardado.poner('usados', JSON.stringify([d.id, ...JSON.parse(guardado.leer('usados') ?? '[]').filter((x: string) => x !== d.id)].slice(0, 6)))
      ir('/inicio', true); if (r) celebrar(r, mio)
    }}>{UN === 'kcal' && kcal ? <>Sumar <b className="ancha">{fmt(kcal)}</b> kcal</> : 'Sumar'}</Boton></div>
  </section>
}

/** Para qué sirve esto que está por cargar: vista previa con sus datos de la semana. El cálculo que vale lo hace el servidor. */
function queLogra(d: Catalogo['deportes'][number], met: number | undefined, min: number, dia: string, kcal: number, mio: DatosInicio, cat: Catalogo): [string, string][] {
  const activo = cat.reglas.dia_activo_minutos, eseDia = mio.semana.find(x => x.fecha === dia), l: [string, string][] = []
  if (!min || !met || !eseDia) return l
  if (eseDia.minutos < activo && eseDia.minutos + min >= activo) l.push(['Un día más', 'en movimiento esta semana'])
  const eq = d.aerobico && met >= 3 ? min * (met >= 6 ? 2 : 1) : 0, antes = mio.salud?.equivalentes ?? 0
  if (eq) l.push(antes >= 150 ? [`${antes + eq} minutos`, 'esta semana: ya pasaste los 150 que recomienda la OMS'] : [`${antes + eq} de 150`, antes + eq >= 150 ? 'minutos: llegás a lo que recomienda la OMS' : `minutos de la OMS esta semana${met >= 6 ? ' (lo intenso cuenta doble)' : ''}`])
  if (d.fuerza) l.push(['Fuerza', 'cuenta para los dos días por semana que recomienda la OMS'])
  if (mio.nivel.hasta && UN === 'kcal' && mio.xp + kcal >= mio.nivel.hasta) l.push(['Subís', `a ${mio.nivel.siguiente}`])
  return l
}
