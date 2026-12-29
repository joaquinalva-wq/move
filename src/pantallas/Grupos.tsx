import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChartColumn, Copy, LogOut, Plus, Share2, Shuffle, Tv, UserMinus, Users } from 'lucide-react'
import { hacer, rpc, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A, enlace, ir, useRuta } from '../ruta'
import { MuroGrupo } from './MuroGrupo'
import { Novedades } from './Novedades'
import { avisar, Avatar, Boton, compartir, Confirmar, copiar, Elegir, Esperando, Fallo, fallo, fecha, fmt, Hoja, Llave, plural, sumarDias, Vacio, UN, hoyLocal, Whatsapp } from '../comunes'
import { Cuadro, Figura, Icono } from '../Figura'
import { COLORES } from './Ingresar'
import { Qr } from './Celebracion'
import { Tabla } from './Ranking'
import { Juntos } from './Juntos'
import { EntreTodos, MODOS, nombreModo, useConjunto, useModos, type Bando, type Modo } from './EntreTodos'
import { useComunidad } from '../comunidad'

interface G { id: string; nombre: string; codigo: string; color: string; miembros: number; publico?: boolean; tipo?: string; soy_duenio?: boolean; modo?: Modo }
interface C { id: string; nombre: string; codigo: string; tamanio: number; inicio: string; fin: string; equipos: number; participo: boolean }
interface Datos { mios: G[]; publicos: G[]; competencias: C[] }
const tam = (n: number) => n === 1 ? 'Individual' : `Equipos de ${n}`
const clase = (g: G) => g.tipo === 'empresa' ? 'de empresa' : g.tipo === 'colegio' ? 'de colegio' : g.publico ? 'público' : 'privado'

/** Sirve tanto el código solo como el enlace entero pegado. */
const soloCodigo = (x: string) => (x.match(/[?&]i=(\w+)/)?.[1] ?? x).replace(/\W/g, '').toUpperCase().slice(0, 10)

