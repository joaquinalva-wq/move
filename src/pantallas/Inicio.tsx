import { useEffect } from 'react'
import { ArrowRight, Check, Flame, Hand, Trash2, X } from 'lucide-react'
import { hacer, refrescar, rpc, useDatos } from '../datos'
import type { Perfil } from '../Adentro'
import { A, ir } from '../ruta'
import { avisar, Avatar, Boton, cuando, Esperando, Estrellas, Fallo, fecha, fmt, Gigante, horas, plural } from '../comunes'
import { Cuadro, Figura, Icono, poseDe } from '../Figura'
import { ESFUERZOS, xpBase, type Esfuerzo, type Reglas } from '../reglas'
import { celebrar } from './Celebracion'
import { Meta, type TMeta } from './Metas'
import { PrimerosPasos } from './PrimerosPasos'
import { mensajeDelDia } from '../avisos'

export interface Actividad { id: string; deporte: string; nombre: string; pose: string; esfuerzo: Esfuerzo; minutos: number; fecha: string; met: number; kcal: number; kcal_brutas: number; xp: number; juntos: boolean; partido: string | null }
export interface Catalogo { deportes: { id: string; nombre: string; categoria: string; pose: string; aerobico: boolean; fuerza: boolean; aproximado: boolean; met: Record<Esfuerzo, { valor: number; codigo: string }> }[]; insignias: { id: string; nombre: string; detalle: string; forma: number }[]; reglas: Reglas; niveles: { orden: number; nombre: string; lema: string; desde: number }[] }
export interface DatosInicio extends Perfil {
  hoy: string; xp_hoy: number; xp_semana: number; xp_pasada: number; xp_record: number; aplausos: { cantidad: number; de: string | null; personas: number }; grupos: number; semana: { fecha: string; xp: number; minutos: number; pose: string | null }[]
  salud: { equivalentes: number; dias_fuerza: number; minutos: number; kcal: number }; metas: TMeta[]; recientes: Actividad[]
  habituales: { deporte: string; esfuerzo: Esfuerzo; minutos: number }[]; por_confirmar: { id: string; alias: string; color: string; pose: string; codigo: string; deporte: string; fecha: string; minutos: number }[]
}
export const nombreEsfuerzo = (e: Esfuerzo) => ESFUERZOS.find(x => x.id === e)!.nombre.toLowerCase()

