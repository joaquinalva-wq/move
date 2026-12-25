import { useRef, useState } from 'react'
import { hacer, useDatos } from '../datos'
import { A, ir } from '../ruta'
import { poseDe } from '../Figura'
import { Avatar, Boton, cuando, Elegir, Esperando, Fallo, Vacio } from '../comunes'
import { ESFUERZOS, xpBase, type Esfuerzo } from '../reglas'
import { celebrar } from './Celebracion'
import type { Catalogo } from './Inicio'

/** Llega quien recibió el enlace o el QR: revisa y carga lo suyo en un toque. */
export default function Partido({ codigo }: { codigo: string }) {
  const { datos: p, error, recargar } = useDatos<any>('ver_partido', { p_codigo: codigo }), { datos: cat } = useDatos<Catalogo>('catalogo')
  const [min, setMin] = useState<number>(), [esf, setEsf] = useState<Esfuerzo>(), clave = useRef(crypto.randomUUID())
  if (error && !p) return <Fallo error={error} recargar={recargar} />
  if (!p || !cat) return <Esperando />
  const d = cat.deportes.find(x => x.id === p.deporte)!, m = min ?? p.minutos, e = esf ?? p.esfuerzo as Esfuerzo
  if (p.soy_creador) return <Vacio pose={poseDe(d.id, d.pose)} titulo="Este enlace es para la otra persona"><p>Mandáselo a quien estuvo con vos. Cuando se sume, te va a aparecer en el inicio para confirmar.</p><A className="b" href="/inicio">Ir al inicio</A></Vacio>
  if (p.ya_estoy) return <Vacio pose={poseDe(d.id, d.pose)} titulo="Ya te sumaste"><p>Cuando {p.creador.alias} confirme, los minutos en común valen doble para los dos.</p><A className="b" href="/inicio">Ir al inicio</A></Vacio>
  return <div className="ancho-app partido"><Avatar color={p.creador.color} pose={p.creador.pose} tam={88} />
    <h1>{p.creador.alias} dice que hicieron {d.nombre.toLowerCase()}</h1><p>{cuando(p.fecha, new Date().toLocaleDateString('sv'))}. Revisá lo tuyo y sumalo. Cuando {p.creador.alias} confirme, vale doble.</p>
    <Elegir etiqueta="Minutos" clase="chicos" valor={m} cambiar={setMin} opciones={[...new Set([15, 30, 45, 60, 90, p.minutos])].sort((a, b) => a - b).map(x => ({ id: x, nombre: x + '′' }))} />
    <Elegir etiqueta="Esfuerzo" clase="esfuerzo" valor={e} cambiar={setEsf} opciones={ESFUERZOS} />
    <Boton tipo="xp" className="b-grande" hacer={async () => { const r = await hacer('sumarse_partido', { p_codigo: codigo, p_esfuerzo: e, p_minutos: m, p_clave: clave.current }); ir('/inicio', true); celebrar(r) }}>Sumar <b className="ancha">{xpBase(m, e, cat.reglas)}</b> XP</Boton>
  </div>
}
