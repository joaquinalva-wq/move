import { useState } from 'react'
import { Dumbbell, ArrowRight, Flame, Footprints, Salad, Send, HeartPulse, LogOut, MessageCircle, Lightbulb, Settings, ShieldCheck, Shirt, Smartphone, Target, ListChecks, Watch } from 'lucide-react'
import { motorDatos, useDatos } from '../datos'
import { useYo, type Nivel } from '../Adentro'
import { A } from '../ruta'
import { useInstalacion } from '../instalacion'
import { Instalar } from './Instalar'
import { Boton, Desplegable, Elegir, Esperando, fecha, fmt, Gigante, horas, plural, sumarDias, Vacio, UN } from '../comunes'
import { useNueva } from '../comunidad'
import { Figura, Icono, poseDe, type Look } from '../Figura'
import { Insignia } from '../Insignia'
import { Fondo } from '../premios'
import { Columnas, Reparto } from '../graficos'
import { PasosPorDia, usePasos } from './Pasos'
import { Records } from '../Marcas'
import { Lista, type Actividad, type Catalogo } from './Inicio'

interface Est { privado: boolean; /** Sin número ni nivel cuando esa persona no está en el ranking. */ persona: Look & { id: string; alias: string; color: string; pose: string }; hoy: string; xp: number; nivel: Nivel; racha: number; desde: string | null; total: { minutos: number; actividades: number; dias: number; kcal?: number; metmin?: number }; promedio_dia: number; deportes: { id: string; nombre: string; pose: string; minutos: number; veces: number }[]; dia_semana: number[]; semanas: { inicio: string; xp: number; minutos: number }[]; calendario: Record<string, number>; estrellas: number; insignias: string[] }

export function Yo() {
  const yo = useYo(), { datos: h } = useDatos<Actividad[]>('historial', { p_antes: null, p_limite: 60 }), [todo, setTodo] = useState(false), instalada = useInstalacion() === 'fijada', [guia, setGuia] = useState(false)
  return <Perfil id={yo.id} propio historial={d => <Desplegable id="historial" titulo="Historial" dato={h?.length ? `Lo último: ${h[0].nombre.toLowerCase()}` : 'Todavía vacío'}>{h?.length ? <><Lista l={todo ? h : h.slice(0, 8)} hoy={d.hoy} />{h.length > 8 && !todo && <Boton tipo="suave" onClick={() => setTodo(true)}>Ver más</Boton>}</> : <p>Todavía no cargaste nada.</p>}</Desplegable>}
    pie={<><nav className="opciones" aria-label="Opciones"><A href="/garmin"><Watch />{yo.reloj ? 'Tu reloj, conectado' : 'Vincular tu reloj inteligente'}</A>{(yo.base ?? 0) >= 15 && <A href="/habitos"><ListChecks />Hábitos</A>}<A href="/metas"><Target />Metas</A>{(yo.base ?? 0) >= 12 && <A href="/pasos"><Footprints />Pasos</A>}<A href="/recomendar"><Send />Recomendar MOVE</A><A href="/alimentacion"><Salad />Comer bien, entre todos</A><A href="/entrenar"><Dumbbell />Ejercicios, rutinas y carreras</A><A href="/salud"><HeartPulse />Moverse y comer bien</A><A href="/ideas"><Lightbulb />Mandar una idea</A><A href="/ajustes"><Settings />Ajustes y privacidad</A>{!instalada && <button onClick={() => setGuia(true)}><Smartphone />Fijar en el inicio</button>}{yo.es_admin && <A href="/admin"><ShieldCheck />Administración</A>}<button onClick={async () => (await motorDatos()).salir()}><LogOut />Salir</button></nav>{guia && <Instalar alCerrar={() => setGuia(false)} />}</>} />
}
export const Persona = ({ id }: { id: string }) => <Perfil id={id} />

