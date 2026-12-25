import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { enlace } from '../ruta'
import { Copy, Share2, Undo2, UserPlus } from 'lucide-react'
import qrcode from 'qrcode-generator'
import { hacer, MODO_PRUEBA, motorDatos, refrescar, rpc } from '../datos'
import type { Nivel } from '../Adentro'
import { avisar, Avatar, Boton, compartir, copiar, Estrellas, fmt, Gigante, Hoja, horas, plural } from '../comunes'
import { Figura } from '../Figura'
import { Insignia } from '../Insignia'
import type { Actividad } from './Inicio'

export interface Resultado { antes: number; ahora: number; ganado: number; nivel_antes: Nivel; nivel: Nivel; racha: number; detalle: { motivo: string; puntos: number }[]; insignias: { id: string; nombre: string; detalle: string; forma: number }[]; metas: { periodo: string; estrellas: number }[]; actividad: Actividad }
let actual: Resultado | null = null
const oyen = new Set<() => void>()
export const celebrar = (r: Resultado | null) => { actual = r; oyen.forEach(f => f()) }

export function Celebracion() {
  const r = useSyncExternalStore(f => { oyen.add(f); return () => { oyen.delete(f) } }, () => actual)
  return r ? <Fiesta r={r} key={r.actividad.id} /> : null
}
function Fiesta({ r }: { r: Resultado }) {
  const d = useRef<HTMLDialogElement>(null), [partido, setPartido] = useState(false), subio = r.nivel.orden > r.nivel_antes.orden, n = r.nivel
  const cerrar = () => celebrar(null)
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); return () => x.close() }, [])
  const nombre: Record<string, string> = { actividad: `${r.actividad.nombre}, ${horas(r.actividad.minutos)}`, dia: 'Día en movimiento', juntos: 'Hecho con alguien', meta: 'Meta cumplida' }
  const desde = subio ? 0 : n.hasta ? (r.antes - n.desde) / (n.hasta - n.desde) : 1, hasta = n.hasta ? (r.ahora - n.desde) / (n.hasta - n.desde) : 1
  if (partido) return <JugarJuntos actividad={r.actividad} alCerrar={cerrar} />
  return <dialog ref={d} className="fiesta" aria-label="XP ganado" onCancel={e => { e.preventDefault(); cerrar() }}>
    <div className="papelitos" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--i': i, '--x': (i * 37) % 100, '--g': (i * 71) % 360 } as any} data-f={i % 4} />)}</div>
    <div className="fiesta-dentro">
      <Figura pose={r.actividad.pose} ritmo={1.2} />
      <Gigante valor={r.ganado} desde={0} progreso={Math.min(1, r.ganado / 260)} antes="+" max={200} />
      <h2>{subio ? `Subiste a ${n.nombre}` : r.metas.length ? 'Cumpliste tu meta' : r.ganado === 0 ? 'Registrado' : r.racha > 1 ? `${r.racha} días de racha` : 'Sumaste'}</h2>
      {subio && <p>{n.lema}</p>}
      {r.ganado === 0 && <p>Hoy ya llegaste al máximo de puntos del día. Los minutos quedan igual en tus estadísticas.</p>}
      {r.metas.map((m, i) => <Estrellas key={i} n={m.estrellas} />)}
      <ul className="motivos">{r.detalle.map((x, i) => <li key={i}><span>{nombre[x.motivo] ?? x.motivo}</span><b>+{fmt(x.puntos)}</b></li>)}</ul>
      <div className="avance"><div style={{ '--a': Math.max(0, desde), '--b': hasta } as any}><i /></div><p>{n.hasta ? `Faltan ${fmt(n.hasta - r.ahora)} XP para ${n.siguiente}` : 'Llegaste al nivel más alto'}</p></div>
      {r.insignias.length > 0 && <div className="ganadas">{r.insignias.map(i => <div key={i.id}><Insignia id={i.id} forma={i.forma} /><p><b>{i.nombre}</b>{i.detalle}</p></div>)}</div>}
      <div className="fiesta-pie">
        <Boton className="b-grande" onClick={() => setPartido(true)}><UserPlus />¿Fue con alguien? Vale ×2</Boton>
        <Boton tipo="papel" className="b-grande" onClick={cerrar}>Seguir</Boton>
        <Boton tipo="texto" hacer={async () => { await hacer('borrar_actividad', { p_id: r.actividad.id }); cerrar(); avisar('Deshecho. No se sumó nada.') }}><Undo2 />Deshacer</Boton>
      </div>
    </div>
  </dialog>
}

