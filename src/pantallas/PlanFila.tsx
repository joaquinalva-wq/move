import { ArrowRight, Check, MapPin } from 'lucide-react'
import { hacer } from '../datos'
import { A } from '../ruta'
import { avisar, Avatar, Boton, fecha, horas, plural } from '../comunes'
import { cargarPlan, empieza, lleno, van, type Ficha, type Plan } from '../comunidad'
import { Icono } from '../Figura'

export const Van = ({ gente, max = 4 }: { gente: Ficha[]; max?: number }) => <span className="van">{gente.slice(0, max).map(p => <Avatar key={p.id} de={p} tam={34} />)}{gente.length > max && <b>+{gente.length - max}</b>}</span>
/** "Sofi y 2 personas más, con vos". */
export function quienes(p: Plan) {
  const n = p.gente.length - (p.voy && !p.es_mio ? 1 : 0)
  if (p.es_mio) return n ? `Lo armaste vos. Se ${n > 1 ? 'sumaron' : 'sumó'} ${n > 2 ? plural(n, 'persona', 'personas') : p.gente.map(x => x.alias).join(' y ')}` : 'Lo armaste vos.' + (empieza(p) > Date.now() ? ' Todavía no se sumó nadie' : '')
  return p.creador.alias + (p.voy ? n ? `, vos y ${plural(n, 'persona', 'personas')} más` : ' y vos' : n ? ` y ${plural(n, 'persona', 'personas')} más` : '')
}

/** Un plan en una fila: cuándo, qué, dónde y con quién. */
export function PlanFila({ p, hoy, conFecha = true }: { p: Plan; hoy: string; conFecha?: boolean }) {
  const paso = empieza(p) < Date.now(), puedo = !p.es_mio && !p.voy && !paso && !lleno(p)
  return <li className={'plan' + (p.es_mio || p.voy ? ' mio' : '')}>
    <A href={'/plan/' + p.id}>
      <time dateTime={`${p.fecha}T${p.hora}`}>{conFecha && <><small>{p.fecha === hoy ? 'hoy' : fecha(p.fecha, { weekday: 'short' }).replace('.', '')}</small><b>{Number(p.fecha.slice(8))}</b></>}<em>{p.hora.replace(/^0/, '')}</em></time>
      <span className="plan-que"><b>{p.nombre}</b><span className="plan-zona"><MapPin />{p.zona}</span><small>{horas(p.minutos)}. {quienes(p)}</small><Van gente={van(p)} /></span>
      <Icono pose={p.pose} />
    </A>
    {puedo ? <Boton tipo="suave" hacer={async () => { await hacer('sumarse_plan', { p_id: p.id, p_voy: true }); avisar(`Te sumaste a ${p.nombre.toLowerCase()} con ${p.creador.alias}`) }}>Me sumo</Boton>
      : paso && p.voy && p.cargue === false ? <A href={cargarPlan(p)} className="b b-xp">Lo hice</A>
      : p.voy && !p.es_mio ? <span className="plan-voy"><Check />Vas</span> : !p.es_mio && !paso ? <span className="plan-voy">Completo</span> : null}
  </li>
}
/** En el inicio va uno solo: el próximo. El resto está en el calendario. */
export function ProximosPlanes({ planes: todos, hoy }: { planes: Plan[]; hoy: string }) {
  const planes = todos.filter(p => empieza(p) > Date.now())
  return <section className="proximos"><div className="titulo"><h2>{planes.length ? 'Próximo plan' : '¿Quién se suma?'}</h2>{planes.length > 0 && <A href="/planes">{planes.length > 1 ? `Ver los ${planes.length}` : 'Calendario'}</A>}</div>
    {planes.length ? <ul className="planes-l"><PlanFila p={planes[0]} hoy={hoy} /></ul>
      : <><p>Contá qué vas a hacer, cuándo y en qué zona. Los de tus grupos lo ven y se pueden sumar.</p><A href="/plan/nuevo" className="b b-suave">Armar un plan<ArrowRight /></A></>}
  </section>
}
