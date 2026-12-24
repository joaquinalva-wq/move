import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, Minus, Plus, Search } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { ir, useRuta } from '../ruta'
import { Boton, cuando, Elegir, Esperando, Fallo, fecha, guardado, sumarDias } from '../comunes'
import { Figura, Icono } from '../Figura'
import { ESFUERZOS, RITMO, xpBase, type Esfuerzo } from '../reglas'
import { celebrar } from './Celebracion'
import type { Catalogo } from './Inicio'

const pelar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const hoyLocal = () => new Date().toLocaleDateString('sv')

export default function Cargar() {
  const { datos: cat, error, recargar } = useDatos<Catalogo>('catalogo'), { consulta } = useRuta(), id = consulta.get('d'), [q, setQ] = useState('')
  const usados = useMemo<string[]>(() => JSON.parse(guardado.leer('usados') ?? '[]'), [id])
  if (!cat) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const elegido = cat.deportes.find(d => d.id === id), hallados = cat.deportes.filter(d => pelar(d.nombre + ' ' + d.categoria).includes(pelar(q.trim())))
  const grupos = q.trim() ? [['', hallados] as const] : [
    ...(usados.length ? [['Lo tuyo', usados.map(u => cat.deportes.find(d => d.id === u)!).filter(Boolean)] as const] : []),
    ...[...new Set(cat.deportes.map(d => d.categoria))].map(c => [c, cat.deportes.filter(d => d.categoria === c)] as const)]
  return <div className={'cargar' + (elegido ? ' con' : '')}>
    <section className="elegir-deporte">
      <h1>¿Qué hiciste?</h1>
      <label className="buscar"><Search /><span className="solo-lector">Buscar actividad</span><input type="search" placeholder="Buscar: pádel, escaleras, yoga…" value={q} onChange={e => setQ(e.target.value)} /></label>
      {grupos.map(([c, l]) => <div key={c || 'b'}>{c && <h2>{c}</h2>}<div className="deportes">{l.map(d => <button key={d.id} aria-pressed={d.id === id} onClick={() => ir('/cargar?d=' + d.id, !!id)}><Icono pose={d.pose} /><span>{d.nombre}</span></button>)}</div></div>)}
      {!hallados.length && <p>No la tenemos con ese nombre. Elegí la que más se parezca: lo que cuenta es el tiempo y tu esfuerzo.</p>}
    </section>
    {elegido ? <Detalle d={elegido} cat={cat} /> : <aside className="detalle detalle-vacio"><Figura pose="patinar" /><p>Elegí una actividad y te mostramos cuánto suma.</p></aside>}
  </div>
}

function Detalle({ d, cat }: { d: Catalogo['deportes'][number]; cat: Catalogo }) {
  const antes = JSON.parse(guardado.leer('ultima.' + d.id) ?? 'null') as { m: number; e: Esfuerzo } | null
  const [min, setMin] = useState(antes?.m ?? 45), [esf, setEsf] = useState<Esfuerzo>(antes?.e ?? 'medio'), [hoy] = useState(hoyLocal), [dia, setDia] = useState(hoy), [otros, setOtros] = useState(false)
  const clave = useRef(crypto.randomUUID()), xp = xpBase(min || 0, esf, cat.reglas), poner = (m: number) => setMin(Math.max(1, Math.min(600, m)))
  const dias = Array.from({ length: cat.reglas.dias_atras + 1 }, (_, i) => sumarDias(hoy, -i))
  return <section className="detalle">
    <div className="detalle-escena"><button className="redondo volver" aria-label="Elegir otra actividad" onClick={() => ir('/cargar', true)}><ArrowLeft /></button><i className="plano-b" /><Figura pose={d.pose} ritmo={RITMO[esf]} /><h2>{d.nombre}</h2></div>
    <div className="detalle-datos">
      <div className="minutos"><button className="redondo" aria-label="5 minutos menos" onClick={() => poner(min - 5)}><Minus /></button>
        <label><input type="number" inputMode="numeric" min={1} max={600} value={min || ''} onChange={e => setMin(Math.min(600, Math.abs(Math.trunc(+e.target.value))))} aria-label="Minutos" /><span>minutos</span></label>
        <button className="redondo" aria-label="5 minutos más" onClick={() => poner(min + 5)}><Plus /></button></div>
      <Elegir etiqueta="Minutos rápidos" clase="chicos" valor={min} cambiar={setMin} opciones={[15, 30, 45, 60, 90].map(m => ({ id: m, nombre: String(m) }))} />
      <h3>¿Cuánto te costó?</h3>
      <Elegir etiqueta="Esfuerzo" clase="esfuerzo" valor={esf} cambiar={setEsf} opciones={ESFUERZOS} />
      <h3>¿Cuándo?</h3>
      {otros ? <Elegir etiqueta="Día" clase="chicos dias" valor={dia} cambiar={setDia} opciones={dias.map(x => ({ id: x, nombre: x === hoy ? 'Hoy' : fecha(x, { weekday: 'short', day: 'numeric' }) }))} />
        : <Elegir etiqueta="Día" clase="chicos" valor={dia} cambiar={v => v === 'mas' ? setOtros(true) : setDia(v)} opciones={[...dias.slice(0, 2).map(x => ({ id: x, nombre: cuando(x, hoy) })), { id: 'mas', nombre: 'Otro día' }]} />}
      {min > cat.reglas.tope_minutos && <p className="nota">Los puntos cuentan hasta {cat.reglas.tope_minutos} minutos por actividad. Tus calorías y tus minutos se registran completos.</p>}
    </div>
    <div className="detalle-pie"><Boton tipo="xp" className="b-grande" disabled={!min} hacer={async () => {
      const r = await hacer('cargar_actividad', { p_deporte: d.id, p_esfuerzo: esf, p_minutos: min, p_fecha: dia, p_clave: clave.current })
      guardado.poner('ultima.' + d.id, JSON.stringify({ m: min, e: esf }))
      guardado.poner('usados', JSON.stringify([d.id, ...JSON.parse(guardado.leer('usados') ?? '[]').filter((x: string) => x !== d.id)].slice(0, 6)))
      ir('/inicio', true); celebrar(r)
    }}>Sumar <b className="ancha">{xp}</b> XP</Boton></div>
  </section>
}