interface TPartido { codigo: string; jugadores: { id: string; alias: string; color: string; pose: string; confirmado: boolean; minutos: number }[] | null; creador: { id: string } }
/** Código, enlace y QR para que la otra persona cargue lo suyo. Se actualiza solo mientras está abierto. */
export function JugarJuntos({ actividad, alCerrar }: { actividad: Actividad; alCerrar: () => void }) {
  const [p, setP] = useState<TPartido | null>(null), [error, setError] = useState('')
  useEffect(() => {
    let vivo = true, t = 0
    const mirar = async (c: string) => { const x = await rpc<TPartido>('ver_partido', { p_codigo: c }); if (vivo) setP(x) }
    rpc('crear_partido', { p_actividad: actividad.id }).then(async ({ codigo }) => { await mirar(codigo); if (vivo) t = window.setInterval(() => { if (document.visibilityState === 'visible') mirar(codigo).catch(() => { /* reintenta en 4 s */ }) }, 4000) }).catch(e => vivo && setError(e.message))
    return () => { vivo = false; clearInterval(t); refrescar() }
  }, [actividad.id])
  const url = p ? enlace('p=' + p.codigo) : '', otros = p?.jugadores?.filter(j => j.id !== p.creador.id) ?? []
  return <Hoja titulo="Vale doble para los dos" alCerrar={alCerrar}>
    {error ? <p role="alert">{error}</p> : !p ? <p>Armando el código…</p> : <>
      <p>Que la otra persona escanee esto o abra el enlace y cargue lo suyo. Cuando confirmes, los minutos en común suman ×2.</p>
      <Qr texto={url} /><p className="codigo-grande">{p.codigo}</p>
      <div className="fila"><Boton hacer={() => compartir(`Hicimos ${actividad.nombre.toLowerCase()} juntos. Confirmalo en MOVE y sumamos doble:`, url)}><Share2 />Compartir</Boton><Boton tipo="suave" hacer={() => copiar(url)}><Copy />Copiar enlace</Boton></div>
      <ul className="lista jugadores" aria-live="polite">{otros.map(j => <li key={j.id}><Avatar color={j.color} pose={j.pose} /><span><b>{j.alias}</b><small>{horas(j.minutos)}</small></span>
        {j.confirmado ? <em>×2</em> : <Boton tipo="xp" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: j.id, p_ok: true }); setP(await rpc('ver_partido', { p_codigo: p.codigo })); avisar(`Confirmado con ${j.alias}: vale doble`) }}>Estuvo conmigo</Boton>}</li>)}</ul>
      {!otros.length && <p className="nota">Todavía no se sumó nadie. Podés cerrar: te avisamos en el inicio cuando haya alguien para confirmar.</p>}
      {otros.some(o => o.confirmado) && <Boton onClick={alCerrar}>Listo, {plural(otros.filter(o => o.confirmado).length, 'persona sumada', 'personas sumadas')}</Boton>}
      {MODO_PRUEBA && !otros.length && <Boton tipo="suave" hacer={async () => { await (await motorDatos()).simularAmigo!(p.codigo); setP(await rpc('ver_partido', { p_codigo: p.codigo })) }}>Simular que Luna se suma</Boton>}
    </>}
  </Hoja>
}
export function Qr({ texto }: { texto: string }) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make()
  const n = q.getModuleCount(); let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return <svg className="qr" viewBox={`-3 -3 ${n + 6} ${n + 6}`} role="img" aria-label="Código QR del enlace" shapeRendering="crispEdges"><path d={d} /></svg>
}
