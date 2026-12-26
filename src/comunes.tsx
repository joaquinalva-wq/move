import { createPortal } from 'react-dom'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Cuadro, Figura, Retrato, type Look } from './Figura'
import { MARCA } from './marca'

// ── Palabras y números ──
export const fmt = (n: number) => Math.round(n).toLocaleString('es-AR')
/** Con qué se mide todo. Mientras la base no tenga la actualización 0006, sus números siguen siendo XP y se los llama así. */
export let UN = 'kcal'
export const usarUnidad = (u?: string) => { UN = u === 'kcal' ? 'kcal' : 'XP' }
export const horas = (m: number) => m < 60 ? `${fmt(m)}\u00a0min` : `${fmt(Math.floor(m / 60))}\u00a0h${m % 60 ? `\u00a0${m % 60}\u00a0min` : ''}`
export const plural = (n: number, uno: string, varios: string) => `${fmt(n)} ${n === 1 ? uno : varios}`
const dia = (iso: string) => new Date(iso.slice(0, 10) + 'T12:00:00')
export const fecha = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => dia(iso).toLocaleDateString('es-AR', o)
/** Hoy en este dispositivo, AAAA-MM-DD. */
export const hoyLocal = () => new Date().toLocaleDateString('sv')
export const sumarDias = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const cuando = (iso: string, hoy: string) => iso === hoy ? 'Hoy' : iso === sumarDias(hoy, -1) ? 'Ayer' : fecha(iso, { weekday: 'long', day: 'numeric' })
export const PERIODOS = { semana: 'Semana', mes: 'Mes', anio: 'Año' } as const
export type Periodo = keyof typeof PERIODOS
export const guardado = {
  leer: (k: string) => { try { return localStorage.getItem('move.' + k) } catch { return null } },
  poner: (k: string, v: string | null) => { try { v === null ? localStorage.removeItem('move.' + k) : localStorage.setItem('move.' + k, v) } catch { /* navegación privada: se sigue sin recordar */ } },
}
export const reducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// ── Avisos cortos ──
interface Aviso { id: number; texto: string; mal?: boolean; accion?: { texto: string; hacer: () => void } }
let avisos: Aviso[] = [], sig = 0
const oyen = new Set<() => void>()
const cambiar = (a: Aviso[]) => { avisos = a; oyen.forEach(f => f()) }
export function avisar(texto: string, o: Omit<Aviso, 'id' | 'texto'> = {}) {
  const id = ++sig
  cambiar([...avisos.slice(-1), { id, texto, ...o }])
  setTimeout(() => cambiar(avisos.filter(a => a.id !== id)), o.accion || o.mal ? 7000 : 3500)
}
export const fallo = (e: unknown) => avisar((e as Error).message, { mal: true })
export function Avisos() {
  const l = useSyncExternalStore(f => { oyen.add(f); return () => { oyen.delete(f) } }, () => avisos), caja = useRef<HTMLDivElement>(null)
  // Las hojas viven en la capa superior del navegador y tapan todo, también los avisos: cada aviso nuevo se vuelve a poner encima.
  useEffect(() => { const c = caja.current; if (!l.length || !c?.showPopover) return; if (c.matches(':popover-open')) c.hidePopover(); c.showPopover() }, [l])
  return <div className="avisos" popover="manual" ref={caja} role="status" aria-live="polite">{l.map(a => (
    <div key={a.id} className={'aviso' + (a.mal ? ' mal' : '')}>
      <span>{a.texto}</span>
      {a.accion && <button onClick={() => { a.accion!.hacer(); cambiar(avisos.filter(x => x.id !== a.id)) }}>{a.accion.texto}</button>}
    </div>))}
  </div>
}

// ── Piezas ──
type PB = ButtonHTMLAttributes<HTMLButtonElement> & { hacer?: () => unknown | Promise<unknown>; tipo?: 'xp' | 'suave' | 'texto' | 'papel' }
/** Botón que se ocupa solo de "estoy en eso" y de mostrar el error si algo falla. */
export function Boton({ hacer, tipo, className = '', children, disabled, ...p }: PB) {
  const [va, setVa] = useState(false), vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  return <button type="button" {...p} className={`b ${tipo ? 'b-' + tipo : ''} ${className}`} disabled={disabled || va} aria-busy={va || undefined}
    onClick={hacer ? async () => { setVa(true); try { await hacer() } catch (e) { fallo(e) } finally { if (vivo.current) setVa(false) } } : p.onClick}>
    {children}{va && <i className="girando" />}
  </button>
}
export const Avatar = ({ de, pose = de.pose ?? 'correr', tam = 44 }: { de: Look & { color: string; pose?: string }; pose?: string; tam?: number }) =>
  <span className="avatar" data-c={de.color} style={{ width: tam, height: tam }}><Retrato pose={pose} de={de} /></span>

