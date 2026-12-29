import { ArrowRight, Check, Clock, MapPin, Plus, Repeat } from 'lucide-react'
import { hacer } from '../datos'
import { A } from '../ruta'
import { avisar, Avatar, Boton, fecha, horas, plural } from '../comunes'
import { cargarPlan, cuandoPlan, empieza, lleno, todosLos, van, type Ficha, type Plan } from '../comunidad'
import { Cuadro, Icono } from '../Figura'
import { Fondo } from '../premios'

export const Van = ({ gente, max = 4 }: { gente: Ficha[]; max?: number }) => <span className="van">{gente.slice(0, max).map(p => <Avatar key={p.id} de={p} tam={34} />)}{gente.length > max && <b>+{gente.length - max}</b>}</span>
/** "Sofi y 2 personas más, con vos". */
export function quienes(p: Plan) {
  const n = p.gente.length - (p.voy && !p.es_mio ? 1 : 0)
  if (p.es_mio) return n ? `Lo armaste vos. Se ${n > 1 ? 'sumaron' : 'sumó'} ${n > 2 ? plural(n, 'persona', 'personas') : p.gente.map(x => x.alias).join(' y ')}` : 'Lo armaste vos.' + (empieza(p) > Date.now() ? ' Todavía no se sumó nadie' : '')
  return p.creador.alias + (p.voy ? n ? `, vos y ${plural(n, 'persona', 'personas')} más` : ' y vos' : n ? ` y ${plural(n, 'persona', 'personas')} más` : '')
}

/** Se suma y avisa. Es lo mismo desde la fila y desde el afiche. */
export const sumarse = async (p: Plan) => { await hacer('sumarse_plan', { p_id: p.id, p_voy: true }); avisar(`Te sumaste a ${p.nombre.toLowerCase()} con ${p.creador.alias}`) }
export const puedoSumarme = (p: Plan) => !p.es_mio && !p.voy && empieza(p) > Date.now() && !lleno(p)

/** Un plan como invitación: quién, qué, cuándo y dónde se entiende de un vistazo, y se contesta con un toque. */
export function Afiche({ p, hoy }: { p: Plan; hoy: string }) {
  const n = van(p).length, libres = p.cupo ? p.cupo - n : null
  return <li className="afiche">
    <A href={'/plan/' + p.id} className="afiche-escena" data-c={p.creador.color}><Fondo cual={p.creador.fondo ?? undefined} /><Cuadro pose={p.pose} de={p.creador} sobre={p.creador.color} />
      <span><em>{p.es_mio ? 'Lo armaste vos' : p.voy ? `Vas con ${p.creador.alias}` : `${p.creador.alias} busca con quién`}</em><b>{p.nombre}</b></span></A>
    <div className="afiche-datos"><p><Clock /><b>{cuandoPlan(p, hoy).replace(/^./, x => x.toUpperCase())}</b><small>{horas(p.minutos)}</small></p>{p.serie?.sigue && <p><Repeat />{todosLos(p.fecha).replace(/^./, x => x.toUpperCase())}</p>}<p><MapPin />{p.zona}</p>
      <p className="afiche-van"><Van gente={van(p)} /><small>{n === 1 ? 'Por ahora va una persona' : `Van ${n}`}{libres !== null && (libres > 0 ? `, queda${libres > 1 ? 'n' : ''} ${plural(libres, 'lugar', 'lugares')}` : ', completo')}</small></p></div>
    {puedoSumarme(p) ? <Boton tipo="xp" hacer={() => sumarse(p)}>Me sumo</Boton> : <A href={'/plan/' + p.id} className="b b-suave">{p.voy ? <><Check />{p.es_mio ? 'Ver e invitar' : 'Vas. Ver el plan'}</> : 'Ver el plan'}</A>}
  </li>
}
/** Los afiches se pasan con el dedo. El último invita a armar el propio. */
export const Afiches = ({ planes, hoy }: { planes: Plan[]; hoy: string }) => <ul className="afiches">{planes.map(p => <Afiche key={p.id} p={p} hoy={hoy} />)}
  <li className="afiche-nuevo"><A href="/plan/nuevo"><Plus /><b>Armá el tuyo</b><small>Contá qué hacés, cuándo y en qué zona, y quien quiera se suma.</small></A></li></ul>

/** Un plan en una fila: cuándo, qué, dónde y con quién. */
export function PlanFila({ p, hoy, conFecha = true }: { p: Plan; hoy: string; conFecha?: boolean }) {
  const paso = empieza(p) < Date.now()
  return <li className={'plan' + (p.es_mio || p.voy ? ' mio' : '')}>
    <A href={'/plan/' + p.id}>
      <time dateTime={`${p.fecha}T${p.hora}`}>{conFecha && <><small>{p.fecha === hoy ? 'hoy' : fecha(p.fecha, { weekday: 'short' }).replace('.', '')}</small><b>{Number(p.fecha.slice(8))}</b></>}<em>{p.hora.replace(/^0/, '')}</em></time>
      <span className="plan-que"><b>{p.nombre}</b><span className="plan-zona"><MapPin />{p.zona}</span><small>{p.serie?.sigue && <span className="plan-cada"><Repeat />{todosLos(p.fecha).replace(/^./, x => x.toUpperCase())}. </span>}{horas(p.minutos)}. {quienes(p)}</small><Van gente={van(p)} /></span>
      <Icono pose={p.pose} />
    </A>
    {puedoSumarme(p) ? <Boton tipo="suave" hacer={() => sumarse(p)}>Me sumo</Boton>
      : paso && p.voy && p.cargue === false ? <A href={cargarPlan(p)} className="b b-xp">Lo hice</A>
      : p.voy && !p.es_mio ? <span className="plan-voy"><Check />Vas</span> : !p.es_mio && !paso ? <span className="plan-voy">Completo</span> : null}
  </li>
}
const IDEAS = [['correr', 'Correr', 'correr'], ['caminar', 'Caminar', 'caminar'], ['padel', 'Pádel', 'raqueta'], ['futbol5', 'Fútbol 5', 'patada']]
/** En el inicio: primero a los que se puede sumar, después los propios. Sin planes, se arma uno desde acá. */
export function ProximosPlanes({ planes: todos, hoy }: { planes: Plan[]; hoy: string }) {
  const planes = todos.filter(p => empieza(p) > Date.now()), abiertos = planes.filter(puedoSumarme), l = [...abiertos, ...planes.filter(p => !abiertos.includes(p))]
  return <section className="proximos"><div className="titulo"><h2>{abiertos.length ? '¿Te sumás?' : planes.length ? 'Próximos planes' : '¿Con quién te movés?'}</h2>{planes.length > 0 && <A href="/planes">Calendario</A>}</div>
    {l.length ? <Afiches planes={l} hoy={hoy} />
      : <ArmarPlan />}
  </section>
}
export const ArmarPlan = () => <><p>Elegí qué querés hacer, decí cuándo y en qué zona, y quien quiera se suma.</p><div className="ideas">{IDEAS.map(([id, nombre, pose]) => <A key={id} href={'/plan/nuevo?d=' + id}><Icono pose={pose} /><b>{nombre}</b></A>)}</div><A href="/plan/nuevo" className="b b-suave">Otra actividad<ArrowRight /></A></>
