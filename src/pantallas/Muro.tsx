import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, ChefHat, ExternalLink, Flag, Heart, Lightbulb, MessageCircle, Plus, SendHorizontal, ShoppingBasket, Store, Tag, Trash2, UtensilsCrossed } from 'lucide-react'
import { useYo } from '../Adentro'
import { hacer, refrescar, rpc, useDatos } from '../datos'
import { avisar, Avatar, Boton, Confirmar, Desplegable, Elegir, Esperando, Fallo, fallo, fecha, guardado, Hoja, plural, Vacio } from '../comunes'
import type { Ficha } from '../comunidad'
import { A, enlace, ir } from '../ruta'
import { Whatsapp } from '../comunes'
import { FUENTES, PLATO } from '../salud'
import { Mesa } from './Mesa'

type Tipo = 'receta' | 'producto' | 'marca' | 'libro' | 'emprendimiento' | 'idea'
interface Publi { id: string; tipo: Tipo; titulo: string; texto: string; enlace: string | null; creado: string; autor: Ficha; mia: boolean; oculta: boolean; gustan: number; me_gusta: boolean; comentarios: number }
interface Entera extends Publi { charla: { id: number; texto: string; creado: string; autor: Ficha; mio: boolean; oculto: boolean }[] }
/** Cada clase tiene su dibujo y su color. El color nunca va solo: siempre lleva el nombre al lado. */
const TIPOS: { id: Tipo; nombre: string; varios: string; icono: ReactNode; titulo: string; texto: string }[] = [
  { id: 'receta', nombre: 'Receta', varios: 'Recetas', icono: <ChefHat />, titulo: 'Tarta de zapallitos', texto: 'Qué lleva, cómo se hace y cuánto tarda.' },
  { id: 'producto', nombre: 'Producto', varios: 'Productos', icono: <ShoppingBasket />, titulo: 'Pasta de maní sin azúcar', texto: 'Qué es, cómo lo usás y dónde se consigue.' },
  { id: 'marca', nombre: 'Marca', varios: 'Marcas', icono: <Tag />, titulo: 'El nombre de la marca', texto: 'Qué hace y por qué la recomendás.' },
  { id: 'libro', nombre: 'Libro', varios: 'Libros', icono: <BookOpen />, titulo: 'Título y autor', texto: 'De qué trata y qué te dejó.' },
  { id: 'emprendimiento', nombre: 'Emprendimiento', varios: 'Emprendimientos', icono: <Store />, titulo: 'Viandas del barrio', texto: 'Qué ofrece, en qué zona y cómo se pide. Si es tuyo, contalo.' },
  { id: 'idea', nombre: 'Idea', varios: 'Ideas', icono: <Lightbulb />, titulo: 'Fruta cortada en la heladera', texto: 'Eso que te funciona y le puede servir a alguien más.' },
]
const de = (t: Tipo) => TIPOS.find(x => x.id === t)!
const hace = (t: string) => { const m = Math.max(0, (Date.now() - Date.parse(t)) / 6e4); return m < 1 ? 'recién' : m < 60 ? `hace ${Math.round(m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : m < 1440 * 7 ? `hace ${plural(Math.round(m / 1440), 'día', 'días')}` : fecha(new Date(t).toLocaleDateString('sv'), { day: 'numeric', month: 'long' }) }
const sitio = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }

export function Muro() {
  const doce = (useYo().base ?? 0) >= 12, [tipo, setTipo] = useState<Tipo | ''>(''), [orden, setOrden] = useState<'gusta' | 'nuevo'>('gusta'), [paginas, setPaginas] = useState(1), [nueva, setNueva] = useState(false)
  const { datos: d, error, recargar } = useDatos<{ total: number; publicaciones: Publi[] }>(doce ? 'muro' : null, { p_tipo: tipo || null, p_orden: orden, p_desde: 0 })
  const elegir = (f: () => void) => { f(); setPaginas(1) }
  if (!doce) return <div className="ancho-app muro"><Tapa /><section><h2>El muro abre pronto</h2><p>Falta una actualización para poder publicar. Mientras tanto, acá va lo básico.</p></section><Basico abierto /></div>
  const vacio = d && !d.publicaciones.length
  return <div className="ancho-app muro">
    <Tapa publicar={() => setNueva(true)} />
    <div className="muro-filtros"><Elegir clase="fichas-tipo" etiqueta="Qué querés ver" valor={tipo} cambiar={v => elegir(() => setTipo(v))} opciones={[{ id: '' as const, nombre: 'Todo' }, ...TIPOS.map(t => ({ id: t.id, nombre: <>{t.icono}{t.varios}</> }))]} />
      <Elegir clase="chicos" etiqueta="Orden" valor={orden} cambiar={v => elegir(() => setOrden(v))} opciones={[{ id: 'gusta', nombre: 'Lo que más gusta' }, { id: 'nuevo', nombre: 'Lo nuevo' }]} /></div>
    {!d ? error ? <Fallo error={error} recargar={recargar} /> : <Esperando texto="Poniendo la mesa…" />
      : vacio ? <section className="muro-vacio"><Tipito t={tipo || 'receta'} /><h2>{tipo ? `Todavía no hay ${de(tipo).varios.toLowerCase()}` : 'La mesa está puesta'}</h2><p>{tipo ? 'La primera puede ser la tuya.' : 'Falta tu receta, esa marca que siempre recomendás o el libro que te sirvió.'}</p><Boton onClick={() => setNueva(true)}><Plus />Publicar</Boton></section>
      : <div className="muro-l">{Array.from({ length: paginas }, (_, i) => <Pagina key={`${tipo}${orden}${i}`} tipo={tipo} orden={orden} desde={i * 20} />)}</div>}
    {d && d.total > paginas * 20 && <Boton tipo="suave" onClick={() => setPaginas(paginas + 1)}>Ver más</Boton>}
    <Basico abierto={!!vacio && !tipo} />
    <p className="nota">Son recomendaciones de personas: no las hace MOVE, no son consejo médico y nadie paga por aparecer.</p>
    {nueva && <Publicar tipo={tipo || 'receta'} alCerrar={() => setNueva(false)} listo={() => { setNueva(false); setTipo(''); setOrden('nuevo'); setPaginas(1) }} />}
  </div>
}
const Tapa = ({ publicar }: { publicar?: () => void }) => <header className="muro-tapa"><div><h1>Comer bien, entre todos</h1><p>Recetas, productos, marcas, libros y emprendimientos que recomienda la gente de MOVE.</p>{publicar && <Boton onClick={publicar}><Plus />Publicar</Boton>}</div><Mesa /></header>
const Basico = ({ abierto }: { abierto?: boolean }) => <div className="desplegables"><Desplegable id="comer-basico" abierto={abierto} titulo="Lo básico" dato="Las referencias de la OMS">
  <dl className="basico">{PLATO.map(x => <div key={x.que}><dt><b>{x.cuanto}</b> {x.que}</dt><dd>{x.como}</dd></div>)}</dl>
  <p className="nota"><a href={FUENTES.comida.url} target="_blank" rel="noreferrer">{FUENTES.comida.cita}</a>. Información general: ante una condición de salud, consultá a un profesional.</p>
  <A className="b b-suave" href="/salud">Armar tu plato<ArrowRight /></A></Desplegable></div>
const Tipito = ({ t }: { t: Tipo }) => <span className="tipito" data-t={t} aria-hidden="true">{de(t).icono}</span>

function Pagina({ tipo, orden, desde }: { tipo: Tipo | ''; orden: 'gusta' | 'nuevo'; desde: number }) {
  const { datos: d } = useDatos<{ publicaciones: Publi[] }>('muro', { p_tipo: tipo || null, p_orden: orden, p_desde: desde })
  if (!d) return <Esperando texto="Poniendo la mesa…" />
  return <>{d.publicaciones.map((p, i) => <article key={p.id} className={'publi' + (orden === 'gusta' && !desde && !i && p.gustan > 0 ? ' primera' : '')} data-t={p.tipo}><Firma p={p} />
    <h2><A href={'/alimentacion/' + p.id}>{p.titulo}</A></h2>{p.texto && <p className="publi-texto">{p.texto}</p>}
    <footer><Gusta p={p} /><A href={'/alimentacion/' + p.id} className="b b-texto" aria-label={plural(p.comentarios, 'comentario', 'comentarios')}><MessageCircle />{p.comentarios}</A>{p.enlace && <Enlace u={p.enlace} />}</footer></article>)}</>
}
const Firma = ({ p }: { p: Publi }) => <header><Tipito t={p.tipo} /><span><b>{de(p.tipo).nombre}</b><small>{p.mia ? 'La publicaste vos' : <A href={'/persona/' + p.autor.id}>{p.autor.alias}</A>}, {hace(p.creado)}</small></span><Avatar de={p.autor} tam={44} /></header>
const Enlace = ({ u }: { u: string }) => <a className="b b-texto publi-enlace" href={u} target="_blank" rel="nofollow noopener noreferrer ugc"><ExternalLink /><span>{sitio(u)}</span></a>
/** Responde al instante y no reordena la lista bajo el dedo. */
function Gusta({ p }: { p: Publi }) {
  const [si, setSi] = useState(p.me_gusta), [n, setN] = useState(p.gustan)
  useEffect(() => { setSi(p.me_gusta); setN(p.gustan) }, [p.me_gusta, p.gustan])
  return <button className="gusta" aria-pressed={si} aria-label={`Me gusta, ${n}`} onClick={() => { const x = !si; setSi(x); setN(n + (x ? 1 : -1)); rpc('gustar', { p_id: p.id, p_si: x }).then((k: any) => setN(k), e => { setSi(!x); setN(n); fallo(e) }) }}><Heart /><span>{n}</span></button>
}

export function Publicacion({ id }: { id: string }) {
  const { datos: p, error, recargar } = useDatos<Entera>('ver_publicacion', { p_id: id }), [t, setT] = useState(''), [chau, setChau] = useState<{ comentario: number | null } | null>(null), [mal, setMal] = useState<{ comentario: number | null } | null>(null)
  if (!p) return error ? <Vacio pose="yoga" titulo="Esta publicación ya no está"><p>{error}</p><A className="b" href="/alimentacion">Volver al muro</A></Vacio> : <Esperando />
  const x = de(p.tipo)
  return <div className="ancho-app muro publi-una"><button className="b b-texto al-muro" onClick={() => ir('/alimentacion')}><ArrowLeft />Al muro</button>
    <article className="publi entera" data-t={p.tipo}><Firma p={p} /><h1>{p.titulo}</h1>{p.oculta && <p className="problema">Está oculta mientras la revisamos. Solo la ves vos.</p>}{p.texto && <p className="publi-texto">{p.texto}</p>}
      <footer><Gusta p={p} /><Whatsapp texto={`${x.nombre} que vi en MOVE: ${p.titulo}`} url={enlace('ir=alimentacion/' + p.id)} clase="b-suave">Pasar</Whatsapp>{p.enlace && <Enlace u={p.enlace} />}
        {p.mia ? <Boton tipo="texto" onClick={() => setChau({ comentario: null })}><Trash2 />Borrar</Boton> : <Boton tipo="texto" onClick={() => setMal({ comentario: null })}><Flag />Avisar</Boton>}</footer></article>
    <section><h2>{p.charla.length ? plural(p.charla.length, 'comentario', 'comentarios') : 'Comentarios'}</h2>
      {p.charla.length > 0 ? <ul className="comentarios">{p.charla.map(c => <li key={c.id}><Avatar de={c.autor} tam={44} /><div><p><b>{c.autor.alias}</b> <small>{hace(c.creado)}{c.oculto && ', oculto mientras lo revisamos'}</small></p><p className="publi-texto">{c.texto}</p></div>
        <button className="redondo" aria-label={c.mio || p.mia ? `Borrar el comentario de ${c.autor.alias}` : `Avisar por el comentario de ${c.autor.alias}`} onClick={() => c.mio || p.mia ? setChau({ comentario: c.id }) : setMal({ comentario: c.id })}>{c.mio || p.mia ? <Trash2 /> : <Flag />}</button></li>)}</ul> : <p>¿La probaste? ¿Le cambiarías algo? Contalo.</p>}
      <form className="comentar" onSubmit={e => e.preventDefault()}><label className="campo"><span>Tu comentario</span><textarea rows={2} maxLength={500} value={t} onChange={e => setT(e.target.value)} /></label><Boton type="submit" disabled={!t.trim()} hacer={async () => { await hacer('comentar', { p_id: id, p_texto: t }); setT(''); await recargar() }}><SendHorizontal />Comentar</Boton></form></section>
    {chau && <Confirmar titulo={chau.comentario ? '¿Borrar el comentario?' : '¿Borrar la publicación?'} texto={chau.comentario ? 'No se puede recuperar.' : 'Se borra con sus comentarios y sus me gusta. No se puede recuperar.'} si="Borrar" hacer={async () => { await rpc('borrar_del_muro', { p_id: id, p_comentario: chau.comentario }); if (!chau.comentario) ir('/alimentacion', true); refrescar(); avisar('Borrado') }} alCerrar={() => setChau(null)} />}
    {mal && <Confirmar titulo="¿Avisar que está mal?" texto="Sirve para publicidad engañosa, insultos o consejos peligrosos. Con el aviso de tres personas se oculta solo, y después lo revisamos. Nadie sabe quién avisó." si="Avisar" hacer={async () => { await hacer('denunciar', { p_id: id, p_comentario: mal.comentario }); avisar('Gracias. Lo vamos a revisar.') }} alCerrar={() => setMal(null)} />}
  </div>
}

function Publicar({ tipo, alCerrar, listo }: { tipo: Tipo; alCerrar: () => void; listo: () => void }) {
  const borrador = JSON.parse(guardado.leer('publi') ?? 'null'), [x, setX] = useState<{ tipo: Tipo; titulo: string; texto: string; enlace: string }>(borrador ?? { tipo, titulo: '', texto: '', enlace: '' }), t = de(x.tipo)
  const pon = (c: Partial<typeof x>) => { const y = { ...x, ...c }; setX(y); guardado.poner('publi', y.titulo || y.texto || y.enlace ? JSON.stringify(y) : null) }, url = x.enlace.trim() && !/^https?:\/\//i.test(x.enlace.trim()) ? 'https://' + x.enlace.trim() : x.enlace.trim().replace(/^http:/i, 'https:')
  return <Hoja titulo="Publicar" alCerrar={alCerrar}><form className="apilar" onSubmit={e => e.preventDefault()}>
    <Elegir clase="tipos-publi" etiqueta="Qué vas a compartir" valor={x.tipo} cambiar={v => pon({ tipo: v })} opciones={TIPOS.map(o => ({ id: o.id, nombre: <><Tipito t={o.id} />{o.nombre}</> }))} />
    <label className="campo"><span>Título</span><input maxLength={80} value={x.titulo} placeholder={t.titulo} onChange={e => pon({ titulo: e.target.value })} /></label>
    <label className="campo"><span>Contalo</span><textarea rows={5} maxLength={1500} value={x.texto} placeholder={t.texto} onChange={e => pon({ texto: e.target.value })} /></label>
    <label className="campo"><span>Enlace, si tiene</span><input inputMode="url" autoCapitalize="none" maxLength={250} value={x.enlace} placeholder="instagram.com/…" onChange={e => pon({ enlace: e.target.value })} /></label>
    <p className="nota">Lo ven, con tu alias y tu atleta, todas las personas que usan MOVE. No pongas teléfonos ni direcciones particulares.</p>
    <Boton type="submit" className="b-grande" disabled={x.titulo.trim().length < 3 || !x.texto.trim()} hacer={async () => { await hacer('publicar', { p_tipo: x.tipo, p_titulo: x.titulo, p_texto: x.texto, p_enlace: url || null }); guardado.poner('publi', null); avisar('Publicado. Gracias por compartirlo.'); listo() }}><UtensilsCrossed />Publicar</Boton></form></Hoja>
}
