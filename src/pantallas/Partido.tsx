import { useRef, useState } from 'react'
import { hacer, useDatos } from '../datos'
import { A, ir } from '../ruta'
import { poseDe } from '../Figura'
import { Avatar, Boton, cuando, Elegir, Esperando, Fallo, fmt, UN, Vacio } from '../comunes'
import { kcalDe } from '../reglas'
import { celebrar } from './Celebracion'
import type { Catalogo } from './Inicio'
import { Intensidad, useIntensidad } from './Intensidad'

/** Llega quien recibió el enlace o el QR: revisa y carga lo suyo en un toque. */
export default function Partido({ codigo }: { codigo: string }) {
  const { datos: p, error, recargar } = useDatos<any>('ver_partido', { p_codigo: codigo }), { datos: cat } = useDatos<Catalogo>('catalogo')
  if (error && !p) return <Fallo error={error} recargar={recargar} />
  if (!p || !cat) return <Esperando />
  const d = cat.deportes.find(x => x.id === p.deporte)!, quien = p.creador.alias
  if (p.soy_creador) return <Vacio pose={poseDe(d.id, d.pose)} titulo="Este enlace es para la otra persona"><p>Mandáselo a quien estuvo con vos. Cuando se sume, te va a aparecer en el inicio para confirmar.</p><A className="b" href="/inicio">Ir al inicio</A></Vacio>
  if (p.ya_estoy) return <Vacio pose={poseDe(d.id, d.pose)} titulo="Ya te sumaste"><p>Cuando {quien} confirme, les queda marcado como hecho juntos a los dos.</p><A className="b" href="/inicio">Ir al inicio</A></Vacio>
  return <Sumarse p={p} d={d} codigo={codigo} />
}
function Sumarse({ p, d, codigo }: { p: any; d: Catalogo['deportes'][number]; codigo: string }) {
  const [m, setMin] = useState<number>(p.minutos), clave = useRef(crypto.randomUUID()), i = useIntensidad(d, m, p), quien = p.creador.alias
  return <div className="ancho-app partido"><Avatar de={p.creador} tam={88} />
    <h1>{quien} dice que hicieron {d.nombre.toLowerCase()}</h1><p>{cuando(p.fecha, new Date().toLocaleDateString('sv'))}. Revisá lo tuyo y sumalo. Cuando {quien} confirme, queda como hecho juntos.</p>
    <Elegir etiqueta="Minutos" clase="chicos" valor={m} cambiar={setMin} opciones={[...new Set([15, 30, 45, 60, 90, p.minutos])].sort((a, b) => a - b).map(x => ({ id: x, nombre: x + '′' }))} />
    <Intensidad d={d} min={m} i={i} />
    <Boton tipo="xp" className="b-grande" falta={!i.listo && 'Falta completar el dato de la intensidad.'} hacer={async () => { const r = await hacer('sumarse_partido', { p_codigo: codigo, ...i.pedido, p_minutos: m, p_clave: clave.current }); ir('/inicio', true); celebrar(r) }}>{UN === 'kcal' && i.met ? <>Sumar <b className="ancha">{fmt(kcalDe(i.met, m))}</b> kcal</> : 'Sumar'}</Boton>
  </div>
}
