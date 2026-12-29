import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarPlus, Check, MapPin, ChevronDown, MessageCircle, Plus, Repeat, Share2, Smartphone, Trash2 } from 'lucide-react'
import { hacer, useDatos } from '../datos'
import { A, enlace, ir, useRuta } from '../ruta'
import { avisar, Avatar, Boton, compartir, Confirmar, Elegir, Esperando, Fallo, fecha, fmt, guardado, Hoja, horas, Llave, plural, sumarDias, Vacio, UN } from '../comunes'
import { Cuadro, Figura, poseDe } from '../Figura'
import { aGoogle, bajar } from '../calendario'
import { cargarPlan, cuandoPlan, empieza, lleno, termina, todosLos, unaPorSerie, van, type Ficha, type Plan } from '../comunidad'
import { useYo } from '../Adentro'
import { kcalDe, opcionesDe } from '../reglas'
import { ElegirDeporte } from './Cargar'
import { pelar } from '../buscar'
import { Juntos } from './Juntos'
import { Afiches, PlanFila, puedoSumarme } from './PlanFila'
import type { Catalogo } from './Inicio'

const hoyLocal = () => new Date().toLocaleDateString('sv')
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1)
const diaLargo = (f: string, hoy: string) => f === hoy ? 'Hoy' : f === sumarDias(hoy, 1) ? 'Mañana' : mayus(fecha(f, { weekday: 'long', day: 'numeric', month: 'long' }))
/** El mismo día de la semana, la próxima vez que caiga. */
const proximo = (f: string, hoy: string) => { while (f <= hoy) f = sumarDias(f, 7); return f }
const hora = (h: string) => h.replace(/^0/, '')
const empezo = (p: Plan) => empieza(p) < Date.now()

