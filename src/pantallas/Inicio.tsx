import { useEffect, useState } from 'react'
import { ArrowRight, Check, Dumbbell, Flame, Footprints, Heart, ListChecks, MessageCircle, Salad, Send, Target, Trash2, Users, Watch, X } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { useYo, type Perfil } from '../Adentro'
import { textoDesafio, useComunidad, useNueva, type Desafio, type Resumen, type ResumenMes } from '../comunidad'
import { momento } from '../momento'
import { A, ir } from '../ruta'
import { avisar, Avatar, Boton, cuando, Desplegable, Esperando, Fallo, fecha, fmt, guardado, horas, plural, sumarDias, UN } from '../comunes'
import { Figura, Icono, poseDe, precalentar } from '../Figura'
import { Aros, type Aro } from '../graficos'
import { cargar } from '../pendientes'
import { kcalDe, type Medible, type Medida, type Reglas } from '../reglas'
import { celebrar } from './Celebracion'
import { enQue, planEnMarcha } from '../carrera'
import { consejoDeHoy } from '../despues'
import { ConsejoHoy } from './ConsejoHoy'
import { Frases } from './Frases'
import { comoFue, metDe } from './Intensidad'
import type { TMeta } from './Metas'
import type { TPrograma } from './Programa'
import { TusCalorias } from './TusCalorias'
import { Pendientes } from './Pendientes'
import { empieza } from '../comunidad'
import { ArmarPlan, ProximosPlanes } from './PlanFila'
import { REFERENCIA } from '../salud'
import { HabitosHoy, InvitaHabitos, TeoriaHabitos, TeoriaPomodoro, type Habitos } from './TusHabitos'
import { PrimerosPasos } from './PrimerosPasos'
import { Bienvenida, type Nuevo } from './Bienvenida'
import { DuelosHoy } from './Duelo'
import { avance, proximos, Siguiente, usePremios } from '../premios'

export interface Actividad { id: string; deporte: string; nombre: string; pose: string; esfuerzo: string; minutos: number; fecha: string; met: number; kcal: number; kcal_brutas: number; xp: number; juntos: boolean; partido: string | null; dato?: number | null; medida?: Medida | null; opcion?: string | null }
export interface Catalogo { deportes: (Medible & { id: string; nombre: string; categoria: string; pose: string; aerobico: boolean; fuerza: boolean; aproximado: boolean; /** Otros nombres con los que se la busca, desde la 0013. */ buscar?: string })[]; insignias: { id: string; nombre: string; detalle: string; forma: number }[]; reglas: Reglas; niveles: { orden: number; nombre: string; lema: string; desde: number }[] }
export interface DatosInicio extends Perfil {
  hoy: string; xp_hoy: number; xp_semana: number; xp_pasada: number; xp_record: number; aplausos: { cantidad: number; de: string | null; personas: number }; grupos: number; semana: { fecha: string; xp: number; minutos: number; pose: string | null }[]
  salud: { equivalentes: number; dias_fuerza: number; minutos: number; kcal: number }; metas: TMeta[]; recientes: Actividad[]
  /** Desde la 0009. */
  programa?: TPrograma | null
  /** Desde la 0015. */
  habitos?: Habitos
  /** Desde la 0016: quién entró a un grupo que llevo y espera un saludo. */
  recien?: Nuevo[]
  /** Desde la 0013: lo que comentaron en los últimos siete días de lo que cargó. */
  comentarios?: { cantidad: number; personas: number; de: string | null; grupo: string | null; actividad: string | null }
  habituales: { deporte: string; esfuerzo: string; minutos: number; dato?: number | null }[]; por_confirmar: { id: string; alias: string; color: string; pose: string; codigo: string; deporte: string; fecha: string; minutos: number }[]
}

