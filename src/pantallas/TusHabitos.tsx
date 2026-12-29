import { useState } from 'react'
import { ArrowRight, Check, Plus, Timer } from 'lucide-react'
import { hacer } from '../datos'
import { useYo } from '../Adentro'
import { usePermiso } from '../avisos'
import { avisar, Boton, Desplegable, Elegir, fallo, guardado, Hoja, Llave, plural } from '../comunes'
import { A } from '../ruta'
import { FUENTES } from '../salud'
import { FIRME, FLOR, Jacaranda } from '../Jacaranda'
import { AvisoDiario } from './AvisoDiario'
import { ConQuien, Separar, type Con } from './HabitoDeADos'

export interface Habito { id: string; nombre: string; minutos: number | null; hora: string | null; desde: string; dias: number; hoy: boolean; ultimos: string[]; /** Desde la 0016. */ con?: Con | null; codigo?: string | null }
export interface Habitos { hoy: string; lista: Habito[]; dejados: { id: string; nombre: string; dias: number }[] }
/** Hasta que la base tenga la 0015, de hábitos no se muestra nada. */
export const useHayHabitos = () => (useYo().base ?? 0) >= 15
export const MAXIMO = 8

const IDEAS: { nombre: string; minutos?: number }[] = [{ nombre: 'Leer 2 páginas' }, { nombre: '20 flexiones de brazos' }, { nombre: 'Estudiar', minutos: 25 }, { nombre: 'Caminar después de comer' }, { nombre: 'Meditar', minutos: 10 }, { nombre: 'Tomar agua al despertar' }, { nombre: 'Dormir antes de las 12' }]

/** En qué anda: antes de los 21 días se cuenta lo que falta; después, lo que ya hizo. */
export const comoVa = ({ dias }: { dias: number }) => dias < FLOR ? dias ? `Día ${dias} de ${FLOR}` : `Hoy puede ser el día 1 de ${FLOR}` : dias < FIRME ? `En flor: ${dias} días` : `Ya es parte tuya: ${dias} días`

/** Tilda o destilda un día y cuenta lo que pasó. Los días 21 que desbloquean un lugar los festeja la pantalla de desbloqueos. */
export async function tildar(h: Pick<Habito, 'id' | 'nombre'>, si = true, fecha: string | null = null) {
  const r = await hacer<{ dias: number; llego: boolean }>('tildar_habito', { p_id: h.id, p_fecha: fecha, p_si: si })
  if (r.llego) { navigator.vibrate?.([40, 60, 120]); avisar(r.dias >= FIRME ? `${FIRME} días. «${h.nombre}» ya es parte tuya.` : `${FLOR} días. «${h.nombre}» está en flor.`) }
  return r
}

export function Tilde({ h }: { h: Habito }) {
  // Se marca en el momento y se guarda atrás: si falla, vuelve a como estaba.
  const [va, setVa] = useState<boolean | null>(null), si = va ?? h.hoy
  return <button type="button" className="tilde" role="checkbox" aria-checked={si} aria-label={`${h.nombre}, hecho hoy`} disabled={va !== null} onClick={async () => { setVa(!si); try { await tildar(h, !si) } catch (e) { fallo(e) } finally { setVa(null) } }}><Check /></button>
}