// ───────────── Calendario ─────────────
export function Planes() {
  const { datos: d, error, recargar } = useDatos<{ hoy: string; planes: Plan[] }>('planes'), yo = useYo(), [vista, setVista] = useState<'dias' | 'personas'>('dias'), [dia, setDia] = useState<string | null>(null), [filtro, setFiltro] = useState(LIBRE), filtra = filtro !== LIBRE
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const vistos = d.planes.filter(p => pasa(p, filtro)), hayPlanes = d.planes.some(p => p.fecha >= d.hoy), sinCargar = d.planes.filter(p => p.voy && p.cargue === false && termina(p) < Date.now())
  const porVenir = vistos.filter(p => p.fecha >= d.hoy), lista = dia ? vistos.filter(p => p.fecha === dia) : unaPorSerie(porVenir), fechas = [...new Set(lista.map(p => p.fecha))]
  const voy = new Set(d.planes.filter(p => p.serie && (p.voy || p.serie.siempre)).map(p => p.serie!.id))
  const abiertos = unaPorSerie(d.planes.filter(p => puedoSumarme(p) && !(p.serie && voy.has(p.serie.id)))).slice(0, 8)
  return <div className="ancho-app calendario-planes">
    <Juntos en="planes" />
    <div className="titulo"><h1>Planes</h1><A href="/plan/nuevo" className="b b-xp"><Plus />Armar un plan</A></div>
    {sinCargar.length > 0 && <section><h2>¿Lo hiciste?</h2><ul className="planes-l">{sinCargar.map(p => <PlanFila key={p.id} p={p} hoy={d.hoy} />)}</ul></section>}
    {abiertos.length > 0 && <section><h2>¿Te sumás?</h2><Afiches planes={abiertos} hoy={d.hoy} /></section>}
    {!hayPlanes ? <section className="falta-gente"><Figura pose="patada" /><div><h2>El calendario está libre</h2><p>Contá qué vas a hacer, cuándo y en qué zona. Lo ven tus grupos o toda la gente de MOVE, como prefieras, y quien quiera se suma.</p></div></section> : <section>
      <Elegir etiqueta="Ver" clase="mitades" valor={vista} cambiar={v => { setVista(v); setDia(null) }} opciones={[{ id: 'dias', nombre: 'Por día' }, { id: 'personas', nombre: 'Por persona' }]} />
      <Filtros planes={d.planes.filter(p => p.fecha >= d.hoy)} valor={filtro} cambiar={f => { setFiltro(f); setDia(null) }} />
      {!porVenir.length && filtra ? <p>No hay planes así por ahora. <button type="button" className="enlace" onClick={() => setFiltro(LIBRE)}>Ver todos</button> o <A href="/plan/nuevo">armá el primero</A>.</p> : vista === 'dias' ? <Mes planes={vistos} hoy={d.hoy} yo={yo.id} dia={dia} elegir={setDia} /> : <Personas planes={porVenir} hoy={d.hoy} yo={yo.id} />}
    </section>}
    {vista === 'dias' && (porVenir.length > 0 || dia) && <section aria-live="polite">
      {dia && <div className="titulo"><h2>{diaLargo(dia, d.hoy)}</h2><Boton tipo="texto" onClick={() => setDia(null)}>Ver todos</Boton></div>}
      {dia && !lista.length && <p>Nadie armó nada para este día. {dia >= d.hoy && <A href={'/plan/nuevo?f=' + dia}>Armá vos el primero</A>}</p>}
      {fechas.map(f => <div key={f} className="planes-dia">{!dia && <h2>{diaLargo(f, d.hoy)}</h2>}<ul className="planes-l">{lista.filter(p => p.fecha === f).map(p => <PlanFila key={p.id} p={p} hoy={d.hoy} conFecha={false} />)}</ul></div>)}
    </section>}
  </div>
}
const LIBRE = { deporte: '', zona: '', cuando: '' }
const CUANDO: Record<string, [string, (p: Plan) => boolean]> = {
  semana: ['Lunes a viernes', p => !finde(p)], finde: ['Fin de semana', p => finde(p)],
  manana: ['A la mañana', p => p.hora < '12:00'], tarde: ['A la tarde', p => p.hora >= '12:00' && p.hora < '19:00'], noche: ['A la noche', p => p.hora >= '19:00'] }
