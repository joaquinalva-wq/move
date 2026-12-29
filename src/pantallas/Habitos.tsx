import { useEffect, useRef, useState } from 'react'
import { Bell, BellOff, Check, Pause, Pencil, Play, Plus, RotateCcw, Timer, Users, X } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { avisar, Boton, Desplegable, Esperando, Fallo, fallo, fecha, guardado, plural, sumarDias, Vacio } from '../comunes'
import { FIRME, FLOR, Jacaranda } from '../Jacaranda'
import { comoSeGana, Fondo, usePremios } from '../premios'
import { A, ir } from '../ruta'
import { DeADos, Pareja } from './HabitoDeADos'
import { comoVa, EditarHabito, MAXIMO, TeoriaHabitos, TeoriaPomodoro, Tilde, tildar, useHayHabitos, type Habito, type Habitos as Datos } from './TusHabitos'

export default function Habitos() {
  const hay = useHayHabitos(), { datos: d, error, recargar } = useDatos<Datos>(hay ? 'mis_habitos' : null), [edita, setEdita] = useState<Partial<Habito> | null>(null)
  if (!hay) return <Vacio pose="yoga" titulo="Los hábitos llegan pronto"><p>Falta una actualización. En cuanto esté, acá vas a poder poner los tuyos.</p><A className="b" href="/inicio">Volver al inicio</A></Vacio>
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const enFlor = [...d.lista, ...d.dejados].filter(h => h.dias >= FLOR).length
  return <div className="ancho-app habitos">
    <header className="habitos-tapa"><div><h1>Tus hábitos</h1><p>{enFlor ? `${plural(enFlor, 'jacarandá', 'jacarandás')} en flor.` : 'Algo chico, todos los días.'} {d.lista.length ? 'Tildá cada uno cuando lo cumplas.' : 'Cada día que lo cumplís abre una flor. A los 21, tu jacarandá está en flor.'}</p>
      <div className="fila">{d.lista.length < MAXIMO && <Boton className="b-blanco" onClick={() => setEdita({})}><Plus />{d.lista.length ? 'Sumar otro' : 'Poner el mío'}</Boton>}<A href="/habitos/foco" className="b b-linea"><Timer />Pomodoro</A></div></div><Jacaranda dias={d.lista.length ? Math.max(...d.lista.map(h => h.dias)) : FLOR} /></header>
    {d.lista.length > 0 && <ul className="habitos-l">{d.lista.map(h => <Uno key={h.id} h={h} hoy={d.hoy} editar={() => setEdita(h)} />)}</ul>}
    <div className="desplegables">
      <TeoriaHabitos />
      <TeoriaPomodoro />
      <Lugares />
      {d.dejados.length > 0 && <Desplegable id="habitos-dejados" titulo="Los que dejaste" dato={plural(d.dejados.length, 'hábito', 'hábitos')}>
        <ul className="habitos-dejados">{d.dejados.map(h => <li key={h.id}><Jacaranda dias={h.dias} /><span><b>{h.nombre}</b><small>{plural(h.dias, 'día', 'días')}</small></span><Boton tipo="suave" hacer={async () => { await hacer('dejar_habito', { p_id: h.id, p_dejar: false }); avisar('Volvió, con sus días') }}><RotateCcw />Retomar</Boton></li>)}</ul></Desplegable>}
    </div>
    <p className="nota">Tus hábitos los ves solo vos, salvo el que elijas hacer de a dos. No suman calorías: son otro camino, con sus propios premios.</p>
    {edita && <EditarHabito h={edita} alCerrar={() => setEdita(null)} />}
  </div>
}

function Uno({ h, hoy, editar }: { h: Habito; hoy: string; editar: () => void }) {
  const [va, setVa] = useState(false), [invita, setInvita] = useState(false), ayer = sumarDias(hoy, -1), dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6))
  const cambiar = async (f: string, si: boolean) => { setVa(true); try { await tildar(h, si, f) } catch (e) { fallo(e) } finally { setVa(false) } }
  return <li className={'habito' + (h.hoy ? ' si' : '')}>
    <Jacaranda dias={h.dias} />
    <div><h2>{h.nombre}</h2><p>{comoVa(h)}</p></div>
    <Tilde h={h} />
    <ol className="habito-dias" aria-label="Últimos siete días">{dias.map(f => { const si = h.ultimos.includes(f), toca = (f === hoy || f === ayer) && f >= h.desde, letra = fecha(f, { weekday: 'narrow' }), dice = `${f === hoy ? 'Hoy' : f === ayer ? 'Ayer' : fecha(f, { weekday: 'long' })}: ${si ? 'cumplido' : f < h.desde ? 'antes de empezar' : 'sin tildar'}`
      return <li key={f} data-hoy={f === hoy || undefined}>{toca ? <button type="button" disabled={va} aria-pressed={si} aria-label={dice} onClick={() => cambiar(f, !si)}>{si && <Check />}</button> : <i className={si ? 'si' : f < h.desde ? 'antes' : ''} role="img" aria-label={dice}>{si && <Check />}</i>}<small aria-hidden="true">{f === hoy ? 'Hoy' : letra}</small></li> })}</ol>
    {h.con && <Pareja h={h} c={h.con} hoy={hoy} />}
    <div className="habito-pie">{h.minutos ? <A href={'/habitos/foco/' + h.id} className="b b-suave"><Timer />{h.minutos} min</A> : null}
      <button type="button" className="habito-hora" onClick={editar}>{h.hora ? <><Bell />{h.hora}</> : <><BellOff />Sin aviso</>}</button>
      {h.con === null && <button type="button" className="habito-hora" onClick={() => setInvita(true)}><Users />{h.codigo ? 'Falta que acepte' : 'De a dos'}</button>}
      <Boton tipo="texto" onClick={editar} aria-label={'Cambiar ' + h.nombre}><Pencil /><span>Cambiar</span></Boton></div>
    {invita && <DeADos h={h} alCerrar={() => setInvita(false)} />}
  </li>
}

