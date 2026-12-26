import { ArrowRight } from 'lucide-react'
import { consejoDeHoy } from '../despues'
import { Figura } from '../Figura'
import type { Comunidad } from '../comunidad'
import { A } from '../ruta'
import { FUENTES } from '../salud'
import type { Catalogo, DatosInicio } from './Inicio'

/** Plato de tres partes: medio de verduras, un cuarto de cereales y un cuarto de proteínas. Las porciones se sirven una por una. */
const Plato = () => <svg className="dibujo-plato" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="59" /><circle cx="60" cy="60" r="50" />
  <path className="verduras" d="M58 60V14a46 46 0 0 0 0 92Z" /><path className="energia" d="M62 58V14a46 46 0 0 1 44 44Z" /><path className="proteina" d="M62 62h44a46 46 0 0 1-44 44Z" /></svg>
const Vaso = () => <span className="dibujo-vaso" aria-hidden="true"><i /></span>

/** Una sola idea de comida o de salud, según lo que la persona hizo o va a hacer hoy. */
export function ConsejoHoy({ d, cat, com }: { d: DatosInicio; cat: Catalogo; com?: Comunidad }) {
  const c = consejoDeHoy(d, cat, com?.planes)
  return <section className="consejo-hoy">
    <div className="consejo-dibujo">{c.dibujo === 'plato' ? <Plato /> : c.dibujo === 'agua' ? <Vaso /> : <Figura pose="caminar" ritmo={0.7} sobre="blanco" />}</div>
    <div><h2>{c.titulo}</h2><p>{c.texto}</p><a className="consejo-fuente" href={FUENTES[c.fuente].url} target="_blank" rel="noreferrer">{FUENTES[c.fuente].cita}</a></div>
    <A href="/salud" className="b b-suave">Moverse y comer bien<ArrowRight /></A>
  </section>
}
