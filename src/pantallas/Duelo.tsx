import { useState } from 'react'
import { ArrowRight, Check, Flag, X } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { A, enlace, ir } from '../ruta'
import { avisar, Boton, Confirmar, Elegir, Esperando, Fallo, fecha, fmt, Hoja, plural, sumarDias, UN, useContado, Vacio, Whatsapp } from '../comunes'
import { Cuadro, type Look } from '../Figura'
import { useYo } from '../Adentro'

export interface Lado { id: string; nombre: string; color: string; personas: number; promedio: number; kcal: number; activas: number }
/** Un desafío entre dos grupos, contado desde el grupo que mira. Desde la 0016. */
export interface TDuelo { id: string; codigo: string | null; propusimos: boolean; inicio: string | null; fin: string | null; hoy: string; estado: 'espera' | 'empieza' | 'juega' | 'termino'; nosotros: Lado; ellos: Lado | null }
interface Datos { puedo: boolean; personas: number; actual: TDuelo | null; propusimos: TDuelo | null; nos: TDuelo[]; antes: TDuelo[]; rivales: { id: string; nombre: string; color: string; personas: number }[] | null }

export const useDuelo = (grupo: string) => useDatos<Datos>((useYo().base ?? 0) >= 16 ? 'duelo' : null, { p_grupo: grupo }).datos
const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
const nombreDia = (f: string) => fecha(f, { weekday: 'long' })
const plazo = (d: TDuelo) => d.estado === 'empieza' ? d.inicio === sumarDias(d.hoy, 1) ? 'Arranca mañana' : `Arranca el ${nombreDia(d.inicio!)}` : d.estado === 'termino' ? `Terminó el ${nombreDia(d.fin!)}` : d.fin === d.hoy ? 'Último día' : `Quedan ${plural(dias(d.hoy, d.fin!) + 1, 'día', 'días')}`
/** Cómo va, en pocas palabras y sin retar a nadie. */
function comoVa(d: TDuelo) {
  const dif = d.nosotros.promedio - d.ellos!.promedio, cuanto = `${fmt(Math.abs(dif))} ${UN} por persona`
  if (d.estado === 'empieza') return ['Listos para arrancar', `Cuenta lo que carguen del ${nombreDia(d.inicio!)} al ${nombreDia(d.fin!)}.`]
  if (d.estado === 'termino') return dif === 0 ? ['Empataron', 'Terminaron con el mismo promedio.'] : dif > 0 ? ['Ganaron', `Por ${cuanto}.`] : [`Ganó ${d.ellos!.nombre}`, `Por ${cuanto}. Pueden pedir la revancha.`]
  if (!d.nosotros.kcal && !d.ellos!.kcal) return ['Ya arrancó', 'La primera actividad que carguen abre el marcador.']
  return dif === 0 ? ['Van parejos', 'El mismo promedio de los dos lados.'] : dif > 0 ? ['Van adelante', `Por ${cuanto}.`] : ['Se puede dar vuelta', `Están a ${cuanto}.`]
}
const parte = (d: TDuelo) => { const t = d.nosotros.promedio + d.ellos!.promedio; return t ? Math.min(.86, Math.max(.14, d.nosotros.promedio / t)) : .5 }

