import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { enlace } from '../ruta'
import { Copy, Share2, Undo2, UserPlus } from 'lucide-react'
import qrcode from 'qrcode-generator'
import { hacer, MODO_PRUEBA, motorDatos, refrescar, rpc, useDatos } from '../datos'
import { useYo, type Nivel } from '../Adentro'
import { avisar, Avatar, Boton, compartir, copiar, Estrellas, fmt, Gigante, guardado, Hoja, horas, plural, reducido, UN } from '../comunes'
import { consejo } from '../despues'
import { usePremios } from '../premios'
import { festejo, rastroDe } from '../festejo'
import { Cuadro, Figura, poseDe, type Look } from '../Figura'
import { Insignia } from '../Insignia'
import { esCelular, useInstalacion } from '../instalacion'
import { decirMarca, nombreMarca, type MarcaNueva } from '../Marcas'
import { FUENTES } from '../salud'
import { compartirTarjeta } from '../tarjeta'
import { Desbloqueos } from './Desbloqueos'
import { Instalar } from './Instalar'
import { comoFue } from './Intensidad'
import type { Actividad, Catalogo, DatosInicio } from './Inicio'

export interface Resultado { antes: number; ahora: number; ganado: number; nivel_antes: Nivel; nivel: Nivel; racha: number; detalle: { motivo: string; puntos: number }[]; insignias: { id: string; nombre: string; detalle: string; forma: number }[]; metas: { periodo: string; estrellas: number }[]; actividad: Actividad
  /** Récords propios que esta actividad superó. */
  marcas?: MarcaNueva[]
  /** Mejor semana anterior y la actual, si con esto la pasó. */
  record?: [number, number]
  /** Racha que tenía antes de cargar. */
  rachaAntes?: number }
let actual: Resultado | null = null
const oyen = new Set<() => void>()
const mostrar = (r: Resultado | null) => { actual = r; oyen.forEach(f => f()) }
/** Festeja lo cargado. Con los datos que había antes de cargar se sabe si esta pasó a ser su mejor semana. */
export function celebrar(r: Resultado, antes?: DatosInicio) {
  const v = antes?.xp_semana ?? 0, tope = antes?.xp_record ?? 0, esta = !!antes && r.actividad.fecha >= antes.semana[0].fecha
  mostrar({ ...r, rachaAntes: antes?.racha, record: esta && tope > 0 && v <= tope && v + r.ganado > tope ? [tope, v + r.ganado] : undefined })
}
const HITOS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365]
const vibrar = (p: number[]) => { if (!reducido()) navigator.vibrate?.(p) }

export function Celebracion() {
  const r = useSyncExternalStore(f => { oyen.add(f); return () => { oyen.delete(f) } }, () => actual), estado = useInstalacion(), [fijar, setFijar] = useState(false)
  // Fijar la app se propone recién después del primer festejo: primero que la persona vea para qué sirve.
  const cerrar = () => { mostrar(null); if (esCelular && estado !== 'fijada' && !guardado.leer('instalar')) setFijar(true) }
  if (r) return <Fiesta r={r} cerrar={cerrar} key={r.actividad.id} />
  return fijar ? <Instalar primera alCerrar={() => { guardado.poner('instalar', 'visto'); setFijar(false) }} /> : <Desbloqueos />
}