function Perfil({ id, propio, historial, pie }: { id: string; propio?: boolean; historial?: (d: Est) => React.ReactNode; pie?: React.ReactNode }) {
  const { datos: d, error, recargar } = useDatos<Est>('estadisticas', { p_usuario: id }), { datos: cat } = useDatos<Catalogo>('catalogo'), yo = useYo(), nueva = useNueva(), { datos: escribir } = useDatos<boolean>(nueva && !propio ? 'puedo_escribir' : null, { p_persona: id })
  if (!d || !cat) return error ? <Vacio pose="yoga" titulo="No pudimos abrir este perfil"><p>{error}</p><Boton onClick={recargar}>Probar de nuevo</Boton></Vacio> : <Esperando />
  const n: Nivel | undefined = d.nivel, prog = n?.hasta ? (d.xp - n.desde) / (n.hasta - n.desde) : 1
  // Al propio se lo cambia desde acá: se toca el atleta o el botón.
  const figura = <Figura pose={d.persona.pose} de={d.persona} sobre={d.persona.color} nivel={!!d.persona.etapa} />
  const tapa = <header className="tapa-yo" data-c={d.persona.color}><Fondo cual={d.persona.fondo ?? undefined} /><div><h1>{d.persona.alias}</h1>{n && <p>{n.nombre}, paso {n.paso} de 5{!d.privado && d.racha > 0 && <span className="racha"><Flame />{plural(d.racha, 'día', 'días')}</span>}</p>}{n && <><div className="placa-grande"><Gigante valor={d.xp} max={120} /></div><div className="nivel-linea"><div className="nivel-barra"><i style={{ '--v': prog } as any} /></div></div></>}{propio && <A href="/atleta" className="b b-papel"><Shirt />Cambiar mi atleta</A>}{escribir && <A href={'/mensajes/' + id} className="b b-papel"><MessageCircle />Mandar aliento</A>}</div>{propio ? <A href="/atleta" className="tapa-atleta" aria-label="Cambiar mi atleta">{figura}</A> : figura}</header>
  if (d.privado) return <>{tapa}<div className="ancho-app"><p>{d.persona.alias} comparte solo su alias{n ? ', su atleta y su total' : ' y su atleta'}.</p></div></>
  const fav = d.deportes[0], mejor = d.dia_semana.indexOf(Math.max(...d.dia_semana)), DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
  return <>{tapa}<div className="ancho-app yo">
    {!d.total.actividades ? <Vacio pose="caminar" titulo={propio ? 'Tus números empiezan con la primera' : 'Todavía sin actividad'}>{propio && <A className="b" href="/cargar">Cargar actividad</A>}</Vacio> : <>
      <section className="resumen"><p className="frase">{propio ? 'Lo que más hacés es' : 'Lo que más hace es'} <b>{fav.nombre.toLowerCase()}</b>, {propio ? 'tu' : 'su'} día fuerte es el <b>{DIAS[mejor]}</b> y en el último mes {propio ? 'promediás' : 'promedia'} <b>{plural(d.promedio_dia, 'minuto', 'minutos')} por día</b>.</p>
        <dl className="numeros"><div><dt>Tiempo total</dt><dd>{horas(d.total.minutos)}</dd></div><div><dt>Días en movimiento</dt><dd>{fmt(d.total.dias)}</dd></div><div><dt>Actividades</dt><dd>{fmt(d.total.actividades)}</dd></div><div><dt>Estrellas</dt><dd>{fmt(d.estrellas)}</dd></div>{d.total.kcal !== undefined && yo.peso_kg && <div><dt>Con tu peso</dt><dd>{fmt(d.total.kcal)} kcal</dd></div>}</dl>
        {propio && <A href="/metodo">¿Cómo se calcula?</A>}</section>
      <Movimiento d={d} propio={propio} />
      {propio && (yo.base ?? 0) >= 9 && <A href="/mes" className="al-mes"><span><b>Tu mes en MOVE</b>Tus días, tus deportes y lo que sumaste, para mirar y compartir.</span><ArrowRight /></A>}
    </>}
    <div className="desplegables">
      {d.total.actividades > 0 && <>
        <Desplegable id="deportes" abierto titulo="Deportes" dato={`${d.deportes.length === 1 ? 'Uno' : d.deportes.length}, y el que más: ${fav.nombre.toLowerCase()}`}><Reparto l={d.deportes.map(x => ({ id: x.id, nombre: x.nombre, valor: x.minutos, dice: `${plural(x.veces, 'vez', 'veces')}, ${horas(x.minutos)}`, icono: <Icono pose={poseDe(x.id, x.pose)} /> }))} centro={p => <><b>{horas(p?.valor ?? d.total.minutos)}</b><small>{p ? p.nombre : 'en total'}</small></>} /></Desplegable>
        <Desplegable id="dias" titulo="Qué días" dato={'El más fuerte: ' + DIAS[mejor]}><Columnas un="min" tono="cielo" l={d.dia_semana.map((v, i) => ({ id: DIAS[i], eje: DIAS[i].slice(0, 3), titulo: 'los ' + DIAS[i] + (i > 4 ? 's' : ''), valor: v }))} /></Desplegable>
        {propio && <Records />}
        <Desplegable id="calendario" titulo="Últimos cuatro meses" dato={plural(Object.keys(d.calendario).length, 'día en movimiento', 'días en movimiento')}><Calendario d={d} /><p className="calendario-clave">Menos{[0, 1, 2, 3, 4].map(n => <i key={n} data-n={n} />)}Más</p></Desplegable>
      </>}
      <Insignias todas={cat.insignias} ganadas={d.insignias} propio={propio} />
      {historial?.(d)}
    </div>
    {pie}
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
  return <Desplegable id="insignias" titulo="Insignias" dato={`${si.length} de ${todas.length}`}>
    {si.length > 0 && <ul className="insignias">{si.map(i => una(i, false))}</ul>}
    {no.length > 0 && <><h3>{si.length ? 'Las que siguen' : 'Las primeras por ganar'}</h3><ul className="insignias">{(abierto ? no : no.slice(0, 3)).map(i => una(i, true))}</ul>{no.length > 3 && !abierto && <Boton tipo="suave" onClick={() => setAbierto(true)}>Ver las {no.length}</Boton>}</>}
  </Desplegable>
}
interface Avanzada { id: string; ganada: string | null; va: number | null; de: number | null }
const EN: Record<string, string> = { horas10: 'h', horas50: 'h', horas100: 'h', oms: 'min', programa1: 'min' }
const Cuanto = ({ m }: { m: Avanzada }) => <span className="insignia-va"><i style={{ '--v': m.va! / m.de! } as any} /><em>{fmt(m.va!)} de {fmt(m.de!)}{EN[m.id] ? ' ' + EN[m.id] : ''}</em></span>
/** Un gráfico y tres maneras de mirarlo. Los pasos son por día y solo en el perfil propio. */
function Movimiento({ d, propio }: { d: Est; propio?: boolean }) {
  const { datos: pasos } = usePasos(), [ver, setVer] = useState<'xp' | 'minutos' | 'pasos'>('xp'), hay = propio && pasos, s = d.semanas
  return <section className="movimiento"><h2>{ver === 'pasos' ? 'Pasos por día' : ver === 'xp' ? (UN === 'kcal' ? 'Calorías' : 'XP') + ' por semana' : 'Minutos por semana'}</h2>
    <Elegir clase="chicos" etiqueta="Qué mirar" valor={ver} cambiar={setVer} opciones={[{ id: 'xp', nombre: UN === 'kcal' ? 'Calorías' : 'XP' }, { id: 'minutos', nombre: 'Minutos' }, ...hay ? [{ id: 'pasos' as const, nombre: 'Pasos' }] : []]} />
    {ver === 'pasos' && hay ? <><PasosPorDia d={pasos} /><A href="/pasos" className="b b-suave">Anotar pasos<ArrowRight /></A></>
      : <Columnas key={ver} tono={ver === 'xp' ? 'energia' : 'negro'} un={ver === 'xp' ? UN : 'min'} vacio="Descanso" l={s.map((x, i) => ({ id: x.inicio, valor: ver === 'minutos' ? x.minutos : x.xp, titulo: i === s.length - 1 ? 'esta semana' : 'semana del ' + fecha(x.inicio, { day: 'numeric', month: 'long' }), nota: ver === 'xp' && x.minutos ? horas(x.minutos) : undefined, eje: (s.length - 1 - i) % 3 === 0 ? i === s.length - 1 ? 'hoy' : fecha(x.inicio, { day: 'numeric', month: 'numeric' }) : undefined }))} />}
  </section>
}
function Calendario({ d }: { d: Est }) {
  const lunes = sumarDias(d.hoy, -((new Date(d.hoy + 'T12:00:00Z').getUTCDay() + 6) % 7)), ini = sumarDias(lunes, -7 * 16), dias = Array.from({ length: 17 * 7 }, (_, i) => sumarDias(ini, i)).filter(x => x <= d.hoy)
  return <div className="calendario" role="img" aria-label={`${Object.keys(d.calendario).length} días con actividad en los últimos cuatro meses`}>{dias.map(x => { const m = d.calendario[x] ?? 0; return <i key={x} data-n={m === 0 ? 0 : m < 20 ? 1 : m < 45 ? 2 : m < 75 ? 3 : 4} title={`${fecha(x)}: ${m ? horas(m) : 'descanso'}`} /> })}</div>
}
