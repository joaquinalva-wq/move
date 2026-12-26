import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChartColumn, Copy, LogOut, Plus, Share2, Tv, UserMinus, Users } from 'lucide-react'
import { hacer, rpc, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A, enlace, ir, useRuta } from '../ruta'
import { Novedades } from './Novedades'
import { avisar, Avatar, Boton, compartir, Confirmar, copiar, Elegir, Esperando, Fallo, fallo, fecha, fmt, Hoja, Llave, plural, sumarDias, Vacio, UN } from '../comunes'
import { Cuadro, Figura, Icono } from '../Figura'
import { COLORES } from './Ingresar'
import { Qr } from './Celebracion'
import { Tabla } from './Ranking'
import { Juntos } from './Juntos'
import { useComunidad } from '../comunidad'

interface G { id: string; nombre: string; codigo: string; color: string; miembros: number; publico?: boolean; tipo?: string; soy_duenio?: boolean }
interface C { id: string; nombre: string; codigo: string; tamanio: number; inicio: string; fin: string; equipos: number; participo: boolean }
interface Datos { mios: G[]; publicos: G[]; competencias: C[] }
const tam = (n: number) => n === 1 ? 'Individual' : `Equipos de ${n}`
const clase = (g: G) => g.tipo === 'empresa' ? 'de empresa' : g.tipo === 'colegio' ? 'de colegio' : g.publico ? 'público' : 'privado'
const hoyLocal = () => new Date().toLocaleDateString('sv')