/** Lo que se gana con los hábitos: lugares para el atleta, distintos de los que dan las calorías. */
function Lugares() {
  const yo = useYo(), { datos: p } = usePremios(), l = p?.lista.filter(x => x.regla === 'habitos') ?? []
  if (!l.length) return null
  const sigue = l.find(x => !x.tengo)
  return <Desplegable id="habitos-lugares" titulo="Lo que desbloqueás" dato={sigue ? 'Lo próximo: ' + sigue.nombre : 'Los tenés todos'}>
    <p>Los hábitos abren lugares que no se consiguen de otra forma, para ponerle de fondo a tu atleta.</p>
    <ul className="lugares">{l.map(x => <li key={x.id} className={x.tengo ? '' : 'falta'}><span className="mini-fondo" data-c={yo.color}><Fondo cual={x.valor} /></span><b>{x.nombre}</b><small>{x.tengo ? 'Es tuyo' : comoSeGana(x)}</small></li>)}</ul>
    <p>Y dos insignias: «En flor», a los {FLOR} días, y «Ya es parte tuya», a los {FIRME}.</p>
    <A href="/atleta" className="b b-suave">Ver mi atleta</A></Desplegable>
}

// ── El cronómetro ──
interface Reloj { id: string; modo: 'foco' | 'descanso'; total: number; /** Cuándo termina; en pausa, null. */ fin: number | null; resta: number; vuelta: number }
const guardarReloj = (r: Reloj | null) => guardado.poner('foco', r && JSON.stringify(r))
const leerReloj = (id: string): Reloj | null => { try { const r = JSON.parse(guardado.leer('foco') ?? '') as Reloj; return r.id === id && (r.fin === null || Date.now() - r.fin < 36e5) ? r : null } catch { return null } }
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }

/** Una sola cosa por un rato. La hora de fin queda guardada: se puede recargar o bloquear el celular y el tiempo sigue. */
export function Foco({ id }: { id?: string }) {
  const hay = useHayHabitos(), { datos: d, error, recargar } = useDatos<Datos>(hay ? 'mis_habitos' : null), h = d?.lista.find(x => x.id === id), clave = id ?? ''
  const [r, setR] = useState<Reloj | null>(() => leerReloj(clave)), [ahora, setAhora] = useState(() => Date.now()), [largo, setLargo] = useState(25), sonido = useRef<AudioContext | null>(null), avisado = useRef(!!r?.fin && r.fin <= Date.now())
  const poner = (x: Reloj | null) => { guardarReloj(x); avisado.current = false; setAhora(Date.now()); setR(x) }
  const corre = !!r?.fin, resta = r ? r.fin ? r.fin - ahora : r.resta : 0, termino = !!r && resta <= 0, minutos = h?.minutos ?? (id ? 25 : largo)
  useEffect(() => { if (!corre || termino) return; const t = setInterval(() => setAhora(Date.now()), 250); return () => clearInterval(t) }, [corre, termino])
  // Que la pantalla no se apague mientras corre. El permiso se pierde al salir: se vuelve a pedir.
  useEffect(() => {
    if (!corre || termino) return
    let c: WakeLockSentinel | undefined, vivo = true
    const pide = async () => { setAhora(Date.now()); if (document.visibilityState === 'visible') try { const x = await navigator.wakeLock?.request('screen'); if (vivo) c = x; else x?.release() } catch { /* sin permiso o con poca batería: manda el equipo */ } }
    pide(); document.addEventListener('visibilitychange', pide)
    return () => { vivo = false; document.removeEventListener('visibilitychange', pide); c?.release() }
  }, [corre, termino])
  useEffect(() => {
    if (!termino || !r || (id && !d) || avisado.current) return
    avisado.current = true
    navigator.vibrate?.([200, 100, 200, 100, 400]); sonar(sonido.current)
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.getRegistration().then(s => s?.showNotification(r.modo === 'foco' ? 'Terminaste. A descansar.' : 'Se terminó el descanso', { body: h?.nombre ?? 'Tu pomodoro', icon: 'icono-192.png', badge: 'insignia.png', tag: 'foco', data: { ir: 'habitos' } }))
  }, [termino, r, d])
  // El hábito se tilda solo al completar el tiempo, también si la app estaba cerrada cuando terminó.
  const tildando = useRef(false), falta = termino && r?.modo === 'foco' && !!h && !h.hoy
  useEffect(() => { if (!falta || tildando.current) return; tildando.current = true; tildar(h!).catch(e => { fallo(e); tildando.current = false }) }, [falta])
  if (id && !d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  if (id && !h) return <Vacio pose="yoga" titulo="Ese hábito ya no está"><A className="b" href="/habitos">Ver mis hábitos</A></Vacio>
  const arrancar = (modo: Reloj['modo'], min: number, vuelta: number) => {
    // El navegador solo deja sonar si el audio nace de un toque.
    try { sonido.current ??= new AudioContext(); void sonido.current.resume() } catch { /* sin sonido: queda la vibración */ }
    tildando.current = false; poner({ id: clave, modo, total: min * 6e4, fin: Date.now() + min * 6e4, resta: min * 6e4, vuelta })
  }
  const vuelta = r?.vuelta ?? 1, descanso = vuelta % 4 === 0 ? 15 : 5, salir = () => { if (termino || !corre) guardarReloj(null); ir('/habitos') }
  return <div className="foco" data-modo={r?.modo ?? 'foco'} data-listo={termino || undefined}>
    <i className="foco-sube" style={{ '--v': r ? Math.min(1, 1 - Math.max(0, resta) / r.total) : 0 } as any} />
    <header><Boton tipo="texto" onClick={salir}><X />Salir</Boton>{r && <span>{r.modo === 'descanso' ? 'Descanso' : `Vuelta ${vuelta}`}</span>}</header>
    <main>
      <h1>{r?.modo === 'descanso' ? 'Descansá' : h?.nombre ?? 'Una sola cosa'}</h1>
      <p className="foco-hora" role="timer" aria-label={`Quedan ${plural(Math.ceil(Math.max(0, resta || (r ? 0 : minutos * 6e4)) / 6e4), 'minuto', 'minutos')}`}>{termino ? r!.modo === 'foco' ? 'Listo' : '¿Otra?' : r ? mmss(resta) : mmss(minutos * 6e4)}</p>
      <p>{termino ? r!.modo === 'foco' ? h ? h.hoy ? `Quedó tildado. ${comoVa(h)}.` : 'Tildando tu hábito…' : `${r!.total / 6e4} minutos de foco. Ahora, un descanso.` : 'Levantarte ya fue parte del descanso.'
        : r ? r.modo === 'foco' ? 'Podés bloquear el celular: el tiempo sigue corriendo.' : 'Parate, estirá, mirá lejos.' : 'Dejá el celular boca arriba, cerrá lo demás y empezá.'}</p>
      {!id && !r && <div className="foco-largo" role="group" aria-label="Cuántos minutos">{[10, 25, 45].map(m => <button key={m} type="button" aria-pressed={m === largo} onClick={() => setLargo(m)}>{m}</button>)}</div>}
    </main>
    <footer>{!r ? <Boton className="b-grande b-blanco" onClick={() => arrancar('foco', minutos, 1)}><Play />Empezar</Boton>
      : termino ? r.modo === 'foco' ? <><Boton className="b-grande b-blanco" onClick={() => arrancar('descanso', descanso, vuelta)}>Descansar {descanso} minutos</Boton><Boton className="b-linea" onClick={salir}>Terminar</Boton></>
          : <><Boton className="b-grande b-blanco" onClick={() => arrancar('foco', minutos, vuelta + 1)}><Play />Otra vuelta</Boton><Boton className="b-linea" onClick={salir}>Terminar</Boton></>
      : <><Boton className="b-grande b-blanco" onClick={() => poner(corre ? { ...r, fin: null, resta } : { ...r, fin: Date.now() + r.resta })}>{corre ? <><Pause />Pausa</> : <><Play />Seguir</>}</Boton><Boton className="b-linea" onClick={() => poner(null)}><RotateCcw />{r.modo === 'descanso' ? 'Saltear' : 'De nuevo'}</Boton></>}</footer>
  </div>
}
/** Tres notas cortas, sin cargar ningún archivo. */
function sonar(c: AudioContext | null) {
  if (!c) return
  for (const [i, f] of [523, 659, 784].entries()) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .22
    o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .5)
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + .55)
  }
}