/** El atleta del deporte cargado, que entra a su manera: el que corre llega corriendo, el que salta cae, el que hace yoga aparece despacio. */
function Entra({ pose, n, ...x }: { pose: string; n: number; sobre: string; ropa?: string }) {
  const { entrada } = festejo(pose)
  return <Figura pose={pose} ritmo={entrada === 'calma' ? 1 : 1.2} rastro={rastroDe(entrada, n)} className={'entra-' + entrada} {...x} />
}
/** Tres festejos según lo que pasó: sumar es una hoja breve; un logro ocupa la pantalla; subir de nivel la da vuelta. */
function Fiesta({ r, cerrar }: { r: Resultado; cerrar: () => void }) {
  const d = useRef<HTMLDialogElement>(null), yo = useYo(), { datos: cat } = useDatos<Catalogo>('catalogo'), [partido, setPartido] = useState(false), [puesta, setPuesta] = useState(false), { datos: premios } = usePremios()
  const n = r.nivel, subio = n.orden > r.nivel_antes.orden, racha = r.rachaAntes !== undefined && r.racha > r.rachaAntes && HITOS.includes(r.racha)
  const marcas = r.ganado > 0 ? r.marcas ?? [] : [], marca = marcas[0], dice = (m: MarcaNueva, v: number) => decirMarca(m.clase, v, r.actividad.deporte).join(' ').trim()
  const logro = racha ? 'racha' : r.record ? 'record' : r.metas.length ? 'meta' : r.insignias.length ? 'insignia' : marcas.length ? 'marca' : null, clase = subio ? 'nivel' : logro ? 'logro' : 'suma'
  const ropa = subio && yo.cuerpo !== undefined ? premios?.lista.find(x => x.tipo === 'ropa' && x.regla === 'nivel' && x.cuanto === n.orden) : undefined
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); x.querySelector<HTMLElement>('.b-grande')?.focus({ preventScroll: true }); vibrar(clase === 'suma' ? [18] : clase === 'logro' ? [30, 60, 30] : [40, 60, 40, 60, 140]); return () => x.close() }, [])
  const nombre: Record<string, string> = { actividad: `${r.actividad.nombre}, ${horas(r.actividad.minutos)}`, dia: 'Día en movimiento', juntos: 'Hecho con alguien', meta: 'Meta cumplida', desafio: 'Desafío del grupo' }
  const desde = subio ? 0 : n.hasta ? (r.antes - n.desde) / (n.hasta - n.desde) : 1, hasta = n.hasta ? (r.ahora - n.desde) / (n.hasta - n.desde) : 1
  const pose = poseDe(r.actividad.deporte, r.actividad.pose)
  const titulo = subio ? n.nombre : logro === 'racha' ? `${r.racha} días seguidos` : logro === 'record' ? 'Tu mejor semana' : logro === 'meta' ? 'Meta cumplida' : logro === 'insignia' ? r.insignias[0].nombre : logro === 'marca' ? nombreMarca(marca.clase, r.actividad.deporte)
    : r.racha > 1 ? `${r.racha} días de racha` : festejo(pose).dice
  const c = consejo(r.actividad, cat)
  if (partido) return <JugarJuntos actividad={r.actividad} alCerrar={cerrar} />
  const compartirla = () => compartirTarjeta({ alias: yo.alias, de: yo, pose, negra: subio, detalle: `${r.actividad.nombre}, ${horas(r.actividad.minutos)}`,
    ...(subio ? { numero: String(n.orden), unidad: 'Nivel', titulo: n.nombre, detalle: n.lema } : logro === 'racha' ? { numero: String(r.racha), unidad: 'días seguidos', titulo: 'Racha' } : logro === 'record' ? { numero: fmt(r.record![1]), unidad: UN + ' en la semana', titulo } : logro === 'marca' ? { numero: decirMarca(marca.clase, marca.valor, r.actividad.deporte)[0], unidad: decirMarca(marca.clase, marca.valor, r.actividad.deporte)[1] || r.actividad.nombre.toLowerCase(), titulo } : { numero: '+' + fmt(r.ganado), unidad: UN, titulo: logro ? titulo : r.actividad.nombre, detalle: logro ? undefined : horas(r.actividad.minutos) }) })
  const motivos = <ul className="motivos">{UN === 'kcal' ? <li><span>{nombre.actividad}</span><b>{comoFue(r.actividad)}</b></li> : r.detalle.map((x, i) => <li key={i}><span>{nombre[x.motivo] ?? x.motivo}</span><b>+{fmt(x.puntos)}</b></li>)}</ul>
  const avance = <div className="avance"><div style={{ '--a': Math.max(0, desde), '--b': hasta } as any}><i /></div><p>{n.hasta ? `Faltan ${fmt(n.hasta - r.ahora)} ${UN} para ${n.siguiente}` : 'Llegaste al nivel más alto'}</p></div>
  const otras = (logro === 'marca' && !subio ? marcas.slice(1) : marcas).slice(0, 2)
  const demas = logro === 'insignia' && !subio ? r.insignias.slice(1) : r.insignias
  return <dialog ref={d} className={'fiesta ' + clase} aria-label={titulo} onCancel={e => { e.preventDefault(); cerrar() }} onClick={e => { if (e.target === d.current && clase === 'suma') cerrar() }}>
    <div className="fiesta-dentro">
      {clase === 'suma' ? <>
        <div className="suma-tapa"><Gigante valor={r.ganado} desde={0} antes="+" max={150} /><Entra pose={pose} n={3} sobre="energia" /></div>
        <h2>{titulo}</h2>
      </> : clase === 'nivel' ? <>
        <p className="nivel-numero" aria-hidden="true">{n.orden}</p>
        <Entra pose={pose} n={5} sobre="negro" ropa={puesta ? ropa?.id : undefined} />
        <div className="nivel-nombre"><h2>{n.nombre}</h2><p>{n.lema}</p></div>
      </> : <>
        {logro === 'racha' ? <div className="logro-racha" aria-hidden="true">{Array.from({ length: Math.min(7, r.racha) }, (_, i) => <span key={i} style={{ '--i': i } as any}><Cuadro pose="correr" i={i * 3} sobre="energia" /></span>)}</div>
          : logro === 'record' ? <><Entra pose={pose} n={5} sobre="energia" /><div className="logro-record"><p><span>Tu mejor semana hasta hoy</span><i style={{ '--v': r.record![0] / r.record![1] } as any} /><b>{fmt(r.record![0])}</b></p><p><span>Esta</span><i style={{ '--v': 1 } as any} /><b>{fmt(r.record![1])}</b></p></div></>
          : logro === 'marca' ? <><Entra pose={pose} n={5} sobre="energia" /><div className="logro-record"><p><span>Tu récord anterior</span><i style={{ '--v': marca.antes / marca.valor } as any} /><b>{dice(marca, marca.antes)}</b></p><p><span>Ahora</span><i style={{ '--v': 1 } as any} /><b>{dice(marca, marca.valor)}</b></p></div></>
          : logro === 'meta' ? <><Entra pose={pose} n={5} sobre="energia" />{r.metas.map((m, i) => <Estrellas key={i} n={m.estrellas} />)}</>
          : <div className="logro-insignia"><Insignia id={r.insignias[0].id} /></div>}
        <h2>{titulo}</h2>
        {logro === 'insignia' && <p>{r.insignias[0].detalle}</p>}
      </>}
      {clase !== 'suma' && <p className="fiesta-num"><b>+{fmt(r.ganado)} {UN}</b> por {r.actividad.nombre.toLowerCase()}, {horas(r.actividad.minutos)}</p>}
      {clase === 'suma' && r.ganado > 0 && motivos}
      {otras.length > 0 && <ul className="motivos">{otras.map(m => <li key={m.clase}><span>{nombreMarca(m.clase, r.actividad.deporte)}</span><b>{dice(m, m.valor)}</b></li>)}</ul>}
      {avance}
      {ropa && <div className="gana-ropa"><Cuadro pose="correr" ropa={ropa.id} /><p><b>Ropa nueva</b>{ropa.nombre}</p><Boton tipo="papel" disabled={puesta} hacer={async () => { await hacer('actualizar_perfil', { p_cambios: { ropa: ropa.id } }); setPuesta(true) }}>{puesta ? 'Puesta' : 'Ponérmela'}</Boton></div>}
      {demas.length > 0 && <div className="ganadas">{demas.map(i => <div key={i.id}><Insignia id={i.id} /><p><b>{i.nombre}</b>{i.detalle}</p></div>)}</div>}
      {c && <aside className="consejo"><h3>{c.titulo}</h3><p>{c.texto}</p><a href={FUENTES[c.fuente].url} target="_blank" rel="noreferrer">{FUENTES[c.fuente].cita}</a></aside>}
      <div className="fiesta-pie">
        <Boton className="b-grande" onClick={cerrar}>Seguir</Boton>
        <div className="fila"><Boton tipo="papel" onClick={() => setPartido(true)}><UserPlus />Fue con alguien</Boton><Boton tipo="papel" hacer={compartirla}><Share2 />Compartir</Boton></div>
        <Boton tipo="texto" hacer={async () => { await hacer('borrar_actividad', { p_id: r.actividad.id }); mostrar(null); avisar('Deshecho. No se sumó nada.') }}><Undo2 />Deshacer</Boton>
      </div>
    </div>
  </dialog>
}

