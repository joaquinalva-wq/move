import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { fmt } from './comunes'
import { A } from './ruta'

/** Se dibuja recién cuando entra en pantalla: así el movimiento se ve. */
function useVisto<T extends Element>() {
  const r = useRef<T>(null), [visto, setVisto] = useState(false)
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); o.disconnect() } }, { threshold: 0.25 }); o.observe(r.current!); return () => o.disconnect() }, [])
  return [r, visto] as const
}

export interface Aro { nombre: string; va: number; de: number; valor: string; nota: string; href: string; color: string }
/** Aros concéntricos, uno por objetivo. Cada renglón lleva al detalle y dice lo mismo que el aro, en palabras. */
export function Aros({ l, centro }: { l: Aro[]; centro?: ReactNode }) {
  const [r, visto] = useVisto<HTMLDivElement>()
  return <div className={'aros' + (visto ? ' visto' : '')} ref={r}>
    <div className="aros-dibujo"><svg viewBox="0 0 120 120" aria-hidden="true">{l.map((a, i) => { const radio = 53 - i * 13, k = Math.min(1, a.va / a.de)
      return <g key={a.nombre} style={{ color: a.color }}><circle cx="60" cy="60" r={radio} className="fondo" />{k > 0 && <circle cx="60" cy="60" r={radio} pathLength={100} className="lleno" style={{ '--v': k * 100, '--i': i } as any} />}</g> })}</svg>{centro}</div>
    <ul>{l.map(a => <li key={a.nombre} style={{ '--tono': a.color } as any}><A href={a.href}><span><b>{a.nombre}</b><small>{a.nota}</small></span><em>{a.va >= a.de && <Check />}{a.valor}</em></A></li>)}</ul>
  </div>
}

export interface Columna { id: string; /** Lo que va debajo de la barra; vacío si no entra. */ eje?: string; titulo: string; valor: number; nota?: string; /** Un dato estimado se ve más claro. */ suave?: boolean }
/** Barras que se tocan: arriba se lee la elegida. Una sola escala, y si hay una referencia va como línea. */
export function Columnas({ l, un, tono = 'energia', guia, vacio = 'Sin datos' }: { l: Columna[]; un: string; tono?: 'energia' | 'cielo' | 'negro' | 'claro'; guia?: { valor: number; nombre: string }; vacio?: string }) {
  const ultima = () => { const k = l.findLastIndex(x => x.valor > 0); return k < 0 ? l.length - 1 : k }
  const [i, setI] = useState(ultima), [r, visto] = useVisto<HTMLDivElement>(), max = Math.max(1, ...l.map(x => x.valor), guia?.valor ?? 0) * 1.04, x = l[Math.min(i, l.length - 1)]
  return <div className={'columnas' + (visto ? ' visto' : '')} data-tono={tono} ref={r}>
    <p aria-live="polite"><b>{x.valor > 0 ? <>{fmt(x.valor)}<small> {un}</small></> : <small>{vacio}</small>}</b><span>{x.titulo}{x.nota && `, ${x.nota}`}</span></p>
    <div className="columnas-barras">{guia && <span className="columnas-guia" style={{ '--v': guia.valor / max } as any}><small>{guia.nombre}</small></span>}
      {l.map((y, k) => <button key={y.id} aria-pressed={k === i} aria-label={`${y.titulo}: ${fmt(y.valor)} ${un}`} className={y.suave ? 'suave' : ''} onClick={() => setI(k)} onPointerEnter={e => e.pointerType === 'mouse' && setI(k)}><i style={{ '--v': y.valor / max, '--i': k } as any} /></button>)}</div>
    {l.some(y => y.eje) && <div className="columnas-eje" aria-hidden="true">{l.map(y => <span key={y.id}><span>{y.eje}</span></span>)}</div>}
  </div>
}

export interface Porcion { id: string; nombre: string; valor: number; dice: string; icono?: ReactNode }
const TONOS = ['var(--g1)', 'var(--g2)', 'var(--g3)', 'var(--g4)', 'var(--g5)']
/** Reparto de un total. Hasta cinco colores, siempre con su nombre al lado; lo demás se junta en gris. */
export function Reparto({ l, centro, ver }: { l: Porcion[]; centro: (p?: Porcion) => ReactNode; ver?: ReactNode }) {
  const total = l.reduce((s, x) => s + x.valor, 0) || 1, cinco = l.length > 5 ? l.slice(0, 4) : l, resto = l.slice(cinco.length), [r, visto] = useVisto<HTMLDivElement>(), [cual, setCual] = useState<string | null>(null)
  const partes: Porcion[] = [...cinco, ...resto.length ? [{ id: '·', nombre: `Otras ${resto.length}`, valor: resto.reduce((s, x) => s + x.valor, 0), dice: resto.map(x => x.nombre.toLowerCase()).join(', ') }] : []]
  let desde = 0
  return <div className={'reparto' + (visto ? ' visto' : '')} ref={r}>
    <div className="reparto-dona"><svg viewBox="0 0 120 120" aria-hidden="true">{partes.map((p, i) => { const k = p.valor / total * 100, a = desde; desde += k; const hueco = partes.length > 1 ? Math.min(1, k * 0.4) : 0
      return <circle key={p.id} cx="60" cy="60" r="48" pathLength={100} className={cual && cual !== p.id ? 'otra' : ''} stroke={p.id === '·' ? 'var(--borde)' : TONOS[i]} strokeDasharray={`${k - hueco} ${100 - k + hueco}`} strokeDashoffset={-a} onPointerEnter={() => setCual(p.id)} onPointerLeave={() => setCual(null)} /> })}</svg>
      <div>{centro(partes.find(p => p.id === cual))}</div></div>
    <ul>{partes.map((p, i) => <li key={p.id} onPointerEnter={() => setCual(p.id)} onPointerLeave={() => setCual(null)} style={{ '--tono': p.id === '·' ? 'var(--borde)' : TONOS[i], '--v': p.valor / partes[0].valor } as any}>{p.icono ?? <span className="reparto-mas" aria-hidden="true">+</span>}<span><b>{p.nombre}</b><small>{p.dice}</small></span><em>{Math.round(p.valor / total * 100)} %</em><i /></li>)}</ul>{ver}
  </div>
}

/** Un dato grande que lleva a su detalle. */
export const Mosaico = ({ href, titulo, texto, tono, children }: { href: string; titulo: string; texto: string; tono: 'energia' | 'cielo' | 'negro'; children?: ReactNode }) =>
  <A href={href} className="mosaico" data-tono={tono}><span><b>{titulo}</b><small>{texto}</small></span>{children}<ArrowRight /></A>
