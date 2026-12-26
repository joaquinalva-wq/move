import { CloudOff, RefreshCw } from 'lucide-react'
import { Boton, cuando, fmt, horas, UN } from '../comunes'
import { descartar, enviarPendientes, usePendientes } from '../pendientes'

/** Lo que se cargó sin conexión: se ve que no se perdió y qué falta. Si no hay nada, no aparece. */
export function Pendientes() {
  const l = usePendientes(), hoy = new Date().toLocaleDateString('sv')
  if (!l.length) return null
  const esperan = l.some(p => !p.mal)
  return <section className="pendientes" aria-label="Sin sumar todavía">
    <div className="titulo"><h2><CloudOff />{esperan ? 'Guardado, falta sumarlo' : 'No se pudo sumar'}</h2></div>
    <ul>{l.map(p => <li key={p.args.p_clave}><span><b>{p.nombre}</b><small>{cuando(p.args.p_fecha, hoy)}, {horas(p.minutos)}</small>{p.mal && <small className="mal-texto">{p.mal}</small>}</span>
      {p.mal ? <Boton tipo="texto" onClick={() => descartar(p.args.p_clave)}>Descartar</Boton> : p.kcal > 0 && <em>+{fmt(p.kcal)} {UN}</em>}</li>)}</ul>
    {esperan && <div className="pendientes-pie"><p>Está en este dispositivo y se suma solo cuando vuelva la conexión.</p><Boton tipo="papel" hacer={() => enviarPendientes(true)}><RefreshCw />Probar ahora</Boton></div>}
  </section>
}
