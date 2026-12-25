import { useState } from 'react'
import { Hand } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { A } from '../ruta'
import { Avatar, Boton, cuando, fmt, horas, useContado } from '../comunes'
import { Cuadro } from '../Figura'

interface Novedad { id: string; alias: string; color: string; pose_deporte: string; actividad: string; deporte: string; minutos: number; fecha: string; soy_yo: boolean; aplausos: number; aplaudi: boolean }
interface Datos { juntos: { personas: number; activas: number; minutos: number }; actividades: Novedad[] }

/** Lo que el grupo lleva entre todos esta semana, contra 150 minutos por persona. */
function Juntos({ j }: { j: Datos['juntos'] }) {
  const meta = j.personas * 150, v = Math.min(1, j.minutos / meta), n = useContado(j.minutos)
  return <section className="juntos-semana">
    <h2>{v >= 1 ? 'Entre todos, objetivo cumplido' : 'Entre todos, esta semana'}</h2>
    <p className="juntos-numero"><b>{fmt(n)}</b> de {fmt(meta)} minutos</p>
    <div className="juntos-pista" role="img" aria-label={`${fmt(j.minutos)} de ${fmt(meta)} minutos`}><i style={{ '--v': v } as any} /><span style={{ '--v': v } as any}><Cuadro pose="correr" /></span></div>
    <p>{j.activas === 1 ? 'Se movió' : 'Se movieron'} {fmt(j.activas)} de {fmt(j.personas)}. La cuenta usa 150 minutos por persona, lo que recomienda la OMS para adultos.</p>
  </section>
}
export function Novedades({ grupo }: { grupo: string }) {
  const { datos: d } = useDatos<Datos>('novedades', { p_grupo: grupo }), hoy = new Date().toLocaleDateString('sv'), [todas, setTodas] = useState(false)
  if (!d) return null
  return <><Juntos j={d.juntos} />
    <section className="novedades"><h2>Lo que pasó en el grupo</h2>
      {d.actividades.length ? <ul className="lista">{d.actividades.slice(0, todas ? undefined : 5).map(a => <li key={a.actividad}><Avatar color={a.color} pose={a.pose_deporte} />
        <span><b>{a.soy_yo ? 'Vos' : a.alias}</b><small>{a.deporte}, {horas(a.minutos)}. {cuando(a.fecha, hoy)}</small></span>
        {a.soy_yo ? a.aplausos > 0 && <span className="aplausos"><Hand />{a.aplausos}</span>
          : <Boton tipo="texto" className={'aplaudir' + (a.aplaudi ? ' si' : '')} aria-pressed={a.aplaudi} aria-label={`Aplaudir a ${a.alias}`} hacer={() => hacer('aplaudir', { p_actividad: a.actividad })}><Hand />{a.aplausos > 0 ? a.aplausos : 'Aplaudir'}</Boton>}</li>)}</ul>
        : <p>Cuando alguien cargue una actividad la vas a ver acá, y la podés aplaudir. <A href="/cargar">Arrancá vos</A>.</p>}
      {!todas && d.actividades.length > 5 && <Boton tipo="suave" onClick={() => setTodas(true)}>Ver todo lo que pasó</Boton>}
    </section></>
}