export default function Inicio() {
  const { datos: d, error, recargar } = useDatos<DatosInicio>('inicio'), { datos: cat } = useDatos<Catalogo>('catalogo'), nueva = useNueva(), com = useComunidad(), yo = useYo()
  // El resumen se ofrece lunes y martes, hasta que la persona lo mira.
  const lunes = d?.semana[0].fecha, toca = nueva && !!d && d.hoy <= sumarDias(lunes!, 1) && guardado.leer('resumen') !== lunes, { datos: resumen } = useDatos<Resumen>(toca ? 'resumen_semana' : null)
  // El del mes, los primeros cinco días.
  const primero = d && d.hoy.slice(0, 8) + '01', tocaMes = (yo.base ?? 0) >= 9 && !!d && Number(d.hoy.slice(8)) <= 5 && (guardado.leer('mes') ?? '') < sumarDias(primero!, -27).slice(0, 8), { datos: delMes } = useDatos<ResumenMes>(tocaMes ? 'resumen_mes' : null)
  useEffect(() => { if (d) precalentar(d.habituales.map(h => poseDe(h.deporte, cat?.deportes.find(x => x.id === h.deporte)?.pose ?? 'correr')), yo) }, [!!d && !!cat])
  if (!d || !cat) return error ? <><div className="ancho-app"><Pendientes /></div><Fallo error={error} recargar={recargar} /></> : <Esperando />
  const n = d.nivel, prog = n.hasta ? (d.xp - n.desde) / (n.hasta - n.desde) : 1
  const dep = (id: string) => cat.deportes.find(x => x.id === id)!
  const m = momento(d, cat.reglas, com, toca ? resumen : undefined, tocaMes ? delMes : undefined)
  const hayPlanes = !!com?.planes.some(p => empieza(p) > Date.now()), consejo = consejoDeHoy(d, cat, com?.planes), e = d.salud.equivalentes, f = d.salud.dias_fuerza
  const aros: Aro[] = [{ nombre: 'Minutos', va: e, de: 150, valor: `${fmt(e)} de 150`, nota: 'Los que recomienda la OMS por semana', href: '/salud', color: 'var(--xpt)' },
    ...(yo.base ?? 0) >= 12 ? [{ nombre: 'Pasos de hoy', va: yo.pasos ?? 0, de: REFERENCIA, valor: yo.pasos ? fmt(yo.pasos) : 'Anotar', nota: `La referencia son ${fmt(REFERENCIA)} por día`, href: '/pasos', color: 'var(--cielo)' }] : [],
    { nombre: 'Días de fuerza', va: f, de: 2, valor: `${f} de 2`, nota: 'Pesas o funcional, por ejemplo', href: '/entrenar', color: 'var(--blanco)' }]
  const dicho = <><h2>{m.texto}</h2>{m.detalle && <p>{m.detalle}</p>}</>
  return <>
    <section className="marcador">
      <div className="marcador-dentro">
        <header><h1>Hola, {d.alias}</h1>{d.racha > 0 && <span className="racha"><Flame />{plural(d.racha, 'día', 'días')} de racha</span>}</header>
        <TusCalorias d={d} />
        {m.href ? <A href={m.href} className="momento" key={m.texto}><div>{dicho}</div><ArrowRight /></A> : <div className="momento" key={m.texto}><div>{dicho}</div></div>}
        <div className="marcador-accion"><Boton onClick={() => ir('/cargar')}>Cargar actividad<ArrowRight /></Boton>
          <A href="/niveles" className="nivel-linea"><span className="marcador-nivel"><b>{n.nombre}, paso {n.paso} de 5<ArrowRight /></b>{n.hasta && <span>Faltan {fmt(n.hasta - d.xp)} para {n.siguiente}</span>}</span>
            <span className="nivel-barra"><i style={{ '--v': prog } as any} /></span></A></div>
      </div>
    </section>
    <div className="inicio-cuerpo">
      <Pendientes />
      <SeVen />
      <Bienvenida l={d.recien ?? []} conGrupo />
      {(!!com?.reloj.length || d.aplausos.cantidad > 0 || !!d.comentarios?.cantidad || d.por_confirmar.length > 0) && <div className="inicio-novedades">
        {!!com?.reloj.length && <p className="te-aplauden"><Watch /><span><b>Llegó de tu reloj:</b> {com.reloj.map(a => `${a.nombre.toLowerCase()}, ${horas(a.minutos)} (+${fmt(a.xp)} ${UN})`).join('; ')}.</span></p>}
        {d.aplausos.cantidad > 0 && <p className="te-aplauden"><Heart /><span>A <b>{d.aplausos.de}</b>{d.aplausos.personas > 1 && ` y ${plural(d.aplausos.personas - 1, 'persona', 'personas')} más`} {d.aplausos.personas > 1 ? 'les' : 'le'} gustó lo que hiciste esta semana.</span></p>}
        {!!d.comentarios?.cantidad && <A className="te-aplauden" href={`/grupo/${d.comentarios.grupo}/${d.comentarios.actividad}`}><MessageCircle /><span><b>{d.comentarios.de}</b>{d.comentarios.personas > 1 && ` y ${plural(d.comentarios.personas - 1, 'persona', 'personas')} más`} {d.comentarios.personas > 1 ? 'comentaron' : 'comentó'} lo que hiciste.</span><ArrowRight /></A>}
        {d.por_confirmar.map(p => <div className="confirmar" key={p.id + p.codigo}>
          <Avatar de={p} /><p><b>{p.alias}</b> dice que hizo {dep(p.deporte)?.nombre.toLowerCase()} con vos: {horas(p.minutos)}, {cuando(p.fecha, d.hoy).toLowerCase()}. ¿Estuvo?</p>
          <div><Boton tipo="xp" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: p.id, p_ok: true }); avisar(`Quedó como hecho con ${p.alias}`) }}><Check />Sí, juntos</Boton>
            <Boton tipo="suave" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: p.id, p_ok: false }); avisar('Listo, no queda como hecho juntos') }}><X />No</Boton></div>
        </div>)}
      </div>}
      <DuelosHoy l={com?.duelos ?? []} />
      {!!d.habitos?.lista.length && <HabitosHoy d={d.habitos} />}
      <Atajos />
      <PrimerosPasos cargo={d.xp > 0} metas={d.metas.length} grupos={d.grupos} />
      {d.habitos && !d.habitos.lista.length && <InvitaHabitos />}
      <section className="inicio-aros"><h2>Tu salud, esta semana</h2><Aros l={aros} centro={<Figura pose={d.semana.findLast(x => x.pose)?.pose ?? 'caminar'} sobre="negro" />} /></section>
      {d.habituales.length > 0 && <section className="inicio-carga"><h2>Repetir con un toque</h2>
        <div className="repetir">
          {d.habituales.slice(0, 2).map(h => { const x = dep(h.deporte); const como = x && comoFue(h, x); return x && <Boton key={h.deporte + h.esfuerzo + h.minutos + h.dato} tipo="papel" hacer={async () => {
            const r = await cargar({ p_deporte: h.deporte, p_esfuerzo: h.esfuerzo, p_minutos: h.minutos, p_fecha: d.hoy, p_clave: crypto.randomUUID(), ...(h.dato ? { p_dato: h.dato } : {}) }, { nombre: x.nombre, minutos: h.minutos, kcal: kcalDe(metDe(x, h.esfuerzo, h.dato, h.minutos), h.minutos) }); if (r) celebrar(r, d)
          }}><Icono pose={poseDe(x.id, x.pose)} /><span><b>{x.nombre}</b><small>{horas(h.minutos)}{como && ', ' + como}</small></span>{UN === 'kcal' && <em>+{fmt(kcalDe(metDe(x, h.esfuerzo, h.dato, h.minutos), h.minutos))}</em>}</Boton> })}
        </div>
      </section>}
      <TuSemana d={d} desafio={com?.desafios.find(x => !x.cumplido) ?? com?.desafios[0]} />
      {hayPlanes && <ProximosPlanes planes={com!.planes} hoy={d.hoy} />}
      <div className="desplegables">
        {com && !hayPlanes && <Desplegable id="planes" titulo="¿Con quién te movés?" dato="Proponé un plan"><ArmarPlan /></Desplegable>}
        {d.habitos && <><TeoriaHabitos /><TeoriaPomodoro /></>}
        <PorGanar />
        <Desplegable id="consejo" titulo="Consejo de hoy" dato={consejo.titulo}><ConsejoHoy c={consejo} /></Desplegable>
      </div>
      <Frases />
    </div>
  </>
}
/** Todo lo que hay en MOVE, a un toque y sin bajar: cada cosa con su nombre. */
function Atajos() {
  const yo = useYo(), base = yo.base ?? 0
  return <nav className="atajos" aria-label="Todo lo que podés hacer">
    {base >= 15 && <A href="/habitos" className="es-nuevo"><ListChecks />Hábitos</A>}
    <A href="/metas"><Target />Metas</A>
    <A href="/entrenar"><Dumbbell />Entrenar</A>
    <A href="/alimentacion"><Salad />Comer bien</A>
    {base >= 12 && <A href="/pasos"><Footprints />Pasos</A>}
    {base >= 10 && <A href="/planes"><Users />Planes</A>}
    <A href="/garmin"><Watch />{yo.reloj ? 'Tu reloj' : 'Vincular reloj'}</A>
    <A href="/recomendar"><Send />Invitar</A>
  </nav>
}
/** Se avisa una sola vez: ahora la gente de MOVE se encuentra por alias y atleta. Quien recién crea su cuenta ya lo leyó al entrar. */
function SeVen() {
  const yo = useYo(), [visto, setVisto] = useState(!!guardado.leer('se-ven')), cerrar = () => { guardado.poner('se-ven', '1'); setVisto(true) }
  if (visto || !yo.visible) return null
  return <div className="se-ven"><Avatar de={yo} tam={56} /><p><b>Ahora la gente de MOVE se ve.</b> Tu alias y tu atleta aparecen para todos, sin tus números. Si preferís que no, lo apagás en <A href="/ajustes">Ajustes</A>.</p>
    <div className="fila"><Boton tipo="suave" onClick={() => { cerrar(); ir('/gente') }}>Ver quiénes están</Boton><Boton tipo="texto" onClick={cerrar}>Entendido</Boton></div></div>
}
/** Lo que está más cerca de desbloquear para el atleta: dos caminos, y el resto en su pantalla. */
function PorGanar() {
  const yo = useYo(), { datos: p } = usePremios()
  if ((yo.base ?? 0) < 11 || !p) return null
  const l = proximos(p, 2)
  return l.length > 0 && <Desplegable id="por-ganar" titulo="Para tu atleta" dato={'Lo próximo: ' + l[0].nombre}><ul className="siguen">{l.map(x => <li key={x.id}><Siguiente p={x} de={yo} color={yo.color} va={avance(x, p)} /></li>)}</ul><A href="/atleta" className="b b-suave">Ver todo<ArrowRight /></A></Desplegable>
}
/** Lo de la semana en tres renglones: la meta que sigue, el desafío del grupo y su plan de cuatro semanas. Lo de la OMS está en los aros. */
function TuSemana({ d, desafio }: { d: DatosInicio; desafio?: Desafio }) {
  const mejor = d.xp_record > 0 && d.xp_semana > d.xp_record, meta = d.metas.find(m => !m.cumplida) ?? d.metas[0], p = d.programa, s = p?.semana ?? 0, w = p && s > 0 && s < 5 ? p.semanas[s - 1] : null, corre = planEnMarcha()
  const titulo = mejor ? 'Es tu mejor semana' : 'Tu semana'
  return <section className="tu-semana"><div className="titulo"><h2>{titulo}</h2>{d.recientes.length > 0 && <A href="/yo">Tu historial</A>}</div>
    <ul>
      {[meta].filter(m => !!m).map(m => <Avance key={m.id} href="/metas" nombre={'Meta ' + { semana: 'de la semana', mes: 'del mes', anio: 'del año' }[m.periodo]} va={m.progreso} de={m.objetivo} valor={m.tipo === 'dias' ? `${m.progreso} de ${m.objetivo} días` : `${horas(m.progreso)} de ${horas(m.objetivo)}`} nota={m.cumplida ? 'Cumplida' : `Vale ${plural(m.estrellas, 'estrella', 'estrellas')}`} />)}
      {!d.metas.length && <li><A href="/metas"><b>Poné una meta</b><ArrowRight /><small>Tres días por semana ya vale dos estrellas.</small></A></li>}
      {desafio && <Avance href={'/grupo/' + desafio.grupo} nombre={`Desafío de ${desafio.nombre}`} va={desafio.valor} de={desafio.objetivo} valor={`${fmt(desafio.valor)} de ${fmt(desafio.objetivo)}`} nota={desafio.cumplido ? 'Logrado entre todos' : textoDesafio(desafio)} />}
      {w ? <Avance salud href="/programa" nombre={`Tu plan: semana ${s} de 4`} va={w.hechos} de={w.minutos} valor={`${fmt(w.hechos)} de ${w.minutos} min`} nota={w.dias_fuerza >= w.fuerza ? 'Y completaste la fuerza de la semana' : `Y ${w.dias_fuerza} de ${plural(w.fuerza, 'día', 'días')} de fuerza: pesas o funcional, por ejemplo`} /> : null}
      {!w && (d.base ?? 0) >= 9 && d.xp > 0 && d.metas.length > 0 && <li><A href="/programa"><b>{s === 5 ? 'Terminaste tus 4 semanas' : p ? 'Tu plan arranca el ' + fecha(p.inicio, { weekday: 'long' }) : 'Armá tu plan de 4 semanas'}</b><ArrowRight /><small>{s === 5 ? 'Mirá cómo te fue y armá el que sigue.' : p ? `La primera semana, ${p.semanas[0].minutos} minutos.` : 'Desde lo que hacés hoy, un poco más cada semana.'}</small></A></li>}
      {corre && <li><A href={'/entrenar/' + corre.id}><b>{corre.nombre}</b><ArrowRight /><small>{enQue(corre)}</small></A></li>}
    </ul></section>
}
function Avance({ href, nombre, va, de, valor, nota, salud }: { href: string; nombre: string; va: number; de: number; valor: string; nota: string; salud?: boolean }) {
  const listo = va >= de
  return <li className={(salud ? 'sano' : '') + (listo ? ' listo' : '')}><A href={href}><b>{nombre}</b><em>{listo && <Check />}{valor}</em>
    {de <= 7 ? <span className="marcas">{Array.from({ length: de }, (_, i) => <i key={i} className={i < va ? 'si' : ''} />)}</span> : <span className="tira"><i style={{ '--v': Math.min(1, va / de) } as any} /></span>}
    <small>{nota}</small></A></li>
}
export function Lista({ l, hoy }: { l: Actividad[]; hoy: string }) {
  return <ul className="lista">{l.map(a => <li key={a.id}><Icono pose={poseDe(a.deporte, a.pose)} /><span><b>{a.nombre}{a.juntos && <i className="doble">Juntos</i>}</b><small>{cuando(a.fecha, hoy)}, {horas(a.minutos)}{comoFue(a) && ', ' + comoFue(a)}</small></span><em>+{fmt(a.xp)}</em>
    <Boton tipo="texto" className="solo-icono" aria-label={`Borrar ${a.nombre}`} hacer={async () => {
      await hacer('borrar_actividad', { p_id: a.id })
      avisar('Actividad borrada', { accion: { texto: 'Deshacer', hacer: () => { cargar({ p_deporte: a.deporte, p_esfuerzo: a.esfuerzo, p_minutos: a.minutos, p_fecha: a.fecha, p_clave: crypto.randomUUID(), ...(a.dato ? { p_dato: a.dato } : {}) }, { nombre: a.nombre, minutos: a.minutos, kcal: a.xp }).then(r => { if (r) avisar('Volvió a tu historial') }, e => avisar(e.message, { mal: true })) } } })
    }}><Trash2 /></Boton></li>)}</ul>
}
