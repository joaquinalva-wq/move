import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Maximize, Minimize, Pause, Play, X } from 'lucide-react'
import { useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A, enlace, ir } from '../ruta'
import { Avatar, Esperando, Fallo, fmt, horas, Marca, plural, UN, Vacio } from '../comunes'
import { Figura, Icono } from '../Figura'
import { textoDesafio, type Desafio, type Ficha } from '../comunidad'
import type { TDestacados } from '../Marcas'
import { Qr } from './Celebracion'
import type { Bando, Conjunto, Modo } from './EntreTodos'

interface TTv { nombre: string; codigo: string; hoy: string; juntos: { personas: number; activas: number; minutos: number }; desafio: Desafio | null; destacados: TDestacados | null; filas: (Ficha & { valor: number; puesto: number; nivel: string })[]; dias: number[]; /** Desde la 0010. */ modo?: Modo; equipos?: Bando[] | null; conjunto?: Conjunto }
interface Escena { id: string; fondo: 'negro' | 'blanco' | 'energia' | 'plano'; cuerpo: ReactNode }
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], DURA = 14e3, CADA = 60e3

/** Las pantallas que hoy tienen algo para contar. La de sumarse está siempre. */
function escenas(d: TTv): Escena[] {
  const { desafio: x, destacados: b, juntos: j, filas } = d, max = filas[0]?.valor || 1, maxDia = Math.max(1, ...d.dias), l: Escena[] = [], hoy = (new Date(d.hoy + 'T12:00:00').getDay() + 6) % 7
  const c = d.conjunto, eq = d.equipos ?? [], maxEq = Math.max(1, ...eq.map(e => e.promedio))
  if (d.modo === 'equipos' && eq.some(e => e.promedio > 0)) l.push({ id: 'equipos', fondo: 'negro', cuerpo: <><h2>Equipos, esta semana</h2><ol className="tv-ranking tv-equipos" style={{ '--n': eq.length } as any}>{eq.map((e, i) => <li key={e.id} style={{ '--v': e.promedio / maxEq, '--i': i } as any}>
    <b>{e.puesto}</b><Icono pose={['correr', 'salto', 'raqueta', 'bici'][i]} /><span><strong>{e.nombre}</strong><i /></span><em>{fmt(e.promedio)}<small> {UN} por persona</small></em></li>)}</ol></> })
  if (c && d.modo !== 'competencia' && c.ahora.kcal > 0) l.push({ id: 'suma', fondo: 'negro', cuerpo: <><h2>Lo que suman juntos</h2><p className="tv-numero grande energia"><b>{fmt(c.ahora.kcal)}</b> {UN} esta semana</p><p className="tv-dice">{fmt(c.ahora.kcal / Math.max(1, c.personas))} {UN} en promedio por persona. {plural(c.ahora.dias, 'día activo', 'días activos')} entre todos.</p></> })
  if (filas.length && (d.modo ?? 'competencia') === 'competencia') l.push({ id: 'ranking', fondo: 'negro', cuerpo: <><h2>Esta semana</h2><ol className="tv-ranking" style={{ '--n': Math.max(5, filas.length) } as any}>{filas.map((f, i) => <li key={f.id} style={{ '--v': f.valor / max, '--i': i } as any}>
    <b>{f.puesto}</b><Avatar de={f} /><span><strong>{f.alias}</strong><i /></span><em>{fmt(f.valor)}<small> {UN}</small></em></li>)}</ol></> })
  if (x) { const v = Math.min(1, x.valor / x.objetivo)
    l.push({ id: 'desafio', fondo: 'plano', cuerpo: <><h2>{x.cumplido ? 'Desafío cumplido' : 'Desafío de la semana'}</h2><p className="tv-dice">{textoDesafio(x)}</p>
      <div className="tv-pista" style={{ '--v': v } as any}><i /><span><Figura pose="correr" /></span></div><p className="tv-numero"><b>{fmt(x.valor)}</b> de {fmt(x.objetivo)}</p></> }) }
  if (j.minutos > 0) l.push({ id: 'juntos', fondo: 'blanco', cuerpo: <><h2>Entre todos</h2><p className="tv-numero grande"><b>{horas(j.minutos)}</b> en movimiento esta semana</p><p className="tv-dice">{j.activas === 1 ? 'Se movió 1 persona' : `Se movieron ${fmt(j.activas)} personas`} de {fmt(j.personas)}</p>
    <ol className="tv-dias">{d.dias.map((m, i) => <li key={i} className={i === hoy ? 'hoy' : ''}>{i <= hoy && <b>{m ? horas(m) : ''}</b>}<i style={{ '--v': m / maxDia, '--i': i } as any} /><span>{i === hoy ? 'Hoy' : DIAS[i]}</span></li>)}</ol></> })
  if (b && (b.constantes.length || b.mejoro)) l.push({ id: 'destacados', fondo: 'negro', cuerpo: <><h2>Se destacaron la semana pasada</h2><ul className="tv-destacados">
    {b.constantes.map((p, i) => <li key={p.id} style={{ '--i': i } as any}><Avatar de={p} /><strong>{p.alias}</strong><span>{plural(p.dias, 'día', 'días')} en movimiento</span></li>)}
    {b.mejoro && !b.constantes.some(p => p.id === b.mejoro!.id) && <li style={{ '--i': b.constantes.length } as any}><Avatar de={b.mejoro} /><strong>{b.mejoro.alias}</strong><span>{horas(b.mejoro.minutos - b.mejoro.antes)} más que su promedio</span></li>}</ul></> })
  l.push({ id: 'sumate', fondo: 'energia', cuerpo: <div className="tv-sumate"><div><h2>Sumate</h2><p className="tv-dice">Apuntá la cámara del celular al código, creá tu cuenta y cargá lo que te movés.</p><p className="tv-codigo">{d.codigo}</p></div><Qr texto={enlace('i=' + d.codigo)} /></div> })
  return l
}
/** Para dejar puesto en una tele o un proyector: rota solo, se actualiza cada minuto y no deja que la pantalla se apague. */
export function PantallaGrande({ id }: { id: string }) {
  const nuevo = (useYo().base ?? 0) >= 9, { datos: d, error, recargar } = useDatos<TTv>(nuevo ? 'tv' : null, { p_grupo: id }), caja = useRef<HTMLElement>(null)
  const [i, setI] = useState(0), [quieto, setQuieto] = useState(false), [quietud, setQuietud] = useState(false), [entera, setEntera] = useState(false), [ahora, setAhora] = useState(() => new Date())
  const l = d ? escenas(d) : [], n = l.length, e = l[i % Math.max(1, n)]
  const mover = (k: number) => setI(x => (x % n + k + n) % n)
  useEffect(() => { const t = setInterval(recargar, CADA), r = setInterval(() => setAhora(new Date()), 5e3); return () => { clearInterval(t); clearInterval(r) } }, [recargar])
  useEffect(() => { if (quieto || n < 2) return; const t = setTimeout(() => mover(1), DURA); return () => clearTimeout(t) }, [i, quieto, n])
  // Que la pantalla no se apague. El permiso se pierde al cambiar de pestaña: se vuelve a pedir.
  useEffect(() => {
    let c: WakeLockSentinel | undefined
    const pide = async () => { if (document.visibilityState === 'visible') try { c = await navigator.wakeLock?.request('screen') } catch { /* sin permiso o con poca batería: manda el equipo */ } }
    pide(); document.addEventListener('visibilitychange', pide)
    const f = () => setEntera(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f)
    return () => { document.removeEventListener('visibilitychange', pide); document.removeEventListener('fullscreenchange', f); c?.release(); if (document.fullscreenElement) document.exitFullscreen() }
  }, [])
  // Los botones se esconden si nadie toca nada.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const vive = () => { setQuietud(false); clearTimeout(t); t = setTimeout(() => setQuietud(true), 4e3) }
    vive(); for (const x of ['pointermove', 'pointerdown', 'keydown']) addEventListener(x, vive)
    return () => { clearTimeout(t); for (const x of ['pointermove', 'pointerdown', 'keydown']) removeEventListener(x, vive) }
  }, [])
  useEffect(() => {
    const k = (ev: KeyboardEvent) => { if (ev.key === 'ArrowRight') mover(1); else if (ev.key === 'ArrowLeft') mover(-1); else if (ev.key === ' ' && !(ev.target as Element).closest?.('button,a')) { ev.preventDefault(); setQuieto(q => !q) } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [n])
  if (!nuevo) return <Vacio pose="caminar" titulo="La pantalla grande está por llegar"><p>Falta una actualización de la base para que funcione.</p><A className="b" href={'/grupo/' + id}>Volver al grupo</A></Vacio>
  if (!d) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  return <main className={'tv' + (quietud ? ' en-calma' : '')} data-f={e.fondo} ref={caja}>
    <header><Marca /><h1>{d.nombre}</h1><time>{ahora.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}</time></header>
    <section key={e.id} className="tv-escena">{e.cuerpo}</section>
    <footer><ol aria-hidden="true">{l.map(x => <li key={x.id} className={x === e ? 'si' : ''} style={{ '--dura': DURA + 'ms' } as any} data-quieto={quieto || undefined} />)}</ol>
      <div className="tv-mando"><button className="redondo" aria-label="Pantalla anterior" onClick={() => mover(-1)}><ChevronLeft /></button><button className="redondo" aria-label={quieto ? 'Seguir rotando' : 'Pausar'} onClick={() => setQuieto(!quieto)}>{quieto ? <Play /> : <Pause />}</button><button className="redondo" aria-label="Pantalla siguiente" onClick={() => mover(1)}><ChevronRight /></button>
        {document.fullscreenEnabled && <button className="redondo" aria-label={entera ? 'Salir de pantalla completa' : 'Pantalla completa'} onClick={() => entera ? document.exitFullscreen() : caja.current?.requestFullscreen()}>{entera ? <Minimize /> : <Maximize />}</button>}
        <button className="redondo" aria-label="Cerrar" onClick={() => ir('/grupo/' + id)}><X /></button></div></footer>
  </main>
}