export function Grupos() {
  const { datos: d, error, recargar } = useDatos<Datos>('mis_grupos'), [abre, setAbre] = useState<'grupo' | 'competencia' | null>(null), [cod, setCod] = useState('')
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const h = hoyLocal()
  return <div className="ancho-app grupos">
    <Juntos en="grupos" />
    <h1>Grupos</h1>
    <section><div className="titulo"><h2>Tus grupos</h2><Boton tipo="suave" onClick={() => setAbre('grupo')}><Plus />Crear</Boton></div>
      {d.mios.length ? <div className="grupos-l">{d.mios.map((g, i) => <A key={g.id} href={'/grupo/' + g.id} data-c={g.color}><b>{g.nombre}</b><small>{plural(g.miembros, 'persona', 'personas')}, {clase(g).replace('de ', '')}</small><Cuadro pose={['correr', 'patada', 'baile', 'raqueta', 'salto'][i % 5]} sobre={g.color} /></A>)}</div>
        : <p>Un grupo tiene su propio ranking. Creá uno para tus amigos, tu curso o tu trabajo, y mandales el enlace.</p>}
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>¿Te pasaron un código?</span><input value={cod} maxLength={10} autoCapitalize="characters" placeholder="PADEL234" onChange={e => setCod(e.target.value.toUpperCase().trim())} /></label>
        <Boton type="submit" disabled={cod.length < 6} hacer={async () => { const i = await rpc('invitacion', { p_codigo: cod }); if (!i) throw new Error('Ese código no corresponde a ningún grupo ni competencia.'); ir((i.clase === 'actividad' ? '/p/' : '/i/') + cod) }}>Unirme</Boton></form>
    </section>
    <section><div className="titulo"><h2>Competencias</h2><Boton tipo="suave" onClick={() => setAbre('competencia')}><Plus />Lanzar</Boton></div>
      {d.competencias.length ? <div className="competencias">{d.competencias.map(c => <A href={'/competencia/' + c.id} key={c.id} className={c.fin < h ? 'fin' : ''}>
        <span className="competencia-figs">{['correr', 'salto', 'raqueta', 'patada'].slice(0, Math.max(2, c.tamanio)).map(p => <Icono key={p} pose={p} />)}</span>
        <span><b>{c.nombre}</b><small>{tam(c.tamanio)}, {c.tamanio === 1 ? plural(c.equipos, 'participante', 'participantes') : plural(c.equipos, 'equipo', 'equipos')}</small><small>{c.fin < h ? 'Terminó el ' + fecha(c.fin) : c.inicio > h ? 'Empieza el ' + fecha(c.inicio) : 'Hasta el ' + fecha(c.fin)}{c.participo ? '. Estás adentro' : ''}</small></span><ArrowRight /></A>)}</div>
        : <p>De a uno o en equipos de dos, tres o cuatro, con fecha de cierre. Lanzá la primera.</p>}
    </section>
    {d.publicos.length > 0 && <section><h2>Abiertos a cualquiera</h2><ul className="lista">{d.publicos.map(g => <li key={g.id}><span className="muestra" data-c={g.color} /><span><b>{g.nombre}</b><small>{plural(g.miembros, 'persona', 'personas')}</small></span><Boton tipo="suave" hacer={async () => { await hacer('unirse_grupo', { p_codigo: g.codigo }); avisar(`Ya estás en ${g.nombre}`); ir('/grupo/' + g.id) }}>Sumarme</Boton></li>)}</ul></section>}
    {abre === 'grupo' && <CrearGrupo alCerrar={() => setAbre(null)} />}
    {abre === 'competencia' && <CrearCompetencia alCerrar={() => setAbre(null)} />}
  </div>
}
function CrearGrupo({ alCerrar }: { alCerrar: () => void }) {
  const panel = (useYo().base ?? 0) >= 9, [n, setN] = useState(''), [pub, setPub] = useState(false), [tipo, setTipo] = useState('grupo'), [color, setColor] = useState('celeste')
  return <Hoja titulo="Crear grupo" alCerrar={alCerrar}><form className="apilar" onSubmit={e => e.preventDefault()}>
    <label className="campo"><span>Nombre</span><input autoFocus maxLength={40} value={n} onChange={e => setN(e.target.value)} placeholder="Los del lunes" /></label>
    <Elegir etiqueta="Tipo" valor={tipo} cambiar={setTipo} opciones={[{ id: 'grupo', nombre: 'Amigos, curso o club' }, { id: 'empresa', nombre: 'Empresa' }, ...panel ? [{ id: 'colegio', nombre: 'Colegio' }] : []]} />
    {panel && tipo !== 'grupo' && <p className="nota">Vas a tener un panel con los totales del grupo, un informe y un afiche para imprimir, y una pantalla para la tele.</p>}
    <Elegir etiqueta="Color" clase="colores" valor={color} cambiar={setColor} opciones={COLORES.map(([id, n]) => ({ id, nombre: <><i className="muestra" data-c={id} /><i className="solo-lector">{n}</i></> }))} />
    <Llave valor={pub} cambiar={setPub} ayuda={pub ? 'Aparece en la lista y cualquiera se puede sumar.' : 'Solo entra quien tenga el enlace o el código.'}>Abierto a cualquiera</Llave>
    <Boton type="submit" className="b-grande" disabled={n.trim().length < 3} hacer={async () => { const g = await hacer('crear_grupo', { p_nombre: n, p_publico: pub, p_tipo: tipo, p_color: color }); alCerrar(); ir((panel && tipo !== 'grupo' ? '/panel/' : '/grupo/') + g.id) }}>Crear</Boton>
  </form></Hoja>
}
function CrearCompetencia({ alCerrar }: { alCerrar: () => void }) {
  const h = hoyLocal(), [n, setN] = useState(''), [t, setT] = useState(2), [i, setI] = useState(h), [f, setF] = useState(sumarDias(h, 27)), [pub, setPub] = useState(false)
  return <Hoja titulo="Lanzar una competencia" alCerrar={alCerrar}><form className="apilar" onSubmit={e => e.preventDefault()}>
    <label className="campo"><span>Nombre</span><input autoFocus maxLength={40} value={n} onChange={e => setN(e.target.value)} placeholder="Copa de invierno" /></label>
    <Elegir etiqueta="Formato" valor={t} cambiar={setT} opciones={[1, 2, 3, 4].map(x => ({ id: x, nombre: x === 1 ? 'Individual' : `De a ${x}` }))} />
    <div className="fila"><label className="campo"><span>Empieza</span><input type="date" min={h} value={i} onChange={e => setI(e.target.value)} /></label><label className="campo"><span>Termina</span><input type="date" min={i} value={f} onChange={e => setF(e.target.value)} /></label></div>
    <Llave valor={pub} cambiar={setPub} ayuda={pub ? 'La ve y se puede anotar cualquiera.' : 'Solo entra quien tenga el enlace.'}>Abierta a cualquiera</Llave>
    <Boton type="submit" className="b-grande" disabled={n.trim().length < 3} hacer={async () => { const c = await hacer('crear_competencia', { p_nombre: n, p_tamanio: t, p_inicio: i, p_fin: f, p_publica: pub }); alCerrar(); ir('/competencia/' + c.id) }}>Crear</Boton>
  </form></Hoja>
}
function Invitar({ codigo, nombre }: { codigo: string; nombre: string }) {
  const [ver, setVer] = useState(false), url = enlace('i=' + codigo)
  return <><Boton onClick={() => setVer(true)}><Share2 />Invitar</Boton>{ver && <Hoja titulo={'Invitar a ' + nombre} alCerrar={() => setVer(false)}>
    <p>Mandá el enlace por WhatsApp. Quien lo abra crea su cuenta y queda adentro.</p><Qr texto={url} /><p className="codigo-grande">{codigo}</p><div className="fila"><Boton hacer={() => compartir(`Sumate a «${nombre}» en MOVE. Cargás lo que te movés, sumás calorías y jugamos entre nosotros. Gratis, sin instalar nada:`, url)}><Share2 />Mandar enlace</Boton><Boton tipo="suave" hacer={() => copiar(url)}><Copy />Copiar</Boton></div></Hoja>}</>
}
export function Grupo({ id }: { id: string }) {
  const { datos: d, error, recargar } = useDatos<Datos>('mis_grupos'), yo = useYo(), panel = (yo.base ?? 0) >= 9, [gente, setGente] = useState(false), [chau, setChau] = useState<{ id: string; alias?: string } | null>(null)
  const { datos: r } = useDatos('ranking', { p_grupo: id, p_periodo: 'siempre', p_metrica: 'kcal' }), desafio = useComunidad()?.desafios.find(x => x.grupo === id)
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const g = d.mios.find(x => x.id === id)
  if (!g) return <Vacio pose="caminar" titulo="No estás en este grupo"><p>Pedile el enlace a alguien que esté adentro.</p><A className="b" href="/grupos">Ver mis grupos</A></Vacio>
  const quitar = async (u: string, n?: string) => { await rpc('quitar_de_grupo', { p_grupo: id, p_usuario: u }); if (u === yo.id) { ir('/grupos', true); avisar(`Saliste de ${g.nombre}`) } else avisar(`${n} ya no está en el grupo`); await hacer('mis_grupos') }
  return <div className="ancho-app"><header className="tapa-grupo" data-c={g.color}><div><h1>{g.nombre}</h1><p>{plural(g.miembros, 'persona', 'personas')}, grupo {clase(g)}</p><div className="fila"><Invitar codigo={g.codigo} nombre={g.nombre} />{g.soy_duenio && <>{panel && <A href={'/panel/' + id} className="b b-papel"><ChartColumn />Panel</A>}<Boton tipo="papel" onClick={() => setGente(true)}><Users />Integrantes</Boton></>}</div></div><Figura pose="salto" sobre={g.color} rastro={2} /></header>
    {g.miembros === 1 && <section className="falta-gente"><Figura pose="baile" /><div><h2>Falta tu gente</h2><p>Mandá el enlace a dos o tres personas para arrancar. Quien lo abra crea su cuenta y queda adentro del grupo.</p><Invitar codigo={g.codigo} nombre={g.nombre} /></div></section>}
    <Novedades grupo={id} desafio={desafio} />
    <section><h2>Ranking del grupo</h2><Tabla grupo={id} /></section>
    <div className="fila">{panel && <A href={'/tv/' + id} className="b b-suave"><Tv />Mostrar en pantalla grande</A>}<Boton tipo="texto" onClick={() => setChau({ id: yo.id })}><LogOut />Salir del grupo</Boton></div>
    {gente && <Hoja titulo="Integrantes" alCerrar={() => setGente(false)}><ul className="lista">{r?.filas.map((f: any) => <li key={f.id}><Avatar de={f} /><span><b>{f.alias}</b><small>{fmt(f.valor)} kcal</small></span>{!f.soy_yo && <Boton tipo="texto" onClick={() => { setGente(false); setChau({ id: f.id, alias: f.alias }) }}><UserMinus />Sacar</Boton>}</li>)}</ul></Hoja>}
    {chau && <Confirmar titulo={chau.alias ? `¿Sacar a ${chau.alias}?` : `¿Salir de ${g.nombre}?`} texto={chau.alias ? 'Deja de ver el grupo y sale del ranking. Con el enlace puede volver a entrar.' : 'Dejás de ver el ranking y las novedades del grupo. Tu total no cambia.'} si={chau.alias ? 'Sacar del grupo' : 'Salir del grupo'} hacer={() => quitar(chau.id, chau.alias)} alCerrar={() => setChau(null)} />}
  </div>
}
interface E { id: string; nombre: string; xp: number; puesto: number; personas: { id: string; alias: string; color: string; pose: string; xp: number }[] | null }
export function Competencia({ id }: { id: string }) {
  const { datos: c, error, recargar } = useDatos<any>('ver_competencia', { p_id: id }), [nombre, setNombre] = useState(''), [chau, setChau] = useState(false)
  if (!c) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const eq: E[] = c.equipos, max = Math.max(1, ...eq.map(e => e.xp)), termino = c.fin < c.hoy, falta = Math.round((Date.parse(c.fin) - Date.parse(c.hoy)) / 864e5), solo = c.tamanio === 1
  const unir = async (e: string | null) => { await hacer('unirse_competencia', { p_codigo: c.codigo, p_equipo: e, p_nombre_equipo: nombre }); recargar(); avisar('Adentro. Todo lo que cargues suma para la competencia.') }
  return <div className="ancho-app"><header className="tapa-grupo" data-c="indigo"><div><h1>{c.nombre}</h1><p>{tam(c.tamanio)}, del {fecha(c.inicio, { day: 'numeric', month: 'long' })} al {fecha(c.fin, { day: 'numeric', month: 'long' })}. {termino ? 'Terminó.' : c.inicio > c.hoy ? 'Todavía no empezó.' : falta === 0 ? 'Cierra hoy.' : `Quedan ${plural(falta, 'día', 'días')}.`}</p>{!termino && <Invitar codigo={c.codigo} nombre={c.nombre} />}</div><Figura pose="correr" ropa="blanca" rastro={2} /></header>
    {!c.mi_equipo && !termino && <form className="unirse anotarse" onSubmit={e => e.preventDefault()}>{solo ? <p>Sumate: a partir de ahí compite todo lo que cargues dentro de las fechas.</p> : <label className="campo"><span>Armá tu equipo o sumate a uno de abajo</span><input maxLength={30} value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Nombre del equipo" /></label>}
      <Boton type="submit" disabled={!solo && nombre.trim().length < 2} hacer={() => unir(null)}>{solo ? 'Participar' : 'Crear equipo'}</Boton></form>}
    {eq.length ? <ol className="carrera">{eq.map(e => <li key={e.id} className={e.id === c.mi_equipo ? 'yo' : ''}><b className="puesto">{e.puesto}</b><div><h3>{e.nombre}{e.id === c.mi_equipo && ' (vos)'}</h3>
      <div className="pista"><i style={{ '--v': e.xp / max } as any} /><span className="corredores" style={{ '--v': e.xp / max } as any}>{e.personas?.map(p => <A key={p.id} href={'/persona/' + p.id} title={`${p.alias}: ${fmt(p.xp)} ${UN}`} aria-label={`${p.alias}: ${fmt(p.xp)} ${UN}`}><Icono pose={p.pose} /></A>)}</span></div>
      {!solo && <small>{e.personas?.map(p => `${p.alias} ${fmt(p.xp)}`).join(', ')}</small>}</div><em>{fmt(e.xp)}<small> {UN}</small></em>
      {!c.mi_equipo && !termino && !solo && (e.personas?.length ?? 0) < c.tamanio && <Boton tipo="suave" hacer={() => unir(e.id)}>Sumarme</Boton>}</li>)}</ol> : <Vacio pose="correr" titulo="La pista está vacía"><p>Creá el primer equipo y mandá el enlace.</p></Vacio>}
    <p className="nota">Se cuentan las calorías de cada actividad como si todos pesaran 70 kg, para que compitan con lo mismo.</p>
    {c.mi_equipo && !termino && <Boton tipo="texto" onClick={() => setChau(true)}><LogOut />Salir de la competencia</Boton>}
    {chau && <Confirmar titulo="¿Salir de la competencia?" texto="Lo que cargues deja de sumar acá. Tu total no cambia." si="Salir" hacer={async () => { await rpc('salir_competencia', { p_id: id }); await hacer('mis_grupos'); recargar() }} alCerrar={() => setChau(false)} />}
  </div>
}
export function Invitacion({ codigo }: { codigo: string }) {
  const { datos: i, error, recargar } = useDatos<any>('invitacion', { p_codigo: codigo }), { consulta } = useRuta(), sumando = useRef(false)
  // Quien creó su cuenta desde la invitación ya dijo que sí: entra directo.
  const directo = i?.clase === 'grupo' && consulta.has('sumar')
  const sumarme = async () => { await hacer('unirse_grupo', { p_codigo: codigo }); ir('/grupo/' + i.id, true); avisar(`Ya estás en ${i.nombre}`) }
  useEffect(() => { if (directo && !sumando.current) { sumando.current = true; sumarme().catch(fallo) } }, [directo])
  if (error) return <Fallo error={error} recargar={recargar} />
  if (i === undefined || directo) return <Esperando />
  if (!i) return <Vacio pose="yoga" titulo="Este enlace no lleva a ningún lado"><p>Puede que el grupo ya no exista o que el código esté incompleto. Pedí que te lo manden de nuevo.</p><A className="b" href="/grupos">Ir a grupos</A></Vacio>
  return <Vacio pose="salto" titulo={`${i.invita?.alias ?? 'Alguien'} te invita a ${i.nombre}`}><p>{i.clase === 'grupo' ? `Ya son ${plural(i.miembros, 'persona', 'personas')}. Van a ver tu alias, tu total y las actividades que cargues.` : `Competencia: ${tam(i.tamanio).toLowerCase()}.`}</p>
    <Boton className="b-grande" hacer={async () => { if (i.clase === 'grupo') await sumarme(); else ir('/competencia/' + i.id, true) }}>{i.clase === 'grupo' ? 'Sumarme' : 'Ver y participar'}</Boton></Vacio>
}
