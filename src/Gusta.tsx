import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { fallo } from './comunes'

/** El corazón con su cuenta. Responde al instante y, si no se pudo guardar, vuelve atrás. */
export function Gusta({ si: antes, n: cuantos, mandar }: { si: boolean; n: number; mandar: (si: boolean) => Promise<number> }) {
  const [si, setSi] = useState(antes), [n, setN] = useState(cuantos)
  useEffect(() => { setSi(antes); setN(cuantos) }, [antes, cuantos])
  return <button className="gusta" aria-pressed={si} aria-label={`Me gusta, ${n}`} onClick={() => { const x = !si; setSi(x); setN(n + (x ? 1 : -1)); mandar(x).then(setN, e => { setSi(!x); setN(n); fallo(e) }) }}><Heart /><span>{n}</span></button>
}
