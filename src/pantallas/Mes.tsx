import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, ChevronLeft, Hand, HeartPulse, Share2, Star, Users, X, type LucideIcon } from 'lucide-react'
import { useDatos } from '../datos'
import { useYo } from '../Adentro'
import type { ResumenMes } from '../comunidad'
import { A, ir } from '../ruta'
import { Boton, Esperando, Fallo, fecha, fmt, Gigante, guardado, horas, plural, sumarDias, Vacio, UN } from '../comunes'
import { Figura, poseDe } from '../Figura'
import { Insignia } from '../Insignia'
import { compartirTarjeta } from '../tarjeta'

export const nombreMes = (iso: string) => fecha(iso, { month: 'long' })
const lista = (l: string[]) => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`

/** El mes contado como una historia: una sola idea por pantalla y se pasa a mano, sin apuro. */
export default function Mes({ mes }: { mes?: string }) {
  const sirve = (useYo().base ?? 0) >= 9, { datos: r, error, recargar } = useDatos<ResumenMes>(sirve ? 'resumen_mes' : null, { p_mes: mes ?? null })
  useEffect(() => { if (r && !r.en_curso) guardado.poner('mes', r.inicio) }, [r?.inicio])
  if (!sirve) return <Vacio pose="caminar" titulo="Falta poco"><p>El resumen del mes todavía no está disponible.</p><A href="/yo" className="b">Volver</A></Vacio>
  if (!r) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  if (!r.actividades) return <Vacio pose="caminar" titulo={r.en_curso ? `Tu ${nombreMes(r.inicio)} empieza ahora` : `${nombreMes(r.inicio)}, sin actividades`}><p>{r.en_curso ? 'Cargá la primera actividad y este resumen se arma solo.' : 'Mirá cómo viene este mes.'}</p>
    {r.en_curso ? <A href="/cargar" className="b b-xp">Cargar actividad</A> : <A href={'/mes/' + sumarDias(r.fin, 1)} className="b b-xp">Ver {nombreMes(sumarDias(r.fin, 1))}</A>}</Vacio>
  return <Historia r={r} key={r.inicio} />
}

function Historia({ r }: { r: ResumenMes }) {
  const yo = useYo(), d = useRef<HTMLDialogElement>(null), cuerpo = useRef<HTMLDivElement>(null), desde = useRef<[number, number] | null>(null), [i, setI] = useState(0)
  const mes = nombreMes(r.inicio), fav = r.deportes[0], pose = poseDe(fav.id, fav.pose), dif = r.xp - r.xp_anterior, max = Math.max(...r.por_dia, 1), mejor = r.por_dia.indexOf(max), hueco = (new Date(r.inicio + 'T12:00:00Z').getUTCDay() + 6) % 7
  const hoy = r.en_curso ? new Date().toLocaleDateString('en-CA') : r.fin
  const sumo: [LucideIcon, string, string][] = []
  if (r.semanas_oms) sumo.push([HeartPulse, plural(r.semanas_oms, 'semana', 'semanas'), 'con 150 minutos moderados o más, lo que recomienda la OMS'])
  if (r.juntos) sumo.push([Users, plural(r.juntos, 'vez', 'veces'), 'te moviste con otra persona'])
  if (r.aplausos) sumo.push([Hand, plural(r.aplausos, 'aplauso', 'aplausos'), 'de la gente de tus grupos'])
  if (r.estrellas) sumo.push([Star, plural(r.estrellas, 'estrella', 'estrellas'), 'por metas cumplidas'])

  const paginas: { fondo: string; pose?: string; que: ReactNode }[] = [
    { fondo: 'naranja', pose, que: <><h1>{r.en_curso ? `Tu ${mes} hasta hoy` : `Tu ${mes}`}</h1><Gigante valor={r.xp} desde={0} max={300} />
      <p className="mes-dice">{r.xp_anterior > 0 && dif > 0 ? `${fmt(dif)} ${UN} más que ${r.en_curso ? 'el mes pasado a esta altura' : 'el mes anterior'}` : `En ${horas(r.minutos)} de movimiento`}</p></> },
    { fondo: 'blanco', que: <><h2>{plural(r.dias, 'día', 'días')} en movimiento</h2>
      <ol className="mes-cal" aria-label={`Minutos por día de ${mes}`}>{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, k) => <li key={'d' + k} aria-hidden="true">{x}</li>)}{r.por_dia.map((m, k) => { const f = sumarDias(r.inicio, k); return <li key={f} className={k === mejor ? 'mejor' : ''} data-n={f > hoy ? 'x' : m === 0 ? 0 : m < 20 ? 1 : m < 45 ? 2 : m < 75 ? 3 : 4} style={{ gridColumnStart: k === 0 ? hueco + 1 : undefined, '--i': k } as any}><span aria-hidden="true">{k + 1}</span><span className="solo-lector">{fecha(f, { day: 'numeric', month: 'long' })}: {m ? horas(m) : 'sin actividad'}</span></li> })}</ol>
      <p>El más movido fue el {fecha(sumarDias(r.inicio, mejor), { weekday: 'long', day: 'numeric' })}: {horas(max)}. Los días más oscuros tienen más minutos.</p></> },
    { fondo: 'negro', pose, que: <><h2>Lo que más hiciste: {fav.nombre.toLowerCase()}</h2>
      <ul className="mes-deportes">{r.deportes.map((x, k) => <li key={x.id} style={{ '--v': x.minutos / fav.minutos, '--i': k } as any}><b>{x.nombre}</b><em>{horas(x.minutos)}</em><i /></li>)}</ul>
      {r.nuevos.length > 0 && <p>Probaste por primera vez {lista(r.nuevos.map(x => x.toLowerCase()))}.</p>}</> },
  ]
  const premios = r.insignias.length > 0 && <ul className={'mes-insignias' + (r.insignias.length === 1 && !(sumo.length && sumo.length < 3) ? ' una' : '')}>{r.insignias.slice(0, 6).map((x, k) => <li key={x.id} style={{ '--i': k } as any}><Insignia id={x.id} /><b>{x.nombre}</b></li>)}</ul>, juntas = sumo.length > 0 && sumo.length < 3 && r.insignias.length < 4
  // Con poco para contar va todo en una pantalla: una página casi vacía no emociona a nadie.
  if (sumo.length) paginas.push({ fondo: 'plano', pose: juntas && !premios ? 'salto' : undefined, que: <><h2>Además sumaste</h2><ul className="mes-sumo">{sumo.map(([I, n, t], k) => <li key={t} style={{ '--i': k } as any}><I /><span><b>{n}</b>{t}</span></li>)}</ul>{juntas && premios && <><h3>{r.insignias.length === 1 ? 'Y una insignia nueva' : `Y ${r.insignias.length} insignias nuevas`}</h3>{premios}</>}</> })
  if (premios && !juntas) paginas.push({ fondo: 'blanco', que: <><h2>{r.insignias.length === 1 ? 'Una insignia nueva' : `${r.insignias.length} insignias nuevas`}</h2>{premios}</> })
  paginas.push({ fondo: 'naranja', pose, que: <><h2>{r.en_curso ? 'Y el mes sigue' : 'Ese fue tu mes'}</h2><p className="mes-dice">{plural(r.dias, 'día', 'días')}, {horas(r.minutos)}, {plural(r.variedad, 'deporte', 'deportes')}</p>
    <div className="mes-fin"><Boton className="b-grande" hacer={() => compartirTarjeta({ numero: fmt(r.xp), unidad: UN, titulo: `Mi ${mes}`, detalle: `${plural(r.dias, 'día', 'días')} en movimiento, ${horas(r.minutos)}`, pose, de: yo, alias: yo.alias })}><Share2 />Compartir mi mes</Boton>
      {r.en_curso ? <A href="/mes" className="b b-texto">Ver {nombreMes(sumarDias(r.inicio, -1))}</A> : <A href={'/mes/' + sumarDias(r.fin, 1)} className="b b-texto">Ver cómo va {nombreMes(sumarDias(r.fin, 1))}</A>}
      {!r.en_curso && r.hay_antes && <A href={'/mes/' + sumarDias(r.inicio, -1)} className="b b-texto">Ver {nombreMes(sumarDias(r.inicio, -1))}</A>}</div></> })

  const p = paginas[i], fin = i === paginas.length - 1, mover = (n: number) => setI(x => Math.max(0, Math.min(paginas.length - 1, x + n))), cerrar = () => ir('/yo')
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); return () => x.close() }, [])
  // El foco acompaña al contenido: quien usa lector de pantalla escucha cada página al pasar.
  useEffect(() => { cuerpo.current?.focus({ preventScroll: true }); cuerpo.current?.scrollTo(0, 0) }, [i])
  return createPortal(<dialog ref={d} className="mes" data-f={p.fondo} aria-label={`Tu ${mes} en movimiento`} onCancel={e => { e.preventDefault(); cerrar() }}
    onKeyDown={e => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1) }}
    onTouchStart={e => { desde.current = [e.touches[0].clientX, e.touches[0].clientY] }}
    onTouchEnd={e => { const [x, y] = desde.current ?? [0, 0], t = e.changedTouches[0], dx = t.clientX - x; if (desde.current && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(t.clientY - y) * 1.5) mover(dx < 0 ? 1 : -1); desde.current = null }}>
    <header><ol aria-hidden="true">{paginas.map((_, k) => <li key={k} className={k <= i ? 'si' : ''} />)}</ol><button className="redondo" aria-label="Cerrar" onClick={cerrar}><X /></button></header>
    <div className={'mes-pagina' + (p.pose ? ' con-fig' : '')} key={i} ref={cuerpo} tabIndex={-1} aria-label={`${i + 1} de ${paginas.length}`} role="group"><div>{p.que}</div>{p.pose && <Figura pose={p.pose} sobre={p.fondo as any} rastro={i === 0 ? 3 : undefined} />}</div>
    <footer>{i > 0 && <button className="redondo" aria-label="Anterior" onClick={() => mover(-1)}><ChevronLeft /></button>}{!fin ? <Boton className="b-grande" onClick={() => mover(1)}>Seguir<ArrowRight /></Boton> : <Boton className="b-grande" onClick={cerrar}>Listo</Boton>}</footer>
  </dialog>, document.body)
}