export function Grupos() {
  const { datos: d, error, recargar } = useDatos<Datos>('mis_grupos'), [abre, setAbre] = useState<'grupo' | 'competencia' | null>(null), [cod, setCod] = useState('')
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const h = hoyLocal()
  return <div className="ancho-app grupos">
    <Juntos en="grupos" />
    <h1>Grupos</h1>
    <section><div className="titulo"><h2>Tus grupos</h2><Boton tipo="suave" onClick={() => setAbre('grupo')}><Plus />Crear</Boton></div>
      {d.mios.length ? <div className="grupos-l">{d.mios.map((g, i) => <A key={g.id} href={'/grupo/' + g.id} data-c={g.color}><b>{g.nombre}</b><small>{plural(g.miembros, 'persona', 'personas')}, {g.modo ? nombreModo(g.modo) : clase(g).replace('de ', '')}</small><Cuadro pose={['correr', 'patada', 'baile', 'raqueta', 'salto'][i % 5]} sobre={g.color} /></A>)}</div>
        : <p>Un grupo puede sumar en equipo o competir, como prefieran. Creá uno para tus amigos, tu curso o tu trabajo, y mandalo a su grupo de WhatsApp.</p>}
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>¿Te pasaron un código?</span><input value={cod} autoCapitalize="characters" autoComplete="off" placeholder="PADEL234" onChange={e => setCod(soloCodigo(e.target.value))} /></label>
        <Boton type="submit" falta={cod.length < 6 && 'Escribí el código que te pasaron: son 6 letras y números, o más.'} hacer={async () => { const i = await rpc('invitacion', { p_codigo: cod }); if (!i) throw new Error('Ese código no corresponde a ningún grupo ni competencia.'); ir((i.clase === 'actividad' ? '/p/' : '/i/') + cod) }}>Unirme</Boton></form>
    </section>
    <section><div className="titulo"><h2>Competencias</h2><Boton tipo="suave" onClick={() => setAbre('competencia')}><Plus />Lanzar</Boton></div>
      {d.competencias.length ? <div className="competencias">{d.competencias.map(c => <A href={'/competencia/' + c.id} key={c.id} className={c.fin < h ? 'fin' : ''}>
        <span className="competencia-figs">{['correr', 'salto', 'raqueta', 'patada'].slice(0, Math.max(2, c.tamanio)).map(p => <Icono key={p} pose={p} />)}</span>
        <span><b>{c.nombre}</b><small>{tam(c.tamanio)}, {c.tamanio === 1 ? plural(c.equipos, 'participante', 'participantes') : plural(c.equipos, 'equipo', 'equipos')}</small><small>{c.fin < h ? 'Terminó el ' + fecha(c.fin) : c.inicio > h ? 'Empieza el ' + fecha(c.inicio) : 'Hasta el ' + fecha(c.fin)}{c.participo ? '. Estás adentro' : ''}</small></span><ArrowRight /></A>)}</div>
        : <p>De a uno o en equipos de dos, tres o cuatro, con fecha de cierre. Lanzá la primera.</p>}
    </section>
    {d.publicos.length > 0 && <section><h2>Abiertos a cualquiera</h2><ul className="lista">{d.publicos.map(g => <li key={g.id}><span className="muestra" data-c={g.color} /><span><b>{g.nombre}</b><small>{plural(g.miembros, 'persona', 'personas')}{g.modo && ', ' + nombreModo(g.modo)}</small></span><Boton tipo="suave" hacer={async () => { await hacer('unirse_grupo', { p_codigo: g.codigo }); avisar(`Ya estás en ${g.nombre}`); ir('/grupo/' + g.id) }}>Sumarme</Boton></li>)}</ul></section>}
    {abre === 'grupo' && <CrearGrupo alCerrar={() => setAbre(null)} />}
    {abre === 'competencia' && <CrearCompetencia alCerrar={() => setAbre(null)} />}
  </div>
}
const EQUIPOS = ['Equipo Norte', 'Equipo Sur', '', '']
/** Qué falta para que los equipos queden bien, o nada si están listos. */
const faltaEquipos = (m: Modo, eq: string[]) => { const n = eq.map(x => x.trim()).filter(Boolean); return m !== 'equipos' ? null : n.length < 2 ? 'Poné el nombre de dos equipos, por lo menos.' : n.some(x => x.length < 2) ? 'Cada equipo lleva un nombre de 2 letras o más.' : new Set(n.map(x => x.toLowerCase())).size < n.length ? 'Hay dos equipos con el mismo nombre.' : null }
/** Cómo va a jugar el grupo. Se elige al crearlo y se puede cambiar después. */
function ElegirModo({ modo, setModo, eq, setEq, minimo = 2 }: { modo: Modo; setModo: (m: Modo) => void; eq: string[]; setEq: (e: string[]) => void; minimo?: number }) {
  return <><Elegir clase="como-fue" etiqueta="Modo del grupo" valor={modo} cambiar={setModo} opciones={MODOS} />
    {modo === 'equipos' && <fieldset className="nombres-equipos"><legend>Cómo se llaman los equipos</legend>{eq.map((x, i) => <label className="campo" key={i}><span>{i < minimo ? `Equipo ${i + 1}` : `Equipo ${i + 1}, si hace falta`}</span><input maxLength={30} value={x} onChange={e => setEq(eq.map((y, k) => k === i ? e.target.value : y))} /></label>)}
      <p className="nota">Quien entra va al equipo con menos gente, y después puede cambiarse.</p></fieldset>}</>
}
function CambiarModo({ g, equipos, alCerrar }: { g: G; equipos: Bando[]; alCerrar: () => void }) {
  const antes = [...equipos].sort((a, b) => a.orden - b.orden).map(e => e.nombre), [modo, setModo] = useState<Modo>(g.modo ?? 'competencia'), [eq, setEq] = useState(antes.length ? [...antes, '', '', ''].slice(0, 4) : EQUIPOS)
  return <Hoja titulo="Cómo quieren jugar" alCerrar={alCerrar}><form className="apilar" onSubmit={e => e.preventDefault()}><ElegirModo {...{ modo, setModo, eq, setEq }} />
    <p>Lo ve todo el grupo. Las actividades y las calorías no cambian: solo cambia cómo se muestran.</p>
    <Boton type="submit" className="b-grande" falta={faltaEquipos(modo, eq)} hacer={async () => { await hacer('cambiar_modo', { p_grupo: g.id, p_modo: modo, p_equipos: modo === 'equipos' ? eq.filter(x => x.trim()) : null }); alCerrar(); avisar('Listo, el grupo ya está en ' + nombreModo(modo)) }}>Guardar</Boton></form></Hoja>
}
function CrearGrupo({ alCerrar }: { alCerrar: () => void }) {
  const panel = (useYo().base ?? 0) >= 9, [n, setN] = useState(''), [pub, setPub] = useState(false), [tipo, setTipo] = useState('grupo'), [color, setColor] = useState('celeste')
  const modos = useModos(), [modo, setModo] = useState<Modo>('competencia'), [eq, setEq] = useState(EQUIPOS), [hecho, setHecho] = useState<G>()
  const seguir = () => { alCerrar(); ir((panel && tipo !== 'grupo' ? '/panel/' : '/grupo/') + hecho!.id) }
  if (hecho) return <Hoja titulo={hecho.nombre + ' está listo'} alCerrar={seguir}><Mandalo g={hecho} dice={modos ? segunModo(modo) : undefined} seguir={seguir} /></Hoja>
  return <Hoja titulo="Crear grupo" alCerrar={alCerrar}><form className="apilar" onSubmit={e => e.preventDefault()}>
    <label className="campo"><span>Nombre</span><input maxLength={40} value={n} onChange={e => setN(e.target.value)} placeholder="Los del lunes" /></label>
    {modos && <div className="pregunta"><h3>¿Cómo quieren jugar?</h3><ElegirModo {...{ modo, setModo, eq, setEq }} /></div>}
    <Elegir etiqueta="Tipo" valor={tipo} cambiar={setTipo} opciones={[{ id: 'grupo', nombre: 'Amigos, curso o club' }, { id: 'empresa', nombre: 'Empresa' }, ...panel ? [{ id: 'colegio', nombre: 'Colegio' }] : []]} />
    {panel && tipo !== 'grupo' && <p className="nota">Vas a tener un panel con los totales del grupo, un informe y un afiche para imprimir, y una pantalla para la tele.</p>}
    <Elegir etiqueta="Color" clase="colores" valor={color} cambiar={setColor} opciones={COLORES.map(([id, n]) => ({ id, nombre: <><i className="muestra" data-c={id} /><i className="solo-lector">{n}</i></> }))} />
    <Llave valor={pub} cambiar={setPub} ayuda={pub ? 'Aparece en la lista y cualquiera se puede sumar.' : 'Solo entra quien tenga el enlace o el código.'}>Abierto a cualquiera</Llave>
    <Boton type="submit" className="b-grande" falta={n.trim().length < 3 ? 'Poné el nombre del grupo, de 3 letras o más.' : modos && faltaEquipos(modo, eq)} hacer={async () => { const g = await hacer('crear_grupo', { p_nombre: n, p_publico: pub, p_tipo: tipo, p_color: color, ...modos && { p_modo: modo, p_equipos: modo === 'equipos' ? eq.filter(x => x.trim()) : null } }); setHecho(g) }}>Crear y mandar por WhatsApp</Boton>
  </form></Hoja>
}
function CrearCompetencia({ alCerrar }: { alCerrar: () => void }) {
  const h = hoyLocal(), [n, setN] = useState(''), [t, setT] = useState(2), [i, setI] = useState(h), [f, setF] = useState(sumarDias(h, 27)), [pub, setPub] = useState(false), [hecho, setHecho] = useState<C>()
  const seguir = () => { alCerrar(); ir('/competencia/' + hecho!.id) }
  if (hecho) return <Hoja titulo={hecho.nombre + ' está lista'} alCerrar={seguir}><Mandalo g={hecho} dice="sumás calorías y competimos con fecha de cierre" seguir={seguir} /></Hoja>
  return <Hoja titulo="Lanzar una competencia" alCerrar={alCerrar}><form className="apilar" onSubmit={e => e.preventDefault()}>
    <label className="campo"><span>Nombre</span><input maxLength={40} value={n} onChange={e => setN(e.target.value)} placeholder="Copa de invierno" /></label>
    <Elegir etiqueta="Formato" valor={t} cambiar={setT} opciones={[1, 2, 3, 4].map(x => ({ id: x, nombre: x === 1 ? 'Individual' : `De a ${x}` }))} />
    <div className="fila"><label className="campo"><span>Empieza</span><input type="date" min={h} value={i} onChange={e => setI(e.target.value)} /></label><label className="campo"><span>Termina</span><input type="date" min={i} value={f} onChange={e => setF(e.target.value)} /></label></div>
    <Llave valor={pub} cambiar={setPub} ayuda={pub ? 'La ve y se puede anotar cualquiera.' : 'Solo entra quien tenga el enlace.'}>Abierta a cualquiera</Llave>
    <Boton type="submit" className="b-grande" falta={n.trim().length < 3 && 'Poné el nombre de la competencia, de 3 letras o más.'} hacer={async () => { const c = await hacer('crear_competencia', { p_nombre: n, p_tamanio: t, p_inicio: i, p_fin: f, p_publica: pub }); setHecho(c) }}>Crear y mandar por WhatsApp</Boton>
  </form></Hoja>
}
const invitacion = (nombre: string, dice = 'sumás calorías y jugamos entre nosotros') => `Sumate a «${nombre}» en MOVE. Cargás lo que te movés, ${dice}. Gratis, sin instalar nada. Entrá por acá y quedás adentro:`
const segunModo = (m?: Modo | null) => m === 'equipo' ? 'y todo se suma: vamos en equipo' : m === 'equipos' ? 'sumás para tu equipo y nos damos un empujón entre todos' : undefined
/** Lo que se ve apenas se crea un grupo o una competencia: mandarlo es el paso que lo pone en marcha. */
function Mandalo({ g, dice, seguir }: { g: { nombre: string; codigo: string }; dice?: string; seguir: () => void }) {
  const url = enlace('i=' + g.codigo)
  return <div className="mandalo"><Figura pose="salto" rastro={1} /><p>Elegí el grupo de WhatsApp y mandalo. Cada uno que toca el enlace crea su usuario y <b>queda adentro solo</b>.</p>
    <Whatsapp texto={invitacion(g.nombre, dice)} url={url} clase="b-grande" alTocar={() => setTimeout(seguir, 800)}>Mandar por WhatsApp</Whatsapp>
    <div className="fila"><Boton tipo="suave" hacer={() => copiar(url)}><Copy />Copiar enlace</Boton><Boton tipo="texto" onClick={seguir}>Ahora no</Boton></div></div>
}
function Invitar({ codigo, nombre, dice }: { codigo: string; nombre: string; dice?: string }) {
  const [ver, setVer] = useState(false), url = enlace('i=' + codigo), texto = invitacion(nombre, dice)
  return <><Whatsapp texto={texto} url={url}>Invitar por WhatsApp</Whatsapp><Boton tipo="papel" onClick={() => setVer(true)}><Share2 />Otra forma</Boton>{ver && <Hoja titulo={'Invitar a ' + nombre} alCerrar={() => setVer(false)}>
    <p>Quien escanea el código o abre el enlace crea su usuario y queda adentro.</p><Qr texto={url} /><p className="codigo-grande">{codigo}</p><div className="fila"><Boton tipo="suave" hacer={() => copiar(url)}><Copy />Copiar enlace</Boton><Boton tipo="suave" hacer={() => compartir(texto, url)}><Share2 />Por otra app</Boton></div></Hoja>}</>
}
export function Grupo({ id }: { id: string }) {
  const { datos: d, error, recargar } = useDatos<Datos>('mis_grupos'), yo = useYo(), panel = (yo.base ?? 0) >= 9, [gente, setGente] = useState(false), [chau, setChau] = useState<{ id: string; alias?: string } | null>(null)
  const modos = useModos(), { datos: t } = useConjunto(id), trece = (yo.base ?? 0) >= 13, [ver, setVer] = useState(trece ? 'muro' : 'ranking'), [cambia, setCambia] = useState(false)
  const desafio = useComunidad()?.desafios.find(x => x.grupo === id)
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const g = d.mios.find(x => x.id === id)
  if (!g) return <Vacio pose="caminar" titulo="No estás en este grupo"><p>Pedile el enlace a alguien que esté adentro.</p><A className="b" href="/grupos">Ver mis grupos</A></Vacio>
  const modo = g.modo ?? 'competencia', compite = modo === 'competencia', novedades = <Novedades grupo={id} desafio={desafio} />, ranking = <section><h2>Ranking del grupo</h2><Tabla grupo={id} gente={t?.integrantes} /></section>, invitar = <Invitar codigo={g.codigo} nombre={g.nombre} dice={segunModo(modo)} />
  const quitar = async (u: string, n?: string) => { await rpc('quitar_de_grupo', { p_grupo: id, p_usuario: u }); if (u === yo.id) { ir('/grupos', true); avisar(`Saliste de ${g.nombre}`) } else avisar(`${n} ya no está en el grupo`); await hacer('mis_grupos') }
  return <div className="ancho-app"><header className="tapa-grupo" data-c={g.color}><div><h1>{g.nombre}</h1><p>{plural(g.miembros, 'persona', 'personas')}, grupo {clase(g)}{g.modo && ', ' + nombreModo(g.modo)}</p><div className="fila">{g.miembros > 1 && invitar}<Boton tipo="papel" onClick={() => setGente(true)}><Users />Integrantes</Boton>{g.soy_duenio && panel && <A href={'/panel/' + id} className="b b-papel"><ChartColumn />Panel</A>}</div></div><Figura pose="salto" sobre={g.color} rastro={2} /></header>
    {g.miembros === 1 && <section className="falta-gente"><Figura pose="baile" /><div><h2>Falta tu gente</h2><p>Mandalo al grupo de WhatsApp. Cada uno que toca el enlace crea su usuario y queda adentro.</p>{invitar}</div></section>}
    {trece ? <>
      <Elegir etiqueta="Qué ver del grupo" clase={compite ? 'mitades tercios' : 'mitades'} valor={ver} cambiar={setVer} opciones={[{ id: 'muro', nombre: 'Muro' }, ...compite ? [{ id: 'ranking', nombre: 'Ranking' }] : [], { id: 'todos', nombre: modo === 'equipos' ? 'Equipos' : 'Entre todos' }]} />
      {ver === 'muro' ? <MuroGrupo grupo={id} /> : ver === 'ranking' && compite ? ranking : <EntreTodos grupo={id}>{novedades}</EntreTodos>}</>
      : !compite ? <EntreTodos grupo={id}>{novedades}</EntreTodos> : <>
        {novedades}
        {modos && <Elegir etiqueta="Qué ver del grupo" clase="mitades" valor={ver} cambiar={setVer} opciones={[{ id: 'ranking', nombre: 'Ranking' }, { id: 'todos', nombre: 'Entre todos' }]} />}
        {modos && ver === 'todos' ? <EntreTodos grupo={id} /> : ranking}</>}
    <div className="fila">{g.soy_duenio && modos && <Boton tipo="suave" onClick={() => setCambia(true)}><Shuffle />Cambiar modo</Boton>}{panel && <A href={'/tv/' + id} className="b b-suave"><Tv />Mostrar en pantalla grande</A>}<Boton tipo="texto" onClick={() => setChau({ id: yo.id })}><LogOut />Salir del grupo</Boton></div>
    {gente && <Hoja titulo="Integrantes" alCerrar={() => setGente(false)}><p>Para agregar gente, mandale la invitación. Quien la abre queda adentro.</p><div className="fila">{invitar}</div>{!t && <Esperando />}<ul className="lista">{t?.integrantes?.map(f => <li key={f.id}><Avatar de={f} /><span><b>{f.alias}{f.soy_yo && ' (vos)'}</b>{t.equipos && g.soy_duenio ? <label className="de-equipo"><span className="solo-lector">Equipo de {f.alias}</span><select value={f.equipo ?? ''} onChange={e => hacer('elegir_equipo', { p_grupo: id, p_usuario: f.id, p_equipo: e.target.value }).then(() => avisar('Equipo cambiado'), fallo)}>{[...t.equipos].sort((a, b) => a.orden - b.orden).map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label> : <small>{[t.equipos?.find(e => e.id === f.equipo)?.nombre, f.dias ? plural(f.dias, 'día activo', 'días activos') + ' esta semana' : 'Todavía sin actividades esta semana'].filter(Boolean).join(', ')}</small>}</span>{g.soy_duenio && !f.soy_yo && <Boton tipo="texto" onClick={() => { setGente(false); setChau({ id: f.id, alias: f.alias }) }}><UserMinus />Sacar</Boton>}</li>)}</ul></Hoja>}
    {cambia && <CambiarModo g={g} equipos={t?.equipos ?? []} alCerrar={() => setCambia(false)} />}
    {chau && <Confirmar titulo={chau.alias ? `¿Sacar a ${chau.alias}?` : `¿Salir de ${g.nombre}?`} texto={chau.alias ? 'Deja de ver el grupo, y lo suyo deja de contar acá. Con el enlace puede volver a entrar.' : 'Dejás de ver el grupo, y lo tuyo deja de contar acá. Tu total no cambia.'} si={chau.alias ? 'Sacar del grupo' : 'Salir del grupo'} hacer={() => quitar(chau.id, chau.alias)} alCerrar={() => setChau(null)} />}
  </div>
}
interface E { id: string; nombre: string; xp: number; puesto: number; personas: { id: string; alias: string; color: string; pose: string; xp: number }[] | null }
export function Competencia({ id }: { id: string }) {
  const { datos: c, error, recargar } = useDatos<any>('ver_competencia', { p_id: id }), [nombre, setNombre] = useState(''), [chau, setChau] = useState(false)
  if (!c) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const eq: E[] = c.equipos, max = Math.max(1, ...eq.map(e => e.xp)), termino = c.fin < c.hoy, falta = Math.round((Date.parse(c.fin) - Date.parse(c.hoy)) / 864e5), solo = c.tamanio === 1
  const unir = async (e: string | null) => { await hacer('unirse_competencia', { p_codigo: c.codigo, p_equipo: e, p_nombre_equipo: nombre }); recargar(); avisar('Adentro. Todo lo que cargues suma para la competencia.') }
  return <div className="ancho-app"><header className="tapa-grupo" data-c="indigo"><div><h1>{c.nombre}</h1><p>{tam(c.tamanio)}, del {fecha(c.inicio, { day: 'numeric', month: 'long' })} al {fecha(c.fin, { day: 'numeric', month: 'long' })}. {termino ? 'Terminó.' : c.inicio > c.hoy ? 'Todavía no empezó.' : falta === 0 ? 'Cierra hoy.' : `Quedan ${plural(falta, 'día', 'días')}.`}</p>{!termino && <div className="fila"><Invitar codigo={c.codigo} nombre={c.nombre} dice="sumás calorías y competimos con fecha de cierre" /></div>}</div><Figura pose="correr" ropa="blanca" rastro={2} /></header>
    {!c.mi_equipo && !termino && <form className="unirse anotarse" onSubmit={e => e.preventDefault()}>{solo ? <p>Sumate: a partir de ahí compite todo lo que cargues dentro de las fechas.</p> : <label className="campo"><span>Armá tu equipo o sumate a uno de abajo</span><input maxLength={30} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Nombre del equipo" /></label>}
      <Boton type="submit" falta={!solo && nombre.trim().length < 2 && 'Poné el nombre de tu equipo, de 2 letras o más.'} hacer={() => unir(null)}>{solo ? 'Participar' : 'Crear equipo'}</Boton></form>}
    {eq.length ? <ol className="carrera">{eq.map(e => <li key={e.id} className={e.id === c.mi_equipo ? 'yo' : ''}><b className="puesto">{e.puesto}</b><div><h3>{e.nombre}{e.id === c.mi_equipo && ' (vos)'}</h3>
      <div className="pista"><i style={{ '--v': e.xp / max } as any} /><span className="corredores" style={{ '--v': e.xp / max } as any}>{e.personas?.map(p => <A key={p.id} href={'/persona/' + p.id} title={`${p.alias}: ${fmt(p.xp)} ${UN}`} aria-label={`${p.alias}: ${fmt(p.xp)} ${UN}`}><Icono pose={p.pose} /></A>)}</span></div>
      {!solo && <small>{e.personas?.map(p => `${p.alias} ${fmt(p.xp)}`).join(', ')}</small>}</div><em>{fmt(e.xp)}<small> {UN}</small></em>
      {!c.mi_equipo && !termino && !solo && (e.personas?.length ?? 0) < c.tamanio && <Boton tipo="suave" hacer={() => unir(e.id)}>Sumarme</Boton>}</li>)}</ol> : <Vacio pose="correr" titulo="La pista está vacía"><p>Creá el primer equipo y mandá el enlace.</p></Vacio>}
    <p className="nota">Se cuentan las calorías de cada actividad como si todos pesaran 70 kg, para que compitan con lo mismo. Ganar no da premio: las estrellas y las insignias son por cumplir objetivos.</p>
    {c.mi_equipo && !termino && <Boton tipo="texto" onClick={() => setChau(true)}><LogOut />Salir de la competencia</Boton>}
    {chau && <Confirmar titulo="¿Salir de la competencia?" texto="Lo que cargues deja de sumar acá. Tu total no cambia." si="Salir" hacer={async () => { await rpc('salir_competencia', { p_id: id }); await hacer('mis_grupos'); recargar() }} alCerrar={() => setChau(false)} />}
  </div>
}
export function Invitacion({ codigo }: { codigo: string }) {
  const { datos: i, error, recargar } = useDatos<any>('invitacion', { p_codigo: codigo }), { datos: d } = useDatos<Datos>('mis_grupos'), { consulta } = useRuta(), sumando = useRef(false), [solo, setSolo] = useState(true)
  // Quien creó su cuenta desde la invitación ya dijo que sí: entra directo.
  const directo = i?.clase === 'grupo' && consulta.has('sumar') && solo
  const sumarme = async () => { await hacer('unirse_grupo', { p_codigo: codigo }); ir('/grupo/' + i.id, true); avisar(`Ya estás en ${i.nombre}`) }
  useEffect(() => { if (directo && !sumando.current) { sumando.current = true; sumarme().catch(e => { fallo(e); setSolo(false) }) } }, [directo])
  if (error) return <Fallo error={error} recargar={recargar} />
  if (i === undefined || directo) return <Esperando />
  if (!i) return <Vacio pose="yoga" titulo="Este enlace no lleva a ningún lado"><p>Puede que el grupo ya no exista o que el código esté incompleto. Pedí que te lo manden de nuevo.</p><A className="b" href="/grupos">Ir a grupos</A></Vacio>
  if (d?.mios.some(g => g.id === i.id)) return <Vacio pose="salto" titulo={`Ya estás en ${i.nombre}`}><p>Este enlace es para tu gente: mandáselo a quien quieras sumar.</p><A className="b b-grande" href={'/grupo/' + i.id}>Ir al grupo</A></Vacio>
  return <Vacio pose="salto" titulo={`${i.invita?.alias ?? 'Alguien'} te invita a ${i.nombre}`}><p>{i.clase === 'grupo' ? (i.modo === 'equipo' ? 'Van en equipo: todo lo que hace cada uno se suma. ' : i.modo === 'equipos' ? 'Juegan en equipos: al entrar te toca uno, y podés cambiarte. ' : '') + (i.miembros > 1 ? `Ya son ${i.miembros} personas. ` : '') + `Van a ver tu alias, tu total y las actividades que cargues.` : `Competencia: ${tam(i.tamanio).toLowerCase()}.`}</p>
    <Boton className="b-grande" hacer={async () => { if (i.clase === 'grupo') await sumarme(); else ir('/competencia/' + i.id, true) }}>{i.clase === 'grupo' ? 'Sumarme' : 'Ver y participar'}</Boton></Vacio>
}
