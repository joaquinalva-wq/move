import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { BASE } from './ruta'
import { reducido } from './comunes'
import gestos from './gestos.json'

export type Clave = keyof typeof gestos
const N = 24, COLS = 6, donde = (i: number) => `translate(${-(i % COLS) / COLS * 100}%,${-Math.floor(i / COLS) / (N / COLS) * 100}%)`
/** El orden de los cuadros: ida, una pausa arriba, vuelta más lenta y una pausa abajo. Los que giran en ciclo van siempre para adelante. */
function pasos(ciclo: boolean, largo: number) {
  const t: [number, number][] = [] // cuadro y milisegundos
  if (ciclo) for (let i = 0; i < N; i++) t.push([i, largo / N])
  else {
    for (let i = 0; i < N; i++) t.push([i, i === N - 1 ? 420 : 1000 / N])
    for (let i = N - 2; i >= 0; i--) t.push([i, i === 0 ? 520 : 1500 / N])
  }
  const total = t.reduce((a, x) => a + x[1], 0); let va = 0
  const k: Keyframe[] = t.map(([i, ms]) => { const f = { offset: va / total, transform: donde(i), easing: 'steps(1,end)' }; va += ms; return f })
  return { k: [...k, { offset: 1, transform: donde(t[t.length - 1][0]) }], total }
}

/** Un ejercicio que se mueve: una tira de 24 cuadros que se carga y corre solo mientras está a la vista. `mando` suma el botón de pausa. */
export function Gesto({ id, titulo, mando }: { id: Clave; titulo?: string; mando?: boolean }) {
  const caja = useRef<HTMLSpanElement>(null), img = useRef<HTMLImageElement>(null), anima = useRef<Animation>(null), g = gestos[id] as { w: number; h: number; ciclo?: number }
  const [cerca, setCerca] = useState(false), [ve, setVe] = useState(false), [listo, setListo] = useState(false), [quieto, setQuieto] = useState(reducido)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setCerca(true); setVe(e.intersectionRatio > 0.2) }, { rootMargin: '120px', threshold: [0, 0.25] })
    o.observe(caja.current!); return () => o.disconnect()
  }, [])
  useEffect(() => {
    if (!listo) return
    const { k, total } = pasos(!!g.ciclo, id === 'plancha' ? 3600 : 1100), a = anima.current = img.current!.animate(k, { duration: total, iterations: Infinity })
    a.pause(); return () => a.cancel()
  }, [listo, id])
  useEffect(() => { const a = anima.current; if (a) ve && !quieto ? a.play() : a.pause() }, [ve, quieto, listo])
  return <span className={'gesto' + (listo ? ' listo' : '')} ref={caja} style={{ aspectRatio: `${g.w}/${g.h}`, width: `${Math.min(1, g.w / g.h) * 100}%`, '--p': g.w / g.h, '--ancho': g.w } as any} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
    {/* Con el movimiento en pausa desde el principio se ve la mitad del recorrido, que es la que más explica. */}
    {cerca && <span className="gesto-marco"><img ref={img} src={`${BASE}/gestos/${id}.webp?2`} alt="" decoding="async" draggable={false} onLoad={() => setListo(true)} style={{ transform: donde(14) }} /></span>}
    {mando && <button type="button" className="redondo gesto-mando" aria-label={quieto ? 'Ver el movimiento' : 'Pausar el movimiento'} onClick={() => setQuieto(!quieto)}>{quieto ? <Play /> : <Pause />}</button>}
  </span>
}