interface TPartido { codigo: string; jugadores: (Look & { id: string; alias: string; color: string; pose: string; confirmado: boolean; minutos: number })[] | null; creador: { id: string } }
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
  return <Hoja titulo="¿Con quién fue?" alCerrar={alCerrar}>
    {error ? <p role="alert">{error}</p> : !p ? <p>Armando el código…</p> : <>
      <p>Que la otra persona escanee esto o abra el enlace y cargue lo suyo. Cuando confirmes, les queda marcado como hecho juntos y suma para las insignias de los dos.</p>
      <Qr texto={url} /><p className="codigo-grande">{p.codigo}</p>
      <div className="fila"><Boton hacer={() => compartir(`Hicimos ${actividad.nombre.toLowerCase()} juntos. Sumá lo tuyo en MOVE:`, url)}><Share2 />Compartir</Boton><Boton tipo="suave" hacer={() => copiar(url)}><Copy />Copiar enlace</Boton></div>
      <ul className="lista jugadores" aria-live="polite">{otros.map(j => <li key={j.id}><Avatar de={j} /><span><b>{j.alias}</b><small>{horas(j.minutos)}</small></span>
        {j.confirmado ? <em>Juntos</em> : <Boton tipo="xp" hacer={async () => { await hacer('responder_partido', { p_codigo: p.codigo, p_usuario: j.id, p_ok: true }); setP(await rpc('ver_partido', { p_codigo: p.codigo })); avisar(`Listo: quedó como hecho con ${j.alias}`) }}>Estuvo conmigo</Boton>}</li>)}</ul>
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
