import { useEffect } from 'react'
import { ArrowRight, Check, Flame, Hand, Trash2, Watch, X } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { useYo, type Perfil } from '../Adentro'
import { textoDesafio, useComunidad, useNueva, type Desafio, type Resumen } from '../comunidad'
import { momento } from '../momento'
import { A, ir } from '../ruta'
import { avisar, Avatar, Boton, cuando, Esperando, Fallo, fecha, fmt, Gigante, guardado, horas, plural, sumarDias, UN } from '../comunes'
import { Cuadro, Figura, Icono, poseDe, precalentar } from '../Figura'
import { cargar } from '../pendientes'
import { kcalDe, type Medible, type Medida, type Reglas } from '../reglas'
import { celebrar } from './Celebracion'
import { Frases } from './Frases'
import { comoFue, metDe } from './Intensidad'
import type { TMeta } from './Metas'
import { Pendientes } from './Pendientes'
import { ProximosPlanes } from './PlanFila'
import { PrimerosPasos } from './PrimerosPasos'

export interface Actividad { id: string; deporte: string; nombre: string; pose: string; esfuerzo: string; minutos: number; fecha: string; met: number; kcal: number; kcal_brutas: number; xp: number; juntos: boolean; partido: string | null; dato?: number | null; medida?: Medida | null; opcion?: string | null }
export interface Catalogo { deportes: (Medible & { id: string; nombre: string; categoria: string; pose: string; aerobico: boolean; fuerza: boolean; aproximado: boolean })[]; insignias: { id: string; nombre: string; detalle: string; forma: number }[]; reglas: Reglas; niveles: { orden: number; nombre: string; lema: string; desde: number }[] }
export interface DatosInicio extends Perfil {
  hoy: string; xp_hoy: number; xp_semana: number; xp_pasada: number; xp_record: number; aplausos: { cantidad: number; de: string | null; personas: number }; grupos: number; semana: { fecha: string; xp: number; minutos: number; pose: string | null }[]
  salud: { equivalentes: number; dias_fuerza: number; minutos: number; kcal: number }; metas: TMeta[]; recientes: Actividad[]
  habituales: { deporte: string; esfuerzo: string; minutos: number; dato?: number | null }[]; por_confirmar: { id: string; alias: string; color: string; pose: string; codigo: string; deporte: string; fecha: string; minutos: number }[]
}

