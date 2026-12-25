import { useEffect } from 'react'
import { ArrowRight, Flame, Hand, Share2 } from 'lucide-react'
import { useDatos } from '../datos'
import { useYo } from '../Adentro'
import { useNueva, type Resumen } from '../comunidad'
import { A } from '../ruta'
import { Boton, Esperando, Fallo, fecha, fmt, Gigante, guardado, horas, plural, sumarDias, Vacio, UN } from '../comunes'
import { Figura, Icono } from '../Figura'
import { compartirTarjeta } from '../tarjeta'

/** La semana que terminó, contada de a poco: el total, los días, qué hiciste y contra qué comparar. */
export default function Semana() {
  const yo = useYo(), { datos: r, error, recargar } = useDatos<Resumen>(useNueva() ? 'resumen_semana' : null)
  useEffect(() => { if (r) guardado.poner('resumen', sumarDias(r.inicio, 7)) }, [r?.inicio])
  if (!r) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const fin = sumarDias(r.inicio, 6), rango = `${r.inicio.slice(5, 7) === fin.slice(5, 7) ? Number(r.inicio.slice(8)) : fecha(r.inicio, { day: 'numeric', month: 'long' })} al ${fecha(fin, { day: 'numeric', month: 'long' })}`
  if (!r.actividades) return <Vacio pose="caminar" titulo="Semana de descanso"><p>Del {rango} no hay actividades. Esta semana arranca limpia: diez minutos ya cuentan como día en movimiento.</p><A href="/cargar" className="b b-xp">Cargar actividad</A></Vacio>
  const max = Math.max(...r.por_dia, 1), mejor = r.por_dia.indexOf(max), dif = r.xp - r.xp_anterior, record = r.record > 0 && r.xp > r.record, estrella = r.deportes[0]
  return <div className="resumen">
    <section className="resumen-tapa"><div>
      <h1>Tu semana</h1><p>Del {rango}</p>
      <Gigante valor={r.xp} desde={0} />
      <p className="resumen-dice">{record ? <><Flame />Fue tu mejor semana hasta ahora</> : r.xp_anterior > 0 && dif > 0 ? `${fmt(dif)} ${UN} más que la anterior` : r.xp_anterior > 0 && dif < 0 ? `La anterior fueron ${fmt(r.xp_anterior)} ${UN}. Esta empieza de cero` : `${plural(r.dias, 'día', 'días')} en movimiento`}</p>
      </div><Figura pose={estrella?.pose ?? yo.pose} sobre="naranja" /></section>
    <div className="ancho-app">
      <section><h2>Día por día</h2>
        <ol className="resumen-dias">{r.por_dia.map((m, i) => { const f = sumarDias(r.inicio, i); return <li key={f} className={m && i === mejor ? 'mejor' : ''} style={{ '--v': m / max, '--i': i } as any}><span><b>{m || ''}</b><i /></span><small aria-label={fecha(f, { weekday: 'long' }) + ', ' + plural(m, 'minuto', 'minutos')}>{fecha(f, { weekday: 'narrow' })}</small></li> })}</ol>
        <p className="nota">Minutos por día. En total, {horas(r.minutos)}. El {fecha(sumarDias(r.inicio, mejor), { weekday: 'long' })} fue el más movido.</p></section>
      <section><h2>Lo que hiciste</h2><ul className="lista">{r.deportes.map(d => <li key={d.id}><Icono pose={d.pose} /><span><b>{d.nombre}</b></span><em>{horas(d.minutos)}</em></li>)}</ul>
        {r.aplausos > 0 && <p className="te-aplauden"><Hand /><span>Recibiste <b>{plural(r.aplausos, 'aplauso', 'aplausos')}</b>.</span></p>}</section>
      <div className="resumen-pie"><Boton tipo="xp" className="b-grande" hacer={() => compartirTarjeta({ numero: fmt(r.xp), unidad: UN, titulo: 'Mi semana en movimiento', detalle: `${plural(r.dias, 'día', 'días')}, ${horas(r.minutos)}`, pose: estrella?.pose ?? yo.pose, de: yo, alias: yo.alias })}><Share2 />Compartir mi semana</Boton>
        <A href="/metas" className="b b-suave b-grande">La meta de esta semana<ArrowRight /></A></div>
    </div>
  </div>
}
