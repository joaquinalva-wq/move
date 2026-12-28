import { useState } from 'react'

/** Cada hábito es un jacarandá: abre una flor por día cumplido y a los 21 está en flor. Después, hasta los 66, los pétalos cubren el piso. */
export const FLOR = 21, FIRME = 66

// Dónde va cada flor, de abajo hacia arriba y salteado, para que la copa se llene pareja.
const FLORES: [number, number][] = [[51, 43], [32, 54], [70, 53], [40, 42], [62, 31], [24, 43], [57, 54], [80, 44], [38, 31], [50, 21], [68, 42], [20, 55], [45, 53], [27, 32], [75, 31], [82, 55], [50, 32], [39, 21], [62, 20], [14, 45], [89, 48]]
const PISO: [number, number][] = [[42, 93], [60, 94], [30, 91], [72, 92], [51, 96], [20, 94], [82, 95], [36, 96], [66, 97], [13, 91], [88, 91], [46, 90], [56, 90], [25, 97], [77, 97]]
const TONOS = ['#6D28FF', '#A98BFF', '#8A52FF', '#C9B5FF']

export function Jacaranda({ dias }: { dias: number }) {
  // La flor se abre a la vista solo si el día se tildó recién, no cada vez que se entra.
  const [alEntrar] = useState(dias), nueva = dias > alEntrar && dias <= FLOR
  const abiertas = Math.min(dias, FLOR), piso = Math.round(Math.min(1, Math.max(0, (dias - FLOR) / (FIRME - FLOR))) * PISO.length)
  return <svg className={'jacaranda' + (nueva ? ' abre' : '')} viewBox="0 0 100 100" aria-hidden="true">
    <path className="j-rama" d="M50 92C49 80 50 72 49 64M49 72C42 66 34 63 27 56M49.5 68C57 63 66 61 73 55M49 64C47 55 42 50 40 42M49 64C51 55 55 46 60 36M27 56C24 52 22 49 21 45M73 55C78 52 81 49 83 46" />
    <path className="j-tronco" d="M46 93C47.5 82 47.5 76 46.5 67L52.5 67C52 76 52.5 82 54.5 93z" />
    {FLORES.map(([x, y], i) => i < abiertas
      ? <g key={i} className={i === abiertas - 1 ? 'j-flor j-ultima' : 'j-flor'} style={{ transformOrigin: `${x}px ${y}px` }} fill={TONOS[i % 4]}><circle cx={x} cy={y - 3} r="4.3" /><circle cx={x - 3.6} cy={y + 2} r="4.3" /><circle cx={x + 3.6} cy={y + 2} r="4.3" /><circle cx={x} cy={y + .4} r="1.7" fill={i % 4 === 3 ? '#6D28FF' : '#ECE5FF'} /></g>
      : <circle key={i} className="j-brote" cx={x} cy={y} r="2" />)}
    {PISO.slice(0, piso).map(([x, y], i) => <ellipse key={'p' + i} cx={x} cy={y} rx="2.4" ry="1.3" fill={TONOS[i % 4]} />)}
  </svg>
}
