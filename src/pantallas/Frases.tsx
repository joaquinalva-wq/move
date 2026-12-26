import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from 'lucide-react'
import { reducido } from '../comunes'
import { Figura } from '../Figura'
import { fraseDeHoy } from '../avisos'
import frases from '../frases.json'

const vuelta = (n: number) => (n + frases.length) % frases.length

/** Frases textuales de deportistas argentinos, cada una con el enlace a la nota de donde salió. Pasan solas; se frenan al tocarlas o al no estar a la vista. */
export function Frases() {
  const [i, setI] = useState(fraseDeHoy), [llena, setLlena] = useState(false)
  return <><Pase i={i} setI={setI} tapada={llena} agrandar={() => setLlena(true)} />{llena && <Llena i={i} setI={setI} cerrar={() => setLlena(false)} />}</>
}

/** Las mismas frases ocupando toda la pantalla: se pasan con el dedo, con las flechas o solas. */
function Llena({ i, setI, cerrar }: { i: number; setI: Dispatch<SetStateAction<number>>; cerrar: () => void }) {
  const d = useRef<HTMLDialogElement>(null), desde = useRef<[number, number] | null>(null)
  useEffect(() => { const x = d.current!; if (!x.open) x.showModal(); x.querySelector<HTMLElement>('.frases-cerrar')?.focus({ preventScroll: true }); return () => x.close() }, [])
  return createPortal(<dialog ref={d} className="frases-llena" aria-label="Frases de deportistas argentinos" onCancel={e => { e.preventDefault(); cerrar() }}
    onKeyDown={e => { const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (n) setI(x => vuelta(x + n)) }}
    onTouchStart={e => { desde.current = [e.touches[0].clientX, e.touches[0].clientY] }}
    onTouchEnd={e => { const [x, y] = desde.current ?? [0, 0], t = e.changedTouches[0], dx = t.clientX - x; if (desde.current && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(t.clientY - y) * 1.5) setI(v => vuelta(v + (dx < 0 ? 1 : -1))); desde.current = null }}>
    <Pase i={i} setI={setI} rastro={4} />
    <button className="redondo frases-cerrar" aria-label="Cerrar" onClick={cerrar}><X /></button>
  </dialog>, document.body)
}

function Pase({ i, setI, tapada, agrandar, rastro }: { i: number; setI: Dispatch<SetStateAction<number>>; tapada?: boolean; agrandar?: () => void; rastro?: number }) {
  const [quieta, setQuieta] = useState(reducido), [encima, setEncima] = useState(false), [visible, setVisible] = useState(false), caja = useRef<HTMLElement>(null)
  const f = frases[i], frenada = quieta || (encima && !!agrandar) || !visible || tapada
  const mover = (n: number) => setI(x => vuelta(x + n))
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 })
    o.observe(caja.current!)
    return () => o.disconnect()
  }, [])
  return <section className="frases" ref={caja} aria-label="Frases de deportistas argentinos" onPointerEnter={e => e.pointerType === 'mouse' && setEncima(true)} onPointerLeave={() => setEncima(false)}>
    <div className="frases-texto" aria-live={quieta ? 'polite' : 'off'}>
      {frases.map((x, n) => <figure key={n} className={(n === i ? 'esta' : '') + (x.f.length > 95 ? ' larga' : '')} aria-hidden={n !== i} inert={n !== i}>
        <blockquote cite={x.u}>«{x.f}»</blockquote>
        <figcaption><b>{x.q}</b><span>{x.d}. <a href={x.u} target="_blank" rel="noreferrer">{x.m}</a></span></figcaption>
      </figure>)}
    </div>
    <Figura key={f.p} pose={f.p} sobre="negro" ropa="naranja" rastro={rastro} />
    <div className="frases-mando">
      <button className="redondo" onClick={() => mover(-1)} aria-label="Frase anterior"><ChevronLeft /></button>
      <button className="redondo" onClick={() => setQuieta(!quieta)} aria-label={quieta ? 'Que pasen solas' : 'Frenar las frases'}>{quieta ? <Play /> : <Pause />}</button>
      <button className="redondo" onClick={() => mover(1)} aria-label="Frase siguiente"><ChevronRight /></button>
      {agrandar && <button className="redondo" onClick={agrandar} aria-label="Ver las frases a pantalla completa"><Maximize2 /></button>}
      <span className="frases-tiempo">{!quieta && <i key={i} style={{ animationDuration: 3500 + f.f.length * 55 + 'ms', animationPlayState: frenada ? 'paused' : 'running' } as CSSProperties} onAnimationEnd={() => mover(1)} />}</span>
    </div>
  </section>
}