export default function Inicio() {
  const { datos: d, error, recargar } = useDatos<DatosInicio>('inicio'), { datos: cat } = useDatos<Catalogo>('catalogo')
  useEffect(() => { const v = () => { if (document.visibilityState === 'visible') refrescar() }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v) }, [])
  if (!d || !cat) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const n = d.nivel, prog = n.hasta ? (d.xp - n.desde) / (n.hasta - n.desde) : 1
  const dep = (id: string) => cat.deportes.find(x => x.id === id)!
  const hizoHoy = d.xp_hoy > 0, sigue = siguiente(d, cat.reglas)
  return <>
    <section className="marcador">
      <div className="marcador-dentro">
        <header><h1>Hola, {d.alias}</h1>{d.racha > 0 && <span className="racha"><Flame />{plural(d.racha, 'día', 'días')} de racha</span>}</header>
        <div className="marcador-xp">
          <div className="marcador-num"><Gigante valor={d.xp} /></div>
          <div className="nivel-linea"><div className="marcador-nivel"><b>{n.nombre}, paso {n.paso} de 5</b>{n.hasta && <span>Faltan {fmt(n.hasta - d.xp)} para {n.siguiente}</span>}</div>
            <div className="nivel-barra"><i style={{ '--v': prog } as any} /></div></div>
        </div>
        <ul className="semana" role="img" aria-label={'XP por día: ' + d.semana.map(x => `${fecha(x.fecha, { weekday: 'long' })} ${x.xp}`).join(', ')}>
          {d.semana.map((x, i) => <li key={x.fecha} className={(x.pose ? 'activo' : '') + (x.fecha === d.hoy ? ' hoy' : '') + (x.fecha > d.hoy ? ' falta' : '')}>
            {x.fecha === d.hoy ? <Figura pose={x.pose ?? 'caminar'} ropa="blanca" ritmo={x.pose ? 0.8 : 0.45} /> : <Cuadro pose={x.pose ?? 'caminar'} i={x.pose ? undefined : i * 3} ropa="blanca" className={x.pose ? '' : 'apagado'} />}
            <b>{x.xp > 0 ? x.xp : ' '}</b><small>{fecha(x.fecha, { weekday: 'narrow' })}</small></li>)}
        </ul>
        {sigue && <p className="marcador-sigue">{sigue}</p>}
        <div className="marcador-accion"><Boton onClick={() => ir('/cargar')}>Cargar actividad<ArrowRight /></Boton></div>
      </div>
    </section>
    <div className="inicio-cuerpo">
      <PrimerosPasos cargo={d.xp > 0} metas={d.metas.length} grupos={d.grupos} />
      <div className="inicio-carga">
        {d.aplausos.cantidad > 0 && <p className="te-aplauden"><Hand /><span><b>{d.aplausos.de}</b>{d.aplausos.personas > 1 && ` y ${plural(d.aplausos.personas - 1, 'persona', 'personas')} más`} {d.aplausos.personas > 1 ? 'aplaudieron' : 'aplaudió'} lo que hiciste esta semana.</span></p>}
        {d.por_confirmar.map(p => <div className="confirmar" key={p.id + p.codigo}>
          <Avatar color={p.color} pose={p.pose} /><p><b>{p.alias}</b> dice que hizo {dep(p.deporte)?.nombre.toLowerCase()} con vos: {horas(p.minutos)}, {cuando(p.fecha, d.hoy).toLowerCase()}. ¿Estuvo?</p>
          <div><Boton tipo="xp" hacer={async () => { const a = d.xp; await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: p.id, p_ok: true }); const y = await rpc('yo'); avisar(y.xp > a ? `Confirmado. +${fmt(y.xp - a)} XP por hacerlo de a dos` : 'Confirmado') }}><Check />Sí, ×2</Boton>
            <Boton tipo="suave" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: p.id, p_ok: false }); avisar('Listo, no se suma') }}><X />No</Boton></div>
        </div>)}
        <h2>{d.habituales.length ? 'Repetir con un toque' : hizoHoy ? '¿Hiciste algo más?' : d.recientes.length ? '¿Qué hiciste hoy?' : 'Contá lo primero que hiciste'}</h2>
        {!d.recientes.length && <p>Caminar hasta el trabajo cuenta. Subir la escalera también. Cargá lo de hoy o lo de los últimos siete días.</p>}
        <div className="repetir">
          {d.habituales.map(h => { const x = dep(h.deporte); return x && <Boton key={h.deporte + h.esfuerzo + h.minutos} tipo="papel" hacer={async () => {
            const r = await hacer('cargar_actividad', { p_deporte: h.deporte, p_esfuerzo: h.esfuerzo, p_minutos: h.minutos, p_fecha: d.hoy, p_clave: crypto.randomUUID() }); celebrar(r)
          }}><Icono pose={poseDe(x.id, x.pose)} /><span><b>{x.nombre}</b><small>{h.minutos} min, {nombreEsfuerzo(h.esfuerzo)}</small></span><em>+{xpBase(h.minutos, h.esfuerzo, cat.reglas)}</em></Boton> })}
        </div>
      </div>
      <section className="inicio-metas"><div className="titulo"><h2>Tus metas</h2><A href="/metas">{d.metas.length ? 'Ver todas' : 'Poner una'}</A></div>
        {d.metas.length ? d.metas.map(m => <Meta key={m.id} m={m} />) : <p>Una meta cumplida suma estrellas y XP extra. Empezá con algo que sepas que podés: tres días por semana ya vale <Estrellas n={2} de={2} />.</p>}
      </section>
      <ContraVos d={d} />
      <Recomendado s={d.salud} />
      <DelDia />
      <section className="inicio-recientes"><div className="titulo"><h2>Lo último</h2>{d.recientes.length > 0 && <A href="/yo">Tu historial</A>}</div>
        {d.recientes.length ? <Lista l={d.recientes} hoy={d.hoy} /> : <p>Acá vas a ver lo que cargues.</p>}</section>
    </div>
  </>
}
/** Lo próximo que más rinde, con los números de la persona. Una sola cosa por vez. */
function siguiente(d: DatosInicio, r: Reglas) {
  const falta = 150 - (d.salud?.equivalentes ?? 0), fuerza = 2 - (d.salud?.dias_fuerza ?? 0)
  if (!d.xp_hoy) return d.racha > 0 ? `Con ${r.dia_activo_minutos} minutos hoy, tu racha llega a ${d.racha + 1} días.` : `Con ${r.dia_activo_minutos} minutos ya es un día en movimiento: +${r.dia_activo} XP extra.`
  if (falta > 0) return `Con ${falta} minutos moderados más, llegás a lo que recomienda la OMS por semana.`
  if (fuerza > 0) return `Te ${fuerza === 1 ? 'falta un día' : 'faltan dos días'} de fuerza para completar la recomendación de la OMS.`
  return null
}
/** La semana de la persona contra su propia semana pasada (hasta el mismo día) y su mejor marca. */
function ContraVos({ d }: { d: DatosInicio }) {
  if (!d.xp_pasada && !d.xp_record) return null
  const dif = d.xp_semana - d.xp_pasada, tope = Math.max(d.xp_semana, d.xp_pasada, d.xp_record, 1), record = d.xp_record > 0 && d.xp_semana > d.xp_record
  const fila = (n: string, v: number, c = '') => <div className={'versus ' + c}><span>{n}</span><i style={{ '--v': v / tope } as any} /><b>{fmt(v)}</b></div>
  return <section className="contra-vos"><h2>{record ? 'Es tu mejor semana' : dif > 0 ? `Le vas ganando a tu semana pasada por ${fmt(dif)}` : dif === 0 ? 'Venís igual que la semana pasada' : `A ${fmt(-dif)} XP de tu semana pasada`}</h2>
    {fila('Esta semana', d.xp_semana, 'ahora')}{fila('La pasada, a esta altura', d.xp_pasada)}{d.xp_record > 0 && fila('Tu mejor semana', d.xp_record, 'mejor')}
  </section>
}
/** Una historia argentina por día: la misma que llega por aviso. */
function DelDia() {
  const m = mensajeDelDia()
  return <section className="del-dia"><Figura pose={m.p} ritmo={0.6} /><div><h2>{m.q}</h2><p>{m.t}</p></div></section>
}
/** Cuánto de la recomendación de la OMS lleva la semana. */
export function Recomendado({ s }: { s: DatosInicio['salud'] }) {
  const e = s?.equivalentes ?? 0, f = s?.dias_fuerza ?? 0
  return <section className="oms"><h2>{e >= 150 ? 'Llegaste a lo que recomienda la OMS' : 'Tu semana según la OMS'}</h2>
    <div className="oms-barra" role="img" aria-label={`${e} de 150 minutos equivalentes`}><i style={{ '--v': Math.min(1, e / 300) } as any} /><u /></div>
    <p><b>{fmt(e)}</b> de 150 minutos equivalentes{e >= 300 ? '. Pasaste los 300, donde están los beneficios adicionales' : ''}. <b>{f}</b> de 2 días con fuerza.</p>
    <div className="fila"><A href="/salud">Qué gana tu cuerpo</A><A href="/metodo#salud">Cómo se calcula</A></div></section>
}
export function Lista({ l, hoy }: { l: Actividad[]; hoy: string }) {
  return <ul className="lista">{l.map(a => <li key={a.id}><Icono pose={poseDe(a.deporte, a.pose)} /><span><b>{a.nombre}{a.juntos && <i className="doble">×2</i>}</b><small>{cuando(a.fecha, hoy)}, {horas(a.minutos)}, {nombreEsfuerzo(a.esfuerzo)}{a.kcal ? `, ${fmt(a.kcal)} kcal` : ''}</small></span><em>+{a.xp}</em>
    <Boton tipo="texto" className="solo-icono" aria-label={`Borrar ${a.nombre}`} hacer={async () => {
      await hacer('borrar_actividad', { p_id: a.id })
      avisar('Actividad borrada', { accion: { texto: 'Deshacer', hacer: () => { hacer('cargar_actividad', { p_deporte: a.deporte, p_esfuerzo: a.esfuerzo, p_minutos: a.minutos, p_fecha: a.fecha, p_clave: crypto.randomUUID() }).then(() => avisar('Volvió a tu historial'), e => avisar(e.message, { mal: true })) } } })
    }}><Trash2 /></Boton></li>)}</ul>
}
