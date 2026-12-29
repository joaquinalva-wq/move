import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, Timer, TrendingUp, TriangleAlert, X } from 'lucide-react'
import { A, ir, useRuta } from '../ruta'
import { avisar, Boton, Confirmar, Elegir, fecha, fmt, guardado, hoyLocal, plural, sumarDias, Vacio } from '../comunes'
import { Figura } from '../Figura'
import { Gesto } from '../Gesto'
import { FUENTES } from '../salud'
import { carrera, CARRERAS, DIAS, DOSIS, ejercicio, EJERCICIOS, FUENTES_ENTRENAR as F, MUSCULOS, proxima, REPES, rutina, RUTINAS, type Carrera, type Ejercicio, type Rutina } from '../entrenar'
import { enQue, planEnMarcha, type EnCarrera } from '../carrera'
import { lunes, paraLlegar, semanaDe } from '../semanas'

/** Lo que se anota acá queda en este dispositivo: no pasa por la base ni suma al ranking. */
function useGuardado<T>(clave: string, vacio: T): [T, (v: T | null) => void] {
  const [v, setV] = useState<T>(() => { try { return JSON.parse(guardado.leer(clave) ?? '') as T } catch { return vacio } })
  return [v, n => { guardado.poner(clave, n === null ? null : JSON.stringify(n)); setV(n ?? vacio) }]
}
const Fuente = ({ f }: { f: { cita: string; url: string } }) => <a href={f.url} target="_blank" rel="noreferrer">{f.cita}</a>
const kilos = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 })

export default function Entrenar({ id }: { id?: string }) {
  const e = id && ejercicio(id), r = id && rutina(id), c = id && carrera(id)
  if (e) return <UnEjercicio e={e} />
  if (r) return <UnaRutina r={r} />
  if (c) return <UnaCarrera c={c} />
  return id ? <Vacio pose="trepar" titulo="Eso no está en la biblioteca"><A href="/entrenar" className="b">Ver la biblioteca</A></Vacio> : <Biblioteca />
}

const PARTES = { ejercicios: 'Ejercicios', rutinas: 'Rutinas', correr: 'Correr' }
function Biblioteca() {
  const { consulta } = useRuta(), ver = (consulta.get('ver') ?? 'ejercicios') as keyof typeof PARTES
  return <div className="entrenar">
    <header className="entrenar-tapa"><div className="ancho"><h1>Entrenar</h1><p className="frase">Cómo se hace cada ejercicio, con cuánto peso empezar y cuándo subir. Para el gimnasio, tu casa o tu primera carrera.</p>
      <div className="fichas" role="group" aria-label="Qué querés ver">{Object.entries(PARTES).map(([k, n]) => <button key={k} aria-pressed={k === ver} onClick={() => ir(k === 'ejercicios' ? '/entrenar' : '/entrenar?ver=' + k, true)}>{n}</button>)}</div></div></header>
    <div className="ancho-app">{ver === 'rutinas' ? <Rutinas /> : ver === 'correr' ? <Carreras /> : <Ejercicios />}</div>
  </div>
}

// ── Ejercicios ──
function Ejercicios() {
  const { consulta } = useRuta(), de = consulta.get('de') ?? 'todos', lista = de === 'todos' ? EJERCICIOS : de === 'casa' ? EJERCICIOS.filter(e => e.con === 'Sin equipo') : EJERCICIOS.filter(e => e.musculo === de)
  return <section><Elegir etiqueta="Qué querés trabajar" clase="tipos" valor={de} cambiar={v => ir(v === 'todos' ? '/entrenar' : '/entrenar?de=' + v, true)} opciones={[{ id: 'todos', nombre: 'Todos' }, ...Object.entries(MUSCULOS).map(([id, nombre]) => ({ id, nombre })), { id: 'casa', nombre: 'Sin equipo' }]} />
    <Tarjetas lista={lista} />
    <p className="nota">Si tenés una lesión, un dolor o una condición de salud, consultá antes con un profesional. Esto no reemplaza a quien te entrena.</p>
  </section>
}
const Tarjetas = ({ lista }: { lista: Ejercicio[] }) => <ul className="gestos">{lista.map(e => <li key={e.id}><A href={'/entrenar/' + e.id}><span className="gesto-caja"><Gesto id={e.id} /></span><b>{e.nombre}</b><small>{MUSCULOS[e.musculo]} · {e.con}</small></A></li>)}</ul>
const Atras = ({ a, children }: { a: string; children: ReactNode }) => <A href={'/entrenar' + a} className="atras"><ArrowLeft />{children}</A>

