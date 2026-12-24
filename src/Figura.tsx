import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { motor, quieta, type Forma } from './figura'

const html = (f: Forma[]) => f.map(q => `<path class="f-${q.c}" d="${q.d}"/>`).join('')
const VISTA = '-92 -112 184 182'

/** Figura quieta: es el ícono de cada deporte y el avatar de cada persona. */
export function Icono({ pose, className = '' }: { pose: string; className?: string }) {
  const dentro = useMemo(() => html(quieta(pose)), [pose])
  return <svg className={'fig ' + className} viewBox={VISTA} aria-hidden="true" dangerouslySetInnerHTML={{ __html: dentro }} />
}

/** Figura en movimiento. Al cambiar de deporte se transforma, no se reemplaza. */
export function Figura({ pose, ritmo = 1, className = '', titulo }: { pose: string; ritmo?: number; className?: string; titulo?: string }) {
  const [primera] = useState(() => html(quieta(pose)))
  const g = useRef<SVGGElement>(null), pedido = useRef(pose), vel = useRef(ritmo), id = useId()
  vel.current = ritmo
  const reducido = useRef(false)
  useEffect(() => {
    pedido.current = pose
    if (reducido.current && g.current) g.current.innerHTML = html(quieta(pose))
  }, [pose])
  useEffect(() => {
    const el = g.current!, m = motor(pedido.current), mq = matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0, visible = true
    const pintar = (t: number) => {
      raf = 0
      m.cambiar(pedido.current, t)
      const f = m.cuadro(t, vel.current)
      while (el.childElementCount < f.length) el.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'))
      while (el.childElementCount > f.length) el.lastElementChild!.remove()
      f.forEach((q, i) => { const p = el.children[i]; p.setAttribute('d', q.d); if (p.getAttribute('class') !== 'f-' + q.c) p.setAttribute('class', 'f-' + q.c) })
      seguir()
    }
    const seguir = () => { if (!raf && visible && !mq.matches) raf = requestAnimationFrame(pintar) }
    const cambio = () => { reducido.current = mq.matches; if (mq.matches) { cancelAnimationFrame(raf); raf = 0; el.innerHTML = html(quieta(pedido.current)) } else seguir() }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; seguir() })
    io.observe(el.ownerSVGElement!); mq.addEventListener('change', cambio); cambio()
    return () => { cancelAnimationFrame(raf); io.disconnect(); mq.removeEventListener('change', cambio) }
  }, [])
  return (
    <svg className={'fig ' + className} viewBox={VISTA} role={titulo ? 'img' : undefined} aria-hidden={titulo ? undefined : true} aria-labelledby={titulo ? id : undefined}>
      {titulo && <title id={id}>{titulo}</title>}
      <g ref={g} dangerouslySetInnerHTML={{ __html: primera }} />
    </svg>
  )
}