/** Los de hoy, para tildar con un toque desde el inicio. */
export function HabitosHoy({ d }: { d: Habitos }) {
  const [nuevo, setNuevo] = useState(false), hechos = d.lista.filter(h => h.hoy).length, todos = hechos === d.lista.length
  return <section className="habitos-hoy">
    <div className="titulo"><h2>{todos ? 'Hábitos de hoy, listos' : 'Tus hábitos de hoy'}</h2><A href="/habitos">{hechos} de {d.lista.length}<span className="solo-lector"> hechos. Ver todos</span><ArrowRight /></A></div>
    <ul>{d.lista.map(h => <li key={h.id} className={h.hoy ? 'si' : ''}>
      <A href="/habitos" tabIndex={-1} aria-hidden="true"><Jacaranda dias={h.dias} /></A>
      <span><b>{h.nombre}</b><small>{h.con ? h.con.hoy ? `${h.con.alias} ya lo hizo hoy` : `Con ${h.con.alias}` : comoVa(h)}</small></span>
      {h.con && <ConQuien c={h.con} tam={34} />}
      {h.minutos && !h.hoy ? <A href={'/habitos/foco/' + h.id} className="habito-foco" aria-label={`Empezar ${h.minutos} minutos de ${h.nombre}`}><Timer />{h.minutos}′</A> : null}
      <Tilde h={h} /></li>)}
    </ul>
    {d.lista.length < 3 && <Boton tipo="texto" onClick={() => setNuevo(true)}><Plus />Sumar otro</Boton>}
    {nuevo && <EditarHabito alCerrar={() => setNuevo(false)} />}
  </section>
}

/** Para quien todavía no tiene ninguno: una idea de un toque, y se puede decir que no. */
export function InvitaHabitos() {
  const [no, setNo] = useState(!!guardado.leer('sin-habitos')), [abre, setAbre] = useState<Partial<Habito> | null>(null)
  if (no) return null
  return <section className="invita-habitos">
    <Jacaranda dias={FLOR} />
    <div><h2>Un hábito, 21 días, un jacarandá en flor</h2><p>Elegí algo chico para hacer todos los días. Cada día que lo cumplís abre una flor.</p>
      <div className="sugeridas">{IDEAS.slice(0, 4).map(i => <button key={i.nombre} onClick={() => setAbre(i as Partial<Habito>)}><Plus />{i.nombre}</button>)}</div>
      <div className="fila"><Boton onClick={() => setAbre({})}>Poner el mío<ArrowRight /></Boton><Boton tipo="texto" onClick={() => { guardado.poner('sin-habitos', '1'); setNo(true); avisar('Listo. Si cambiás de idea, están en Hábitos.') }}>Ahora no</Boton></div></div>
    {abre && <EditarHabito h={abre} alCerrar={() => setAbre(null)} />}
  </section>
}

/** La teoría, corta y con lo que se sabe de verdad. Va plegada en el inicio y en la pantalla de hábitos. */
export const TeoriaHabitos = () => <Desplegable id="habitos-teoria" titulo="¿Por qué 21 días?" dato="Cómo se construye un hábito">
  <ol className="cadena" aria-label="Dicho popular"><li>Tus pensamientos serán tus <b>palabras</b></li><li>Tus palabras serán tus <b>actos</b></li><li>Tus actos serán tus <b>hábitos</b></li><li>Tus hábitos serán tu <b>personalidad</b></li></ol>
  <p>Repetir una misma acción la vuelve automática: un día la hacés sin pensarlo. La regla más conocida habla de <b>21 días</b>, y es una gran primera meta: corta, clara y alcanzable.</p>
  <p>Cuando se midió, a la mitad de las personas les llevó <b>unos 66 días</b>, y a cada una un tiempo distinto: de 18 a 254. Por eso, después de florecer, tu hábito sigue acá. Y saltear un día no arruinó el proceso: si se te pasa uno, mañana seguís contando desde donde estabas.</p>
  <p className="nota">La frase es un dicho popular, <a href={FUENTES.dicho.url} target="_blank" rel="noreferrer">sin autor comprobado</a>. Los 21 días vienen de un libro de 1960, no de un estudio. Los 66, de <a href={FUENTES.habitos.url} target="_blank" rel="noreferrer">{FUENTES.habitos.cita}</a></p>
</Desplegable>
export const TeoriaPomodoro = () => <Desplegable id="pomodoro" titulo="¿Qué es un pomodoro?" dato="25 minutos de foco, 5 de descanso">
  <p>Un rato corto dedicado a una sola cosa. Elegís qué, ponés 25 minutos y no hacés nada más hasta que suena. Después descansás 5. Cada cuatro, un descanso más largo.</p>
  <p>Sirve sobre todo para arrancar: 25 minutos asustan menos que «toda la tarde». Lo creó Francesco Cirillo cuando era estudiante, con un reloj de cocina con forma de tomate, <i lang="it">pomodoro</i> en italiano.</p>
  <p className="nota"><a href={FUENTES.pomodoro.url} target="_blank" rel="noreferrer">{FUENTES.pomodoro.cita}</a></p>