const finde = (p: Plan) => [0, 6].includes(new Date(p.fecha + 'T12:00:00Z').getUTCDay())
/** "Parque Centenario, Palermo" se encuentra por el parque y por el barrio. */
const lugares = (z: string) => z.split(/[,;/]| - /).map(x => x.trim()).filter(x => x.length > 1)
const pasa = (p: Plan, f: typeof LIBRE) => (!f.deporte || p.deporte === f.deporte) && (!f.zona || pelar(p.zona).includes(pelar(f.zona))) && (!f.cuando || CUANDO[f.cuando][1](p))
/** Aparecen cuando hay qué filtrar: con tres planes se ve todo de un vistazo. */
function Filtros({ planes, valor, cambiar }: { planes: Plan[]; valor: typeof LIBRE; cambiar: (f: typeof LIBRE) => void }) {
  const deportes = [...new Map(planes.map(p => [p.deporte, p.nombre]))].sort((a, b) => a[1].localeCompare(b[1])), veces = new Map<string, [string, number]>()
  for (const p of planes) for (const l of lugares(p.zona)) veces.set(pelar(l), [veces.get(pelar(l))?.[0] ?? l, (veces.get(pelar(l))?.[1] ?? 0) + 1])
  const zonas = [...veces.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 20)
  if (planes.length < 4 && valor === LIBRE) return null
  const uno = (k: keyof typeof LIBRE, nombre: string, l: [string, string][]) => l.length > 1 && <label className={valor[k] ? 'puesto' : ''}><span className="solo-lector">{nombre}</span>
    <select value={valor[k]} onChange={e => { const f = { ...valor, [k]: e.target.value }; cambiar(Object.values(f).some(Boolean) ? f : LIBRE) }}><option value="">{nombre}</option>{l.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select><ChevronDown /></label>
  return <div className="filtrar">{uno('deporte', 'Deporte', deportes)}{uno('zona', 'Zona', zonas.map(z => [z[0], z[0]]))}{uno('cuando', 'Cuándo', Object.entries(CUANDO).map(([k, v]) => [k, v[0]]))}</div>
}
/** De tres a diez semanas desde este lunes, según hasta cuándo haya planes. Cada plan lleva el color de quien lo armó. */
function Mes({ planes, hoy, yo, dia, elegir }: { planes: Plan[]; hoy: string; yo: string; dia: string | null; elegir: (d: string | null) => void }) {
  const lunes = sumarDias(hoy, -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7)), ultimo = planes.reduce((m, p) => p.fecha > m ? p.fecha : m, hoy)
  const semanas = Math.max(3, Math.floor((Date.parse(ultimo) - Date.parse(lunes)) / 6048e5) + 1), dias = Array.from({ length: semanas * 7 }, (_, i) => sumarDias(lunes, i))
  const de = useMemo(() => { const m = new Map<string, Plan[]>(); for (const p of planes) m.set(p.fecha, [...(m.get(p.fecha) ?? []), p]); return m }, [planes])
  return <div className="mes">
    <div className="mes-dias" aria-hidden="true">{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(x => <b key={x}>{x}</b>)}</div>
    <div className="mes-grilla">{dias.map((f, i) => {
      const l = de.get(f) ?? [], n = Number(f.slice(8))
      return <button key={f} className={(f < hoy ? 'paso' : '') + (f === hoy ? ' hoy' : '') + (l.length ? ' tiene' : '')} aria-pressed={dia === f} onClick={() => elegir(dia === f ? null : f)}
        aria-label={`${fecha(f, { weekday: 'long', day: 'numeric', month: 'long' })}: ${l.length ? plural(l.length, 'plan', 'planes') + ', ' + l.map(p => `${p.nombre} con ${p.creador.alias}`).join(', ') : 'sin planes'}`}>
        <span className="mes-n">{n}{(i === 0 || n === 1) && <small>{fecha(f, { month: 'short' }).replace('.', '')}</small>}</span>
        <span className="mes-planes">{l.slice(0, 3).map(p => <span key={p.id} data-c={p.creador.color}>{l.length < 3 && <Cuadro pose={poseDe(p.deporte, p.pose)} de={p.creador} sobre={p.creador.color} />}<b>{p.nombre}</b><small>{hora(p.hora)}{p.creador.id === yo ? ', tuyo' : p.voy ? ', vas' : ''}</small></span>)}{l.length > 3 && <em>+{l.length - 3}</em>}</span>
      </button>
    })}</div>
  </div>
}
/** Una fila por persona y una columna por día: quién hace qué esta semana. */
function Personas({ planes, hoy, yo }: { planes: Plan[]; hoy: string; yo: string }) {
  const [sem, setSem] = useState(0), dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, sem * 7 + i)), aca = planes.filter(p => dias.includes(p.fecha))
  const gente = [...new Map(aca.flatMap(van).map(x => [x.id, x])).values()].sort((a, b) => (b.id === yo ? 1 : 0) - (a.id === yo ? 1 : 0) || a.alias.localeCompare(b.alias))
  return <div className="personas-planes">
    <div className="semana-mando"><button className="redondo" aria-label="Siete días antes" disabled={!sem} onClick={() => setSem(sem - 1)}><ArrowLeft /></button><p aria-live="polite"><b>{sem ? `Del ${fecha(dias[0], { day: 'numeric', month: 'long' })}` : 'De hoy'} al {fecha(dias[6], { day: 'numeric', month: 'long' })}</b></p><button className="redondo" aria-label="Siete días después" disabled={sem >= 7} onClick={() => setSem(sem + 1)}><ArrowRight /></button></div>
    {gente.length ? <table><thead><tr><th scope="col"><span className="solo-lector">Persona</span></th>{dias.map(f => <th scope="col" key={f} className={f === hoy ? 'hoy' : ''}><small>{fecha(f, { weekday: 'short' }).replace('.', '')}</small>{Number(f.slice(8))}</th>)}</tr></thead>
      <tbody>{gente.map(g => <tr key={g.id}><th scope="row"><A href={g.id === yo ? '/yo' : '/persona/' + g.id}><Avatar de={g} tam={40} /><b>{g.id === yo ? 'Vos' : g.alias}</b></A></th>
        {dias.map(f => <td key={f}>{aca.filter(p => p.fecha === f && van(p).some(x => x.id === g.id)).map(p => <A key={p.id} href={'/plan/' + p.id} data-c={g.color} aria-label={`${p.nombre}, ${cuandoPlan(p, hoy)}, ${p.zona}`}><Cuadro pose={poseDe(p.deporte, p.pose)} de={g} sobre={g.color} /><b>{p.nombre}</b><small>{hora(p.hora)}</small></A>)}</td>)}</tr>)}</tbody></table>
      : <p>Nadie armó nada para estos días.</p>}
  </div>
}