function UnEjercicio({ e }: { e: Ejercicio }) {
  const d = DOSIS[e.mide], otros = EJERCICIOS.filter(x => x.musculo === e.musculo && x.id !== e.id)
  return <div className="ancho-app un-ejercicio">
    <div className="ejercicio-cabeza"><div className="ejercicio-escena"><Gesto id={e.id} titulo={`Movimiento: ${e.nombre}`} mando /></div>
      <header><Atras a={'?de=' + e.musculo}>{MUSCULOS[e.musculo]}</Atras><h1>{e.nombre}</h1><p><b>{e.con}.</b> También trabaja: {e.tambien.toLowerCase()}.</p>
        <dl className="dosis"><div><dt>Series</dt><dd>{d.series}</dd></div><div><dt>{e.mide === 'tiempo' ? 'Tiempo' : 'Repeticiones'}</dt><dd>{d.veces}</dd></div><div><dt>Descanso</dt><dd>{d.descanso}</dd></div></dl>
      </header></div>
    <div className="dos">
      <section><h2>Cómo se hace</h2><ol className="pasos-texto">{e.pasos.map(p => <li key={p}>{p}</li>)}</ol>
        <p className="cuidado"><TriangleAlert /><span>{e.cuidado}</span></p></section>
      <section><h2>Con cuánto empezar</h2><p>{e.empezar}</p>
        {e.mide === 'peso' && <p>El peso justo te deja hacer {REPES.desde} a {REPES.hasta} repeticiones prolijas y terminar sintiendo que podrías hacer una o dos más. Si no llegás a {REPES.desde}, es mucho.</p>}
        {e.facil && <p><b>Más fácil:</b> {e.facil.charAt(0).toLowerCase() + e.facil.slice(1)}</p>}
        <h2>Cuándo subir</h2>
        {e.mide === 'peso' ? <Pesos e={e} /> : <p>{e.subir}</p>}
      </section>
    </div>
    <A href={'/cargar?d=' + (e.con === 'Sin equipo' ? 'calistenia' : 'pesas')} className="b b-xp b-grande">Cargar lo que entrenaste<ArrowRight /></A>
    {otros.length > 0 && <section><h2>Más de {MUSCULOS[e.musculo].toLowerCase()}</h2><Tarjetas lista={otros} /></section>}
    <DeDonde>Las series, las repeticiones, el descanso y cuándo subir siguen al <Fuente f={F.acsm09} /> y su actualización de <Fuente f={{ ...F.acsm26, cita: '2026' }} />, que reunió 137 revisiones con más de 30.000 personas. Los pesos para la primera prueba son un criterio de MOVE, a propósito bajos: probá, y ajustá según cómo te salga.</DeDonde>
  </div>
}
const DeDonde = ({ children }: { children: ReactNode }) => <p className="nota de-donde"><b>De dónde sale.</b> {children}</p>