export function Elegir<T extends string | number>({ etiqueta, valor, opciones, cambiar, clase = '' }: { etiqueta: string; valor: T; opciones: { id: T; nombre: ReactNode; ayuda?: string }[]; cambiar: (v: T) => void; clase?: string }) {
  const nombre = 'e' + etiqueta.replace(/\W/g, '')
  return <fieldset className={'elegir ' + clase}>
    <legend className="solo-lector">{etiqueta}</legend>
    {opciones.map(o => <label key={o.id}><input type="radio" name={nombre} checked={o.id === valor} onChange={() => cambiar(o.id)} /><span><b>{o.nombre}</b>{o.ayuda && <small>{o.ayuda}</small>}</span></label>)}
  </fieldset>
}
export const Llave = ({ valor, cambiar, children, ayuda }: { valor: boolean; cambiar: (v: boolean) => void; children: ReactNode; ayuda?: ReactNode }) =>
  <label className="llave"><span><b>{children}</b>{ayuda && <small>{ayuda}</small>}</span><input type="checkbox" role="switch" checked={valor} onChange={e => cambiar(e.target.checked)} /></label>

export function Hoja({ alCerrar, titulo, children, clase = '' }: { alCerrar: () => void; titulo: string; children: ReactNode; clase?: string }) {
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); return () => x.close() }, [])
  // Va directo al body: si no, hereda los colores de la tapa desde donde se abre.
  return createPortal(<dialog ref={d} className={'hoja ' + clase} aria-label={titulo} onCancel={e => { e.preventDefault(); alCerrar() }} onClick={e => { if (e.target === d.current) alCerrar() }}>
    <div className="hoja-dentro">
      <header><h2>{titulo}</h2><button className="redondo" aria-label="Cerrar" onClick={alCerrar}><X /></button></header>
      {children}
    </div>
  </dialog>, document.body)
}
/** Pregunta antes de algo que no se deshace solo. */
export const Confirmar = ({ titulo, texto, si, hacer, alCerrar }: { titulo: string; texto: string; si: string; hacer: () => Promise<unknown>; alCerrar: () => void }) => <Hoja titulo={titulo} alCerrar={alCerrar}>
  <p>{texto}</p><div className="fila"><Boton hacer={async () => { await hacer(); alCerrar() }}>{si}</Boton><Boton tipo="texto" onClick={alCerrar}>Mejor no</Boton></div>
</Hoja>
export const Fallo = ({ error, recargar }: { error: string; recargar: () => void }) => <div className="vacio" role="alert"><Cuadro pose="yoga" /><h2>No pudimos cargar esto</h2><p>{error}</p><Boton onClick={recargar}>Probar de nuevo</Boton></div>
export const Esperando = ({ texto = 'Entrando en calor…' }: { texto?: string }) => <div className="vacio esperando"><Figura pose="correr" /><p>{texto}</p></div>
export const Vacio = ({ pose, titulo, children }: { pose: string; titulo: string; children?: ReactNode }) => <div className="vacio"><Figura pose={pose} /><h2>{titulo}</h2>{children}</div>
export const Marca = () => <span className="marca">{MARCA.nombre}</span>
export const Estrellas = ({ n, de = 5 }: { n: number; de?: number }) =>
  <span className="estrellas" role="img" aria-label={`${n} de ${de} estrellas`}>{Array.from({ length: de }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={i < n ? 'si' : ''}><path d="M12 1.6l3 6.9 7.5.7-5.7 4.9 1.7 7.3L12 17.5l-6.5 3.9 1.7-7.3L1.5 9.2l7.5-.7z" /></svg>)}</span>

/** Cuenta desde donde estaba hasta el valor nuevo. */
export function useContado(valor: number, ms = 1100, desde?: number) {
  const [n, setN] = useState(desde ?? valor), ult = useRef(n)
  useEffect(() => {
    const a = ult.current
    if (a === valor) return
    if (reducido() || document.visibilityState === 'hidden') { ult.current = valor; setN(valor); return }
    let raf = 0; const t0 = performance.now()
    const paso = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); ult.current = Math.round(a + (valor - a) * (1 - (1 - k) ** 4)); setN(ult.current); if (k < 1) raf = requestAnimationFrame(paso) }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [valor])
  return n
}
/** El número tan grande como entre en su lugar. Cuenta desde donde estaba. */
export function Gigante({ valor, antes = '', max = 220, desde }: { valor: number; antes?: string; max?: number; desde?: number }) {
  const caja = useRef<HTMLDivElement>(null), regla = useRef<HTMLSpanElement>(null), [tam, setTam] = useState(80), n = useContado(valor, 1100, desde)
  useLayoutEffect(() => {
    const medir = () => { const w = regla.current?.offsetWidth, c = caja.current?.clientWidth; if (w && c) setTam(Math.min(max, (97 * c) / w)) }
    medir(); const ro = new ResizeObserver(medir); ro.observe(caja.current!); ro.observe(regla.current!)
    return () => ro.disconnect()
  }, [valor, antes, max])
  return <div ref={caja} className="gigante" style={{ fontSize: tam }}>
    <span ref={regla} className="regla" aria-hidden="true">{antes + fmt(valor)}<small>{UN}</small></span>
    <span aria-hidden="true">{antes + fmt(n)}<small>{UN}</small></span><span className="solo-lector">{antes + fmt(valor)} {UN}</span>
  </div>
}
export async function copiar(texto: string) {
  try { await navigator.clipboard.writeText(texto); avisar('Copiado') } catch { avisar('No se pudo copiar. Mantené apretado el enlace para copiarlo.', { mal: true }) }
}
export async function compartir(texto: string, url: string) {
  if (navigator.share) { try { await navigator.share({ text: texto, url }) } catch { /* cerró la ventana de compartir */ } } else await copiar(texto + '\n' + url)
}
