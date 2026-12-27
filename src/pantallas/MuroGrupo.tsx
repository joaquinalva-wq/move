import { useState } from 'react'
import { ArrowLeft, Heart, Megaphone, MessageCircle, SendHorizontal, Trash2 } from 'lucide-react'
import { refrescar, rpc, useDatos } from '../datos'
import { A, ir } from '../ruta'
import { Avatar, avisar, Boton, Confirmar, cuando, Esperando, Fallo, hace, horas, plural, Vacio } from '../comunes'
import type { Ficha } from '../comunidad'
import { Figura } from '../Figura'
import { Gusta } from '../Gusta'

interface Comentario { id: number; texto: string; creado: string; autor: Ficha; mio: boolean; borro: boolean }
interface Entrada extends Ficha { actividad: string; deporte: string; nombre: string; pose_deporte: string; minutos: number; fecha: string; creada: string; soy_yo: boolean; aplausos: number; aplaudi: boolean; quienes: string[]; comentarios: number; charla: Comentario[] }
interface Hoja { hoy: string; entradas: Entrada[]; hay_mas: boolean }
const FESTEJO = ['¡Grande!', '¡Tremendo!', '¡Así se hace!', '¡La próxima voy!'], POR_HOJA = 15, DE_ENTRADA = 5

/** Lo que carga cada uno del grupo, con me gusta y comentarios. Solo lo ve el grupo. */
export function MuroGrupo({ grupo }: { grupo: string }) {
  const [hojas, setHojas] = useState(0), pedido = (i: number) => ({ p_grupo: grupo, p_desde: i * POR_HOJA })
  const { datos: d, error, recargar } = useDatos<Hoja>('muro_grupo', pedido(0)), { datos: u } = useDatos<Hoja>('muro_grupo', pedido(Math.max(0, hojas - 1)))
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando texto="Abriendo el muro…" />
  const falta = hojas ? !!u?.hay_mas : d.entradas.length > DE_ENTRADA || d.hay_mas
  return <section className="muro-grupo"><h2>Muro del grupo</h2>
    {d.entradas.length ? <><p>Lo que carga cada uno aparece acá, y solo lo ve el grupo. Festejalo.</p>
      <div className="muro-l">{hojas ? Array.from({ length: hojas }, (_, i) => <Una key={i} args={pedido(i)} grupo={grupo} />) : d.entradas.slice(0, DE_ENTRADA).map(e => <Tarjeta key={e.actividad} e={e} grupo={grupo} hoy={d.hoy} />)}</div>
      {falta && <Boton tipo="suave" onClick={() => setHojas(hojas + 1)}>Ver más</Boton>}</>
      : <div className="muro-vacio"><Figura pose="salto" /><h2>Estrená el muro</h2><p>Cuando alguien cargue una actividad aparece acá, y el grupo la puede festejar y comentar.</p><A className="b" href="/cargar">Cargar la primera</A></div>}
  </section>
}
function Una({ args, grupo }: { args: Record<string, unknown>; grupo: string }) {
  const { datos: d } = useDatos<Hoja>('muro_grupo', args)
  return d ? <>{d.entradas.map(e => <Tarjeta key={e.actividad} e={e} grupo={grupo} hoy={d.hoy} />)}</> : <Esperando texto="Trayendo más…" />
}
/** A quiénes más les gusta. Lo propio no hace falta decirlo: ya se ve en el corazón. */
function aQuien(e: Entrada) {
  const otros = e.aplausos - (e.aplaudi ? 1 : 0), resto = otros - e.quienes.length
  if (otros < 1) return null
  if (!e.quienes.length) return `Le gusta a ${plural(otros, 'persona', 'personas')}`
  const l = [...e.quienes, ...resto > 0 ? [`${resto} más`] : []]
  return `Le gusta a ${l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0]}`
}
const Firma = ({ e, hoy }: { e: Entrada; hoy: string }) => <header><Avatar de={e} pose={e.pose_deporte} tam={64} /><span><b>{e.soy_yo ? 'Vos' : <A href={'/persona/' + e.id}>{e.alias}</A>}</b><small>{cuando(e.fecha, hoy)}</small></span>
  {!e.soy_yo && <A href={'/mensajes/' + e.id} className="b b-texto alentar" aria-label={`Mandarle aliento a ${e.alias}`}><Megaphone />Alentar</A>}</header>
const Corazon = ({ e }: { e: Entrada }) => e.soy_yo ? <span className="gusta quieta"><Heart /><span>{e.aplausos}</span><span className="solo-lector">me gusta</span></span>
  : <Gusta si={e.aplaudi} n={e.aplausos} mandar={() => rpc('aplaudir', { p_actividad: e.actividad }).then(r => r.aplausos)} />

