import { useState } from 'react'
import { Dumbbell, ArrowRight, Flame, HeartPulse, LogOut, MessageCircle, Lightbulb, Settings, ShieldCheck, Shirt, Smartphone, Target } from 'lucide-react'
import { motorDatos, useDatos } from '../datos'
import { useYo, type Nivel } from '../Adentro'
import { A } from '../ruta'
import { useInstalacion } from '../instalacion'
import { Instalar } from './Instalar'
import { Boton, Esperando, fecha, fmt, Gigante, horas, plural, sumarDias, Vacio, UN } from '../comunes'
import { useNueva } from '../comunidad'
import { Figura, Icono, poseDe, type Look } from '../Figura'
import { Insignia } from '../Insignia'
import { Fondo } from '../premios'
import { Records } from '../Marcas'
import { Lista, type Actividad, type Catalogo } from './Inicio'

interface Est { privado: boolean; /** Sin número ni nivel cuando esa persona no está en el ranking. */ persona: Look & { id: string; alias: string; color: string; pose: string }; hoy: string; xp: number; nivel: Nivel; racha: number; desde: string | null; total: { minutos: number; actividades: number; dias: number; kcal?: number; metmin?: number }; promedio_dia: number; deportes: { id: string; nombre: string; pose: string; minutos: number; veces: number }[]; dia_semana: number[]; semanas: { inicio: string; xp: number; minutos: number }[]; calendario: Record<string, number>; estrellas: number; insignias: string[] }

export function Yo() {
  const yo = useYo(), { datos: h } = useDatos<Actividad[]>('historial', { p_antes: null, p_limite: 60 }), [todo, setTodo] = useState(false), instalada = useInstalacion() === 'fijada', [guia, setGuia] = useState(false)
  return <Perfil id={yo.id} propio pie={d => <>
    <section><h2>Historial</h2>{h?.length ? <><Lista l={todo ? h : h.slice(0, 8)} hoy={d.hoy} />{h.length > 8 && !todo && <Boton tipo="suave" onClick={() => setTodo(true)}>Ver más</Boton>}</> : <p>Todavía no cargaste nada.</p>}</section>
    <nav className="opciones" aria-label="Opciones"><A href="/metas"><Target />Metas</A><A href="/entrenar"><Dumbbell />Ejercicios, rutinas y carreras</A><A href="/salud"><HeartPulse />Moverse y comer bien</A><A href="/ideas"><Lightbulb />Mandar una idea</A><A href="/ajustes"><Settings />Ajustes y privacidad</A>{!instalada && <button onClick={() => setGuia(true)}><Smartphone />Fijar en el inicio</button>}{yo.es_admin && <A href="/admin"><ShieldCheck />Administración</A>}<button onClick={async () => (await motorDatos()).salir()}><LogOut />Salir</button></nav>{guia && <Instalar alCerrar={() => setGuia(false)} />}</>} />
}
export const Persona = ({ id }: { id: string }) => <Perfil id={id} />