</Desplegable>

/** Poner un hábito nuevo o cambiar uno. */
export function EditarHabito({ h = {}, alCerrar }: { h?: Partial<Habito>; alCerrar: () => void }) {
  const yo = useYo(), { permiso } = usePermiso(yo.avisos), [nombre, setNombre] = useState(h.nombre ?? ''), [minutos, setMinutos] = useState(h.minutos ?? 0), [avisa, setAvisa] = useState(h.id ? !!h.hora : true), [hora, setHora] = useState(h.hora ?? '20:00')
  const n = nombre.trim(), tiempos = [...new Set([0, 10, 25, 45, h.minutos ?? 0])].sort((a, b) => a - b)
  return <Hoja titulo={h.id ? 'Cambiar hábito' : 'Un hábito nuevo'} alCerrar={alCerrar}>
    <form className="apilar editar-habito" onSubmit={e => e.preventDefault()}>
      <label className="campo"><span>¿Qué vas a hacer todos los días?</span><input value={nombre} maxLength={60} autoComplete="off" placeholder="Leer 2 páginas" onChange={e => setNombre(e.target.value)} /><small>Cuanto más chico y concreto, más fácil de sostener.</small></label>
      {!n && <div className="sugeridas">{IDEAS.map(i => <button type="button" key={i.nombre} onClick={() => { setNombre(i.nombre); setMinutos(i.minutos ?? 0) }}>{i.nombre}</button>)}</div>}
      <div className="pregunta"><b>¿Con cronómetro?</b><Elegir clase="chicos" etiqueta="Cronómetro" valor={minutos} cambiar={setMinutos} opciones={tiempos.map(m => ({ id: m, nombre: m ? `${m} min` : 'No' }))} />{minutos === 25 && <small>25 minutos es un pomodoro: foco total y después un descanso.</small>}</div>
      <Llave valor={avisa} cambiar={setAvisa} ayuda="Un aviso por día en el celular, y solo si todavía no lo tildaste.">Recordármelo</Llave>
      {avisa && <label className="campo hora-habito"><span>¿A qué hora?</span><input type="time" required value={hora} onChange={e => setHora(e.target.value)} /></label>}
      {avisa && permiso !== 'activo' && permiso !== 'mirando' && <div className="habito-avisos"><p><b>Falta un paso:</b> activar los avisos en este dispositivo.</p><AvisoDiario corto /></div>}
      <Boton type="submit" tipo="xp" className="b-grande" falta={n.length < 2 ? 'Escribí qué vas a hacer todos los días.' : avisa && !hora && 'Elegí a qué hora te avisamos.'} hacer={async () => { await hacer('guardar_habito', { p_id: h.id ?? null, p_nombre: n, p_minutos: minutos || null, p_hora: avisa ? hora : null }); avisar(h.id ? 'Guardado' : 'Listo. Arranca hoy.'); alCerrar() }}>{h.id ? 'Guardar' : 'Empezar hoy'}</Boton>
      {h.id && h.con && <Separar h={{ id: h.id, con: h.con }} listo={alCerrar} />}
      {h.id && <Boton tipo="texto" hacer={async () => { const id = h.id!; await hacer('dejar_habito', { p_id: id, p_dejar: true }); alCerrar(); avisar(h.dias ? `Ya no aparece. Tus ${plural(h.dias, 'día', 'días')} quedan guardados.` : 'Borrado', h.dias ? { accion: { texto: 'Deshacer', hacer: () => { hacer('dejar_habito', { p_id: id, p_dejar: false }).catch(fallo) } } } : {}) }}>Dejar este hábito</Boton>}
    </form>
  </Hoja>
}