function Tarjeta({ e, grupo, hoy }: { e: Entrada; grupo: string; hoy: string }) {
  const [abre, setAbre] = useState(false), url = `/grupo/${grupo}/${e.actividad}`, gente = aQuien(e)
  return <article className="publi hecha"><Firma e={e} hoy={hoy} />
    <h3><A href={url}>{e.nombre}</A> <span>{horas(e.minutos)}</span></h3>
    <footer><Corazon e={e} /><button className="gusta" aria-expanded={abre} aria-label={`Comentar, ${plural(e.comentarios, 'comentario', 'comentarios')}`} onClick={() => setAbre(!abre)}><MessageCircle /><span>{e.comentarios}</span></button>{gente && <small>{gente}</small>}</footer>
    {e.comentarios > e.charla.length && <A href={url} className="ver-charla">Ver los {e.comentarios} comentarios</A>}
    <Charla l={e.charla} />
    {abre && <Comentar e={e} grupo={grupo} />}
  </article>
}
function Charla({ l }: { l: Comentario[] }) {
  const [chau, setChau] = useState<Comentario | null>(null)
  return <>{l.length > 0 && <ul className="comentarios">{l.map(c => <li key={c.id}><Avatar de={c.autor} tam={40} /><div><p><b>{c.mio ? 'Vos' : <A href={'/persona/' + c.autor.id}>{c.autor.alias}</A>}</b> <small>{hace(c.creado)}</small></p><p className="publi-texto">{c.texto}</p></div>
    {c.borro && <button className="redondo" aria-label={c.mio ? 'Borrar tu comentario' : `Borrar el comentario de ${c.autor.alias}`} onClick={() => setChau(c)}><Trash2 /></button>}</li>)}</ul>}
    {chau && <Confirmar titulo="¿Borrar el comentario?" texto="No se puede recuperar." si="Borrar" hacer={async () => { await rpc('borrar_comentario', { p_id: chau.id }); refrescar(); avisar('Borrado') }} alCerrar={() => setChau(null)} />}</>
}
function Comentar({ e, grupo }: { e: Entrada; grupo: string }) {
  const [t, setT] = useState(''), mandar = async (x: string) => { await rpc('comentar_actividad', { p_grupo: grupo, p_actividad: e.actividad, p_texto: x }); setT(''); refrescar() }
  return <div className="comentar-corto">{!e.soy_yo && <div className="rapidos">{FESTEJO.map(x => <Boton key={x} tipo="suave" hacer={() => mandar(x)}>{x}</Boton>)}</div>}
    <form onSubmit={x => x.preventDefault()}><label><span className="solo-lector">Tu comentario</span><input value={t} maxLength={500} onChange={x => setT(x.target.value)} placeholder={e.soy_yo ? 'Contá cómo fue' : `Escribile algo a ${e.alias}`} autoComplete="off" enterKeyHint="send" /></label><Boton type="submit" tipo="xp" className="mandar" aria-label="Comentar" disabled={!t.trim()} hacer={() => mandar(t)}><SendHorizontal /></Boton></form></div>
}

/** Una actividad del muro con toda su charla. Es a donde llevan los avisos. */
export function ActividadDelGrupo({ grupo, id }: { grupo: string; id: string }) {
  const { datos: e, error } = useDatos<Entrada & { hoy: string; grupo: string }>('ver_actividad', { p_grupo: grupo, p_actividad: id }), volver = '/grupo/' + grupo
  if (!e) return error ? <Vacio pose="yoga" titulo="Esta actividad ya no está"><p>{error}</p><A className="b" href={volver}>Volver al grupo</A></Vacio> : <Esperando />
  const gente = aQuien(e)
  return <div className="ancho-app muro publi-una"><button className="b b-texto al-muro" onClick={() => ir(volver)}><ArrowLeft />{e.grupo}</button>
    <article className="publi entera hecha"><Firma e={e} hoy={e.hoy} /><h1>{e.nombre} <span>{horas(e.minutos)}</span></h1><footer><Corazon e={e} />{gente && <small>{gente}</small>}</footer></article>
    <section><h2>{e.comentarios ? plural(e.comentarios, 'comentario', 'comentarios') : 'Comentarios'}</h2>{!e.comentarios && <p>{e.soy_yo ? 'Todavía no comentó nadie.' : `Sé la primera persona en festejar a ${e.alias}.`}</p>}<Charla l={e.charla} /><Comentar e={e} grupo={grupo} /></section>
  </div>
}