function Perfil({ id, propio, pie }: { id: string; propio?: boolean; pie?: (d: Est) => React.ReactNode }) {
  const { datos: d, error, recargar } = useDatos<Est>('estadisticas', { p_usuario: id }), { datos: cat } = useDatos<Catalogo>('catalogo'), yo = useYo(), nueva = useNueva(), { datos: escribir } = useDatos<boolean>(nueva && !propio ? 'puedo_escribir' : null, { p_persona: id })
  if (!d || !cat) return error ? <Vacio pose="yoga" titulo="No pudimos abrir este perfil"><p>{error}</p><Boton onClick={recargar}>Probar de nuevo</Boton></Vacio> : <Esperando />
  const n: Nivel | undefined = d.nivel, prog = n?.hasta ? (d.xp - n.desde) / (n.hasta - n.desde) : 1
  // Al propio se lo cambia desde acá: se toca el atleta o el botón.
  const figura = <Figura pose={d.persona.pose} de={d.persona} sobre={d.persona.color} />
  const tapa = <header className="tapa-yo" data-c={d.persona.color}><Fondo cual={d.persona.fondo ?? undefined} /><div><h1>{d.persona.alias}</h1>{n && <p>{n.nombre}, paso {n.paso} de 5{!d.privado && d.racha > 0 && <span className="racha"><Flame />{plural(d.racha, 'día', 'días')}</span>}</p>}{n && <><div className="placa-grande"><Gigante valor={d.xp} max={120} /></div><div className="nivel-linea"><div className="nivel-barra"><i style={{ '--v': prog } as any} /></div></div></>}{propio && <A href="/atleta" className="b b-papel"><Shirt />Cambiar mi atleta</A>}{escribir && <A href={'/mensajes/' + id} className="b b-papel"><MessageCircle />Mandar aliento</A>}</div>{propio ? <A href="/atleta" className="tapa-atleta" aria-label="Cambiar mi atleta">{figura}</A> : figura}</header>
  if (d.privado) return <>{tapa}<div className="ancho-app"><p>{d.persona.alias} comparte solo su alias{n ? ', su atleta y su total' : ' y su atleta'}.</p></div></>
  const fav = d.deportes[0], totalDep = d.deportes.reduce((s, x) => s + x.minutos, 0), mejor = d.dia_semana.indexOf(Math.max(...d.dia_semana)), DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
  return <>{tapa}<div className="ancho-app yo">
    {!d.total.actividades ? <Vacio pose="caminar" titulo={propio ? 'Tus números empiezan con la primera' : 'Todavía sin actividad'}>{propio && <A className="b" href="/cargar">Cargar actividad</A>}</Vacio> : <>
      <section className="resumen"><p className="frase">{propio ? 'Lo que más hacés es' : 'Lo que más hace es'} <b>{fav.nombre.toLowerCase()}</b>, {propio ? 'tu' : 'su'} día fuerte es el <b>{DIAS[mejor]}</b> y en el último mes {propio ? 'promediás' : 'promedia'} <b>{plural(d.promedio_dia, 'minuto', 'minutos')} por día</b>.</p>
        <dl className="numeros"><div><dt>Tiempo total</dt><dd>{horas(d.total.minutos)}</dd></div><div><dt>Días en movimiento</dt><dd>{fmt(d.total.dias)}</dd></div><div><dt>Actividades</dt><dd>{fmt(d.total.actividades)}</dd></div><div><dt>Estrellas</dt><dd>{fmt(d.estrellas)}</dd></div>{d.total.kcal !== undefined && yo.peso_kg && <div><dt>Con tu peso</dt><dd>{fmt(d.total.kcal)} kcal</dd></div>}</dl>
        {propio && <A href="/metodo">¿Cómo se calcula?</A>}</section>
      <section><h2>{UN === 'kcal' ? 'Calorías' : 'XP'} por semana</h2><Semanas s={d.semanas} /></section>
      <section><h2>Actividades</h2><ul className="deportes-barras">{d.deportes.map(x => <li key={x.id}><Icono pose={poseDe(x.id, x.pose)} /><span><b>{x.nombre}</b><small>{plural(x.veces, 'vez', 'veces')}, {horas(x.minutos)}</small></span><div><i style={{ '--v': x.minutos / Math.max(...d.deportes.map(y => y.minutos)) } as any} /></div><em>{Math.round((x.minutos / totalDep) * 100)} %</em></li>)}</ul></section>
      {propio && (yo.base ?? 0) >= 9 && <A href="/mes" className="al-mes"><span><b>Tu mes en MOVE</b>Tus días, tus deportes y lo que sumaste, para mirar y compartir.</span><ArrowRight /></A>}
      {propio && <Records />}
      <section><h2>Últimos cuatro meses</h2><Calendario d={d} /><p className="calendario-clave">Menos{[0, 1, 2, 3, 4].map(n => <i key={n} data-n={n} />)}Más</p></section>
    </>}
    <Insignias todas={cat.insignias} ganadas={d.insignias} propio={propio} />
    {pie?.(d)}
  </div></>
}
/** Primero las ganadas. En el perfil propio, las que siguen, de a tres. */
function Insignias({ todas, ganadas, propio }: { todas: Catalogo['insignias']; ganadas: string[]; propio?: boolean }) {
  const [abierto, setAbierto] = useState(false), base = useYo().base ?? 0, { datos: mias } = useDatos<Avanzada[]>(propio && base >= 9 ? 'mis_insignias' : null)
  const va = (id: string) => { const m = mias?.find(x => x.id === id); return m?.de && m.va != null ? m.va / m.de : -1 }
  // Primero la que está más cerca: es la que da ganas de ir a buscar.
  const si = todas.filter(i => ganadas.includes(i.id)), no = propio ? todas.filter(i => !ganadas.includes(i.id)).sort((a, b) => va(b.id) - va(a.id)) : []
  if (!si.length && !propio) return null
  const una = (i: Catalogo['insignias'][number], falta: boolean) => <li key={i.id}><Insignia id={i.id} falta={falta} /><b>{i.nombre}</b><small>{i.detalle}</small>{falta && va(i.id) >= 0 && <Cuanto m={mias!.find(x => x.id === i.id)!} />}</li>
  return <section><div className="titulo"><h2>Insignias</h2><p>{si.length} de {todas.length}</p></div>
    {si.length > 0 && <ul className="insignias">{si.map(i => una(i, false))}</ul>}
    {no.length > 0 && <><h3>{si.length ? 'Las que siguen' : 'Las primeras por ganar'}</h3><ul className="insignias">{(abierto ? no : no.slice(0, 3)).map(i => una(i, true))}</ul>{no.length > 3 && !abierto && <Boton tipo="suave" onClick={() => setAbierto(true)}>Ver las {no.length}</Boton>}</>}
  </section>
}
interface Avanzada { id: string; ganada: string | null; va: number | null; de: number | null }
const EN: Record<string, string> = { horas10: 'h', horas50: 'h', horas100: 'h', oms: 'min', programa1: 'min' }
const Cuanto = ({ m }: { m: Avanzada }) => <span className="insignia-va"><i style={{ '--v': m.va! / m.de! } as any} /><em>{fmt(m.va!)} de {fmt(m.de!)}{EN[m.id] ? ' ' + EN[m.id] : ''}</em></span>
function Semanas({ s }: { s: Est['semanas'] }) {
  const [i, setI] = useState(s.length - 1), max = Math.max(1, ...s.map(x => x.xp)), x = s[i]
  return <div className="semanas"><p aria-live="polite"><b>{fmt(x.xp)} {UN}</b> en la semana del {fecha(x.inicio, { day: 'numeric', month: 'long' })}, {horas(x.minutos)}.</p>
    <div>{s.map((y, k) => <button key={y.inicio} aria-pressed={k === i} aria-label={`Semana del ${fecha(y.inicio)}: ${y.xp} ${UN}`} onClick={() => setI(k)} onMouseEnter={() => setI(k)}><i style={{ '--v': y.xp / max } as any} /></button>)}</div></div>
}
function Calendario({ d }: { d: Est }) {
  const lunes = sumarDias(d.hoy, -((new Date(d.hoy + 'T12:00:00Z').getUTCDay() + 6) % 7)), ini = sumarDias(lunes, -7 * 16), dias = Array.from({ length: 17 * 7 }, (_, i) => sumarDias(ini, i)).filter(x => x <= d.hoy)
  return <div className="calendario" role="img" aria-label={`${Object.keys(d.calendario).length} días con actividad en los últimos cuatro meses`}>{dias.map(x => { const m = d.calendario[x] ?? 0; return <i key={x} data-n={m === 0 ? 0 : m < 20 ? 1 : m < 45 ? 2 : m < 75 ? 3 : 4} title={`${fecha(x)}: ${m ? horas(m) : 'descanso'}`} /> })}</div>
}
