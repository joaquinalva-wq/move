import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { reducido } from '../comunes'
import { Figura } from '../Figura'
import { fraseDeHoy } from '../avisos'
import frases from '../frases.json'

/** Frases textuales de deportistas argentinos, cada una con el enlace a la nota de donde salió. Pasan solas; se frenan al tocarlas o al no estar a la vista. */
export function Frases() {
  const [i, setI] = useState(fraseDeHoy), [quieta, setQuieta] = useState(reducido), [encima, setEncima] = useState(false), [visible, setVisible] = useState(false), caja = useRef<HTMLElement>(null)
  const f = frases[i], frenada = quieta || encima || !visible
  const mover = (n: number) => setI(x => (x + n + frases.length) % frases.length)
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
    <Figura key={f.p} pose={f.p} sobre="negro" ropa="naranja" />
    <div className="frases-mando">
      <button className="redondo" onClick={() => mover(-1)} aria-label="Frase anterior"><ChevronLeft /></button>
      <button className="redondo" onClick={() => setQuieta(!quieta)} aria-label={quieta ? 'Que pasen solas' : 'Frenar las frases'}>{quieta ? <Play /> : <Pause />}</button>
      <button className="redondo" onClick={() => mover(1)} aria-label="Frase siguiente"><ChevronRight /></button>
      <span className="frases-tiempo">{!quieta && <i key={i} style={{ animationDuration: 3500 + f.f.length * 55 + 'ms', animationPlayState: frenada ? 'paused' : 'running' } as CSSProperties} onAnimationEnd={() => mover(1)} />}</span>
    </div>
  </section>
}
