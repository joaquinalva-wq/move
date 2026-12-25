import { useEffect, useRef } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { Esperando, Fallo, fmt, reducido, UN } from '../comunes'
import { Cuadro, Figura } from '../Figura'
import { ROPAS } from '../ropas'
import type { Catalogo } from './Inicio'

/** El camino de los siete niveles. Tu atleta está parado donde vas, y cada parada muestra la ropa que se gana ahí. */
export default function Niveles() {
  const yo = useYo(), { datos: c, error, recargar } = useDatos<Catalogo>('catalogo'), aca = useRef<HTMLLIElement>(null), n = yo.nivel
  useEffect(() => { if (c && n.orden > 1) aca.current?.scrollIntoView({ block: 'center', behavior: reducido() ? 'auto' : 'smooth' }) }, [!!c])
  if (!c) return error ? <Fallo error={error} recargar={recargar} /> : <Esperando />
  const con = yo.cuerpo !== undefined
  return <div className="ancho-app niveles">
    <header className="niveles-titulo"><h1>Tu camino</h1><p className="frase">{n.hasta ? <>Llevás <b>{fmt(yo.xp)} {UN}</b>. Faltan {fmt(n.hasta - yo.xp)} para {n.siguiente}.</> : <>Llevás <b>{fmt(yo.xp)} {UN}</b> y llegaste al último nivel.</>} Los niveles nunca bajan.</p></header>
    <ol className="camino">{c.niveles.map((x, i) => {
      const actual = x.orden === n.orden, hecho = x.orden < n.orden, sig = c.niveles[i + 1], v = hecho ? 1 : actual && sig ? Math.min(1, (yo.xp - x.desde) / (sig.desde - x.desde)) : 0, ropa = con ? ROPAS.filter(r => r.nivel === x.orden && r.nivel > 1) : []
      return <li key={x.orden} ref={actual ? aca : undefined} className={actual ? 'actual' : hecho ? 'hecho' : 'falta'} aria-current={actual ? 'step' : undefined}>
        <span className="camino-via" style={{ '--v': v } as any}><b>{hecho ? <Check /> : x.orden}</b>{sig && <i />}{actual && sig && <span className="camino-aca"><Figura pose={yo.pose === 'nadar' || yo.pose === 'yoga' ? 'correr' : yo.pose} de={yo} sobre="blanco" /></span>}</span>
        <div className="camino-parada"><h2>{x.nombre}</h2><p>{x.lema}</p><small>{x.desde ? `Desde ${fmt(x.desde)} ${UN}` : 'Acá empieza'}{hecho ? '. Superado' : actual ? `. Estás en el paso ${n.paso} de 5` : `. Te faltan ${fmt(x.desde - yo.xp)}`}</small>
          {ropa.map(r => <p key={r.id} className="camino-ropa"><Cuadro pose="correr" de={yo} ropa={r.id} /><span><b>Ropa {r.nombre.toLowerCase()}</b>{x.orden <= n.orden ? <A href="/atleta">Ya es tuya, usala</A> : 'Se gana al llegar'}</span></p>)}</div>
      </li> })}</ol>
    <A href="/cargar" className="b b-xp b-grande">Cargar actividad<ArrowRight /></A>
  </div>
}