export default function Inicio() {
  const { datos: d, error, recargar } = useDatos<DatosInicio>('inicio'), { datos: cat } = useDatos<Catalogo>('catalogo'), nueva = useNueva(), com = useComunidad(), yo = useYo()
  // El resumen se ofrece lunes y martes, hasta que la persona lo mira.
  const lunes = d?.semana[0].fecha, toca = nueva && !!d && d.hoy <= sumarDias(lunes!, 1) && guardado.leer('resumen') !== lunes, { datos: resumen } = useDatos<Resumen>(toca ? 'resumen_semana' : null)
  useEffect(() => { if (d) precalentar(d.habituales.map(h => poseDe(h.deporte, cat?.deportes.find(x => x.id === h.deporte)?.pose ?? 'correr')), yo) }, [!!d && !!cat])
  if (!d || !cat) return error ? <><div className="ancho-app"><Pendientes /></div><Fallo error={error} recargar={recargar} /></> : <Esperando />
  const n = d.nivel, prog = n.hasta ? (d.xp - n.desde) / (n.hasta - n.desde) : 1
  const dep = (id: string) => cat.deportes.find(x => x.id === id)!
  const m = momento(d, cat.reglas, com, toca ? resumen : undefined)
  const dicho = <><h2>{m.texto}</h2>{m.detalle && <p>{m.detalle}</p>}</>
  return <>
    <section className="marcador">
      <div className="marcador-dentro">
        <header><h1>Hola, {d.alias}</h1>{d.racha > 0 && <span className="racha"><Flame />{plural(d.racha, 'día', 'días')} de racha</span>}</header>
        <div className="marcador-xp">
          <div className="marcador-num"><Gigante valor={d.xp} /></div>
          <A href="/niveles" className="nivel-linea"><span className="marcador-nivel"><b>{n.nombre}, paso {n.paso} de 5<ArrowRight /></b>{n.hasta && <span>Faltan {fmt(n.hasta - d.xp)} para {n.siguiente}</span>}</span>
            <span className="nivel-barra"><i style={{ '--v': prog } as any} /></span></A>
        </div>
        <ul className="semana" role="img" aria-label={UN + ' por día: ' + d.semana.map(x => `${fecha(x.fecha, { weekday: 'long' })} ${x.xp}`).join(', ')}>
          {d.semana.map((x, i) => <li key={x.fecha} className={(x.pose ? 'activo' : '') + (x.fecha === d.hoy ? ' hoy' : '') + (x.fecha > d.hoy ? ' falta' : '')}>
            {x.fecha === d.hoy ? <Figura pose={x.pose ?? 'caminar'} sobre="naranja" ritmo={x.pose ? 0.8 : 0.45} /> : <Cuadro pose={x.pose ?? 'caminar'} i={x.pose ? undefined : i * 3} sobre="naranja" className={x.pose ? '' : 'apagado'} />}
            <b>{x.xp > 0 ? x.xp : ' '}</b><small>{fecha(x.fecha, { weekday: 'narrow' })}</small></li>)}
        </ul>
        {m.href ? <A href={m.href} className="momento" key={m.texto}><div>{dicho}</div><ArrowRight /></A> : <div className="momento" key={m.texto}><div>{dicho}</div></div>}
        <div className="marcador-accion"><Boton onClick={() => ir('/cargar')}>Cargar actividad<ArrowRight /></Boton></div>
      </div>
    </section>
    <div className="inicio-cuerpo">
      <Pendientes />
      <PrimerosPasos cargo={d.xp > 0} metas={d.metas.length} grupos={d.grupos} />
      <div className="inicio-carga">
        {yo.cuerpo === null && d.xp > 0 && <A href="/atleta" className="ir-atleta"><Avatar de={yo} tam={52} /><span><b>Armá tu atleta</b><small>Contextura, peinado y ropa: que se parezca a vos.</small></span><ArrowRight /></A>}
        {!!com?.reloj.length && <p className="te-aplauden"><Watch /><span><b>Llegó de tu reloj:</b> {com.reloj.map(a => `${a.nombre.toLowerCase()}, ${horas(a.minutos)} (+${fmt(a.xp)} ${UN})`).join('; ')}.</span></p>}
        {d.aplausos.cantidad > 0 && <p className="te-aplauden"><Hand /><span><b>{d.aplausos.de}</b>{d.aplausos.personas > 1 && ` y ${plural(d.aplausos.personas - 1, 'persona', 'personas')} más`} {d.aplausos.personas > 1 ? 'aplaudieron' : 'aplaudió'} lo que hiciste esta semana.</span></p>}
        {d.por_confirmar.map(p => <div className="confirmar" key={p.id + p.codigo}>
          <Avatar de={p} /><p><b>{p.alias}</b> dice que hizo {dep(p.deporte)?.nombre.toLowerCase()} con vos: {horas(p.minutos)}, {cuando(p.fecha, d.hoy).toLowerCase()}. ¿Estuvo?</p>
          <div><Boton tipo="xp" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: p.id, p_ok: true }); avisar(`Quedó como hecho con ${p.alias}`) }}><Check />Sí, juntos</Boton>
            <Boton tipo="suave" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: p.id, p_ok: false }); avisar('Listo, no queda como hecho juntos') }}><X />No</Boton></div>
        </div>)}
        <h2>{d.habituales.length ? 'Repetir con un toque' : d.xp_hoy > 0 ? '¿Hiciste algo más?' : d.recientes.length ? '¿Qué hiciste hoy?' : 'Contá lo primero que hiciste'}</h2>
        {!d.recientes.length && <p>Caminar hasta el trabajo cuenta. Subir la escalera también. Cargá lo de hoy o lo de los últimos siete días.</p>}
        <div className="repetir">
          {d.habituales.map(h => { const x = dep(h.deporte); const como = x && comoFue(h, x); return x && <Boton key={h.deporte + h.esfuerzo + h.minutos + h.dato} tipo="papel" hacer={async () => {
            const r = await cargar({ p_deporte: h.deporte, p_esfuerzo: h.esfuerzo, p_minutos: h.minutos, p_fecha: d.hoy, p_clave: crypto.randomUUID(), ...(h.dato ? { p_dato: h.dato } : {}) }, { nombre: x.nombre, minutos: h.minutos, kcal: kcalDe(metDe(x, h.esfuerzo, h.dato, h.minutos), h.minutos) }); if (r) celebrar(r, d)
          }}><Icono pose={poseDe(x.id, x.pose)} /><span><b>{x.nombre}</b><small>{horas(h.minutos)}{como && ', ' + como}</small></span>{UN === 'kcal' && <em>+{fmt(kcalDe(metDe(x, h.esfuerzo, h.dato, h.minutos), h.minutos))}</em>}</Boton> })}
        </div>
      </div>
      <TuSemana d={d} desafio={com?.desafios.find(x => !x.cumplido) ?? com?.desafios[0]} />
      <Frases />
      {com && <ProximosPlanes planes={com.planes} hoy={d.hoy} />}
      {d.recientes.length > 0 && <section className="inicio-recientes"><div className="titulo"><h2>Lo último</h2><A href="/yo">Tu historial</A></div><Lista l={d.recientes.slice(0, 3)} hoy={d.hoy} /></section>}
    </div>
  </>
}
/** Todo lo de la semana en una sola lista: las metas, la propia marca, la recomendación de la OMS y el desafío del grupo. */
function TuSemana({ d, desafio }: { d: DatosInicio; desafio?: Desafio }) {
  const dif = d.xp_semana - d.xp_pasada, mejor = d.xp_record > 0 && d.xp_semana > d.xp_record, e = d.salud?.equivalentes ?? 0, f = d.salud?.dias_fuerza ?? 0
  const titulo = mejor ? 'Es tu mejor semana' : !d.xp_pasada ? 'Tu semana' : dif > 0 ? `+${fmt(dif)} ${UN} contra tu semana pasada` : dif === 0 ? 'Venís igual que la semana pasada' : `A ${fmt(-dif)} ${UN} de tu semana pasada`
  return <section className="tu-semana"><h2>{titulo}</h2>
    <ul>
      {d.metas.slice(0, 2).map(m => <Avance key={m.id} href="/metas" nombre={'Meta ' + { semana: 'de la semana', mes: 'del mes', anio: 'del año' }[m.periodo]} va={m.progreso} de={m.objetivo} valor={m.tipo === 'dias' ? `${m.progreso} de ${m.objetivo} días` : `${horas(m.progreso)} de ${horas(m.objetivo)}`} nota={m.cumplida ? 'Cumplida' : `Vale ${plural(m.estrellas, 'estrella', 'estrellas')}`} />)}
      {!d.metas.length && <li><A href="/metas"><b>Poné una meta</b><ArrowRight /><small>Tres días por semana ya vale dos estrellas.</small></A></li>}
      {desafio && <Avance href={'/grupo/' + desafio.grupo} nombre={`Desafío de ${desafio.nombre}`} va={desafio.valor} de={desafio.objetivo} valor={`${fmt(desafio.valor)} de ${fmt(desafio.objetivo)}`} nota={desafio.cumplido ? 'Logrado entre todos' : textoDesafio(desafio)} />}
      <Avance salud href="/salud" nombre="Minutos que recomienda la OMS" va={e} de={150} valor={`${fmt(e)} de 150`} nota={e >= 300 ? 'Pasaste los 300, donde hay beneficios adicionales' : 'Lo intenso cuenta doble'} />
      <Avance salud href="/salud" nombre="Días con fuerza" va={f} de={2} valor={`${f} de 2`} nota="Pesas, funcional o escalada, por ejemplo" />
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