/** Anota la última serie y dice qué hacer la próxima vez. */
function Pesos({ e }: { e: Ejercicio }) {
  const [todos, guardar] = useGuardado<Record<string, { kg: number; veces: number; dia: string }[]>>('pesos', {}), mios = todos[e.id] ?? [], u = mios[0], [kg, setKg] = useState(u ? String(u.kg).replace('.', ',') : ''), [veces, setVeces] = useState('')
  const k = Number(kg.replace(',', '.')), v = Number(veces), ok = k > 0 && k <= 500 && Number.isInteger(v) && v > 0 && v <= 100, p = u && proxima(u.kg, u.veces)
  const rango = p && (p.de === p.a ? `${kilos(p.a)} kg` : `${kilos(p.de)} a ${kilos(p.a)} kg`)
  return <>
    <p>Cuando te salgan {REPES.hasta + REPES.sobra} en vez de {REPES.hasta}, el peso ya quedó liviano: subilo entre 2 y 10 %, y volvé a empezar desde {REPES.desde}.</p>
    <form className="pesos" onSubmit={x => { x.preventDefault(); if (!ok) return avisar(k > 0 && k <= 500 ? 'Poné cuántas repeticiones hiciste, entre 1 y 100.' : 'Poné el peso en kilos, entre 1 y 500.', { mal: true }); guardar({ ...todos, [e.id]: [{ kg: k, veces: v, dia: hoyLocal() }, ...mios].slice(0, 12) }); setVeces('') }}>
      <h3>Tu última serie</h3>
      <div className="fila"><label className="campo"><span>Peso total, en kg</span><input inputMode="decimal" value={kg} onChange={x => setKg(x.target.value)} placeholder="20" /></label>
        <label className="campo"><span>Repeticiones</span><input inputMode="numeric" value={veces} onChange={x => setVeces(x.target.value)} placeholder="12" /></label></div>
      <button className="b">Decime qué sigue</button>
      {p && <p className={'que-sigue ' + p.que} role="status">{p.que === 'subir' && <TrendingUp />}<span><b>{p.que === 'subir' ? `La próxima, probá con ${rango}` : p.que === 'bajar' ? `La próxima, bajá a ${rango}` : `Quedate en ${rango}`}</b>
        {p.que === 'subir' ? `Hiciste ${u.veces} con ${kilos(u.kg)}. Si no hay ese peso exacto, usá el que sigue y arrancá con menos repeticiones.` : p.que === 'bajar' ? `Con ${kilos(u.kg)} te salieron ${u.veces}. Con un poco menos vas a poder cuidar la técnica.` : `Hiciste ${u.veces}. Sumá de a una hasta que te salgan ${REPES.hasta + REPES.sobra}.`}</span></p>}
    </form>
    {mios.length > 1 && <ul className="mis-pesos" aria-label="Lo que fuiste anotando">{mios.slice(0, 6).map((x, i) => <li key={i}><small>{fecha(x.dia, { day: 'numeric', month: 'short' })}</small><b>{kilos(x.kg)} kg</b><span>{plural(x.veces, 'vez', 'veces')}</span></li>)}</ul>}
    {u && <p className="nota">Queda guardado en este dispositivo. <button className="enlace" onClick={() => { const { [e.id]: _, ...resto } = todos; guardar(resto) }}>Borrar lo anotado</button></p>}
  </>
}

// ── Rutinas ──
const Rutinas = () => <section><ul className="rutinas">{RUTINAS.map(r => <li key={r.id}><A href={'/entrenar/' + r.id}>
  <span className="rutina-tira">{r.partes[0].lista.slice(0, 3).map(([id]) => <Gesto key={id} id={ejercicio(id)!.id} />)}</span>
  <span><b>{r.nombre}</b><small>{r.para}</small><i>{r.dias}, unos {r.minutos} min</i></span><ArrowRight /></A></li>)}</ul></section>