// ───────────── Armar uno ─────────────
const CUPO: Record<string, number> = { padel: 4, tenis: 2, squash: 2, badminton: 2, tenis_mesa: 2, beach_voley: 4, futbol5: 10, basquet: 10, voley: 12, futbol: 22 }
export function PlanNuevo() {
  const { datos: cat, error, recargar } = useDatos<Catalogo>('catalogo'), { consulta } = useRuta(), id = consulta.get('d'), f = consulta.get('f')
  if (!cat) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const d = cat.deportes.find(x => x.id === id)
  return <div className="ancho-app plan-nuevo">{d ? <Formulario key={d.id} d={d} cat={cat} dia={f} antes={{ h: consulta.get('h'), m: Number(consulta.get('m')), z: consulta.get('z') }} /> : <><header className="titulo"><h1>¿Qué vas a hacer?</h1></header><ElegirDeporte cat={cat} alElegir={x => ir(`/plan/nuevo?d=${x}${f ? '&f=' + f : ''}`, true)} /></>}</div>
}
function Formulario({ d, dia: pedido, antes }: { d: Catalogo['deportes'][number]; cat: Catalogo; dia: string | null; antes: { h: string | null; m: number; z: string | null } }) {
  const [hoy] = useState(hoyLocal), { datos: otros } = useDatos<{ planes: Plan[] }>('planes'), [dia, setDia] = useState(pedido && pedido >= hoy ? pedido : sumarDias(hoy, 1)), [mas, setMas] = useState(!!pedido && pedido > sumarDias(hoy, 13))
  const [h, setH] = useState(antes.h ?? '19:00'), [min, setMin] = useState(antes.m || 60), [zona, setZona] = useState(antes.z ?? guardado.leer('zona') ?? ''), [nota, setNota] = useState(''), [cupo, setCupo] = useState(CUPO[d.id] ?? 0), [elegido, setAlcance] = useState(guardado.leer('alcance') as 'grupos' | 'todos' | null), { datos: mios } = useDatos<{ mios: unknown[] }>('mis_grupos')
  // Sin grupos, "mis grupos" es nadie: ahí el plan se abre a todos, y se ve en la opción marcada.
  const solo = mios?.mios.length === 0, alcance = solo ? 'todos' : elegido ?? 'grupos'
  const dias = Array.from({ length: 14 }, (_, i) => sumarDias(hoy, i)), zonas = [...new Set((otros?.planes ?? []).map(p => p.zona))].filter(z => z !== zona).slice(0, 5)
  const repite = (useYo().base ?? 0) >= 16, [siempre, setSiempre] = useState(false)
  const tarde = new Date(`${dia}T${h || '00:00'}`).getTime() < Date.now()
  return <form className="apilar" onSubmit={e => e.preventDefault()}>
    <header className="plan-tapa"><Figura pose={poseDe(d.id, d.pose)} rastro={2} /><div><h1>{d.nombre}</h1><Boton tipo="suave" onClick={() => ir('/plan/nuevo', true)}>Cambiar actividad</Boton></div></header>
    <section><h2>¿Cuándo?</h2>
      {mas ? <label className="campo"><span>Día</span><input type="date" min={hoy} max={sumarDias(hoy, 60)} value={dia} onChange={e => e.target.value && setDia(e.target.value)} /></label>
        : <div className="dias-tira"><Elegir etiqueta="Día del plan" valor={dia} cambiar={setDia} opciones={dias.map(x => ({ id: x, nombre: Number(x.slice(8)), ayuda: x === hoy ? 'hoy' : fecha(x, { weekday: 'short' }).replace('.', '') }))} /><Boton tipo="texto" onClick={() => setMas(true)}>Más adelante</Boton></div>}
      <div className="fila"><label className="campo"><span>Hora</span><input type="time" value={h} onChange={e => setH(e.target.value)} /></label></div>
      <h3>¿Cuánto dura?</h3><Elegir etiqueta="Duración" clase="chicos" valor={min} cambiar={setMin} opciones={[30, 45, 60, 90, 120, 180].map(m => ({ id: m, nombre: m < 120 ? `${m}'` : `${m / 60} h` }))} />
      {repite && <Llave valor={siempre} cambiar={setSiempre} ayuda={`Queda en el calendario ${todosLos(dia)}, sin cargarlo de nuevo. Lo cortás cuando quieras.`}>Todas las semanas</Llave>}
    </section>
    <section><h2>¿Dónde?</h2>
      <label className="campo"><span>Zona</span><input id="zona" value={zona} maxLength={60} onChange={e => setZona(e.target.value)} placeholder="Parque Centenario, Palermo" /></label>
      {zonas.length > 0 && <div className="sugeridas">{zonas.map(z => <button type="button" key={z} onClick={() => setZona(z)}><MapPin />{z}</button>)}</div>}
      <p className="nota">Un barrio, una plaza o un club. La dirección de tu casa no hace falta: coordinen por mensaje.</p>
    </section>
    <section><h2>¿Con quién?</h2>
      <Elegir etiqueta="Quién lo ve" clase="esfuerzo de-a-dos" valor={alcance} cambiar={v => { setAlcance(v); guardado.poner('alcance', v) }} opciones={[...(solo ? [] : [{ id: 'grupos' as const, nombre: 'Mis grupos', ayuda: 'Lo ven quienes comparten un grupo con vos.' }]), { id: 'todos' as const, nombre: 'Toda la gente de MOVE', ayuda: solo ? 'Todavía no estás en un grupo: lo ve cualquiera que use MOVE.' : 'Cualquiera lo ve y se puede sumar.' }]} />
      <h3>¿Cuántas personas, con vos?</h3>
      <Elegir etiqueta="Cupo" clase="chicos" valor={cupo} cambiar={setCupo} opciones={[0, ...new Set([2, 4, 6, 10, ...(CUPO[d.id] ? [CUPO[d.id]] : [])])].sort((a, b) => a - b).map(n => ({ id: n, nombre: n || 'Sin límite' }))} />
      <label className="campo"><span>Algo que sumar (opcional)</span><input value={nota} maxLength={140} onChange={e => setNota(e.target.value)} placeholder="Ritmo tranquilo, unos 5 km" /></label>
    </section>
    <div className="plan-publicar"><p>{siempre ? `${mayus(todosLos(dia))} desde ${diaLargo(dia, hoy).replace(/^./, x => x.toLowerCase()).replace(/^(?!hoy|mañana)/, 'el ')},` : diaLargo(dia, hoy)} a las {hora(h || '--:--')}{zona.trim() && `, ${zona.trim()}`}.{UN === 'kcal' && <> {siempre ? 'Cada vez' : 'Al hacerlo'} sumás unas <b className="ancha-chica">{fmt(kcalDe(opcionesDe(d).find(o => o.defecto)!.met, min))} kcal</b>.</>}</p>
      {zona.trim().length < 2 && <p>Falta la zona. <button type="button" className="enlace" onClick={() => document.getElementById('zona')?.focus()}>Completarla</button></p>}
      {tarde && h && <p className="mal-texto" role="alert">Esa hora ya pasó. Elegí una más adelante.</p>}
      <Boton type="submit" tipo="xp" className="b-grande" falta={!h ? 'Elegí la hora.' : tarde ? 'Esa hora ya pasó. Elegí una más adelante.' : zona.trim().length < 2 && 'Falta la zona: un barrio, una plaza o un club.'} hacer={async () => {
        const p = await hacer<Plan>('crear_plan', { p_deporte: d.id, p_fecha: dia, p_hora: h.slice(0, 5), p_minutos: min, p_zona: zona, p_nota: nota, p_cupo: cupo || null, p_alcance: alcance })
        guardado.poner('zona', zona.trim())
        // el plan ya está: si lo semanal falla, se ve el plan suelto y se vuelve a pedir desde ahí
        const s = siempre ? await hacer('repetir_plan', { p_id: p.id }).then(() => null, (e: Error) => e.message) : null
        ir('/plan/' + p.id, true); avisar(s ? `El plan quedó solo por esta vez. ${s}` : siempre ? `Listo: ${todosLos(dia)}. Invitá a alguien.` : 'Ya está en el calendario. Invitá a alguien.', { mal: !!s })
      }}>Ponerlo en el calendario</Boton></div>
  </form>
}

