import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { hacer } from '../datos'
import { useYo } from '../Adentro'
import { ir } from '../ruta'
import { avisar, Boton, plural, reducido } from '../comunes'
import { Figura } from '../Figura'
import { Fondo, Muestra, puesto, type Premio } from '../premios'

const QUE: Record<Premio['tipo'], string> = { corte: 'Prenda', barba: 'Barba', ropa: 'Color de ropa', pelo: 'Peinado', tinte: 'Color de pelo', accesorio: 'Accesorio', fondo: 'Lugar', pose: 'Movimiento' }
/** Lo que se desbloqueó desde la última vez, apenas se entra. Se mira una sola vez. */
export function Desbloqueos() {
  const yo = useYo(), n = yo.nuevos ?? [], [cual, setCual] = useState(0), d = useRef<HTMLDialogElement>(null), hay = n.length > 0
  useEffect(() => { const x = d.current; if (!hay || !x) return; if (!x.open) x.showModal(); if (!reducido()) navigator.vibrate?.([40, 60, 120]); return () => x.close() }, [hay])
  if (!hay) return null
  const p = n[Math.min(cual, n.length - 1)], base = { ...yo, etapa: Math.max(1, yo.etapa ?? 1) }, look = puesto(base, p)
  const listo = () => hacer('premios_vistos')
  const usar = async () => { await hacer('actualizar_perfil', { p_cambios: p.tipo === 'pelo' ? { cuerpo: yo.cuerpo ?? 'a', pelo: Number(p.valor) } : { [p.tipo]: p.valor } }); avisar(`${p.nombre}: tu atleta ya lo tiene`); if (n.length === 1) await listo() }
  return <dialog ref={d} className="fiesta nivel desbloqueo" aria-label="Desbloqueaste algo nuevo" onCancel={e => { e.preventDefault(); void listo() }}>
    <div className="fiesta-dentro">
      <div className="desbloqueo-escena" data-c={yo.color}><Fondo cual={look.fondo} /><Figura key={p.id} pose={p.tipo === 'pose' ? p.valor : 'correr'} de={look} sobre={yo.color} ropa={p.tipo === 'ropa' ? p.valor : undefined} className="entra-salto" nivel festeja={cual + 1} /></div>
      <p className="fiesta-num">{n.length > 1 ? `Desbloqueaste ${plural(n.length, 'cosa', 'cosas')}` : 'Desbloqueaste'}</p>
      <h2 key={p.nombre}>{p.nombre}</h2><p>{QUE[p.tipo]} para tu atleta. {p.regla === 'habitos' ? 'Te lo ganaste con 21 días de constancia.' : 'Te lo ganaste moviéndote.'}</p>
      {n.length > 1 && <ul className="desbloqueo-todas">{n.map((x, i) => <li key={x.id}><button aria-pressed={x.id === p.id} aria-label={x.nombre} onClick={() => setCual(i)}><Muestra p={x} de={base} color={yo.color} /></button></li>)}</ul>}
      <div className="fiesta-pie"><Boton className="b-grande" hacer={usar}>{p.tipo === 'pose' ? 'Que haga esto' : 'Usarlo ahora'}</Boton>
        <div className="fila"><Boton tipo="suave" hacer={async () => { await listo(); ir('/atleta') }}>Ver todo<ArrowRight /></Boton><Boton tipo="suave" hacer={listo}>Seguir</Boton></div></div>
    </div>
  </dialog>
}