function UnaRutina({ r }: { r: Rutina }) {
  const hoy = hoyLocal(), [m, guardar] = useGuardado<{ id: string; dia: string; hechas: string[] }>('rutina', { id: '', dia: '', hechas: [] }), hechas = m.id === r.id && m.dia === hoy ? m.hechas : []
  const [k, setK] = useState(() => Math.max(0, r.partes.findIndex((_, i) => hechas.some(h => h.startsWith(i + '-'))))), parte = r.partes[k], mias = parte.lista.filter(([id]) => hechas.includes(`${k}-${id}`)).length, todas = mias === parte.lista.length
  return <div className="ancho-app una-rutina">
    <header><Atras a="?ver=rutinas">Rutinas</Atras><h1>{r.nombre}</h1><p className="frase">{r.para}. {r.dias}, unos {r.minutos} minutos.</p><p>{r.nota}</p></header>
    <section>
      {r.partes.length > 1 && <Elegir etiqueta="Qué día te toca" valor={k} cambiar={setK} opciones={r.partes.map((p, id) => ({ id, nombre: p.nombre }))} />}
      <div className="rutina-mando"><p><b>{mias} de {parte.lista.length}</b> {mias ? 'hechos hoy' : 'para hacer'}</p><Descanso /></div>
      <ol className="rutina">{parte.lista.map(([id, series, veces]) => { const e = ejercicio(id)!, clave = `${k}-${id}`, si = hechas.includes(clave); return <li key={id} className={si ? 'si' : ''}>
        <A href={'/entrenar/' + id}><span className="gesto-caja"><Gesto id={e.id} /></span><span><b>{e.nombre}</b><em>{series} × {veces}</em><small>Ver cómo se hace</small></span></A>
        <button className="redondo" aria-pressed={si} aria-label={si ? `${e.nombre}: hecho` : `Marcar ${e.nombre} como hecho`} onClick={() => guardar({ id: r.id, dia: hoy, hechas: si ? hechas.filter(h => h !== clave) : [...hechas, clave] })}><Check /></button></li> })}</ol>
      {todas && <p className="rutina-lista" role="status"><b>Rutina completa.</b> Cargala y suma a tus calorías.</p>}
      <A href={'/cargar?d=' + (r.casa ? 'calistenia' : 'pesas')} className="b b-xp b-grande">Cargar esta rutina<ArrowRight /></A>
    </section>
    <section className="programa-reglas"><h2>Para que funcione</h2><ul>
      <li><b>Entrá en calor.</b> 5 minutos de movimiento suave y una serie con poco peso antes del primer ejercicio.</li>
      <li><b>No hace falta llegar al límite.</b> Terminá cada serie sintiendo que podrías hacer una o dos más. Llegar al agotamiento no mejoró los resultados de forma consistente.</li>
      <li><b>Lo que más cuenta es sostenerlo.</b> Dos veces por semana cada músculo ya alcanza para ganar fuerza.</li>
      <li><b>Si algo duele, pará.</b> El músculo cansado es normal; un dolor filoso o en la articulación, no.</li></ul></section>
    <DeDonde>Las series, las repeticiones y los días siguen al <Fuente f={F.acsm26} />, y su guía de <Fuente f={{ ...F.acsm09, cita: '2009' }} />. La combinación de ejercicios la armó MOVE.</DeDonde>
  </div>
}
/** El reloj del descanso entre series. Cuenta contra la hora, así no se atrasa si el celular se bloquea. */
function Descanso() {
  const [fin, setFin] = useState(0), [ahora, setAhora] = useState(0), queda = Math.max(0, Math.ceil((fin - ahora) / 1000))
  useEffect(() => { if (!fin) return; const t = setInterval(() => { const n = Date.now(); setAhora(n); if (n >= fin) { setFin(0); navigator.vibrate?.([200, 100, 200]); avisar('Listo el descanso. Va la que sigue.') } }, 250); return () => clearInterval(t) }, [fin])
  const poner = (s: number) => { const n = Date.now(); setAhora(n); setFin(n + s * 1000) }
  return fin ? <div className="descanso va" role="timer"><Timer /><b>{Math.floor(queda / 60)}:{String(queda % 60).padStart(2, '0')}</b><button className="redondo" aria-label="Cortar el descanso" onClick={() => setFin(0)}><X /></button></div>
    : <div className="descanso"><span><Timer />Descanso</span>{[60, 90, 120].map(s => <button key={s} aria-label={`Descansar ${s} segundos`} onClick={() => poner(s)}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</button>)}</div>
}

// ── Correr ──
function Carreras() {
  const m = planEnMarcha()
  return <section>{m && <A href={'/entrenar/' + m.id} className="carrera-tuya"><Figura pose="correr" sobre="energia" /><span><b>{m.nombre}</b>{enQue(m)}</span><ArrowRight /></A>}
    <ul className="carreras">{CARRERAS.map((c, i) => <li key={c.id}><A href={'/entrenar/' + c.id} style={{ '--i': i } as any}><em>{c.corto.split(' ')[0]}<small>km</small></em><span><b>{c.nombre}</b><small>{c.para}</small><i>{c.semanas.length} semanas, {c.dias} salidas por semana</i></span><ArrowRight /></A></li>)}</ul></section>
}
const ultima = (x: (string | number)[]) => Number(x[x.length - 1])

