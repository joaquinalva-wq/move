import { useState } from 'react'
import { ArrowRight, Check, X } from 'lucide-react'
import { avisar, Boton, guardado, Hoja } from '../comunes'
import { esCelular, useInstalacion } from '../instalacion'
import { usePermiso } from '../avisos'
import { useYo } from '../Adentro'
import { ir } from '../ruta'
import { AvisoDiario } from './AvisoDiario'
import { Instalar } from './Instalar'

/** Qué conviene hacer al empezar. Se tacha solo, según lo que la persona ya hizo, y se puede cerrar. */
export function PrimerosPasos({ cargo, metas, grupos }: { cargo: boolean; metas: number; grupos: number }) {
  const [cerrado, setCerrado] = useState(() => !!guardado.leer('pasos')), [abierta, setAbierta] = useState<'instalar' | 'avisos' | null>(null)
  const yo = useYo(), instalada = useInstalacion() === 'fijada', { permiso, revisar } = usePermiso()
  if (cerrado || permiso === 'mirando') return null
  const pasos = [
    { hecho: cargo, nombre: 'Cargar algo que hiciste', ayuda: 'Una caminata de diez minutos ya suma.', hacer: () => ir('/cargar') },
    ...(esCelular ? [{ hecho: instalada, nombre: 'Fijar MOVE en el inicio', ayuda: 'Se abre con un toque, como cualquier app.', hacer: () => setAbierta('instalar') }] : []),
    ...(yo.avisos.clave && (permiso === 'activo' || permiso === 'apagado' || permiso === 'fijar') ? [{ hecho: permiso === 'activo', nombre: 'Activar el aviso diario', ayuda: 'Una historia argentina distinta por día.', hacer: () => setAbierta('avisos') }] : []),
    { hecho: metas > 0, nombre: 'Ponerte una meta', ayuda: 'Fácil al principio: tres días por semana alcanza.', hacer: () => ir('/metas') },
    { hecho: grupos > 0, nombre: 'Sumar a alguien', ayuda: 'Armá un grupo y mandá el enlace por WhatsApp.', hacer: () => ir('/grupos') },
  ]
  const listos = pasos.filter(p => p.hecho).length, sigue = pasos.findIndex(p => !p.hecho)
  if (sigue < 0) return null
  const cerrar = () => { guardado.poner('pasos', 'no'); setCerrado(true); avisar('Listo, no lo mostramos más') }
  return <section className="primeros">
    <div className="titulo"><h2>Para empezar bien</h2><button className="redondo" aria-label="No mostrar más" onClick={cerrar}><X /></button></div>
    <div className="primeros-barra" role="img" aria-label={`${listos} de ${pasos.length} pasos hechos`}>{pasos.map((p, i) => <i key={p.nombre} className={i < listos ? 'si' : ''} />)}</div>
    <ul>{pasos.map((p, i) => <li key={p.nombre} className={p.hecho ? 'hecho' : i === sigue ? 'sigue' : ''}>
      {p.hecho ? <p><Check /><s>{p.nombre}</s></p> : i === sigue ? <><p><b>{p.nombre}</b><small>{p.ayuda}</small></p><Boton onClick={p.hacer}>Vamos<ArrowRight /></Boton></> : <button onClick={p.hacer}>{p.nombre}<ArrowRight /></button>}
    </li>)}</ul>
    {abierta === 'instalar' && <Instalar alCerrar={() => setAbierta(null)} />}
    {abierta === 'avisos' && <Hoja titulo="Un empujón por día" alCerrar={() => setAbierta(null)}><p>Una historia corta de un deportista argentino, distinta cada día, para que te den ganas. Nada de publicidad.</p><AvisoDiario alListo={() => { revisar(); setAbierta(null) }} /></Hoja>}
  </section>
}