// ───────────── Uno solo ─────────────
const invitar = (p: Plan, hoy: string) => compartir(`${p.es_mio ? 'Armé' : 'Voy a'} un plan en MOVE: ${p.nombre.toLowerCase()} ${cuandoPlan(p, hoy)}, en ${p.zona}.${p.serie?.sigue ? ` Se repite ${todosLos(p.fecha)}.` : ''} ¿Te sumás?`, enlace('plan=' + p.id))
const vaSiempre = (p: Plan) => !!p.serie?.sigue && (p.es_mio || p.serie.siempre)
const cita = (p: Plan) => [{ ...p, hasta: vaSiempre(p) ? p.serie!.hasta : undefined }, `${p.nombre} con ${p.es_mio ? 'MOVE' : p.creador.alias}`, enlace('plan=' + p.id)] as const
export function PlanUno({ id }: { id: string }) {
  const { datos: p, error, recargar } = useDatos<Plan>('ver_plan', { p_id: id }), yo = useYo(), [borrar, setBorrar] = useState(false), [agendar, setAgendar] = useState(false), hoy = hoyLocal()
  if (!p) return !error ? <Esperando /> : /ya no está|uuid/.test(error) ? <Vacio pose="caminar" titulo="Ese plan ya no está"><p>Puede que quien lo armó lo haya borrado.</p><A className="b" href="/planes">Ver el calendario</A></Vacio> : <Fallo error={error} recargar={recargar} />
  const semanal = !!p.serie?.sigue, siempre = (voy: boolean) => hacer('ir_siempre', { p_id: p.id, p_voy: voy })
  const paso = empezo(p), todos: Ficha[] = van(p), libres = p.cupo ? p.cupo - todos.length : null, sumar = (voy: boolean) => hacer('sumarse_plan', { p_id: p.id, p_voy: voy })
  return <div className="ancho-app plan-uno">
    <header className="tapa-grupo" data-c={p.creador.color}><div>
      <h1>{p.nombre}</h1><p className="plan-cuando">{diaLargo(p.fecha, hoy)}, {hora(p.hora)}</p><p>{p.zona}. {horas(p.minutos)}.</p>{semanal && <p className="plan-serie"><Repeat />{mayus(todosLos(p.fecha))}</p>}</div>
      <Figura pose={poseDe(p.deporte, p.pose)} de={p.creador} sobre={p.creador.color} rastro={innerWidth < 600 ? 1 : 2} /></header>
    {p.nota && <p className="plan-nota">{p.nota}{!p.es_mio && <small>{p.creador.alias}</small>}</p>}
    <div className="plan-acciones">
      {paso && p.voy && p.cargue ? <p className="plan-voy"><Check />Ya lo cargaste</p>
        : paso && p.voy && p.fecha >= sumarDias(hoy, -7) ? <A href={cargarPlan(p)} className="b b-xp b-grande">Ya lo hice, cargarlo<ArrowRight /></A>
        : paso ? <p>Este plan ya {termina(p) < Date.now() ? 'terminó' : 'empezó'}.</p>
        : !p.voy ? lleno(p) ? <p><b>El cupo está completo.</b> Podés armar otro parecido.</p> : <Boton tipo="xp" className="b-grande" hacer={async () => { await sumar(true); avisar(`Te sumaste. ${p.creador.alias} ya lo ve.`) }}>{semanal ? 'Me sumo esta vez' : 'Me sumo'}</Boton>
        : <Boton className="b-grande" hacer={() => invitar(p, hoy)}><Share2 />Invitar</Boton>}
      {!paso && !p.es_mio && semanal && !p.serie!.siempre && <Boton tipo="suave" hacer={async () => { await siempre(true); avisar(`Vas ${todosLos(p.fecha)}. Si alguna vez no podés, te bajás de esa sola.`) }}><Repeat />Voy {todosLos(p.fecha)}</Boton>}
      {!paso && !p.voy && lleno(p) && <A className="b" href={'/plan/nuevo?d=' + p.deporte}>Armar otro</A>}
      {!paso && <Boton tipo="suave" onClick={() => setAgendar(true)}><CalendarPlus />A mi calendario</Boton>}
      {!paso && p.es_mio && !semanal && (yo.base ?? 0) >= 16 && <Boton tipo="suave" hacer={async () => { await hacer('repetir_plan', { p_id: p.id }); avisar(`Listo: queda en el calendario ${todosLos(p.fecha)}.`) }}><Repeat />Que sea {todosLos(p.fecha)}</Boton>}
      {paso && p.voy && <A className="b b-suave" href={'/plan/nuevo?' + new URLSearchParams({ d: p.deporte, f: proximo(p.fecha, hoy), h: p.hora, m: String(p.minutos), z: p.zona })}><Repeat />Repetirlo</A>}
    </div>
    <section><div className="titulo"><h2>{todos.length === 1 && !paso ? 'Por ahora va' : paso ? `Iban ${todos.length}` : `Van ${todos.length}`}</h2>{paso && !!p.hicieron && <p>{p.hicieron === 1 ? 'Una persona ya lo cargó' : `${p.hicieron} ya lo cargaron`}</p>}{libres !== null && !paso && <p>{libres ? `Queda${libres > 1 ? 'n' : ''} ${plural(libres, 'lugar', 'lugares')}` : 'Completo'}</p>}</div>
      <ul className="lista">{todos.map(g => <li key={g.id}><A href={g.id === yo.id ? '/yo' : '/persona/' + g.id} className="lista-persona"><Avatar de={g} /><span><b>{g.id === yo.id ? 'Vos' : g.alias}</b>{g.id === p.creador.id && <small>Lo armó</small>}</span></A>{g.id !== yo.id && p.voy && <A href={'/mensajes/' + g.id} className="b b-texto"><MessageCircle />Escribirle</A>}</li>)}</ul>
      {p.es_mio && todos.length === 1 && !paso && <p>Mandale el enlace a quien quieras: quien lo abra ve el plan y se suma, aunque todavía no use MOVE.</p>}
    </section>
    {p.voy && !p.es_mio && !paso && <p className="plan-pie"><span className="plan-voy"><Check />Vas{p.serie?.siempre && semanal && ' ' + todosLos(p.fecha)}</span><Boton tipo="texto" hacer={async () => { await sumar(false); avisar(p.serie?.siempre ? 'Listo, te bajaste de este. Los que siguen quedan.' : 'Listo, ya no figurás en el plan') }}>{p.serie?.siempre && semanal ? 'Este no puedo' : 'Al final no puedo'}</Boton></p>}
    {!p.es_mio && !paso && p.serie?.siempre && <p className="plan-pie"><Boton tipo="texto" hacer={async () => { await siempre(false); avisar('Listo, ya no vas a ninguna fecha') }}>Dejar de ir {todosLos(p.fecha)}</Boton></p>}
    {p.es_mio && <p className="plan-pie"><Boton tipo="texto" onClick={() => setBorrar(true)}><Trash2 />{semanal ? 'Borrarlo o que no se repita más' : 'Borrar el plan'}</Boton></p>}
    {agendar && <Hoja titulo="A mi calendario" clase="agendar" alCerrar={() => setAgendar(false)}>
      <p>{mayus(cuandoPlan(p, hoy))}, en {p.zona}. {vaSiempre(p) && `Queda anotado ${todosLos(p.fecha)}. `}Te avisa una hora antes.</p>
      <Boton onClick={() => { bajar(...cita(p)); setAgendar(false); avisar('Abrí el archivo que se descargó y guardá la cita') }}><Smartphone />El del teléfono o la compu</Boton>
      <a className="b b-suave" href={aGoogle(...cita(p))} target="_blank" rel="noreferrer" onClick={() => setAgendar(false)}><CalendarPlus />Google Calendar</a>
      <p className="nota">El primero sirve para el calendario del iPhone, Samsung, Outlook y Mac.</p>
    </Hoja>}
    {borrar && semanal && <Hoja titulo={`${p.nombre}, ${todosLos(p.fecha)}`} alCerrar={() => setBorrar(false)}>
      <p>{p.gente.length ? `Avisale a la gente que se había sumado: ${p.gente.map(g => g.alias).join(', ')}.` : 'Todavía no se había sumado nadie.'} Lo que ya cargaste no cambia.</p>
      <div className="apilar-botones"><Boton tipo="suave" hacer={async () => { ir('/planes', true); await hacer('borrar_plan', { p_id: p.id }); avisar('Borrado solo el ' + fecha(p.fecha, { weekday: 'long', day: 'numeric' })) }}>Borrar solo este</Boton>
        <Boton tipo="suave" hacer={async () => { await hacer('cortar_plan', { p_id: p.id, p_este: false }); setBorrar(false); avisar('Este queda y no se repite más') }}>Dejar este y que no se repita más</Boton>
        <Boton hacer={async () => { ir('/planes', true); await hacer('cortar_plan', { p_id: p.id, p_este: true }); avisar('Borrados este y los que seguían') }}><Trash2 />Borrar este y los que siguen</Boton></div>
    </Hoja>}
    {borrar && !semanal && <Confirmar titulo="¿Borrar el plan?" texto={p.gente.length ? `Sale del calendario de todos. ${p.gente.length === 1 ? `Avisale a ${p.gente[0].alias}, que se había sumado` : `Avisales a las ${p.gente.length} personas que se habían sumado`}.` : 'Sale del calendario.'} si="Borrar" hacer={async () => { ir('/planes', true); await hacer('borrar_plan', { p_id: p.id }); avisar('Plan borrado') }} alCerrar={() => setBorrar(false)} />}
  </div>
}