function UnaCarrera({ c }: { c: Carrera }) {
  const hoy = hoyLocal(), [m, guardar] = useGuardado<EnCarrera | null>('carrera', null), mio = m?.id === c.id ? m : null, s = mio ? semanaDe(mio.inicio, hoy) : 0, n = c.semanas.length, [fuera, setFuera] = useState(false), kms = c.id !== '5k'
  const max = kms ? Math.max(...c.semanas.map(ultima)) : 1, total = c.semanas.flat().length, hechas = mio?.hechas.length ?? 0
  const marcar = (k: string) => mio && guardar({ ...mio, hechas: mio.hechas.includes(k) ? mio.hechas.filter(x => x !== k) : [...mio.hechas, k] })
  return <div className="ancho-app una-carrera">
    <header><Atras a="?ver=correr">Correr</Atras><h1>{c.nombre}</h1><p className="frase">{mio ? `${enQue(mio)}. ${hechas ? `Hiciste ${hechas} de ${total} salidas.` : ''}` : `${c.para}. ${n} semanas, ${c.dias} salidas por semana.`}</p><p>{c.nota}</p></header>
    {kms && <figure className="fondos"><figcaption>La salida más larga de cada semana, en km</figcaption><div aria-hidden="true">{c.semanas.map((x, i) => { const v = ultima(x), marca = i === 0 || i === n - 1 || v === Math.max(...c.semanas.slice(0, -1).map(ultima)) && c.semanas.findIndex(y => ultima(y) === v) === i || i + 1 === s; return <i key={i} className={(i + 1 < s ? 'ya' : '') + (i + 1 === s ? ' esta' : '')} style={{ '--v': v / max, '--i': i } as any} title={`Semana ${i + 1}: ${kilos(v)} km`}>{marca && <b>{kilos(v)}</b>}</i> })}</div></figure>}
    {mio ? null : <Arrancar c={c} otro={m && m.nombre} listo={(inicio, dia) => { guardar({ id: c.id, nombre: c.nombre, semanas: n, inicio, dia, hechas: [] }); avisar(inicio <= hoy ? 'Tu plan empezó. A correr.' : `Tu plan arranca el ${fecha(inicio, { weekday: 'long', day: 'numeric', month: 'long' })}.`); scrollTo({ top: 0, behavior: 'smooth' }) }} />}
    <section><h2>{mio ? 'Semana por semana' : 'El plan'}</h2>{mio && <p className="nota">Tocá cada salida cuando la hagas. Queda guardado en este dispositivo.</p>}
      <ol className={'plan-semanas' + (kms ? '' : ' largas')}>{c.semanas.map((x, i) => <li key={i} className={i + 1 === s ? 'esta' : i + 1 < s ? 'ya' : ''} aria-current={i + 1 === s ? 'step' : undefined}>
        <h3>Semana {i + 1}{mio && <small>{fecha(sumarDias(mio.inicio, i * 7), { day: 'numeric', month: 'short' })}</small>}</h3>
        <ul>{x.map((y, j) => { const k = `${i}-${j}`, si = !!mio?.hechas.includes(k), gran = kms && j === x.length - 1, dia = c.carrera && i === n - 1 && gran ? mio?.dia ? 'La carrera, ' + fecha(mio.dia, { weekday: 'long', day: 'numeric' }) : 'La carrera' : DIAS[c.dias][j], dice = <><small>{dia}</small><b>{typeof y === 'number' ? kilos(y) + ' km' : y}</b></>
          return <li key={k} className={gran ? 'larga' : ''}>{mio ? <button aria-pressed={si} onClick={() => marcar(k)}><span>{dice}</span><Check /></button> : <span>{dice}</span>}</li> })}</ul></li>)}</ol>
      <A href="/cargar?d=correr" className="b b-xp b-grande">Cargar una salida<ArrowRight /></A>
      {mio && <Boton tipo="texto" onClick={() => setFuera(true)}>Dejar este plan</Boton>}
    </section>
    <section className="programa-reglas"><h2>Cómo correrlo</h2><ul>
      <li><b>A ritmo de charla.</b> Si podés decir frases completas, vas bien. Si no, bajá o caminá un rato. <Fuente f={FUENTES.habla} /></li>
      <li><b>Un día de descanso entre salidas</b>{c.dias > 3 ? ' siempre que puedas, y el día después del fondo, sin falta.' : ' le da tiempo al cuerpo para adaptarse.'} Los días son una sugerencia: movelos como te quede bien.</li>
      {kms && <li><b>El fondo crece de a poco.</b> {c.id === '42k' ? 'Salvo la carrera, n' : 'N'}inguna salida supera en más de 10 % a la más larga que ya hiciste. En un estudio con 5.205 corredores, pasarse de ese 10 % se asoció con más lesiones. <Fuente f={F.salto} /></li>}
      {n > 12 && <li><b>Al final se baja.</b> Las últimas dos semanas tienen mucho menos kilómetros, para llegar con las piernas descansadas. <Fuente f={F.descarga} /></li>}
      <li><b>Sumá fuerza dos veces por semana.</b> <A href="/entrenar/corredores">Rutina para quienes corren</A></li>
      <li><b>Si hace mucho que no te movés, tenés una condición de salud o más de una semana de dolor,</b> consultá con tu médico antes de seguir.</li></ul></section>
    <DeDonde>{c.id === '5k' ? <>Es el plan del <Fuente f={F.nhs} />, traducido y resumido.</> : <>Las distancias semana a semana son un criterio de MOVE, armado con esas reglas. No es un plan hecho para vos: si tenés quien te entrene, manda esa persona.</>}</DeDonde>
    {fuera && <Confirmar titulo="¿Dejar este plan?" texto={hechas ? `Se borran las ${fmt(hechas)} salidas que marcaste acá. Tus actividades y tus calorías quedan como están.` : 'Podés volver a empezarlo cuando quieras.'} si="Dejar el plan" alCerrar={() => setFuera(false)} hacer={async () => { guardar(null); avisar('Listo, dejaste el plan') }} />}
  </div>
}
function Arrancar({ c, otro, listo }: { c: Carrera; otro?: string | null; listo: (inicio: string, dia: string | null) => void }) {
  const hoy = hoyLocal(), este = lunes(hoy), [cuando, setCuando] = useState<'este' | 'otro' | 'carrera'>(este === hoy ? 'este' : 'otro'), [dia, setDia] = useState(''), l = dia ? paraLlegar(c.semanas.length, dia, hoy) : null, prox = sumarDias(este, 7)
  const inicio = cuando === 'este' ? este : cuando === 'otro' ? prox : l?.alcanza ? l.inicio : null
  return <section className="arrancar"><h2>Seguilo con MOVE</h2><p>Te muestra en qué semana estás y vas marcando cada salida.{otro && ` Reemplaza al que tenés en marcha: ${otro}.`}</p>
    <Elegir etiqueta="Cuándo empezás" clase="chicos" valor={cuando} cambiar={setCuando} opciones={[{ id: 'este', nombre: 'Esta semana' }, { id: 'otro', nombre: 'El lunes' }, ...(c.carrera ? [{ id: 'carrera' as const, nombre: 'Tengo carrera' }] : [])]} />
    {cuando === 'carrera' && <><label className="campo"><span>¿Qué día es la carrera?</span><input type="date" min={hoy} value={dia} onChange={e => setDia(e.target.value)} /></label>
      {l && <p role="status">{l.alcanza ? `Empezás el ${fecha(l.inicio, { weekday: 'long', day: 'numeric', month: 'long' })}.` : `Quedan ${plural(l.hay, 'semana', 'semanas')} y este plan lleva ${c.semanas.length}. Elegí una carrera más adelante o una distancia más corta.`}</p>}</>}
    <Boton tipo="xp" className="b-grande" falta={!inicio && (dia ? 'Con esa fecha no llegás a completar el plan. Elegí una carrera más adelante.' : 'Elegí el día de la carrera.')} onClick={() => inicio && listo(inicio, cuando === 'carrera' ? dia : null)}>Empezar este plan<ArrowRight /></Boton></section>
}