const RIVAL: Look = { cuerpo: 'b', pelo: 1, piel: 1, tinte: 'oscuro', etapa: 4 }
function Marcador({ d }: { d: TDuelo }) {
  const [titulo, detalle] = comoVa(d), a = useContado(d.nosotros.promedio), b = useContado(d.ellos!.promedio), v = { '--v': parte(d) } as any
  const lado = (l: Lado, n: number, clase: string) => <div className={clase}><h3>{l.nombre}</h3>{d.estado !== 'empieza' && <strong>{fmt(n)}</strong>}<small>{d.estado === 'empieza' ? plural(l.personas, 'persona', 'personas') : <>{UN} por persona<br />{l.activas ? `${l.activas === 1 ? 'Se movió' : 'Se movieron'} ${l.activas} de ${l.personas}` : `Son ${l.personas}`}</>}</small></div>
  return <section className="duelo" data-e={d.estado}>
    <div className="duelo-cabeza"><h2>{titulo}</h2><span>{plazo(d)}</span></div>
    <div className="duelo-pista" aria-hidden="true"><i style={v} /><span style={v}><Cuadro pose="correr" ropa="naranja" /><Cuadro pose="correr" de={RIVAL} ropa="cielo" className="espejo" /></span></div>
    <div className="duelo-lados">{lado(d.nosotros, a, 'nos')}{lado(d.ellos!, b, 'ellos')}</div>
    <p>{detalle} Se compara el promedio por persona, así el tamaño del grupo no da ventaja.</p>
  </section>
}
/** Lo que se ve arriba en el grupo: el desafío en juego, los que llegaron y el que espera respuesta. */
export function DueloGrupo({ grupo, d }: { grupo: string; d: Datos }) {
  const [si, setSi] = useState<TDuelo | null>(null), p = d.propusimos, puede = !d.actual || d.actual.estado === 'termino'
  return <>
    {d.actual && <Marcador d={d.actual} />}
    {puede && d.nos.map(x => <section className="duelo-llego" key={x.id}><Flag /><div><b>{x.ellos!.nombre} los desafía</b><small>Son {plural(x.ellos!.personas, 'persona', 'personas')}. Una semana, por promedio.</small></div>
      <div className="fila"><Boton tipo="xp" onClick={() => setSi(x)}><Check />Aceptar</Boton><Boton tipo="suave" hacer={async () => { await hacer('responder_duelo', { p_id: x.id, p_grupo: grupo, p_si: false }); avisar('Listo, no lo van a jugar') }}><X />Ahora no</Boton></div></section>)}
    {puede && p && <section className="duelo-llego"><Flag /><div><b>{p.ellos ? `Desafiaron a ${p.ellos.nombre}` : 'Falta un grupo rival'}</b><small>{p.ellos ? 'Arranca al día siguiente de que acepten.' : 'Arranca al día siguiente de que un grupo acepte el enlace.'}</small></div>
      {d.puedo && <div className="fila">{!p.ellos && <Whatsapp texto={invitar(p.nosotros.nombre)} url={enlace('ir=duelo/' + p.codigo)}>Mandar el enlace</Whatsapp>}<Boton tipo="suave" hacer={async () => { await hacer('responder_duelo', { p_id: p.id, p_grupo: grupo, p_si: false }); avisar('Retiraste el desafío') }}>Retirarlo</Boton></div>}</section>}
    {si && <Confirmar titulo={`¿Jugar contra ${si.ellos!.nombre}?`} texto="Arranca mañana y dura siete días. Cuenta la gente que está hoy en cada grupo. Se compara el promedio de calorías por persona, y ganar no da premio." si="Aceptar el desafío" hacer={async () => { await hacer('responder_duelo', { p_id: si.id, p_grupo: grupo, p_si: true }); setSi(null); avisar('Arranca mañana') }} alCerrar={() => setSi(null)} />}
  </>
}
const invitar = (g: string) => `«${g}» desafía a tu grupo en MOVE: una semana, a ver quién se mueve más en promedio por persona. ¿Aceptan? Entrá por acá:`
/** El botón para proponer uno, solo para quien está a cargo y si el grupo está libre. */
export function Desafiar({ grupo, d }: { grupo: string; d: Datos }) {
  const [abre, setAbre] = useState(false), [q, setQ] = useState(''), l = d.rivales ?? []
  if (!d.puedo || (d.actual && d.actual.estado !== 'termino') || d.propusimos) return null
  const proponer = async (contra: string | null) => { const r = await hacer<Datos>('proponer_duelo', { p_grupo: grupo, p_contra: contra }); setAbre(false); setTimeout(() => document.querySelector('.duelo-llego,.duelo')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 600); avisar(r.actual?.estado === 'empieza' ? 'Arranca mañana' : contra ? 'Le llega el aviso a quien lleva ese grupo' : 'El enlace está listo para mandar') }
  return <><Boton tipo="suave" falta={d.personas < 2 && 'Para desafiar a otro grupo tienen que ser al menos 2 personas.'} onClick={() => setAbre(true)}><Flag />Desafiar a otro grupo</Boton>
    {abre && <Hoja titulo="Desafiar a otro grupo" alCerrar={() => setAbre(false)}><div className="apilar">
      <p>Dura una semana y arranca al día siguiente de que acepten. Se compara el promedio por persona, así da lo mismo ser 4 que 40.</p>
      {l.length > 0 && <><Elegir clase="como-fue" etiqueta="Grupo rival" valor={q} cambiar={setQ} opciones={l.map(g => ({ id: g.id, nombre: g.nombre, ayuda: plural(g.personas, 'persona', 'personas') }))} />
        <Boton className="b-grande" falta={!q && 'Elegí contra qué grupo.'} hacer={() => proponer(q)}>Desafiar</Boton></>}
      <Boton tipo={l.length ? 'texto' : undefined} className={l.length ? '' : 'b-grande'} hacer={() => proponer(null)}>{l.length ? '¿No está en la lista? Mandale un enlace' : 'Armar el enlace para mandar'}</Boton>
    </div></Hoja>}</>
}
export function DuelosAntes({ d }: { d: Datos }) {
  return d.antes.length ? <section className="duelos-antes"><h2>Desafíos anteriores</h2><ul>{d.antes.map(x => { const dif = x.nosotros.promedio - x.ellos!.promedio; return <li key={x.id}><span><b>{x.ellos!.nombre}</b><small>{fecha(x.fin!, { day: 'numeric', month: 'long' })}. {dif > 0 ? 'Ganaron' : dif < 0 ? 'Ganó el otro grupo' : 'Empate'}</small></span><em>{fmt(x.nosotros.promedio)} a {fmt(x.ellos!.promedio)}</em></li> })}</ul></section> : null
}
/** Un renglón en el inicio, para no tener que entrar al grupo a mirar. */
export function DuelosHoy({ l }: { l: TDuelo[] }) {
  return <>{l.slice(0, 2).map(d => <A key={d.id + d.nosotros.id} href={'/grupo/' + d.nosotros.id} className="duelo-hoy"><span><small>Contra {d.ellos!.nombre}</small><b>{comoVa(d)[0]}</b><small>{plazo(d)}</small></span>
    {d.estado !== 'empieza' && <em>{fmt(d.nosotros.promedio)}<i>a</i>{fmt(d.ellos!.promedio)}</em>}<ArrowRight />
    <span className="duelo-hilo" style={{ '--v': parte(d) } as any} /></A>)}</>
}
/** Quien abre el enlace elige con cuál de sus grupos acepta. */
export function DueloEnlace({ codigo }: { codigo: string }) {
  const { datos: d, error, recargar } = useDatos<{ id: string; libre: boolean; de: Lado; grupos: { id: string; nombre: string; personas: number; ocupado: boolean }[] }>('ver_duelo', { p_codigo: codigo }), [q, setQ] = useState('')
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  if (!d.libre) return <Vacio pose="salto" titulo="Ese desafío ya tiene rival"><p>{d.de.nombre} ya encontró contra quién jugar. Tu grupo puede proponer el suyo.</p><A className="b b-grande" href="/grupos">Ir a grupos</A></Vacio>
  const l = d.grupos.filter(g => !g.ocupado && g.personas > 1), va = q || (l.length === 1 ? l[0].id : '')
  return <Vacio pose="correr" titulo={`${d.de.nombre} los desafía`}><p>Son {plural(d.de.personas, 'persona', 'personas')}. Es una semana, arranca mañana y se compara el promedio por persona.</p>
    {l.length ? <><Elegir clase="como-fue" etiqueta="Con qué grupo aceptan" valor={va} cambiar={setQ} opciones={l.map(g => ({ id: g.id, nombre: g.nombre, ayuda: plural(g.personas, 'persona', 'personas') }))} />
      <Boton className="b-grande" falta={!va && 'Elegí con qué grupo aceptan.'} hacer={async () => { await hacer('responder_duelo', { p_id: d.id, p_grupo: va, p_si: true }); ir('/grupo/' + va, true); avisar('Arranca mañana') }}>Aceptar el desafío</Boton></>
      : <><p>{d.grupos.length ? 'Tu grupo necesita al menos dos personas y no estar en otro desafío.' : 'Para aceptar tenés que estar a cargo de un grupo de al menos dos personas.'}</p><A className="b b-grande" href="/grupos">{d.grupos.length ? 'Ir a tus grupos' : 'Crear un grupo'}</A></>}</Vacio>
}
